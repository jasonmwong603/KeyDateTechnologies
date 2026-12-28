// Renders the home-screen icons: a dark tile with a green pulse line.
//
// Drawn pixel by pixel and written as PNG with Node's own zlib, so it needs no
// browser and no image library. iOS wants PNG for `apple-touch-icon`.
//
// Run with: node apps/kestrel/make-icons.mjs

import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function png(size, pixel) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y += 1) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x += 1) {
      const [r, g, b] = pixel(x, y);
      const at = y * (size * 3 + 1) + 1 + x * 3;
      raw[at] = r;
      raw[at + 1] = g;
      raw[at + 2] = b;
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // truecolour
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** The pulse line, as points in a 0..1 square. */
const LINE = [
  [0.12, 0.56],
  [0.34, 0.56],
  [0.42, 0.36],
  [0.52, 0.74],
  [0.6, 0.28],
  [0.68, 0.56],
  [0.88, 0.56],
];

function distanceToSegment(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

for (const size of [180, 512]) {
  const half = 0.035; // half the line's thickness, as a share of the tile
  const image = png(size, (x, y) => {
    const u = (x + 0.5) / size;
    const v = (y + 0.5) / size;
    let d = Infinity;
    for (let i = 0; i < LINE.length - 1; i += 1) {
      d = Math.min(d, distanceToSegment(u, v, LINE.at(i), LINE.at(i + 1)));
    }
    // Soft edge over about one pixel, and a faint glow around the line.
    const edge = 1 / size;
    const ink = Math.max(0, Math.min(1, (half - d) / edge + 0.5));
    const glow = Math.max(0, 0.22 - d * 2.2);
    const base = [8, 14, 11];
    const green = [61, 255, 143];
    return base.map((c, i) => Math.round(c + (green.at(i) - c) * Math.min(1, ink + glow)));
  });
  writeFileSync(path.join(here, 'public', `icon-${size}.png`), image);
  console.log(`wrote icon-${size}.png`);
}
