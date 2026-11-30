// Renders Clock Screen Saver's app and tray icons procedurally (signed-distance shapes,
// 4× supersampling) and writes PNG, ICO and ICNS files. No image libraries needed.
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { deflateSync } from 'node:zlib';

const OUT = 'build';
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync('src/renderer/public', { recursive: true });

// ---------------------------------------------------------------- PNG / ICO encoders
const CRC = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(buf) {
  let c = -1;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePng(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
function encodeIco(pngs) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  let offset = 6 + 16 * pngs.length;
  const dir = pngs.map(({ size, data }) => {
    const e = Buffer.alloc(16);
    e[0] = size >= 256 ? 0 : size;
    e[1] = size >= 256 ? 0 : size;
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(data.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += data.length;
    return e;
  });
  return Buffer.concat([header, ...dir, ...pngs.map((p) => p.data)]);
}

// ---------------------------------------------------------------- shapes (in a 1024 design space)
const sdRoundRect = (x, y, cx, cy, hw, hh, r) => {
  const qx = Math.abs(x - cx) - hw + r;
  const qy = Math.abs(y - cy) - hh + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
};
const sdCircle = (x, y, cx, cy, r) => Math.hypot(x - cx, y - cy) - r;
const sdCapsule = (x, y, ax, ay, bx, by, r) => {
  const pax = x - ax, pay = y - ay, bax = bx - ax, bay = by - ay;
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay) / (bax * bax + bay * bay)));
  return Math.hypot(pax - bax * h, pay - bay * h) - r;
};
const polar = (deg, len) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [512 + Math.cos(a) * len, 512 + Math.sin(a) * len];
};
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

// The clock reads 10:09:32 — hands clear of each other, classic product-shot pose.
const HOUR = 10 * 30 + 9 * 0.5;
const MIN = 9 * 6 + 3;
const SEC = 32 * 6;

function appLayers(x, y) {
  // Returns [[rgb, alpha], ...] bottom → top.
  const layers = [];
  const plate = sdRoundRect(x, y, 512, 512, 412, 412, 186);
  if (plate > 1.5) return layers;
  const t = Math.min(1, Math.max(0, (y - 100) / 824));
  layers.push([mix(hex('#2a2d38'), hex('#07080b'), t), 1, plate]);
  const face = sdCircle(x, y, 512, 512, 318);
  layers.push([hex('#ffffff'), 0.05, face]);
  const ring = Math.abs(sdCircle(x, y, 512, 512, 318)) - 7;
  layers.push([hex('#ffffff'), 0.9, ring]);
  for (let i = 0; i < 12; i++) {
    const major = i % 3 === 0;
    const [ax, ay] = polar(i * 30, major ? 232 : 252);
    const [bx, by] = polar(i * 30, 280);
    layers.push([hex('#ffffff'), major ? 0.95 : 0.55, sdCapsule(x, y, ax, ay, bx, by, major ? 9 : 6)]);
  }
  layers.push([hex('#ffffff'), 1, sdCapsule(x, y, 512, 512, ...polar(HOUR, 165), 19)]);
  layers.push([hex('#ffffff'), 1, sdCapsule(x, y, 512, 512, ...polar(MIN, 238), 13)]);
  layers.push([hex('#ff7a45'), 1, sdCapsule(x, y, ...polar(SEC + 180, 60), ...polar(SEC, 262), 5)]);
  layers.push([hex('#ffffff'), 1, sdCircle(x, y, 512, 512, 24)]);
  layers.push([hex('#ff7a45'), 1, sdCircle(x, y, 512, 512, 10)]);
  return layers;
}

// Tray glyph: ring + two hands, drawn in a 1024 space then shrunk.
function trayLayers(x, y, color) {
  return [
    [color, 1, Math.abs(sdCircle(x, y, 512, 512, 400)) - 62],
    [color, 1, sdCapsule(x, y, 512, 512, ...polar(0, 250), 62)],
    [color, 1, sdCapsule(x, y, 512, 512, ...polar(120, 200), 62)],
  ];
}

function render(size, layersAt) {
  const buf = Buffer.alloc(size * size * 4);
  const scale = 1024 / size;
  const SS = 4;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const x = (px + (sx + 0.5) / SS) * scale;
          const y = (py + (sy + 0.5) / SS) * scale;
          let cr = 0, cg = 0, cb = 0, ca = 0; // premultiplied
          for (const [rgb, alpha, d] of layersAt(x, y)) {
            const cov = Math.max(0, Math.min(1, 0.5 - d / scale)) * alpha;
            if (cov <= 0) continue;
            cr = rgb[0] * cov + cr * (1 - cov);
            cg = rgb[1] * cov + cg * (1 - cov);
            cb = rgb[2] * cov + cb * (1 - cov);
            ca = cov + ca * (1 - cov);
          }
          r += cr; g += cg; b += cb; a += ca;
        }
      }
      const n = SS * SS;
      const i = (py * size + px) * 4;
      const alpha = a / n;
      buf[i] = alpha ? Math.round(r / n / alpha) : 0;
      buf[i + 1] = alpha ? Math.round(g / n / alpha) : 0;
      buf[i + 2] = alpha ? Math.round(b / n / alpha) : 0;
      buf[i + 3] = Math.round(alpha * 255);
    }
  }
  return encodePng(size, buf);
}

const app = (s) => render(s, appLayers);
fs.writeFileSync(path.join(OUT, 'icon.png'), app(1024));
fs.writeFileSync('src/renderer/public/icon.png', app(256));

// Windows .ico (PNG-compressed entries)
fs.writeFileSync(path.join(OUT, 'icon.ico'), encodeIco([16, 24, 32, 48, 64, 128, 256].map((size) => ({ size, data: app(size) }))));

// macOS .icns via iconutil when available
if (process.platform === 'darwin') {
  const set = path.join(OUT, 'icon.iconset');
  fs.rmSync(set, { recursive: true, force: true });
  fs.mkdirSync(set);
  for (const s of [16, 32, 128, 256, 512]) {
    fs.writeFileSync(path.join(set, `icon_${s}x${s}.png`), app(s));
    fs.writeFileSync(path.join(set, `icon_${s}x${s}@2x.png`), app(s * 2));
  }
  execFileSync('iconutil', ['-c', 'icns', set, '-o', path.join(OUT, 'icon.icns')]);
  fs.rmSync(set, { recursive: true, force: true });
}

// Tray: macOS template (black + alpha, the OS tints it) and a light glyph for Windows.
const black = [0, 0, 0];
fs.writeFileSync(path.join(OUT, 'trayTemplate.png'), render(16, (x, y) => trayLayers(x, y, black)));
fs.writeFileSync(path.join(OUT, 'trayTemplate@2x.png'), render(32, (x, y) => trayLayers(x, y, black)));
fs.writeFileSync(path.join(OUT, 'tray.png'), render(16, appLayers));
fs.writeFileSync(path.join(OUT, 'tray@2x.png'), render(32, appLayers));

console.log('icons written to build/');
