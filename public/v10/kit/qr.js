/* QR codes: ISO/IEC 18004 byte mode, versions 1-40, all four correction levels.
   qr("text", "M") -> { size, at(x, y), eye(x, y) } */
const ECW = {
  L: [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  M: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  Q: [13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  H: [17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
};
const BLOCKS = {
  L: [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  M: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  Q: [1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  H: [1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
};
const BITS = { L: 1, M: 0, Q: 3, H: 2 };
const EXP = new Uint8Array(512); const LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x = (x << 1) ^ (x & 128 ? 0x11d : 0); }
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
const generator = (n) => { let g = [1]; for (let i = 0; i < n; i++) { const next = [...g, 0]; g.forEach((c, j) => { next[j + 1] ^= mul(c, EXP[i]); }); g = next; } return g; };
const parity = (data, g) => { const r = [...data, ...Array(g.length - 1).fill(0)]; for (let i = 0; i < data.length; i++) { const f = r[i]; if (f) g.forEach((c, j) => { r[i + j] ^= mul(c, f); }); } return r.slice(data.length); };
const aligned = (v) => { if (v === 1) return []; const n = Math.floor(v / 7) + 2; const step = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2; return [6, ...Array.from({ length: n - 1 }, (_, i) => v * 4 + 10 - (n - 2 - i) * step)]; };
const room = (v) => { const a = aligned(v).length; return Math.floor(((16 * v + 128) * v + 64 - (a ? (25 * a - 10) * a - 55 : 0) - (v >= 7 ? 36 : 0)) / 8); };
const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2];

export function qr(text, level = "M") {
  const bytes = new TextEncoder().encode(text); let v = 1;
  const dataLen = () => room(v) - ECW[level][v - 1] * BLOCKS[level][v - 1];
  while (v <= 40 && dataLen() * 8 < 4 + (v < 10 ? 8 : 16) + bytes.length * 8) v++;
  if (v > 40) return null;
  const bits = []; const put = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push((x >> i) & 1); };
  put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach((b) => put(b, 8));
  const cap = dataLen(); put(0, Math.min(4, cap * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2)); for (let p = 0xec; data.length < cap; p ^= 0xec ^ 0x11) data.push(p);
  const nb = BLOCKS[level][v - 1]; const g = generator(ECW[level][v - 1]); const short = Math.floor(cap / nb); const blocks = []; for (let i = 0, k = 0; i < nb; i++) { const n = short + (i >= nb - (cap % nb) ? 1 : 0); blocks.push(data.slice(k, k += n)); }
  const ec = blocks.map((b) => parity(b, g)); const out = []; for (let i = 0; i <= short; i++) for (const b of blocks) if (i < b.length) out.push(b[i]); for (let i = 0; i < g.length - 1; i++) for (const b of ec) out.push(b[i]);

  const size = v * 4 + 17; const m = new Int8Array(size * size).fill(-1); const fixed = new Uint8Array(size * size);
  const set = (x, y, on) => { if (x >= 0 && y >= 0 && x < size && y < size) { m[y * size + x] = on ? 1 : 0; fixed[y * size + x] = 1; } };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) for (let y = -4; y < 5; y++) for (let x = -4; x < 5; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, d !== 2 && d !== 4); }
  const al = aligned(v); al.forEach((ax, i) => al.forEach((ay, j) => { if ((!i && !j) || (!i && j === al.length - 1) || (i === al.length - 1 && !j)) return; for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++) set(ax + x, ay + y, Math.max(Math.abs(x), Math.abs(y)) !== 1); }));
  if (v > 6) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >> 11) * 0x1f25); const b = (v << 12) | r; for (let i = 0; i < 18; i++) { const on = (b >> i) & 1; const a = size - 11 + (i % 3); const c = Math.floor(i / 3); set(a, c, on); set(c, a, on); } }
  const format = (k) => { const d = (BITS[level] << 3) | k; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537); const b = ((d << 10) | r) ^ 0x5412; const on = (i) => (b >> i) & 1; for (let i = 0; i < 6; i++) set(8, i, on(i)); set(8, 7, on(6)); set(8, 8, on(7)); set(7, 8, on(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, on(i)); for (let i = 0; i < 8; i++) set(size - 1 - i, 8, on(i)); for (let i = 8; i < 15; i++) set(8, size - 15 + i, on(i)); set(8, size - 8, 1); };
  format(0);
  let n = 0; for (let right = size - 1; right > 0; right -= 2) { if (right === 6) right = 5; for (let k = 0; k < size; k++) for (let j = 0; j < 2; j++) { const x = right - j; const y = ((right + 1) & 2) === 0 ? size - 1 - k : k; if (!fixed[y * size + x]) { m[y * size + x] = n < out.length * 8 ? (out[n >> 3] >> (7 - (n & 7))) & 1 : 0; n++; } } }
  const flip = (k) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fixed[y * size + x] && !MASKS[k](x, y)) m[y * size + x] ^= 1; };
  const score = () => {
    let s = 0; let dark = 0;
    for (const at of [(a, b) => m[a * size + b], (a, b) => m[b * size + a]]) for (let a = 0; a < size; a++) { let run = 0; let line = ""; for (let b = 0; b < size; b++) { const c = at(a, b); line += c; run = b && c === at(a, b - 1) ? run + 1 : 1; if (run === 5) s += 3; else if (run > 5) s++; } for (const p of ["10111010000", "00001011101"]) for (let i = line.indexOf(p); i >= 0; i = line.indexOf(p, i + 1)) s += 40; }
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const c = m[y * size + x]; dark += c; if (x && y && c === m[y * size + x - 1] && c === m[(y - 1) * size + x] && c === m[(y - 1) * size + x - 1]) s += 3; }
    return s + Math.floor(Math.abs((dark * 20) / (size * size) - 10)) * 10;
  };
  let best = 0; let low = Infinity; for (let k = 0; k < 8; k++) { flip(k); format(k); const s = score(); if (s < low) { low = s; best = k; } flip(k); }
  flip(best); format(best);
  const eye = (x, y) => (x < 7 || x >= size - 7) && y < 7 || x < 7 && y >= size - 7;
  return { size, at: (x, y) => x >= 0 && y >= 0 && x < size && y < size && m[y * size + x] === 1, eye };
}
