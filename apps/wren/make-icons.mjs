// Renders the home-screen icons: a steel vault door with a gold handle.
//
// Drawn pixel by pixel and written as PNG with Node's own zlib, so it needs no
// browser and no image library. iOS wants PNG for `apple-touch-icon`.
//
// Run with: node apps/wren/make-icons.mjs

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

for (const size of [180, 512]) {
  const image = png(size, (x, y) => {
    const u = (x + 0.5) / size - 0.5;
    const v = (y + 0.5) / size - 0.5;
    const r = Math.hypot(u, v);
    const edge = 1 / size;
    const smooth = (d) => Math.max(0, Math.min(1, d / edge + 0.5));
    const base = [10, 10, 10];
    const steel = [52, 52, 56];
    const gold = [255, 214, 10];
    const mix = (a, b, t) => a.map((c, i) => Math.round(c + (b.at(i) - c) * t));
    // The door: a steel disc with a darker rim.
    let colour = mix(base, steel, smooth(0.4 - r));
    colour = mix(colour, [26, 26, 28], smooth(0.4 - r) * smooth(r - 0.355));
    // The handle: a gold ring and a cross.
    const ring = smooth(0.018 - Math.abs(r - 0.15));
    const bar = Math.max(
      smooth(0.016 - Math.abs(u)) * smooth(0.13 - Math.abs(v)),
      smooth(0.016 - Math.abs(v)) * smooth(0.13 - Math.abs(u)),
    );
    return mix(colour, gold, Math.max(ring, bar));
  });
  writeFileSync(path.join(here, 'public', `icon-${size}.png`), image);
  console.log(`wrote icon-${size}.png`);
}
