// Generates the PWA PNG icons without third-party dependencies.
// Design: dark background, green pulse ring, and a "beat" bar in the centre.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'public', 'icons');
mkdirSync(outDir, { recursive: true });

const BG = [11, 12, 16];
const ACCENT = [165, 148, 255];
const WHITE = [240, 244, 248];

const CRC_TABLE = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function encodePng(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Returns [r,g,b,a] for a point in unit coordinates (0..1). */
function shade(x, y, { maskable, transparent = false, round = false }) {
  const cx = x - 0.5;
  const cy = y - 0.5;
  const r = Math.hypot(cx, cy);
  // Maskable icons keep content inside the 80% safe zone and fill the whole square.
  const scale = maskable ? 0.72 : 1;
  const ringOuter = 0.42 * scale;
  const ringInner = 0.34 * scale;
  const barHalfW = 0.032 * scale;
  const bars = [
    [-0.15, 0.08],
    [-0.075, 0.15],
    [0, 0.21],
    [0.075, 0.12],
    [0.15, 0.06],
  ];
  for (const [bx, bh] of bars) {
    if (Math.abs(cx - bx * scale) <= barHalfW && Math.abs(cy) <= bh * scale) return [...WHITE, 255];
  }
  if (r <= ringOuter && r >= ringInner) return [...ACCENT, 255];
  if (transparent) return [0, 0, 0, 0];
  if (round) return r <= 0.5 ? [...BG, 255] : [0, 0, 0, 0];
  if (maskable) return [...BG, 255];
  // Rounded-square background for regular icons.
  const corner = 0.18;
  const qx = Math.max(Math.abs(cx) - (0.5 - corner), 0);
  const qy = Math.max(Math.abs(cy) - (0.5 - corner), 0);
  return Math.hypot(qx, qy) <= corner ? [...BG, 255] : [0, 0, 0, 0];
}

function render(size, opts) {
  const ss = 4; // supersampling for anti-aliasing
  const out = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const acc = [0, 0, 0, 0];
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const c = shade((px + (sx + 0.5) / ss) / size, (py + (sy + 0.5) / ss) / size, opts);
          const a = c[3] / 255;
          acc[0] += c[0] * a;
          acc[1] += c[1] * a;
          acc[2] += c[2] * a;
          acc[3] += a;
        }
      }
      const i = (py * size + px) * 4;
      const n = ss * ss;
      out[i] = acc[3] ? Math.round(acc[0] / acc[3]) : 0;
      out[i + 1] = acc[3] ? Math.round(acc[1] / acc[3]) : 0;
      out[i + 2] = acc[3] ? Math.round(acc[2] / acc[3]) : 0;
      out[i + 3] = Math.round((acc[3] / n) * 255);
    }
  }
  return encodePng(size, out);
}

const targets = [
  ['icon-192.png', 192, { maskable: false }],
  ['icon-512.png', 512, { maskable: false }],
  ['icon-maskable-512.png', 512, { maskable: true }],
  ['apple-touch-icon.png', 180, { maskable: true }],
];
for (const [name, size, opts] of targets) {
  writeFileSync(join(outDir, name), render(size, opts));
  console.log(`wrote public/icons/${name}`);
}

// Android launcher icons (Capacitor project), when the platform exists.
const res = join(root, 'android', 'app', 'src', 'main', 'res');
const DENSITIES = [
  ['mdpi', 1],
  ['hdpi', 1.5],
  ['xhdpi', 2],
  ['xxhdpi', 3],
  ['xxxhdpi', 4],
];
try {
  for (const [density, k] of DENSITIES) {
    const dir = join(res, `mipmap-${density}`);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'ic_launcher.png'), render(48 * k, { maskable: false }));
    writeFileSync(join(dir, 'ic_launcher_round.png'), render(48 * k, { maskable: true, round: true }));
    // Adaptive icon foreground: 108 dp canvas, content inside the 66 dp safe zone.
    writeFileSync(join(dir, 'ic_launcher_foreground.png'), render(108 * k, { maskable: true, transparent: true }));
  }
  console.log('wrote android launcher icons');
} catch (e) {
  console.warn('android icons skipped:', e.message);
}

writeFileSync(
  join(outDir, 'favicon.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect width="100" height="100" rx="18" fill="#0b0c10"/>
  <circle cx="50" cy="50" r="38" fill="none" stroke="#a594ff" stroke-width="8"/>
  <g fill="#f0f4f8">
    <rect x="31.8" y="42" width="6.4" height="16"/>
    <rect x="39.3" y="35" width="6.4" height="30"/>
    <rect x="46.8" y="29" width="6.4" height="42"/>
    <rect x="54.3" y="38" width="6.4" height="24"/>
    <rect x="61.8" y="44" width="6.4" height="12"/>
  </g>
</svg>
`,
);
console.log('wrote public/icons/favicon.svg');
