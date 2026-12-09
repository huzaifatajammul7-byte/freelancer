#!/usr/bin/env node
/** Generates the PWA icons in public/icons (no external dependencies). */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([length, typeBuf, data, crc]);
}

function encodePng(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y += 1) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function makeIcon(size, maskable) {
  const rgba = Buffer.alloc(size * size * 4);
  const radius = maskable ? 0 : size * 0.22;
  const glyphScale = maskable ? 0.62 : 0.78;
  const offset = (1 - glyphScale) / 2;

  const inGlyph = (x, y) => {
    const gx = (x / size - offset) / glyphScale;
    const gy = (y / size - offset) / glyphScale;
    if (gx < 0 || gx > 1 || gy < 0 || gy > 1) return false;
    const stem = gx >= 0.24 && gx <= 0.38 && gy >= 0.2 && gy <= 0.8;
    const topBar = gx >= 0.24 && gx <= 0.78 && gy >= 0.2 && gy <= 0.33;
    const midBar = gx >= 0.24 && gx <= 0.68 && gy >= 0.43 && gy <= 0.55;
    return stem || topBar || midBar;
  };

  const inRounded = (x, y) => {
    if (radius === 0) return true;
    const cx = Math.min(Math.max(x, radius), size - radius);
    const cy = Math.min(Math.max(y, radius), size - radius);
    const dx = x - cx;
    const dy = y - cy;
    return dx * dx + dy * dy <= radius * radius;
  };

  for (let y = 0; y < size; y += 1) {
    const t = y / (size - 1);
    const bgR = Math.round(124 + (91 - 124) * t);
    const bgG = Math.round(58 + (33 - 58) * t);
    const bgB = Math.round(237 + (182 - 237) * t);

    for (let x = 0; x < size; x += 1) {
      const i = (y * size + x) * 4;
      if (!inRounded(x + 0.5, y + 0.5)) {
        rgba[i] = 0;
        rgba[i + 1] = 0;
        rgba[i + 2] = 0;
        rgba[i + 3] = 0;
        continue;
      }
      const glyph = inGlyph(x + 0.5, y + 0.5);
      rgba[i] = glyph ? 255 : bgR;
      rgba[i + 1] = glyph ? 255 : bgG;
      rgba[i + 2] = glyph ? 255 : bgB;
      rgba[i + 3] = 255;
    }
  }

  return encodePng(size, rgba);
}

const outDir = path.resolve(process.cwd(), 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

const targets = [
  { name: 'icon-192.png', size: 192, maskable: false },
  { name: 'icon-512.png', size: 512, maskable: false },
  { name: 'icon-maskable-512.png', size: 512, maskable: true },
];

for (const target of targets) {
  const file = path.join(outDir, target.name);
  fs.writeFileSync(file, makeIcon(target.size, target.maskable));
  console.log(`wrote ${path.relative(process.cwd(), file)}`);
}
