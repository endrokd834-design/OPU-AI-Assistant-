import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const crcTable = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[i] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function renderOpuPng(size, maskablePadding) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const cx = size / 2;
  const cy = size / 2;
  const scale = maskablePadding ? 0.68 : 0.86;
  const maxR = (size / 2) * scale;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);
      const manhattan = Math.abs(dx) / (maxR * 0.68) + Math.abs(dy) / (maxR * 0.92);

      // Deep dark cosmos background
      const bgFade = Math.max(0, 1 - dist / (size * 0.62));
      let r = Math.round(4 + 14 * bgFade);
      let g = Math.round(8 + 28 * bgFade);
      let b = Math.round(18 + 56 * bgFade);

      // Outer magenta-violet-cyan ring
      const ringDist = Math.abs(dist - maxR * 0.88);
      if (ringDist < size * 0.025) {
        const w = 1 - ringDist / (size * 0.025);
        const angleMix = (Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI);
        const rr = 0 + angleMix * 255;
        const gg = 240 * (1 - angleMix * 0.65) + 47 * angleMix;
        const bb = 255;
        r = Math.min(255, Math.round(r * (1 - w) + rr * w));
        g = Math.min(255, Math.round(g * (1 - w) + gg * w));
        b = Math.min(255, Math.round(b * (1 - w) + bb * w));
      }

      // Outer cyan diamond rim & glowing blue-violet core
      if (manhattan < 0.82) {
        const edge = Math.max(0, 1 - Math.abs(manhattan - 0.72) * 8);
        const core = Math.max(0, 1 - manhattan / 0.72);
        r = Math.min(255, Math.round(r + core * 140 + edge * 10));
        g = Math.min(255, Math.round(g + core * 235 + edge * 220));
        b = Math.min(255, Math.round(b + core * 255 + edge * 240));
      }

      // Center white diamond sparkle
      if (manhattan < 0.34) {
        const s = 1 - manhattan / 0.34;
        r = Math.min(255, Math.round(r + s * 130));
        g = Math.min(255, Math.round(g + s * 100));
        b = 255;
      }

      const px = rowStart + 1 + x * 4;
      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
      raw[px + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const outDir = path.resolve(import.meta.dirname, '../public');
fs.writeFileSync(path.join(outDir, 'pwa-192x192.png'), renderOpuPng(192, false));
fs.writeFileSync(path.join(outDir, 'pwa-512x512.png'), renderOpuPng(512, false));
fs.writeFileSync(path.join(outDir, 'pwa-maskable-512x512.png'), renderOpuPng(512, true));
fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), renderOpuPng(180, true));
console.log('Generated PWA PNG icons in public/.');
