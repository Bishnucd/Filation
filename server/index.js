import http from 'node:http';
import { convertPdfBytesToDocxOnServer } from './pdfLayoutEngine.js';

const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || '127.0.0.1';
const MAX_BODY_BYTES = 50 * 1024 * 1024; // 50 MB
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX_REQUESTS = 120;

const envOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const ALLOWED_ORIGINS = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  ...envOrigins,
]);

const rateMap = new Map();
function isRateLimited(ip) {
  const now = Date.now();
  const entry = rateMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateMap.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_MAX_REQUESTS;
}

function buildSecurityHeaders(req) {
  const origin = req.headers.origin;
  const headers = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Cache-Control': 'no-store',
  };
  if (process.env.NODE_ENV === 'production') {
    headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  }
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Vary'] = 'Origin';
    headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type, X-File-Name';
  }
  return headers;
}

function sendJson(req, res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    ...buildSecurityHeaders(req),
  });
  res.end(body);
}

function readBinaryBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('Payload exceeds 50 MB limit'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function isPdfMagicBytes(buf) {
  return buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-';
}

const server = http.createServer(async (req, res) => {
  const clientIp = req.socket?.remoteAddress || 'unknown';
  if (isRateLimited(clientIp)) {
    sendJson(req, res, 429, { error: 'Too many requests. Please slow down.' });
    return;
  }

  if (req.method === 'OPTIONS') {
    res.writeHead(204, buildSecurityHeaders(req));
    res.end();
    return;
  }

  const urlPath = (req.url || '/').split('?')[0];

  if (req.method === 'GET' && (urlPath === '/api/health' || urlPath === '/')) {
    sendJson(req, res, 200, {
      ok: true,
      engine: 'filation-node-backend',
      version: '1.0.0',
    });
    return;
  }

  if (req.method === 'POST' && urlPath === '/api/pdf/to-docx') {
    try {
      const rawBytes = await readBinaryBody(req);
      if (!rawBytes.length) {
        sendJson(req, res, 400, { error: 'Empty PDF payload' });
        return;
      }
      if (!isPdfMagicBytes(rawBytes)) {
        sendJson(req, res, 400, { error: 'Invalid PDF file signature' });
        return;
      }
      const { docxBuffer, previewPages } = await convertPdfBytesToDocxOnServer(new Uint8Array(rawBytes));
      sendJson(res ? req : req, res, 200, {
        engine: 'node-layout-v1',
        docxBase64: Buffer.from(docxBuffer).toString('base64'),
        previewPages,
      });
    } catch {
      sendJson(req, res, 500, { error: 'PDF-to-DOCX server conversion failed' });
    }
    return;
  }

  sendJson(req, res, 404, { error: 'Not Found' });
});

server.requestTimeout = 30000;

process.on('unhandledRejection', (err) => {
  console.error('Unhandled rejection:', err?.message || err);
});

server.listen(PORT, HOST, () => {
  console.log(`Filation backend listening on http://${HOST}:${PORT}`);
});
