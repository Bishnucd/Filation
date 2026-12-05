import http from 'node:http';
import { convertPdfBytesToDocxOnServer } from './pdfLayoutEngine.js';

const PORT = Number(process.env.PORT || 3001);
const MAX_BODY_BYTES = 50 * 1024 * 1024; // 50 MB

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-File-Name',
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

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-File-Name',
    });
    res.end();
    return;
  }

  const urlPath = (req.url || '/').split('?')[0];

  if (req.method === 'GET' && urlPath === '/api/health') {
    sendJson(res, 200, {
      ok: true,
      engine: 'filation-node-backend',
      version: '1.0.0',
      node: process.version,
    });
    return;
  }

  if (req.method === 'POST' && urlPath === '/api/pdf/to-docx') {
    try {
      const rawBytes = await readBinaryBody(req);
      if (!rawBytes.length) {
        sendJson(res, 400, { error: 'Empty PDF payload' });
        return;
      }
      const { docxBuffer, previewPages } = await convertPdfBytesToDocxOnServer(new Uint8Array(rawBytes));
      sendJson(res, 200, {
        engine: 'node-layout-v1',
        docxBase64: Buffer.from(docxBuffer).toString('base64'),
        previewPages,
      });
    } catch (err) {
      sendJson(res, 500, { error: err?.message || 'PDF-to-DOCX server conversion failed' });
    }
    return;
  }

  sendJson(res, 404, { error: 'Not Found' });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Filation backend listening on http://127.0.0.1:${PORT}`);
});
