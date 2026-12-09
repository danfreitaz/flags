// ===== FLAGS — arte pixel da interface: molduras 9-slice, texturas, ícones e cenário cyberpunk =====
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; };
let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const hash = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// ---------- moldura 9-slice (pixel 3x) ----------
function frame9(neon, opt = {}) {
  const L = opt.L || 24, C = L / 3, P = 3, bg = opt.bg || '#11121c', ch = opt.ch ?? 3;
  const [c, x] = mk(L * P, L * P);
  const px = (a, b, col) => { x.fillStyle = col; x.fillRect(a * P, b * P, P, P); };
  for (let y = 0; y < L; y++) for (let a = 0; a < L; a++) {
    const dl = a, dr = L - 1 - a, dt = y, db = L - 1 - y, d = Math.min(dl, dr, dt, db);
    const cut = Math.min(dl, dr) + Math.min(dt, db);
    if (cut < ch) continue;
    const inCorner = (Math.min(dl, dr) < C) && (Math.min(dt, db) < C);
    let col;
    if (cut === ch || d === 0) col = '#030307';
    else if (d === 1 || cut === ch + 1) col = (dt <= db && dt === d) || (dl === d && dl <= dr) ? '#545a78' : '#15161f';
    else if (d === 2) col = hash(a, y, 3) < .25 ? '#33374c' : '#2a2d3f';
    else if (d === 3) col = '#1d1f2c';
    else if (d === 4) col = inCorner ? '#0d0e16' : neon;
    else if (d === 5) col = '#07080d';
    else col = bg;
    if (d >= 1 && d <= 3 && inCorner && hash(a, y, 9) < .18) col = ['#5a2e1a', '#6e3a1e', '#3a2416'][hash(a, y, 2) * 3 | 0];
    px(a, y, col);
  }
  // rebites nos cantos e no meio das bordas
  const screw = (a, b) => { px(a, b, '#8a90ad'); px(a + 1, b, '#5a5f78'); px(a, b + 1, '#5a5f78'); px(a + 1, b + 1, '#262838'); };
  screw(ch + 1, ch + 1); screw(L - ch - 3, ch + 1); screw(ch + 1, L - ch - 3); screw(L - ch - 3, L - ch - 3);
  if (!opt.btn) { px(L / 2, 2, '#4a4f6a'); px(L / 2, L - 3, '#4a4f6a'); px(2, L / 2, '#4a4f6a'); px(L - 3, L / 2, '#4a4f6a'); }
  if (opt.led) { px(L - ch - 5, 1, opt.led); px(L - ch - 6, 1, opt.led); }
  if (opt.stripe) for (let i = 0; i < 5; i++) for (let k = 0; k < 2; k++) px(ch + 4 + i, 2 + k, ((i + k) >> 1) & 1 ? '#d8b520' : '#151515');
  return c.toDataURL();
}
function btn9(neon, hot) {
  const L = 15, P = 3, [c, x] = mk(L * P, L * P), px = (a, b, col) => { x.fillStyle = col; x.fillRect(a * P, b * P, P, P); };
  for (let y = 0; y < L; y++) for (let a = 0; a < L; a++) {
    const dl = a, dr = L - 1 - a, dt = y, db = L - 1 - y, d = Math.min(dl, dr, dt, db), cut = Math.min(dl, dr) + Math.min(dt, db);
    if (cut < 2) continue;
    let col;
    if (cut === 2 || d === 0) col = hot ? neon : '#030307';
    else if (d === 1) col = db === 1 ? neon : dt === 1 ? (hot ? '#8a90b8' : '#5d6385') : dl === 1 ? '#3c405a' : '#14151e';
    else if (d === 2 && db === 2) col = hot ? neon : '#0b0c14';
    else col = 'rgba(0,0,0,0)';
    if (col !== 'rgba(0,0,0,0)') px(a, y, col);
  }
  px(3, 3, '#7b809c'); px(L - 4, 3, '#7b809c');
  return c.toDataURL();
}
function metalTex(base = [17, 18, 28]) {
  const S = 96, [c, x] = mk(S, S), d = x.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let a = 0; a < S; a++) {
    let v = (hash(a, y, 1) - .5) * 7 + (hash(a >> 2, y >> 2, 4) - .5) * 5;
    if (a % 48 === 0 || y % 48 === 0) v -= 6; if (a % 48 === 1 || y % 48 === 1) v += 4;
    if (Math.abs((a + y * 3) % 97 - 40) < 1 && hash(a, 0, 7) < .5) v += 5;
    const i = (y * S + a) * 4; d.data[i] = base[0] + v; d.data[i + 1] = base[1] + v; d.data[i + 2] = base[2] + v * 1.3; d.data[i + 3] = 255;
    if (hash(a, y, 11) > .996) { d.data[i] = 90; d.data[i + 1] = 48; d.data[i + 2] = 28; }
  }
  x.putImageData(d, 0, 0);
  for (const [a, b] of [[4, 4], [92, 4], [4, 92], [92, 92], [44, 4], [44, 92]]) { x.fillStyle = '#2c2f42'; x.fillRect(a - 1, b - 1, 2, 2); x.fillStyle = '#05060a'; x.fillRect(a, b, 1, 1); }
  return c.toDataURL();
}

// ---------- ÍCONES (pixel 16x16 com contorno automático) ----------
const IC = {
  play(p) { for (let y = 3; y <= 12; y++) { const w = 6 - Math.abs(y - 7.5) + .5 | 0; p(5, y, w * 1.4 | 0, 1, 'c'); } p(6, 5, 1, 2, 'w'); },
  tower(p) { p(7, 4, 2, 10, 'g'); p(5, 13, 6, 1, 'g'); p(6, 9, 4, 1, 'G'); p(7, 3, 2, 2, 'c'); p(3, 2, 1, 4, 'c'); p(12, 2, 1, 4, 'c'); p(1, 1, 1, 6, 'd'); p(14, 1, 1, 6, 'd'); },
  key(p) { p(1, 4, 14, 8, 'G'); for (let i = 0; i < 6; i++) { p(2 + i * 2, 5, 1, 1, 'w'); p(3 + i * 2 - 1, 7, 1, 1, 'l'); } p(4, 9, 8, 1, 'c'); },
  list(p) { for (let i = 0; i < 4; i++) { p(2, 3 + i * 3, 2, 2, 'c'); p(5, 3 + i * 3, 9, 2, i % 2 ? 'g' : 'l'); } },
  gear(p) { for (let a = 0; a < 8; a++) { const t = a / 8 * 6.283; p(7 + Math.round(Math.cos(t) * 6), 7 + Math.round(Math.sin(t) * 6), 2, 2, 'g'); } for (let y = -4; y <= 4; y++) for (let a = -4; a <= 4; a++) if (a * a + y * y <= 20) p(8 + a, 8 + y, 1, 1, a * a + y * y < 5 ? 'k' : (a + y < 0 ? 'l' : 'g')); p(7, 7, 2, 2, 'c'); },
  note(p) { p(5, 2, 2, 10, 'l'); p(7, 2, 6, 2, 'c'); p(11, 4, 2, 6, 'l'); p(2, 10, 4, 3, 'c'); p(9, 8, 4, 3, 'c'); },
  full(p) { p(1, 1, 5, 2, 'c'); p(1, 1, 2, 5, 'c'); p(10, 1, 5, 2, 'c'); p(13, 1, 2, 5, 'c'); p(1, 13, 5, 2, 'c'); p(1, 10, 2, 5, 'c'); p(10, 13, 5, 2, 'c'); p(13, 10, 2, 5, 'c'); p(6, 6, 4, 4, 'G'); },
  back(p) { for (let i = 0; i < 5; i++) p(2 + i, 7 - i, 1, 2 + i * 2, 'c'); p(7, 6, 7, 4, 'c'); },
  plus(p) { p(6, 2, 4, 12, 'c'); p(2, 6, 12, 4, 'c'); p(7, 3, 1, 3, 'w'); },
  minus(p) { p(2, 6, 12, 4, 'c'); },
  x(p) { for (let i = 0; i < 10; i++) { p(3 + i, 3 + i, 2, 2, 'r'); p(11 - i, 3 + i, 2, 2, 'r'); } },
  swap(p) { p(2, 4, 10, 2, 'c'); for (let i = 0; i < 3; i++) p(10 + i, 2 + i, 1, 6 - i * 2, 'c'); p(4, 10, 10, 2, 'y'); for (let i = 0; i < 3; i++) p(5 - i, 8 + i, 1, 6 - i * 2, 'y'); },
  check(p) { for (let i = 0; i < 4; i++) p(2 + i, 7 + i, 2, 2, 'c'); for (let i = 0; i < 8; i++) p(6 + i, 10 - i, 2, 2, 'c'); },
  trash(p) { p(3, 3, 10, 2, 'g'); p(6, 1, 4, 2, 'g'); p(4, 5, 8, 9, 'G'); for (let i = 0; i < 3; i++) p(5 + i * 2.5 | 0, 6, 1, 7, 'r'); },
  rot(p) { for (let a = 0; a < 20; a++) { const t = -.6 + a / 20 * 5; p(8 + Math.round(Math.cos(t) * 5), 8 + Math.round(Math.sin(t) * 5), 2, 2, 'c'); } p(12, 2, 3, 1, 'y'); p(13, 2, 1, 4, 'y'); },
  mirror(p) { p(7, 1, 2, 14, 'l'); for (let i = 0; i < 5; i++) { p(1 + i, 8 - i, 1, i * 2 + 1, 'c'); p(14 - i, 8 - i, 1, i * 2 + 1, 'd'); } },
  dup(p) { p(1, 1, 9, 9, 'G'); p(2, 2, 7, 7, 'g'); p(6, 6, 9, 9, 'c'); p(7, 7, 7, 7, 'd'); p(9, 9, 3, 1, 'w'); p(10, 8, 1, 3, 'w'); },
  copy(p) { p(1, 4, 8, 10, 'g'); p(5, 1, 9, 10, 'c'); p(7, 3, 5, 1, 'w'); p(7, 5, 5, 1, 'w'); },
  dash(p) { p(6, 4, 9, 2, 'c'); p(2, 7, 11, 2, 'w'); p(5, 10, 8, 2, 'c'); p(1, 13, 5, 1, 'd'); },
  shield(p) { for (let y = 1; y < 15; y++) { const w = y < 9 ? 12 : 12 - (y - 8) * 2; p(8 - w / 2, y, w, 1, y < 3 ? 'w' : 'c'); } p(7, 3, 2, 9, 'd'); },
  radar(p) { for (const r of [6, 4, 2]) for (let a = 0; a < 24; a++) { const t = a / 24 * 6.283; p(8 + Math.round(Math.cos(t) * r), 8 + Math.round(Math.sin(t) * r), 1, 1, r === 6 ? 'd' : 'c'); } p(8, 8, 5, 1, 'w'); p(11, 5, 2, 2, 'r'); },
  flag(p) { p(3, 1, 2, 14, 'l'); p(5, 2, 9, 6, 'c'); p(8, 4, 3, 2, 'w'); p(2, 14, 5, 1, 'g'); },
  clock(p) { for (let y = -6; y <= 6; y++) for (let a = -6; a <= 6; a++) { const r = a * a + y * y; if (r <= 40) p(8 + a, 8 + y, 1, 1, r > 28 ? 'c' : 'G'); } p(8, 4, 1, 5, 'w'); p(8, 8, 3, 1, 'y'); },
  bot(p, k) {
    const metal = k === 3 ? 'y' : k === 0 ? 'o' : 'l', dark = k === 3 ? 'O' : 'g';
    p(3, 4, 10, 9, metal); p(4, 5, 8, 7, dark); p(2, 7, 1, 3, 'g'); p(13, 7, 1, 3, 'g');
    if (k === 0) { p(8, 1, 1, 3, 'g'); p(9, 0, 2, 1, 'g'); p(5, 7, 2, 2, 'r'); p(9, 7, 1, 1, 'k'); p(10, 8, 1, 1, 'k'); p(9, 8, 1, 1, 'k'); p(10, 7, 1, 1, 'k'); p(5, 10, 6, 1, 'k'); p(11, 4, 2, 2, 'k'); }
    if (k === 1) { p(7, 1, 2, 3, 'g'); p(7, 0, 2, 1, 'c'); p(5, 7, 2, 2, 'c'); p(9, 7, 2, 2, 'c'); p(6, 10, 4, 1, 'k'); }
    if (k === 2) { p(5, 1, 1, 3, 'g'); p(10, 1, 1, 3, 'g'); p(5, 0, 1, 1, 'G2'); p(10, 0, 1, 1, 'G2'); p(4, 7, 8, 2, 'k'); p(5, 7, 6, 1, 'G2'); p(6, 10, 4, 1, 'k'); }
    if (k === 3) { p(3, 1, 2, 3, 'y'); p(7, 0, 2, 4, 'y'); p(11, 1, 2, 3, 'y'); p(5, 7, 2, 2, 'r'); p(9, 7, 2, 2, 'r'); p(5, 10, 6, 1, 'k'); p(6, 11, 1, 1, 'w'); p(9, 11, 1, 1, 'w'); }
  },
  human(p) { for (let y = -4; y <= 4; y++) for (let a = -4; a <= 4; a++) if (a * a + y * y <= 18) p(8 + a, 6 + y, 1, 1, 'l'); p(3, 11, 10, 4, 'c'); p(6, 5, 1, 2, 'k'); p(9, 5, 1, 2, 'k'); },
  ball(p) { for (let y = -6; y <= 6; y++) for (let a = -6; a <= 6; a++) { const r = a * a + y * y; if (r <= 40) p(8 + a, 8 + y, 1, 1, r < 6 && a < 0 && y < 0 ? 'w' : 'l'); } p(3, 5, 10, 2, 'c'); },
  bolt(p) { p(8, 1, 4, 2, 'y'); p(6, 3, 4, 3, 'y'); p(4, 6, 8, 2, 'y'); p(7, 8, 3, 3, 'y'); p(5, 11, 3, 3, 'y'); },
  coin(p) { for (let y = -5; y <= 5; y++) for (let a = -5; a <= 5; a++) if (a * a + y * y <= 28) p(8 + a, 8 + y, 1, 1, a * a + y * y > 18 ? 'O' : 'y'); p(7, 5, 2, 6, 'O'); },
};
const PAL = { k: '#05050a', w: '#ffffff', l: '#b9bed6', g: '#6b7090', G: '#2c2f42', G2: '#3fe07a', r: '#ff3b4e', y: '#ffd23f', O: '#9a6a10', o: '#9a5a32' };
const iconCache = {};
export function icon(name, c = '#38f2ff', k) {
  const key = name + c + k; if (iconCache[key]) return iconCache[key];
  const S = 16, [cv, x] = mk(S, S), dark = shade(c, .45);
  const pal = { ...PAL, c, d: dark };
  IC[name]((a, b, w, h, col) => { x.fillStyle = pal[col] || col; x.fillRect(a | 0, b | 0, Math.max(1, w | 0), Math.max(1, h | 0)); }, k);
  // contorno
  const d = x.getImageData(0, 0, S, S), o = x.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let a = 0; a < S; a++) { const i = (y * S + a) * 4; if (d.data[i + 3]) { o.data.set(d.data.slice(i, i + 4), i); continue; }
    let n = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = a + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < S && yy < S && d.data[(yy * S + xx) * 4 + 3]) n = 1; }
    if (n) { o.data[i] = 3; o.data[i + 1] = 3; o.data[i + 2] = 8; o.data[i + 3] = 255; } }
  x.putImageData(o, 0, 0);
  return iconCache[key] = cv.toDataURL();
}
export const ic = (name, c, k, cls = '') => `<img class="pi ${cls}" src="${icon(name, c, k)}" alt="">`;
function shade(h, f) { const n = parseInt(h.slice(1), 16); return '#' + [16, 8, 0].map(s => Math.round(((n >> s) & 255) * f).toString(16).padStart(2, '0')).join(''); }

// ---------- sprites de decoração ----------
function cableSprite(w, h, col, sag, plug) {
  const P = 3, W = Math.ceil(w / P), Hh = Math.ceil(h / P), [c, x] = mk(W, Hh);
  const pts = []; for (let i = 0; i <= 60; i++) { const t = i / 60; pts.push([2 + t * (W - 4), 2 + Math.sin(t * Math.PI) * (Hh - 6) * sag + (1 - sag) * t * (Hh - 6)]); }
  for (const [a, b] of pts) { x.fillStyle = '#030307'; x.fillRect(a - 1 | 0, b - 1 | 0, 3, 4); }
  for (const [a, b] of pts) { x.fillStyle = col; x.fillRect(a | 0, b | 0, 1, 2); x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(a | 0, b | 0, 1, 1); }
  for (const t of [.25, .6]) { const [a, b] = pts[t * 60 | 0]; x.fillStyle = '#8a90ad'; x.fillRect(a | 0, b - 1 | 0, 1, 4); }
  if (plug) for (const [a, b] of [pts[0], pts[60]]) { x.fillStyle = '#030307'; x.fillRect(a - 2, b - 2, 5, 5); x.fillStyle = '#4a4f6a'; x.fillRect(a - 1, b - 1, 3, 3); x.fillStyle = plug; x.fillRect(a, b, 1, 1); }
  const [o, ox] = mk(W * P, Hh * P); ox.drawImage(c, 0, 0, W * P, Hh * P); return o.toDataURL();
}

// ---------- CENÁRIO (canvas de fundo das telas) ----------
export class Decor {
  constructor(cv) { this.c = cv; this.x = cv.getContext('2d'); this.mode = 'menu'; this.hole = null; this.sp = []; this.steam = []; this.t = 0; }
  resize() { const P = 3; this.P = P; this.c.width = Math.ceil(innerWidth / P); this.c.height = Math.ceil(innerHeight / P); this.c.style.width = this.c.width * P + 'px'; this.c.style.height = this.c.height * P + 'px'; this.x.imageSmoothingEnabled = false; this.bake(); }
  set(mode, hole) { this.mode = mode; this.hole = hole; this.c.style.display = mode === 'play' ? 'none' : 'block'; this.resize(); }
  bake() {
    const W = this.c.width, H = this.c.height; seed = 7;
    const [s, x] = mk(W, H); this.s = s; this.leds = []; this.vents = []; this.sparkAt = []; this.signs = [];
    const R = (a, b, w, h, c) => { x.fillStyle = c; x.fillRect(a | 0, b | 0, w | 0, h | 0); };
    const build = this.mode === 'build';
    // canos horizontais no topo e embaixo
    const pipe = (y, th, col, hi) => { R(0, y - 1, W, th + 2, '#030307'); R(0, y, W, th, col); R(0, y + 1, W, 1, hi); R(0, y + th - 1, W, 1, '#0a0a10');
      for (let a = 8 + rnd() * 30 | 0; a < W; a += 40 + rnd() * 50 | 0) { R(a - 1, y - 2, 5, th + 4, '#030307'); R(a, y - 1, 3, th + 2, '#3a3e54'); R(a, y - 1, 1, th + 2, '#5a6080'); if (rnd() < .3) this.steam.push({ x: a + 1, y: y + th, l: 0 }); if (rnd() < .2) R(a + 4, y + 1, 2, 2, '#6e3a1e'); } };
    if (!build) { pipe(6, 5, '#2a2d3f', '#4a4f6a'); pipe(15, 3, '#3a2a22', '#6e4a30'); }
    pipe(H - 10, 6, '#2a2d3f', '#4a4f6a');
    // canos verticais nas laterais
    for (const a of build ? [W - 8] : [5, W - 9]) { R(a - 1, 0, 6, H, '#030307'); R(a, 0, 4, H, '#24273a'); R(a, 0, 1, H, '#454a66'); for (let y = 20; y < H; y += 34) { R(a - 2, y, 8, 3, '#3a3e54'); R(a - 2, y, 8, 1, '#5a6080'); } }
    // cabos pendurados do topo
    for (let i = 0; i < (build ? 4 : 9); i++) {
      const a = rnd() * W, b = a + (rnd() - .5) * 120, sag = 18 + rnd() * 50, col = ['#151520', '#1a1010', '#0f1a1a', '#22223a'][rnd() * 4 | 0];
      for (let t = 0; t <= 1; t += .005) { const cx = a + (b - a) * t, cy = 8 + Math.sin(t * Math.PI) * sag; R(cx - 1, cy - 1, 3, 4, '#030307'); }
      for (let t = 0; t <= 1; t += .005) { const cx = a + (b - a) * t, cy = 8 + Math.sin(t * Math.PI) * sag; R(cx, cy, 1, 2, col); if (rnd() < .02) R(cx, cy, 1, 1, '#ffffff22'); }
      if (rnd() < .4) { const t = rnd(), cx = a + (b - a) * t, cy = 8 + Math.sin(t * Math.PI) * sag; R(cx - 1, cy - 1, 3, 4, '#d8b520'); }
      if (rnd() < .35) { // cabo solto soltando faísca
        const cx = a + (b - a) * .5, cy = 8 + sag; for (let k = 0; k < 14; k++) R(cx, cy + k, 1, 1, col); R(cx - 1, cy + 14, 3, 2, '#8a5a20'); this.sparkAt.push([cx, cy + 16]); }
    }
    // pilhas de sucata nos cantos inferiores
    const junk = (ox, dir) => {
      const base = H - 12;
      for (let k = 0; k < 18; k++) { // caixas e placas
        const w = 6 + rnd() * 18 | 0, h = 4 + rnd() * 12 | 0, a = ox + dir * (rnd() * 90) - (dir < 0 ? w : 0), b = base - h - rnd() * 22 * (1 - Math.abs(a - ox) / 100);
        const kind = rnd();
        R(a - 1, b - 1, w + 2, h + 2, '#030307');
        if (kind < .3) { R(a, b, w, h, '#0f3a1e'); for (let i = 0; i < w; i += 3) R(a + i, b + 1 + (rnd() * (h - 2) | 0), 2, 1, '#c9a51e'); R(a + 1, b + 1, 3, 2, '#1a1a1a'); }
        else if (kind < .5) { R(a, b, w, h, '#2b2e40'); R(a + 2, b + 2, w - 4, h - 4, '#06140c'); for (let i = 0; i < h - 4; i += 2) R(a + 2, b + 2 + i, w - 4, 1, '#0c2a18'); this.leds.push([a + w - 3, b + 1, '#3fe07a']); this.vents.push([a + 2, b + 2, w - 4, h - 4]); }
        else if (kind < .7) { R(a, b, w, h, ['#5a2e1a', '#1b4d6e', '#4a4a20'][rnd() * 3 | 0]); for (let i = 1; i < w; i += 2) R(a + i, b, 1, h, '#00000040'); }
        else { R(a, b, w, h, '#24273a'); R(a, b, w, 1, '#4a4f6a'); if (rnd() < .5) this.leds.push([a + 2, b + 2, rnd() < .5 ? '#ff3b4e' : '#38f2ff']); }
      }
      for (let k = 0; k < 4; k++) { const a = ox + dir * (10 + rnd() * 70), b = base - 6 - rnd() * 16, r = 3 + rnd() * 4 | 0; // engrenagens
        for (let y = -r - 1; y <= r + 1; y++) for (let i = -r - 1; i <= r + 1; i++) { const d = Math.hypot(i, y), ang = Math.atan2(y, i); if (d <= r + (Math.cos(ang * 8) > .3 ? 1 : 0)) R(a + i, b + y, 1, 1, d < r * .4 ? '#05050a' : d > r - .5 ? '#030307' : (i + y < 0 ? '#7b809c' : '#4a4f6a')); } }
      for (let k = 0; k < 40; k++) R(ox + dir * rnd() * 100, base - rnd() * 4, 1, 1, ['#8a90ad', '#c9a51e', '#6e3a1e', '#3fe07a'][rnd() * 4 | 0]);
    };
    junk(10, 1); junk(W - 10, -1);
    // placas de aviso / neon
    if (!build) {
      const sign = (a, b, txt, col) => { const w = txt.length * 4 + 6; R(a - 1, b - 1, w + 2, 11, '#030307'); R(a, b, w, 9, '#0b0c14'); this.signs.push([a + 3, b + 2, txt, col]); R(a + 2, b - 6, 1, 6, '#2a2d3f'); R(a + w - 3, b - 6, 1, 6, '#2a2d3f'); };
      sign(W * .08 | 0, 34, 'ARENA-7', '#ff3df0'); sign(W * .78 | 0, 30, 'NO EXIT', '#38f2ff');
      for (let i = 0; i < 2; i++) { const a = i ? W - 60 : 30, b = H * .45 | 0; R(a - 1, b - 1, 30, 22, '#030307'); R(a, b, 28, 20, '#1a1c28'); for (let k = 0; k < 6; k++) R(a + 3, b + 3 + k * 3, 22, 1, '#05050a'); this.vents.push([a + 3, b + 3, 22, 16]); }
      for (let i = 0; i < 2; i++) { const a = i ? W - 26 : 12, b = H * .25 | 0; R(a, b, 14, 60, '#030307'); for (let k = 0; k < 60; k += 4) { R(a + 1, b + k, 12, 2, ((k >> 2) & 1) ? '#d8b520' : '#151515'); } }
    }
    // sujeira
    for (let k = 0; k < W * H / 60; k++) R(rnd() * W, rnd() * H, 1, 1, rnd() < .5 ? 'rgba(0,0,0,.25)' : 'rgba(150,130,100,.06)');
  }
  frame(dt) {
    if (this.mode === 'play' || !this.s) return;
    const x = this.x, W = this.c.width, H = this.c.height; this.t += dt; const t = this.t;
    x.clearRect(0, 0, W, H);
    if (this.mode === 'build') { x.save(); x.beginPath(); x.rect(0, 0, W, H); if (this.hole) { const [a, b, w, h] = this.hole.map(v => v / this.P); x.rect(a, b, w, h); } x.clip('evenodd'); }
    x.drawImage(this.s, 0, 0);
    for (const [a, b, c] of this.leds) { x.fillStyle = Math.sin(t * 3 + a) > -.2 ? c : '#111'; x.fillRect(a, b, 1, 1); }
    for (const [a, b, w, h] of this.vents) { const y = (t * 8 + a) % h | 0; x.fillStyle = 'rgba(63,224,122,.25)'; x.fillRect(a, b + y, w, 1); }
    x.font = '7px monospace'; x.textBaseline = 'top';
    for (const [a, b, s, c] of this.signs) { const on = Math.sin(t * 13 + a) > -.9 && !(Math.sin(t * .7 + a) > .97); x.fillStyle = on ? c : '#222'; x.shadowColor = c; x.shadowBlur = on ? 6 : 0; x.fillText(s, a, b); x.shadowBlur = 0; }
    for (const [a, b] of this.sparkAt) if (Math.random() < dt * 4) for (let k = 0; k < 6; k++) this.sp.push({ x: a, y: b, vx: (Math.random() - .5) * 40, vy: -Math.random() * 30, l: .5 + Math.random() * .4 });
    for (const s of this.steam) if (Math.random() < dt * .8) this.sp.push({ x: s.x, y: s.y, vx: (Math.random() - .5) * 4, vy: 6 + Math.random() * 6, l: 1.8, st: 1 });
    for (let i = this.sp.length - 1; i >= 0; i--) { const p = this.sp[i]; p.l -= dt; if (p.l <= 0) { this.sp.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.st) { x.fillStyle = `rgba(200,210,230,${p.l * .08})`; const r = (2 - p.l) * 3 + 1; x.fillRect(p.x - r / 2, p.y, r, r); } else { p.vy += 120 * dt; x.fillStyle = p.l > .4 ? '#fff6a0' : '#ff8a1f'; x.fillRect(p.x, p.y, 1, 1); } }
    if (this.mode === 'build') x.restore();
  }
}

// ---------- injeta variáveis CSS ----------
export function installUiArt() {
  const r = document.documentElement.style;
  r.setProperty('--fr-n', `url(${frame9('#c9a51e', { led: '#3fe07a', stripe: 1 })})`);
  r.setProperty('--fr-c', `url(${frame9('#38f2ff', { led: '#38f2ff' })})`);
  r.setProperty('--fr-m', `url(${frame9('#ff3df0', { led: '#ff3df0' })})`);
  r.setProperty('--fr-s', `url(${frame9('#2a2d3f', { L: 15, ch: 2, btn: 1 })})`);
  r.setProperty('--bt', `url(${btn9('#2f7f95')})`); r.setProperty('--bt-h', `url(${btn9('#38f2ff', 1)})`);
  r.setProperty('--bt-c', `url(${btn9('#38f2ff')})`); r.setProperty('--bt-m', `url(${btn9('#ff3df0')})`); r.setProperty('--bt-m-h', `url(${btn9('#ff3df0', 1)})`); r.setProperty('--bt-g', `url(${btn9('#3fe07a')})`); r.setProperty('--bt-g-h', `url(${btn9('#3fe07a', 1)})`);
  r.setProperty('--metal', `url(${metalTex()})`); r.setProperty('--metal2', `url(${metalTex([10, 11, 18])})`);
  r.setProperty('--cab1', `url(${cableSprite(180, 60, '#151520', .9, '#ff3b4e')})`); r.setProperty('--cab2', `url(${cableSprite(140, 48, '#1a2a2a', .8, '#3fe07a')})`); r.setProperty('--cab3', `url(${cableSprite(220, 70, '#2a1515', 1, '#ffd23f')})`);
}
// enfeites aleatórios nos painéis (cabos, etiquetas, parafusos)
export function dress(el, n = 2) {
  const tags = ['⚠ 220V', 'NÃO TOCAR', 'SETOR 7', 'CTRL-04', 'ALTA TENSÃO', 'MOD. FX', 'v2.077', 'PROP. ARENA'];
  for (let i = 0; i < n; i++) {
    const d = document.createElement('i'), k = Math.random();
    if (k < .55) { d.className = 'dec cab cab' + (1 + (Math.random() * 3 | 0)); d.style.left = (10 + Math.random() * 60) + '%'; if (Math.random() < .5 && el.getBoundingClientRect().top > 60) { d.style.top = '-44px'; d.style.transform = 'scaleY(-1)'; } else d.style.bottom = '-30px'; }
    else { d.className = 'dec tagx'; d.textContent = tags[Math.random() * tags.length | 0]; d.style.right = (6 + Math.random() * 40) + '%'; d.style.bottom = '-9px'; d.style.transform = `rotate(${(Math.random() - .5) * 6}deg)`; }
    el.appendChild(d);
  }
}
