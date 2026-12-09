// ===== FLAGS — renderizador pixel art cyberpunk =====
import { TILE, MW, MH, W, H, R, ZONE, CAP_R, NOBUILD_R, BUILD_X, MID, TEAM, COLORS, ELEMENTS, clamp, rng } from './config.js';
import { objBox } from './sim.js';

export const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; };
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 - .47);
const hx = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const rgb = (r, g, b) => `rgb(${r | 0},${g | 0},${b | 0})`;
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function hash(x, y, s = 0) { let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y, s) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
const fbm = (x, y, s, o = 4) => { let v = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { v += vnoise(x * f, y * f, s + i * 17) * a; a *= .5; f *= 2; } return v / (1 - Math.pow(.5, o)); };

// ---------- brilho (sprites radiais) ----------
const glowCache = {};
export function glow(color, size = 64) {
  const k = color + size; if (glowCache[k]) return glowCache[k];
  const [c, x] = mk(size, size), g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, color); g.addColorStop(.25, color + 'aa'); g.addColorStop(.6, color + '33'); g.addColorStop(1, color + '00');
  x.fillStyle = g; x.fillRect(0, 0, size, size); return glowCache[k] = c;
}
const [lightSpr] = (() => { const [c, x] = mk(64, 64); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.5, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return [c]; })();

// ---------- PISO ----------
export function buildFloor(seed = 7) {
  const [c, x] = mk(W, H), img = x.createImageData(W, H), d = img.data, rnd = rng(seed);
  const conA = hx('#171924'), conB = hx('#2b2e3e'), sandA = hx('#5f4d33'), sandB = hx('#9c8357'), rust = hx('#55301d'), dirt = hx('#2c251c');
  const tintL = hx('#0e3440'), tintR = hx('#3a0e3c');
  const broken = new Set(); for (let i = 0; i < 160; i++) broken.add(((rnd() * (W / 32)) | 0) + ',' + ((rnd() * (H / 32)) | 0));
  for (let y = 0; y < H; y++) for (let px = 0; px < W; px++) {
    const i = (y * W + px) * 4, b = BAY[(y & 3) * 4 + (px & 3)];
    let col;
    const inMid = px >= MID[0] && px < MID[1];
    if (inMid) {
      const g = (px % 6 < 2) || (y % 6 < 2);
      col = g ? mix(hx('#2a2d3b'), hx('#3d4154'), fbm(px / 20, y / 20, 3) * .8) : mix(hx('#07080d'), hx('#121420'), hash(px, y, 9) * .5);
      if (g && (px % 6 === 0 || y % 6 === 0)) col = mix(col, [70, 74, 92], .3);
    } else {
      const n = fbm(px / 46, y / 46, 1);
      col = mix(conA, conB, clamp(n * 1.2 - .1 + b * .15, 0, 1));
      const sx = px & 31, sy = y & 31;
      if (sx === 0 || sy === 0) col = mix(col, [6, 6, 10], .55); else if (sx === 1 || sy === 1) col = mix(col, [80, 86, 110], .18);
      if (broken.has(((px / 32) | 0) + ',' + ((y / 32) | 0)) && fbm(px / 9, y / 9, 5) > .48) { col = mix(dirt, sandA, fbm(px / 5, y / 5, 8) * .7); if (fbm(px / 9, y / 9, 5) < .52) col = mix(col, [8, 8, 10], .6); }
      const sn = fbm(px / 110 + 9, y / 110, 2) + (px < 90 || px > W - 90 ? .12 : 0) + Math.abs(y - H / 2) / H * .15;
      if (sn + b * .06 > .6) { const rip = Math.sin(px * .32 + y * .14 + fbm(px / 30, y / 30, 4) * 9) * .5 + .5; col = mix(sandA, sandB, clamp(rip * .55 + hash(px, y, 2) * .3 + (sn - .6) * 2, 0, 1)); }
      const rs = fbm(px / 13, y / 13, 6); if (rs > .7) col = mix(col, rust, clamp((rs - .7) * 4 + b * .3, 0, .85));
      col = mix(col, px < W / 2 ? tintL : tintR, .1);
    }
    const gr = (hash(px, y, 1) - .5) * 14; d[i] = clamp(col[0] + gr, 0, 255); d[i + 1] = clamp(col[1] + gr, 0, 255); d[i + 2] = clamp(col[2] + gr, 0, 255); d[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  // faixas de perigo na zona neutra
  for (const ex of [MID[0] - 5, MID[1]]) for (let y = 16; y < H - 16; y++) for (let k = 0; k < 5; k++) { if (hash(ex + k, y, 3) < .12) continue; x.fillStyle = (((ex + k + y) >> 2) & 1) ? '#c9a51e' : '#141414'; x.fillRect(ex + k, y, 1, 1); }
  // rachaduras
  for (let k = 0; k < 90; k++) { let cx = rnd() * W, cy = rnd() * H, a = rnd() * 6.28; for (let s = 0; s < 20 + rnd() * 40; s++) { a += (rnd() - .5) * .9; cx += Math.cos(a) * 1.5; cy += Math.sin(a) * 1.5; x.fillStyle = 'rgba(4,4,8,.7)'; x.fillRect(cx | 0, cy | 0, 1, 1); x.fillStyle = 'rgba(120,120,150,.12)'; x.fillRect((cx | 0) + 1, (cy | 0) + 1, 1, 1); if (rnd() < .04) { const b2 = a + (rnd() < .5 ? 1 : -1); let bx = cx, by = cy; for (let t = 0; t < 8; t++) { bx += Math.cos(b2) * 1.5; by += Math.sin(b2) * 1.5; x.fillStyle = 'rgba(4,4,8,.6)'; x.fillRect(bx | 0, by | 0, 1, 1); } } } }
  // poças com reflexo neon
  for (let k = 0; k < 26; k++) { const px = 40 + rnd() * (W - 80), py = 40 + rnd() * (H - 80); if (px > MID[0] - 20 && px < MID[1] + 20) continue; const rw = 8 + rnd() * 22, rh = 4 + rnd() * 9;
    for (let yy = -rh; yy <= rh; yy++) for (let xx = -rw; xx <= rw; xx++) { const e = (xx / rw) ** 2 + (yy / rh) ** 2 + (hash(xx, yy, k) - .5) * .25; if (e > 1) continue; x.fillStyle = e > .8 ? 'rgba(10,10,16,.6)' : 'rgba(6,7,14,.85)'; x.fillRect((px + xx) | 0, (py + yy) | 0, 1, 1); }
    const nc = px < W / 2 ? TEAM[0].neon : TEAM[1].neon; x.globalAlpha = .35; x.fillStyle = nc; for (let s = 0; s < rw * .6; s++) x.fillRect((px - rw * .4 + s * 1.4) | 0, (py - rh * .3 + Math.sin(s) * 1) | 0, 1, 1); x.fillStyle = '#ffe9a8'; x.fillRect((px + rw * .2) | 0, (py) | 0, 2, 1); x.globalAlpha = 1; }
  // cabos
  for (let k = 0; k < 22; k++) { const sx = rnd() * W, sy = rnd() < .5 ? 16 : H - 16, ex = sx + (rnd() - .5) * 400, ey = H / 2 + (rnd() - .5) * 500, mx = (sx + ex) / 2 + (rnd() - .5) * 200, my = (sy + ey) / 2;
    const neon = rnd() < .25; x.lineCap = 'round';
    x.strokeStyle = 'rgba(0,0,0,.5)'; x.lineWidth = 4; x.beginPath(); x.moveTo(sx + 2, sy + 2); x.quadraticCurveTo(mx + 2, my + 2, ex + 2, ey + 2); x.stroke();
    x.strokeStyle = neon ? '#0d2a33' : '#0c0c12'; x.lineWidth = 3; x.beginPath(); x.moveTo(sx, sy); x.quadraticCurveTo(mx, my, ex, ey); x.stroke();
    x.strokeStyle = neon ? (sx < W / 2 ? '#1f8fa3' : '#9a2a95') : '#30303e'; x.lineWidth = 1; x.beginPath(); x.moveTo(sx, sy - 1); x.quadraticCurveTo(mx, my - 1, ex, ey - 1); x.stroke(); }
  // detritos / parafusos
  for (let k = 0; k < 900; k++) { const px = rnd() * W | 0, py = rnd() * H | 0; x.fillStyle = rnd() < .5 ? 'rgba(160,150,130,.35)' : 'rgba(0,0,0,.45)'; x.fillRect(px, py, rnd() < .2 ? 2 : 1, 1); }
  // círculo central
  x.strokeStyle = 'rgba(255,255,255,.08)'; x.lineWidth = 2; x.beginPath(); x.arc(W / 2, H / 2, 40, 0, 7); x.stroke(); x.beginPath(); x.arc(W / 2, H / 2, 4, 0, 7); x.stroke();
  // plataformas das bandeiras
  for (const t of [0, 1]) { const z = ZONE[t], nc = TEAM[t].neon;
    for (let yy = -CAP_R - 6; yy <= CAP_R + 6; yy++) for (let xx = -CAP_R - 6; xx <= CAP_R + 6; xx++) { const r = Math.hypot(xx, yy); if (r > CAP_R + 5) continue; const px = z.x + xx, py = z.y + yy;
      let col = r > CAP_R + 2 ? '#0b0c12' : ((Math.abs((xx * .866 + yy * .5) % 10) < 1 || Math.abs((xx * .866 - yy * .5) % 10) < 1 || Math.abs(yy % 10) < 1) ? '#20243a' : '#13151f');
      if (r > CAP_R - 2 && r <= CAP_R) col = nc; else if (r > CAP_R - 4 && r <= CAP_R - 2) col = TEAM[t].neon2;
      if (Math.abs(r - 18) < .6) col = '#2b3150'; x.fillStyle = col; x.fillRect(px, py, 1, 1); }
    x.globalAlpha = .07; x.fillStyle = nc; x.font = 'bold 40px monospace'; x.textAlign = 'center'; x.fillText(t ? 'B' : 'A', z.x + (t ? -78 : 78), z.y + 14); x.globalAlpha = 1;
  }
  return c;
}

// ---------- CAMADA ESTÁTICA (piso + paredes + sólidos) ----------
const WH = 7;
export function bakeStatic(floor, map) {
  const [c, x] = mk(W, H); x.drawImage(floor, 0, 0);
  const g = map.grid, isW = (tx, ty) => tx >= 0 && ty >= 0 && tx < MW && ty < MH && g[ty * MW + tx] > 0;
  // sombras
  const [sc, sx] = mk(W, H); sx.fillStyle = '#000';
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) if (g[ty * MW + tx]) sx.fillRect(tx * 16 + 5, ty * 16 + 2, 16, 16);
  for (const o of map.objs) { const b = objBox(o); if (o.k === 'crate') sx.fillRect(b[0] + 5, b[1] + 2, b[2] - b[0], b[3] - b[1]); if (o.k === 'pillar') { sx.beginPath(); sx.ellipse(o.x + 5, o.y + 3, o.r, o.r * .9, 0, 0, 7); sx.fill(); } }
  x.globalAlpha = .42; x.drawImage(sc, 0, 0); x.globalAlpha = 1;
  for (const o of map.objs) if (o.k === 'pit') drawPit(x, o);
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) { const v = g[ty * MW + tx]; if (v) drawWallTile(x, tx, ty, v === 2 ? -1 : map.gt[ty * MW + tx], isW); }
  for (const o of [...map.objs].sort((a, b) => a.y - b.y)) { if (o.k === 'crate') drawCrate(x, o); else if (o.k === 'pillar') drawPillar(x, o); }
  return c;
}
export function drawWallTile(x, tx, ty, team, isW = () => false, alpha = 1) {
  const px = tx * 16, py = ty * 16, border = team === -1, s = hash(tx, ty, 4);
  const top = border ? '#24222c' : '#2c3041', topD = border ? '#1a1820' : '#22263a', front = border ? '#121016' : '#161824';
  x.globalAlpha = alpha;
  if (!isW(tx, ty + 1)) { // face frontal
    x.fillStyle = front; x.fillRect(px, py + 16 - WH, 16, WH);
    for (let k = 0; k < 4; k++) { x.fillStyle = hash(tx, k, 7) < .5 ? '#1e202e' : '#0f0f18'; x.fillRect(px + ((hash(tx, ty, k) * 16) | 0), py + 16 - WH + 1, 1, WH - 1); }
    if (s < .3) { x.fillStyle = '#4a2617'; x.fillRect(px + ((s * 50) | 0) % 14, py + 16 - WH + 2, 2, 4); }
    if (!border) { x.fillStyle = team === 1 ? '#7d1f78' : '#1a7088'; x.fillRect(px, py + 15, 16, 1); if ((tx + ty) % 3 === 0) { x.fillStyle = TEAM[team]?.neon || '#fff'; x.fillRect(px + 2, py + 15, 12, 1); } }
    else { x.fillStyle = '#ffb32b'; if ((tx % 4) === 0) x.fillRect(px + 7, py + 16 - WH + 2, 2, 2); }
  }
  // topo
  const ty0 = py - WH; x.fillStyle = top; x.fillRect(px, ty0, 16, 16);
  for (let k = 0; k < 10; k++) { x.fillStyle = hash(tx * 9 + k, ty, 5) < .5 ? topD : '#353a50'; x.fillRect(px + ((hash(tx, ty, k + 20) * 16) | 0), ty0 + ((hash(tx, ty, k + 40) * 16) | 0), 1, 1); }
  if (border) { if (((tx + ty) & 1) === 0) { x.fillStyle = '#2f2c38'; x.fillRect(px + 2, ty0 + 2, 12, 12); x.fillStyle = '#16141c'; x.fillRect(px + 3, ty0 + 3, 10, 10); x.fillStyle = '#3c3848'; x.fillRect(px + 4, ty0 + 4, 8, 1); } }
  else { x.fillStyle = '#3c4260'; x.fillRect(px + 2, ty0 + 2, 1, 1); x.fillRect(px + 13, ty0 + 2, 1, 1); x.fillRect(px + 2, ty0 + 13, 1, 1); x.fillRect(px + 13, ty0 + 13, 1, 1); }
  if (!isW(tx, ty - 1)) { x.fillStyle = border ? '#3a3646' : '#4b5272'; x.fillRect(px, ty0, 16, 1); }
  if (!isW(tx - 1, ty)) { x.fillStyle = border ? '#2e2b38' : '#3d4360'; x.fillRect(px, ty0, 1, 16); }
  if (!isW(tx + 1, ty)) { x.fillStyle = '#0d0e16'; x.fillRect(px + 15, ty0, 1, 16); }
  if (!border && !isW(tx, ty - 1)) { x.fillStyle = team === 1 ? '#ff3df0' : '#38f2ff'; x.globalAlpha = alpha * .55; x.fillRect(px + 1, ty0 + 1, 14, 1); x.globalAlpha = alpha; }
  x.globalAlpha = 1;
}
function drawCrate(x, o) {
  const b = objBox(o), w = b[2] - b[0], h = b[3] - b[1], hu = o.t === -1 ? 0 : (o.id % 3), H8 = 8;
  const pal = [['#7a3a1c', '#a8541f', '#4d230f'], ['#1b4d6e', '#2a6f9a', '#0f2d42'], ['#5c5f1f', '#7f8530', '#34361a']][hu];
  x.fillStyle = pal[2]; x.fillRect(b[0], b[3] - H8, w, H8);
  for (let i = 2; i < w; i += 3) { x.fillStyle = '#00000055'; x.fillRect(b[0] + i, b[3] - H8 + 1, 1, H8 - 1); }
  x.fillStyle = pal[0]; x.fillRect(b[0], b[1] - H8, w, h);
  for (let i = 1; i < (w > h ? w : h); i += 3) { x.fillStyle = pal[1]; if (w >= h) x.fillRect(b[0] + i, b[1] - H8 + 1, 1, h - 2); else x.fillRect(b[0] + 1, b[1] - H8 + i, w - 2, 1); }
  x.fillStyle = '#ffffff22'; x.fillRect(b[0], b[1] - H8, w, 1); x.fillStyle = '#00000066'; x.fillRect(b[0], b[3] - H8 - 1, w, 1);
  x.fillStyle = '#0006'; for (let k = 0; k < w * h / 30; k++) x.fillRect(b[0] + ((hash(o.id, k, 1) * w) | 0), b[1] - H8 + ((hash(o.id, k, 2) * h) | 0), 1, 1);
  if (o.t >= 0) { x.fillStyle = TEAM[o.t].neon; x.fillRect(b[0] + 2, b[1] - H8 + 2, 2, 2); }
}
function drawPillar(x, o) {
  const r = o.r, cx = o.x, cy = o.y;
  for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) { if (xx * xx + yy * yy > r * r) continue;
    x.fillStyle = xx > r * .4 ? '#191a24' : xx < -r * .5 ? '#3a3c4c' : '#2a2c3a'; x.fillRect(cx + xx, cy + yy - 2, 1, 1); }
  for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) { const d = xx * xx + yy * yy; if (d > r * r) continue; const n = (-xx - yy) / r * .5 + .5 + BAY[((yy + 64) & 3) * 4 + ((xx + 64) & 3)] * .4;
    x.fillStyle = d > (r - 1) * (r - 1) ? '#1b1c26' : n > .75 ? '#6c6f86' : n > .5 ? '#51546a' : n > .28 ? '#3e4054' : '#2d2f40'; x.fillRect(cx + xx, cy + yy - 8, 1, 1); }
  x.fillStyle = '#16161e'; x.fillRect(cx - 2, cy - 9, 1, 3); x.fillRect(cx - 1, cy - 6, 2, 1);
  x.fillStyle = o.t === 1 ? '#ff3df0' : o.t === 0 ? '#38f2ff' : '#ffb32b'; x.fillRect(cx - r + 2, cy - 2, 1, 1); x.fillRect(cx + r - 2, cy - 2, 1, 1);
}
function drawPit(x, o) {
  const b = objBox(o), w = b[2] - b[0], h = b[3] - b[1];
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) { const e = Math.min(xx, yy, w - 1 - xx, h - 1 - yy);
    let col = e < 2 ? ((((xx + yy + b[0] + b[1]) >> 2) & 1) ? '#d8b520' : '#151515') : e < 3 ? '#0d0b12' : yy < 9 ? (yy < 5 ? '#1d1a26' : '#120f18') : '#030205';
    if (e >= 3 && yy >= 9 && hash(xx, yy, o.id) < .02) col = '#1a1030'; x.fillStyle = col; x.fillRect(b[0] + xx, b[1] + yy, 1, 1); }
}

// ---------- BOLINHAS ----------
const ballCache = new Map();
const SHADES = { w: ['#4b5068', '#7d839d', '#b3b9cf', '#e5e8f2', '#ffffff'], b: ['#050509', '#0f0f19', '#1b1c2e', '#2d2f48', '#4b4e72'] };
export function ballSprite(team, ci, ang, eyes = 1) {
  const ai = ((Math.round(ang / (Math.PI * 2) * 32) % 32) + 32) % 32, key = team * 1000 + ci * 40 + ai + (eyes ? 0 : 500);
  let c = ballCache.get(key); if (c) return c;
  const S = R * 2 + 4, C = S / 2; let x; [c, x] = mk(S, S);
  const a = ai / 32 * Math.PI * 2, fx = Math.cos(a), fy = Math.sin(a);
  const L = norm([-.5, -.65, .8]), Hh = norm([L[0], L[1], L[2] + 1]), A = norm([-fx * .75, -fy * .75, .66]);
  const e1 = norm([fx * .74 - fy * .34, fy * .74 + fx * .34, .58]), e2 = norm([fx * .74 + fy * .34, fy * .74 - fx * .34, .58]);
  const sh = SHADES[team ? 'b' : 'w'], band = hx(COLORS[ci].c), rim = hx(TEAM[team].neon);
  for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
    const nx = (px + .5 - C) / (R + .5), ny = (py + .5 - C) / (R + .5), r2 = nx * nx + ny * ny;
    if (r2 > 1) { // contorno
      const r = Math.sqrt(r2); if (r < 1 + 1.4 / (R + .5)) { x.fillStyle = team ? '#000' : '#0b0b14'; x.fillRect(px, py, 1, 1); } continue; }
    const nz = Math.sqrt(1 - r2), n = [nx, ny, nz];
    const df = Math.max(0, dot(n, L)), sp = Math.pow(Math.max(0, dot(n, Hh)), 28), b = BAY[(py & 3) * 4 + (px & 3)];
    let lv = clamp(Math.floor(df * 4.2 + .5 + b * .9), 0, 4), col = hx(sh[lv]);
    const da = dot(n, A);
    if (da > .3 && da < .52) col = mix(band, [0, 0, 0], clamp(.55 - df * .7 + b * .2, 0, .7));
    if (da >= .52 && da < .56 && team) col = mix(band, [0, 0, 0], .6);
    if (eyes && (dot(n, e1) > .955 || dot(n, e2) > .955)) col = team ? [215, 250, 255] : [12, 12, 20];
    if (eyes && !team && (dot(n, e1) > .985 || dot(n, e2) > .985)) col = [90, 90, 120];
    if (sp > .55 && da < .3) col = mix(col, [255, 255, 255], team ? .55 : .9);
    const rl = dot(n, norm([.6, .7, .2])); if (team && rl > .78 && r2 > .55) col = mix(col, rim, .55);
    if (!team && rl > .82 && r2 > .6) col = mix(col, rim, .25);
    x.fillStyle = rgb(...col); x.fillRect(px, py, 1, 1);
  }
  ballCache.set(key, c); return c;
}
function norm(v) { const l = Math.hypot(...v); return v.map(a => a / l); }
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// ---------- BANDEIRA ----------
// bandeira grande e tremulando presa à bolinha que a carrega
export function carryFlag(x, p, px, py, t) {
  const vx = p.vx || 0, vy = p.vy || 0, spd = Math.min(1.4, Math.hypot(vx, vy) / 90);
  const side = Math.abs(vx) > 8 ? -Math.sign(vx) : -Math.sign(Math.cos(p.ang)) || -1; // tecido voa para trás do movimento
  const bx = Math.round(px - Math.cos(p.ang) * 5), by = Math.round(py - Math.sin(p.ang) * 3), ph = 26, top = by - ph, cw = 18, chh = 11, team = p.carry, em = TEAM[team].neon;
  x.globalAlpha = .35 + .15 * Math.sin(t * 6); x.drawImage(glow(em, 48), bx + side * 9 - 20, top - 14, 40, 40); x.globalAlpha = 1;
  x.fillStyle = '#05050a'; x.fillRect(bx - 1, top - 1, 3, ph + 2);
  x.fillStyle = '#9aa0bd'; x.fillRect(bx, top, 1, ph); x.fillStyle = '#fff'; x.fillRect(bx, top - 2, 1, 2); x.fillStyle = em; x.fillRect(bx - 1, top - 3, 3, 1);
  const cloth = team ? ['#0d0d14', '#1d1d2a', '#33334a'] : ['#b9bed2', '#e4e7f2', '#ffffff'];
  for (let i = 0; i < cw; i++) {
    const ph2 = t * (9 + spd * 6) - i * .55, amp = (i / cw) * (1.5 + spd * 2.6), w = Math.sin(ph2) * amp, cy = top + 1 + Math.round(w + (i / cw) * (2.5 - spd * 1.8));
    const sh = Math.cos(ph2) > .35 ? 2 : Math.cos(ph2) < -.35 ? 0 : 1, cx = bx + side * (1 + i), hh = chh - Math.round(i / cw * 2) - (i === cw - 1 ? 2 : 0);
    x.fillStyle = '#05050a'; x.fillRect(cx, cy - 1, 1, hh + 2);
    x.fillStyle = cloth[sh]; x.fillRect(cx, cy, 1, hh);
    if (i > 2 && i < cw - 3) { x.fillStyle = em; const m = cy + (hh >> 1); x.fillRect(cx, m - 1, 1, 2); if (i === 8 || i === 9) x.fillRect(cx, cy + 2, 1, hh - 4); }
    if (sh === 2 && i % 3 === 0) { x.fillStyle = '#ffffff55'; x.fillRect(cx, cy, 1, 1); }
  }
}
export function drawFlag(x, px, py, team, t, small = 0, alpha = 1) {
  px = Math.round(px); py = Math.round(py);
  const ph = small ? 12 : 18, cw = small ? 8 : 12, chh = small ? 6 : 8;
  x.globalAlpha = alpha;
  if (!small) { x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(px - 3, py + 1, 8, 2); x.fillStyle = '#2a2c3a'; x.fillRect(px - 2, py - 1, 5, 2); }
  x.fillStyle = '#8b8fa8'; x.fillRect(px, py - ph, 1, ph); x.fillStyle = '#d0d4e8'; x.fillRect(px, py - ph, 1, 2);
  const cloth = team ? ['#121218', '#1d1d28', '#2a2a3a'] : ['#cfd3e2', '#eef0f7', '#ffffff'], em = TEAM[team].neon;
  for (let i = 0; i < cw; i++) { const w = Math.sin(t * 7 - i * .7) * (i / cw) * 1.6, top = py - ph + 1 + Math.round(w);
    const sh = Math.cos(t * 7 - i * .7) > .3 ? 2 : Math.cos(t * 7 - i * .7) < -.3 ? 0 : 1;
    x.fillStyle = cloth[sh]; x.fillRect(px + 1 + i, top, 1, chh);
    if (i > 2 && i < cw - 2) { x.fillStyle = em; x.fillRect(px + 1 + i, top + (chh >> 1) - 1, 1, 2); if (i === (cw >> 1)) { x.fillRect(px + 1 + i, top + 1, 1, chh - 2); } }
    x.fillStyle = '#00000066'; x.fillRect(px + 1 + i, top + chh, 1, 1); }
  x.globalAlpha = 1;
}

// ---------- RENDERIZADOR ----------
export class Renderer {
  constructor(canvas) {
    this.c = canvas; this.x = canvas.getContext('2d');
    this.parts = []; this.trails = new Map(); this.shake = 0; this.cam = { x: 0, y: 0 }; this.zoom = 3;
    this.floor = buildFloor(Math.floor(Math.random() * 1e6)); this.static = null; this.lw = 0; this.lh = 0;
    this.amb = Array.from({ length: 70 }, () => ({ x: Math.random() * 2000, y: Math.random() * 1200, z: Math.random(), k: Math.random() < .35 ? 'rain' : 'dust' }));
    [this.noiseC] = mk(128, 128); const nx = this.noiseC.getContext('2d'); const id = nx.createImageData(128, 128); for (let i = 0; i < id.data.length; i += 4) { const v = Math.random() * 60; id.data[i] = v * .6; id.data[i + 1] = v * .5; id.data[i + 2] = v; id.data[i + 3] = 255; } nx.putImageData(id, 0, 0);
  }
  newFloor() { this.floor = buildFloor(Math.floor(Math.random() * 1e6)); }
  bake(map) { this.static = bakeStatic(this.floor, map); }
  resize(mode) {
    const dpr = 1, sw = innerWidth, sh = innerHeight;
    this.c.width = sw * dpr; this.c.height = sh * dpr; this.x.imageSmoothingEnabled = false;
    if (mode === 'build') { this.zoom = Math.min((sw - 250) / 760, (sh - 60) / 800); }
    else this.zoom = Math.max(2, Math.round(sh / 330));
    this.lw = Math.ceil((mode === 'build' ? sw - 250 : sw) / this.zoom) + 2; this.lh = Math.ceil(sh / this.zoom) + 2;
    [this.lc, this.lx] = mk(this.lw, this.lh); [this.lightC, this.lightX] = mk(this.lw, this.lh);
  }
  fx(e) {
    const P = this.parts, n = (k, f) => { for (let i = 0; i < k; i++) P.push(f(i)); };
    const c = e.c || '#fff';
    switch (e.f) {
      case 'hit': n(8, () => ({ x: e.x, y: e.y, vx: (Math.random() - .5) * 160, vy: (Math.random() - .5) * 160, l: .25, m: .25, c, s: 1, add: 1 })); break;
      case 'boom': n(18, () => ({ x: e.x, y: e.y, vx: (Math.random() - .5) * 260, vy: (Math.random() - .5) * 260, l: .45, m: .45, c: Math.random() < .5 ? c : '#ff9b3d', s: Math.random() < .3 ? 2 : 1, add: 1 })); P.push({ x: e.x, y: e.y, ring: 1, l: .3, m: .3, c: '#fff', r: 16 }); break;
      case 'spark': n(6, () => ({ x: e.x, y: e.y, vx: (Math.random() - .5) * 120, vy: (Math.random() - .5) * 120, l: .2, m: .2, c, s: 1, add: 1 })); break;
      case 'dust': n(10, () => ({ x: e.x + (Math.random() - .5) * 8, y: e.y + 4 + (Math.random() - .5) * 4, vx: -Math.cos(e.a) * 40 + (Math.random() - .5) * 40, vy: -Math.sin(e.a) * 40 + (Math.random() - .5) * 30, l: .5, m: .5, c: Math.random() < .5 ? '#8a7656' : '#b49e74', s: 2, drag: 3 })); break;
      case 'ring': P.push({ x: e.x, y: e.y, ring: 1, l: .35, m: .35, c, r: 22 }); break;
      case 'zap': P.push({ x: e.x, y: e.y, ring: 1, l: .4, m: .4, c, r: 36 }); n(26, () => ({ x: e.x, y: e.y, vx: (Math.random() - .5) * 300, vy: (Math.random() - .5) * 300, l: .5, m: .5, c: Math.random() < .5 ? c : '#fff', s: 1, add: 1, drag: 4 })); break;
      case 'warp': n(16, i => { const a = i / 16 * 6.28; return { x: e.x + Math.cos(a) * 12, y: e.y + Math.sin(a) * 12, vx: -Math.cos(a) * 50, vy: -Math.sin(a) * 50, l: .35, m: .35, c, s: 1, add: 1 }; }); break;
      case 'pulse': P.push({ x: e.x, y: e.y, ring: 1, l: .7, m: .7, c, r: 150, thick: 2 }); break;
      case 'spawn': P.push({ x: e.x, y: e.y, ring: 1, l: .4, m: .4, c, r: 18 }); n(12, () => ({ x: e.x + (Math.random() - .5) * 14, y: e.y + 6, vx: 0, vy: -40 - Math.random() * 40, l: .6, m: .6, c, s: 1, add: 1 })); break;
      case 'firework': for (let k = 0; k < 3; k++) { const ox = e.x + (Math.random() - .5) * 60, oy = e.y - 20 - Math.random() * 30; n(30, () => { const a = Math.random() * 6.28, v = 40 + Math.random() * 120; return { x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1.2, m: 1.2, c: [c, '#fff', '#ffd23f'][Math.random() * 3 | 0], s: 1, add: 1, g: 60, drag: 1.5 }; }); } P.push({ x: e.x, y: e.y, ring: 1, l: .6, m: .6, c, r: 60, thick: 3 }); break;
      case 'place': n(6, () => ({ x: e.x + (Math.random() - .5) * 12, y: e.y + (Math.random() - .5) * 12, vx: (Math.random() - .5) * 30, vy: -20, l: .4, m: .4, c: '#9a8a70', s: 1, drag: 3 })); break;
    }
    if (P.length > 900) P.splice(0, P.length - 900);
  }
  // V = { map, players, flags, time, team (visão), focus:{x,y}, mode, editor }
  frame(V, dt) {
    const x = this.lx, lw = this.lw, lh = this.lh, t = V.time;
    // câmera
    let cx, cy;
    if (V.mode === 'build') { const tm = V.team; cx = (tm ? W - 760 : 0) + 380 - lw / 2; cy = H / 2 - lh / 2; }
    else { const f = V.focus || { x: W / 2, y: H / 2 }; cx = f.x - lw / 2; cy = f.y - lh / 2; if (V.aim) { cx += V.aim.x * .18; cy += V.aim.y * .18; } cx = clamp(cx, -40, W - lw + 40); cy = clamp(cy, -40, H - lh + 40); }
    this.cam.x += (cx - this.cam.x) * (V.mode === 'build' || V.snap ? 1 : Math.min(1, dt * 9)); this.cam.y += (cy - this.cam.y) * (V.mode === 'build' || V.snap ? 1 : Math.min(1, dt * 9));
    this.shake = Math.max(0, this.shake - dt * 25);
    const ox = Math.round(this.cam.x + (Math.random() - .5) * this.shake), oy = Math.round(this.cam.y + (Math.random() - .5) * this.shake);
    this.ox = ox; this.oy = oy;
    x.fillStyle = '#05050a'; x.fillRect(0, 0, lw, lh);
    x.save(); x.translate(-ox, -oy);
    if (this.static) x.drawImage(this.static, 0, 0);
    const objs = V.map.objs, me = V.team;
    // chão dinâmico
    for (const o of objs) {
      const b = objBox(o);
      if (o.k === 'slime') this.slime(x, o, b, t);
      else if (o.k === 'booster') this.booster(x, o, b, t);
      else if (o.k === 'pit') { x.globalAlpha = .25 + Math.sin(t * 2 + o.id) * .1; x.drawImage(glow('#7a2bff', 32), b[0] + 2, b[1] + 8, b[2] - b[0] - 4, b[3] - b[1] - 10); x.globalAlpha = 1; }
      else if (o.k === 'mine') this.mine(x, o, t, me, V.mode);
      else if (o.k === 'portal') this.portal(x, o, t);
    }
    // ordenados por y
    const list = [];
    for (const o of objs) if (o.k === 'barrier' || o.k === 'holo' || o.k === 'bumper') list.push({ y: o.y + (o.h || 0) / 2, o });
    for (const f of V.flags || []) if (f.st !== 1) list.push({ y: f.y, f });
    for (const p of V.players || []) list.push({ y: p.y, p });
    list.sort((a, b) => a.y - b.y);
    for (const it of list) {
      if (it.p) this.ball(x, it.p, t, V, dt);
      else if (it.f) { const f = it.f; if (f.st === 0) { x.globalAlpha = .6 + Math.sin(t * 3) * .2; x.drawImage(glow(TEAM[f.t].neon, 48), f.x - 24, f.y - 30); x.globalAlpha = 1; } drawFlag(x, f.x, f.y, f.t, t + f.t); if (f.st === 2) { x.globalAlpha = .5 + Math.sin(t * 8) * .4; x.strokeStyle = '#fff'; x.strokeRect(Math.round(f.x) - 5.5, Math.round(f.y) + 1.5, 12, 3); x.globalAlpha = 1; } }
      else { const o = it.o; if (o.k === 'barrier') this.barrier(x, o, t); else if (o.k === 'holo') this.holo(x, o, t, me, V.mode); else this.bumper(x, o, t); }
    }
    // partículas
    const P = this.parts;
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; p.l -= dt; if (p.l <= 0) { P.splice(i, 1); continue; }
      const k = p.l / p.m;
      if (p.ring) { x.globalAlpha = k; x.strokeStyle = p.c; x.lineWidth = p.thick || 1; x.beginPath(); x.arc(p.x, p.y, p.r * (1 - k * k) + 2, 0, 7); x.stroke(); x.lineWidth = 1; continue; }
      if (p.drag) { const dd = Math.exp(-p.drag * dt); p.vx *= dd; p.vy *= dd; }
      p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      x.globalAlpha = Math.min(1, k * 1.5); if (p.add) x.globalCompositeOperation = 'lighter';
      x.fillStyle = p.c; x.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s); x.globalCompositeOperation = 'source-over';
    }
    x.globalAlpha = 1;
    if (V.mode === 'build' && V.editor) V.editor.drawWorld(x, t);
    x.restore();
    // ----- luz
    const L = this.lightX; L.globalCompositeOperation = 'source-over'; L.fillStyle = V.mode === 'build' ? 'rgba(8,6,22,.35)' : 'rgba(7,5,20,.52)'; L.clearRect(0, 0, lw, lh); L.fillRect(0, 0, lw, lh);
    L.globalCompositeOperation = 'destination-out';
    const lights = [], add = (lx, ly, r, c, a = 1) => { if (lx > ox - r && lx < ox + lw + r && ly > oy - r && ly < oy + lh + r) lights.push([lx - ox, ly - oy, r, c, a]); };
    for (const z of ZONE) add(z.x, z.y, 110, null);
    for (const p of V.players || []) if (!p.resp) add(p.x, p.y, 70, null);
    for (const f of V.flags || []) add(f.x, f.y - 8, 60, TEAM[f.t].neon, .6);
    for (const o of objs) { if (o.k === 'portal') add(o.x, o.y, 50, '#a04bff', .7); else if (o.k === 'bumper') add(o.x, o.y, 34, '#ffd23f', .4); else if (o.k === 'barrier') add(o.x, o.y, 40, TEAM[o.t].neon, .4); else if (o.k === 'booster') add(o.x, o.y, 34, TEAM[o.t].neon, .25); else if (o.k === 'slime') add(o.x, o.y, 40, '#57ff3a', .2); }
    for (let i = 0; i < 12; i++) { add(80 + i * 102, 10, 70, i % 2 ? '#ffb32b' : '#ff5a3a', .25); add(80 + i * 102, H - 10, 70, i % 2 ? '#ff5a3a' : '#ffb32b', .25); }
    add(W / 2, H / 2, 90, '#6a5aff', .25);
    for (const [lx, ly, r] of lights) L.drawImage(lightSpr, lx - r, ly - r, r * 2, r * 2);
    L.globalCompositeOperation = 'source-over';
    this.lx.drawImage(this.lightC, 0, 0);
    x.globalCompositeOperation = 'lighter';
    for (const [lx, ly, r, c, a] of lights) if (c) { x.globalAlpha = a * .35; x.drawImage(glow(c, 64), lx - r * .7, ly - r * .7, r * 1.4, r * 1.4); }
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    // clima: poeira e chuva ácida
    for (const a of this.amb) {
      if (a.k === 'rain') { a.x += (-40 - a.z * 60) * dt; a.y += (220 + a.z * 160) * dt; } else { a.x += (14 + a.z * 22) * dt; a.y += Math.sin(t + a.z * 9) * 6 * dt; }
      const sx = ((a.x - ox * (.6 + a.z * .4)) % lw + lw) % lw, sy = ((a.y - oy * (.6 + a.z * .4)) % lh + lh) % lh;
      if (a.k === 'rain') { x.fillStyle = `rgba(150,200,255,${.08 + a.z * .12})`; x.fillRect(sx | 0, sy | 0, 1, 3 + (a.z * 3 | 0)); }
      else { x.fillStyle = `rgba(210,180,130,${.15 + a.z * .25})`; x.fillRect(sx | 0, sy | 0, 1, 1); }
    }
    // névoa de construção sobre o lado inimigo
    if (V.mode === 'build') {
      const ex = (me ? 0 : MID[1]) - ox, ew = MID[0];
      x.save(); x.beginPath(); x.rect(ex, -oy, ew, H); x.clip();
      x.globalAlpha = .93; for (let yy = -oy - 128; yy < lh + 128; yy += 128) for (let xx = ex - 128; xx < ex + ew + 128; xx += 128) x.drawImage(this.noiseC, (xx + (Math.random() * 128 | 0)) | 0, (yy + (Math.random() * 128 | 0)) | 0);
      x.globalAlpha = .9; x.fillStyle = '#07060f'; x.fillRect(ex, -oy, ew, H); x.globalAlpha = 1;
      for (let yy = 0; yy < lh; yy += 3) { x.fillStyle = `rgba(255,255,255,${.015 + Math.random() * .02})`; x.fillRect(ex, yy, ew, 1); }
      x.restore();
    }
    // composição final
    const X = this.x, z = this.zoom; X.imageSmoothingEnabled = false;
    X.fillStyle = '#05050a'; X.fillRect(0, 0, this.c.width, this.c.height);
    const offX = V.mode === 'build' ? 250 : 0;
    X.drawImage(this.lc, offX, 0, lw * z, lh * z);
    this.screenOff = offX;
  }
  // world → tela (px)
  toScreen(wx, wy) { return [(wx - this.ox) * this.zoom + (this.screenOff || 0), (wy - this.oy) * this.zoom]; }
  toWorld(sx, sy) { return [(sx - (this.screenOff || 0)) / this.zoom + this.ox, sy / this.zoom + this.oy]; }

  ball(x, p, t, V, dt) {
    if (p.resp) return;
    const tr = this.trails.get(p.id) || []; this.trails.set(p.id, tr);
    if (p.dt) tr.push({ x: p.x, y: p.y, l: .18 }); for (let i = tr.length - 1; i >= 0; i--) { tr[i].l -= dt; if (tr[i].l <= 0) tr.splice(i, 1); }
    const spr = ballSprite(p.team, p.ci, p.ang);
    for (const a of tr) { x.globalAlpha = a.l * 2.5; x.drawImage(spr, Math.round(a.x) - 9, Math.round(a.y) - 9); } x.globalAlpha = 1;
    let sc = 1; if (p.fall) sc = Math.max(.05, p.fall / .7);
    const px = Math.round(p.x), py = Math.round(p.y);
    if (!p.fall) { x.fillStyle = 'rgba(0,0,0,.38)'; x.beginPath(); x.ellipse(px + 2, py + 5, 7, 3, 0, 0, 7); x.fill(); }
    // aura do time
    if (!p.fall) { x.globalAlpha = .18; x.drawImage(glow(COLORS[p.ci].c, 32), px - 12, py - 12, 24, 24); x.globalAlpha = 1; }
    // bandeira nas costas
    if (p.carry >= 0) carryFlag(x, p, px, py, t);
    // fitas da faixa (balançam)
    if (!p.fall) { const bx = px - Math.cos(p.ang) * 6, by = py - 2 - Math.sin(p.ang) * 6, sp = Math.hypot(p.vx || 0, p.vy || 0) / 118; x.fillStyle = COLORS[p.ci].c;
      for (const s of [-1, 1]) for (let k = 1; k <= 4; k++) { const w = Math.sin(t * 14 + k + s) * (1 + sp); x.fillRect(Math.round(bx - Math.cos(p.ang + s * .35) * k * (1.2 + sp * .5) - Math.sin(p.ang) * w * .5), Math.round(by - Math.sin(p.ang + s * .35) * k * (1.2 + sp * .5) + Math.cos(p.ang) * w * .5), 1, 1); } }
    if (sc < 1) { x.save(); x.translate(px, py); x.rotate((1 - sc) * 6); x.scale(sc, sc); x.globalAlpha = sc; x.drawImage(spr, -9, -9); x.restore(); x.globalAlpha = 1; }
    else x.drawImage(spr, px - 9, py - 9);
    // sabre de luz (adaga) / carga / corte
    if (!p.fall && p.st <= 0) this.saber(x, p, px, py, t, COLORS[p.ci].c);
    if (p.sh) { x.globalAlpha = .5 + Math.sin(t * 40) * .2; x.strokeStyle = TEAM[p.team].neon; x.beginPath(); x.arc(px + .5, py + .5, R + 4, 0, 7); x.stroke(); x.globalAlpha = .15; x.fillStyle = TEAM[p.team].neon; x.fill(); x.globalAlpha = 1; }
    if (p.st) for (let k = 0; k < 3; k++) { const a = t * 8 + k * 2.1; x.fillStyle = k ? '#ffd23f' : '#fff'; x.fillRect(Math.round(px + Math.cos(a) * 7), Math.round(py - 10 + Math.sin(a) * 2), 1, 1); }
    if (V.me === p.id && !p.fall) { x.fillStyle = COLORS[p.ci].c; x.fillRect(px - 1, py - 15 + Math.round(Math.sin(t * 5)), 3, 1); x.fillRect(px, py - 14 + Math.round(Math.sin(t * 5)), 1, 1); }
  }
  saber(x, p, px, py, t, col) {
    const SW = 1.35, ease = u => 1 - (1 - u) ** 3;
    let a, len, bright = .55, trail = null;
    if (p.ch >= 0) { const k = Math.min(1, p.ch / .5); a = p.ang - SW * (.4 + .6 * k); len = 8 + k * 4; bright = .7 + k * .3;
      if (k >= 1) { bright = 1 + Math.sin(t * 40) * .25; if (Math.random() < .5) this.parts.push({ x: px + Math.cos(a) * (R + 4 + Math.random() * len), y: py + Math.sin(a) * (R + 4 + Math.random() * len), vx: (Math.random() - .5) * 30, vy: -20 - Math.random() * 20, l: .2, m: .2, c: Math.random() < .5 ? col : '#fff', s: 1, add: 1 }); } }
    else if (p.pt < .18) { const u = ease(Math.min(1, p.pt / .12)), a0 = p.ang - SW, a1 = p.ang + SW; a = a0 + (a1 - a0) * u; len = 12 + p.pc * 5; bright = 1.2; trail = [a0, a, Math.max(0, 1 - p.pt / .18)]; }
    else { a = p.ang + .95 + Math.sin(t * 3 + p.id) * .06; len = 7; }
    const ca = Math.cos(a), sa = Math.sin(a), hx = px + ca * (R - 1), hy = py + sa * (R - 1);
    if (trail) { const [t0, t1, f] = trail; x.globalCompositeOperation = 'lighter';
      for (let b = t0; b <= t1; b += .035) { const w = (b - t0) / Math.max(.01, t1 - t0); x.globalAlpha = f * w * .4; x.fillStyle = col;
        for (let r = R + 3 + (1 - w) * len * .4; r < R + 1 + len; r += 1) x.fillRect(Math.round(px + Math.cos(b) * r), Math.round(py + Math.sin(b) * r), 1, 1);
        x.globalAlpha = f * w * .8; x.fillStyle = '#fff'; x.fillRect(Math.round(px + Math.cos(b) * (R + len - 1)), Math.round(py + Math.sin(b) * (R + len - 1)), 1, 1); }
      x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; }
    // empunhadura
    x.fillStyle = '#05050a'; x.fillRect(Math.round(hx) - 1, Math.round(hy) - 1, 3, 3); x.fillStyle = '#8b90a8'; x.fillRect(Math.round(hx), Math.round(hy), 1, 1);
    x.fillStyle = '#5a5f78'; x.fillRect(Math.round(hx + ca * 1.5), Math.round(hy + sa * 1.5), 1, 1);
    // lâmina
    x.globalCompositeOperation = 'lighter'; x.globalAlpha = Math.min(1, .25 * bright); x.drawImage(glow(col, 32), Math.round(hx + ca * (len / 2 + 2)) - 8, Math.round(hy + sa * (len / 2 + 2)) - 8, 16, 16);
    x.globalAlpha = Math.min(1, .55 * bright); x.fillStyle = col;
    for (let k = 2; k <= len + 2; k++) { const bx = Math.round(hx + ca * k), by = Math.round(hy + sa * k); x.fillRect(bx - 1, by, 3, 1); x.fillRect(bx, by - 1, 1, 3); }
    x.globalAlpha = Math.min(1, bright); x.fillStyle = '#fff';
    for (let k = 2; k <= len + 1; k++) x.fillRect(Math.round(hx + ca * k), Math.round(hy + sa * k), 1, 1);
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  }
  slime(x, o, b, t) {
    const w = b[2] - b[0], h = b[3] - b[1];
    x.fillStyle = '#0c2a10'; x.fillRect(b[0] + 1, b[1] + 1, w - 2, h - 2); x.fillStyle = '#1a5a1c'; x.fillRect(b[0] + 2, b[1] + 2, w - 4, h - 4);
    x.fillStyle = '#2f9a2a'; for (let k = 0; k < w * h / 40; k++) { const px = b[0] + 3 + ((hash(o.id, k, 1) * (w - 6)) | 0), py = b[1] + 3 + ((hash(o.id, k, 2) * (h - 6)) | 0); x.fillRect(px, py, 2, 1); }
    for (let k = 0; k < Math.max(2, w * h / 300); k++) { const ph = (t * .7 + hash(o.id, k, 3)) % 1, px = b[0] + 4 + ((hash(o.id, k, 4) * (w - 8)) | 0), py = b[1] + 4 + ((hash(o.id, k, 5) * (h - 8)) | 0);
      x.fillStyle = ph < .7 ? '#6dff4a' : '#b8ff9a'; const s = ph < .7 ? (ph * 3 | 0) + 1 : 1; x.fillRect(px, py, s, s); }
    x.fillStyle = TEAM[o.t]?.neon || '#6f6'; x.globalAlpha = .5; x.fillRect(b[0] + 1, b[1] + 1, w - 2, 1); x.globalAlpha = 1;
  }
  booster(x, o, b, t) {
    const w = b[2] - b[0], h = b[3] - b[1], d = o.dir || 0, nc = TEAM[o.t]?.neon || '#ffb32b';
    x.fillStyle = '#101119'; x.fillRect(b[0], b[1], w, h); x.fillStyle = '#272a3a'; x.fillRect(b[0], b[1], w, 1); x.fillRect(b[0], b[3] - 1, w, 1); x.fillRect(b[0], b[1], 1, h); x.fillRect(b[2] - 1, b[1], 1, h);
    const horiz = d % 2 === 0, len = horiz ? w : h, cross = horiz ? h : w, sgn = d < 2 ? 1 : -1;
    x.save(); x.beginPath(); x.rect(b[0] + 1, b[1] + 1, w - 2, h - 2); x.clip();
    for (let s = -12; s < len + 12; s += 10) { const p = s + (t * 50) % 10;
      x.fillStyle = nc; x.globalAlpha = .35 + .5 * Math.max(0, Math.sin(p / len * Math.PI));
      for (let c = 2; c < cross - 2; c++) { const tip = Math.abs(c - cross / 2);
        const qq = sgn > 0 ? p - tip * .9 : len - p + tip * .9; if (horiz) x.fillRect(b[0] + Math.round(qq), b[1] + c, 2, 1); else x.fillRect(b[0] + c, b[1] + Math.round(qq), 1, 2); } }
    x.restore(); x.globalAlpha = 1;
  }
  mine(x, o, t, me, mode) {
    const own = o.t === me, known = o.known && o.known[me];
    if (!own && !known && mode !== 'build') return;
    const armed = !(o.arm > 0), blink = Math.sin(t * 6 + o.id) > .2;
    x.fillStyle = '#05050a'; x.fillRect(o.x - 4, o.y - 3, 9, 7); x.fillStyle = '#2b2e3e'; x.fillRect(o.x - 3, o.y - 3, 7, 6); x.fillStyle = '#41455c'; x.fillRect(o.x - 3, o.y - 3, 7, 1);
    x.fillStyle = armed ? (blink ? TEAM[o.t].neon : '#333') : '#222'; x.fillRect(o.x, o.y - 1, 1, 2);
    if (!own) { x.globalAlpha = .5 + Math.sin(t * 8) * .3; x.strokeStyle = '#ff3b4e'; x.beginPath(); x.arc(o.x + .5, o.y + .5, 12, 0, 7); x.stroke(); x.globalAlpha = 1; }
    else if (armed && blink) { x.globalCompositeOperation = 'lighter'; x.globalAlpha = .4; x.drawImage(glow(TEAM[o.t].neon, 16), o.x - 6, o.y - 7, 13, 13); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; }
  }
  portal(x, o, t) {
    const hue = o.main ? '#b46bff' : '#6be0ff';
    x.fillStyle = '#05040a'; x.beginPath(); x.ellipse(o.x, o.y, 8, 6, 0, 0, 7); x.fill();
    for (let k = 0; k < 14; k++) { const a = t * (o.main ? 3 : -3) + k / 14 * 6.28, r = 7 + Math.sin(t * 4 + k) * 1.2; x.fillStyle = k % 3 ? hue : '#fff'; x.fillRect(Math.round(o.x + Math.cos(a) * r), Math.round(o.y + Math.sin(a) * r * .75), 1, 1); }
    x.globalCompositeOperation = 'lighter'; x.globalAlpha = .5 + Math.sin(t * 5) * .2; x.drawImage(glow(hue, 32), o.x - 12, o.y - 12, 24, 24); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  }
  barrier(x, o, t) {
    const b = objBox(o), w = b[2] - b[0], h = b[3] - b[1], nc = TEAM[o.t].neon;
    x.globalAlpha = .28; x.fillStyle = nc; x.fillRect(b[0], b[1] - 6, w, h + 6);
    x.globalAlpha = .9; for (let i = 0; i < (w > h ? w : h); i++) { const v = Math.sin(i * .7 + t * 12) > .6; if (!v) continue; x.fillStyle = '#fff'; if (w > h) x.fillRect(b[0] + i, b[1] - 6 + ((i * 7 + (t * 20 | 0)) % (h + 6)), 1, 1); else x.fillRect(b[0] + ((i * 5 + (t * 20 | 0)) % w), b[1] - 6 + i, 1, 1); }
    x.globalAlpha = .8; x.fillStyle = nc; x.fillRect(b[0], b[1] - 6, w, 1); x.fillRect(b[0], b[3] - 1, w, 1);
    x.globalAlpha = 1; x.fillStyle = '#3a3d52';
    if (w > h) { x.fillRect(b[0] - 1, b[1] - 7, 3, h + 8); x.fillRect(b[2] - 2, b[1] - 7, 3, h + 8); } else { x.fillRect(b[0] - 1, b[1] - 8, w + 2, 3); x.fillRect(b[0] - 1, b[3] - 2, w + 2, 3); }
  }
  holo(x, o, t, me, mode) {
    const b = objBox(o), w = b[2] - b[0], h = b[3] - b[1];
    const fake = o.t !== me && !(o.known && o.known[me]) && mode !== 'build';
    if (fake) { // parece parede
      for (let yy = b[1]; yy < b[3]; yy += 16) for (let xx = b[0]; xx < b[2]; xx += 16) drawWallTile(x, xx / 16, yy / 16, o.t, (tx, ty) => tx * 16 >= b[0] && tx * 16 < b[2] && ty * 16 >= b[1] && ty * 16 < b[3]);
      if (Math.sin(t * 1.3 + o.id) > .995) { x.fillStyle = 'rgba(140,220,255,.25)'; x.fillRect(b[0], b[1] - 7 + ((t * 40) % h | 0), w, 1); }
      return;
    }
    const c = o.t === me ? '#7ad8ff' : '#ff6a7a';
    x.globalAlpha = .18 + Math.sin(t * 9) * .05; x.fillStyle = c; x.fillRect(b[0], b[1] - 7, w, h + 7);
    x.globalAlpha = .7; x.strokeStyle = c; x.strokeRect(b[0] + .5, b[1] - 6.5, w - 1, h + 6);
    for (let yy = b[1] - 7; yy < b[3]; yy += 2) { x.globalAlpha = .12 + ((yy + (t * 30 | 0)) % 6 === 0 ? .25 : 0); x.fillRect(b[0], yy, w, 1); }
    x.globalAlpha = 1;
  }
  bumper(x, o, t) {
    const hit = o.hit && t - o.hit < .25 ? 1 - (t - o.hit) / .25 : 0, r = o.r + hit * 2;
    x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(o.x + 2, o.y + 3, r, r * .8, 0, 0, 7); x.fill();
    x.fillStyle = '#1c1d28'; x.beginPath(); x.arc(o.x, o.y - 2, r, 0, 7); x.fill();
    x.fillStyle = '#3a3c50'; x.beginPath(); x.arc(o.x, o.y - 3, r - 1, 0, 7); x.fill();
    const core = hit ? '#ffffff' : (Math.sin(t * 4 + o.id) > 0 ? '#ffd23f' : '#ffb32b');
    x.fillStyle = core; x.beginPath(); x.arc(o.x, o.y - 3, r * .55, 0, 7); x.fill();
    x.fillStyle = '#fff8'; x.fillRect(Math.round(o.x - r * .3), Math.round(o.y - 3 - r * .3), 2, 1);
    for (let k = 0; k < 8; k++) { const a = k / 8 * 6.28 + t; x.fillStyle = k % 2 ? '#ff3df0' : '#38f2ff'; x.fillRect(Math.round(o.x + Math.cos(a) * (r - 1)), Math.round(o.y - 3 + Math.sin(a) * (r - 1)), 1, 1); }
  }
}

// ---------- MINIMAPA ----------
export function drawMinimap(ctx, V, w) {
  const s = w / W, h = H * s; ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(5,5,12,.85)'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(56,242,255,.06)'; ctx.fillRect(0, 0, w / 2, h); ctx.fillStyle = 'rgba(255,61,240,.06)'; ctx.fillRect(w / 2, 0, w / 2, h);
  const g = V.map.grid;
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) { const v = g[ty * MW + tx]; if (!v) continue; ctx.fillStyle = v === 2 ? '#2a2834' : V.map.gt[ty * MW + tx] ? '#7a2a75' : '#1f6a7c'; ctx.fillRect(tx * 16 * s, ty * 16 * s, 16 * s + .5, 16 * s + .5); }
  for (const o of V.map.objs) { if (o.k === 'mine' || (o.k === 'holo' && o.t !== V.team && !(o.known && o.known[V.team]))) continue; const b = objBox(o);
    ctx.fillStyle = { crate: '#8a4a22', pillar: '#555', bumper: '#ffd23f', pit: '#000', slime: '#2f9a2a', booster: '#333', portal: '#b46bff', barrier: TEAM[o.t]?.neon, holo: '#7ad8ff' }[o.k] || '#444';
    ctx.fillRect(b[0] * s, b[1] * s, Math.max(1.5, (b[2] - b[0]) * s), Math.max(1.5, (b[3] - b[1]) * s)); }
  for (const z of ZONE) { ctx.strokeStyle = '#fff4'; ctx.beginPath(); ctx.arc(z.x * s, z.y * s, CAP_R * s, 0, 7); ctx.stroke(); }
  for (const f of V.flags || []) { ctx.fillStyle = TEAM[f.t].neon; ctx.fillRect(f.x * s - 2, f.y * s - 5, 1, 6); ctx.fillRect(f.x * s - 1, f.y * s - 5, 4, 3); }
  for (const p of V.players || []) { if (p.resp) continue; ctx.fillStyle = p.team ? '#111' : '#fff'; ctx.beginPath(); ctx.arc(p.x * s, p.y * s, p.id === V.me ? 3.5 : 2.6, 0, 7); ctx.fill(); ctx.strokeStyle = COLORS[p.ci].c; ctx.lineWidth = 1.5; ctx.stroke(); }
}

// ícones da paleta (usa os mesmos desenhos do jogo)
export function drawIcon(cv, k, team, t, rend) {
  const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, cv.width, cv.height);
  x.save(); x.scale(cv.width / 32, cv.height / 32);
  x.fillStyle = '#0d0e16'; x.fillRect(0, 0, 32, 32);
  const o = { id: 99, k, t: team, x: 16, y: 18 };
  if (k === 'wall') { drawWallTile(x, 0.5, 1, team, (a, b) => b === 1 && a >= 0 && a <= 1); drawWallTile(x, 1.5, 1, team, (a, b) => b === 1); }
  else if (k === 'crate') { o.w = 24; o.h = 12; drawCrate(x, o); }
  else if (k === 'pillar') { o.r = 9; drawPillar(x, o); }
  else if (k === 'pit') { o.w = 24; o.h = 22; o.y = 16; drawPit(x, o); }
  else if (k === 'barrier') { o.w = 26; o.h = 6; rend.barrier(x, o, t); }
  else if (k === 'holo') { o.w = 24; o.h = 12; rend.holo(x, o, t, team, 'build'); }
  else if (k === 'bumper') { o.r = 9; rend.bumper(x, o, t); }
  else if (k === 'booster') { o.w = 28; o.h = 14; o.dir = team ? 2 : 0; o.y = 16; rend.booster(x, o, objBox(o), t); }
  else if (k === 'slime') { o.w = 26; o.h = 22; o.y = 16; rend.slime(x, o, objBox(o), t); }
  else if (k === 'mine') { o.known = [1, 1]; rend.mine(x, o, t, team, 'build'); }
  else if (k === 'portal') { o.x = 9; o.main = 1; rend.portal(x, o, t); const b = { ...o, x: 23, main: 0 }; rend.portal(x, b, t); }
  x.restore();
}
