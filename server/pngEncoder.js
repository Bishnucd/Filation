import zlib from 'node:zlib';

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

/**
 * Encodes raw RGB, RGBA, or grayscale pixel data into a standard PNG Buffer with zero native dependencies.
 */
export function encodeRgbaToPng(width, height, pixelData, channels = 4) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < width; x += 1) {
      const dst = rowStart + 1 + x * 4;
      if (channels === 4) {
        const src = (y * width + x) * 4;
        raw[dst] = pixelData[src];
        raw[dst + 1] = pixelData[src + 1];
        raw[dst + 2] = pixelData[src + 2];
        raw[dst + 3] = pixelData[src + 3];
      } else if (channels === 3) {
        const src = (y * width + x) * 3;
        raw[dst] = pixelData[src];
        raw[dst + 1] = pixelData[src + 1];
        raw[dst + 2] = pixelData[src + 2];
        raw[dst + 3] = 255;
      } else {
        const g = pixelData[y * width + x];
        raw[dst] = g;
        raw[dst + 1] = g;
        raw[dst + 2] = g;
        raw[dst + 3] = 255;
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw);
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

const solidColorCache = new Map();

/**
 * Creates a cached 2x2 solid-color PNG Buffer for rendering exact vector fills & divider lines in DOCX.
 */
export function makeSolidColorPng(hexColor = '000000', alpha = 255) {
  const clean = String(hexColor).replace('#', '').padStart(6, '0').slice(0, 6);
  const key = `${clean}:${alpha}`;
  if (solidColorCache.has(key)) return solidColorCache.get(key);
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  const pixels = new Uint8Array(2 * 2 * 4);
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = r;
    pixels[i + 1] = g;
    pixels[i + 2] = b;
    pixels[i + 3] = alpha;
  }
  const png = encodeRgbaToPng(2, 2, pixels, 4);
  solidColorCache.set(key, png);
  return png;
}
