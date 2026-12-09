// ===== FLAGS — simulação autoritativa (solo e anfitrião) =====
import { TILE, MW, MH, W, H, R, BUDGET, ZONE, CAP_R, NOBUILD_R, BUILD_X, MID, ELEMENTS, CHATS, COLORS, clamp, dist2, rng } from './config.js';

export const P = { SPEED: 118, CARRY: 0.74, DASH: 330, DASH_CD: 1.0, CHARGE_T: 0.5, PUNCH_CD: 0.22, REACH: 15,
  SHIELD_T: 0.6, SHIELD_CD: 4, PULSE_CD: 8, PULSE_T: 4, PULSE_R: 150 };

// ---------- MAPA ----------
export function newMap() {
  const grid = new Uint8Array(MW * MH), gt = new Int8Array(MW * MH).fill(-1);
  for (let x = 0; x < MW; x++) { grid[x] = 2; grid[(MH - 1) * MW + x] = 2; }
  for (let y = 0; y < MH; y++) { grid[y * MW] = 2; grid[y * MW + MW - 1] = 2; }
  const objs = [
    { id: 1, k: 'pillar', t: -1, x: 640, y: 216, r: 12, fixed: 1 },
    { id: 2, k: 'pillar', t: -1, x: 640, y: 552, r: 12, fixed: 1 },
    { id: 3, k: 'crate', t: -1, x: 616, y: 320, w: 16, h: 32, fixed: 1 },
    { id: 4, k: 'crate', t: -1, x: 664, y: 448, w: 16, h: 32, fixed: 1 },
  ];
  return { grid, gt, objs, nid: 10 };
}
export const cloneMap = m => ({ grid: Uint8Array.from(m.grid), gt: Int8Array.from(m.gt), objs: m.objs.map(o => ({ ...o })), nid: m.nid });
export const packMap = m => ({ g: String.fromCharCode(...m.grid.map((v, i) => v === 1 ? 49 + m.gt[i] : 48 + (v === 2 ? 3 : 0))), objs: m.objs, nid: m.nid });
export function unpackMap(p) {
  const grid = new Uint8Array(MW * MH), gt = new Int8Array(MW * MH).fill(-1);
  for (let i = 0; i < grid.length; i++) { const c = p.g.charCodeAt(i) - 48; if (c === 3) grid[i] = 2; else if (c >= 1) { grid[i] = 1; gt[i] = c - 1; } }
  return { grid, gt, objs: p.objs.map(o => ({ ...o })), nid: p.nid };
}

export function objBox(o) {
  if (o.w) return [o.x - o.w / 2, o.y - o.h / 2, o.x + o.w / 2, o.y + o.h / 2];
  const r = o.r || 5; return [o.x - r, o.y - r, o.x + r, o.y + r];
}
function circRect(cx, cy, r, b) { const px = clamp(cx, b[0], b[2]), py = clamp(cy, b[1], b[3]); return dist2(cx, cy, px, py) < r * r; }
export function canPlace(t, b) {
  if (b[0] < BUILD_X[t][0] || b[2] > BUILD_X[t][1] || b[1] < TILE || b[3] > H - TILE) return false;
  return !circRect(ZONE[t].x, ZONE[t].y, NOBUILD_R, b);
}
export function spent(m, t) {
  let s = 0;
  for (let i = 0; i < m.grid.length; i++) if (m.grid[i] === 1 && m.gt[i] === t) s++;
  for (const o of m.objs) if (o.t === t && (o.k !== 'portal' || o.main)) s += ELEMENTS[o.k].cost;
  return s;
}
export function wallLine(ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, out = [];
  let sx = Math.sign(dx), sy = Math.sign(dy), n;
  if (Math.abs(dx) > 2 * Math.abs(dy)) { sy = 0; n = Math.abs(dx); }
  else if (Math.abs(dy) > 2 * Math.abs(dx)) { sx = 0; n = Math.abs(dy); }
  else n = Math.max(Math.abs(dx), Math.abs(dy));
  for (let i = 0; i <= n; i++) out.push([ax + sx * i, ay + sy * i]);
  return out;
}
export function canWall(m, t, tx, ty) {
  if (tx < 1 || ty < 1 || tx >= MW - 1 || ty >= MH - 1) return false;
  if (m.grid[ty * MW + tx]) return false;
  return canPlace(t, [tx * TILE, ty * TILE, tx * TILE + TILE, ty * TILE + TILE]);
}
// aplica uma operação de edição (usada por editor local e rede). Retorna true se mudou.
export function applyEdit(m, t, op) {
  const budget = BUDGET - spent(m, t);
  switch (op.o) {
    case 'walls': {
      let left = budget, ch = false;
      for (const [x, y] of op.tiles) {
        const i = y * MW + x;
        if (op.on) { if (left > 0 && canWall(m, t, x, y)) { m.grid[i] = 1; m.gt[i] = t; left--; ch = true; } }
        else if (m.grid[i] === 1 && m.gt[i] === t) { m.grid[i] = 0; m.gt[i] = -1; ch = true; }
      }
      return ch;
    }
    case 'add': {
      const e = ELEMENTS[op.k]; if (!e || e.cost > budget) return false;
      const o = { id: m.nid++, k: op.k, t, x: op.x, y: op.y };
      if (e.w) { o.w = e.w; o.h = e.h; } else o.r = e.r;
      if (e.dir != null) o.dir = 0;
      if (op.k === 'portal') {
        const b = { id: m.nid++, k: 'portal', t, x: op.x + 40, y: op.y, r: e.r, link: o.id };
        o.link = b.id; o.main = 1;
        if (!canPlace(t, objBox(b))) b.x = op.x - 40;
        if (!canPlace(t, objBox(o)) || !canPlace(t, objBox(b))) return false;
        m.objs.push(o, b); return true;
      }
      if (!canPlace(t, objBox(o))) return false;
      m.objs.push(o); return true;
    }
    case 'dup': { // copia ao lado, onde couber
      let o = m.objs.find(o => o.id === op.id && o.t === t); if (!o) return false;
      if (o.k === 'portal' && !o.main) o = m.objs.find(q => q.id === o.link) || o;
      if (ELEMENTS[o.k].cost > budget) return false;
      const b = o.k === 'portal' ? m.objs.find(q => q.id === o.link) : null, bx = objBox(o), sw = bx[2] - bx[0] + 8, sh = bx[3] - bx[1] + 8;
      const over = (q, n) => { const A = objBox(q), B = objBox(n); return A[0] < B[2] && B[0] < A[2] && A[1] < B[3] && B[1] < A[3]; };
      const offs = [[sw, 0], [-sw, 0], [0, sh], [0, -sh], [sw, sh], [-sw, sh], [sw, -sh], [-sw, -sh], [16, 16], [-16, 16], [16, -16], [-16, -16]];
      for (let pass = 0; pass < 2; pass++) for (const [dx, dy] of offs) {
        const n = { ...o, id: m.nid, x: o.x + dx, y: o.y + dy }, nb = b ? { ...b, id: m.nid + 1, x: b.x + dx, y: b.y + dy } : null;
        if (!canPlace(t, objBox(n)) || (nb && !canPlace(t, objBox(nb)))) continue;
        if (!pass && m.objs.some(q => over(q, n) || (nb && over(q, nb)))) continue;
        m.nid += nb ? 2 : 1; if (nb) { n.link = nb.id; nb.link = n.id; m.objs.push(n, nb); } else m.objs.push(n); return true;
      }
      return false;
    }
    case 'del': {
      const o = m.objs.find(o => o.id === op.id && o.t === t); if (!o) return false;
      m.objs = m.objs.filter(x => x !== o && !(o.k === 'portal' && x.id === o.link)); return true;
    }
    case 'set': { // move / transforma
      const o = m.objs.find(o => o.id === op.id && o.t === t); if (!o) return false;
      const n = { ...o, ...op.v }; const e = ELEMENTS[o.k];
      if (n.w) { n.w = clamp(Math.round(n.w / 8) * 8, e.thin && Math.min(n.w, n.h) === n.w ? 8 : e.min, e.max); n.h = clamp(Math.round(n.h / 8) * 8, e.thin && n.h <= 8 ? 8 : e.min, e.max); }
      if (n.r && o.k !== 'portal' && o.k !== 'mine') n.r = clamp(n.r, e.min, e.max);
      if (!canPlace(t, objBox(n))) return false;
      Object.assign(o, n); return true;
    }
    case 'clear': {
      for (let i = 0; i < m.grid.length; i++) if (m.grid[i] === 1 && m.gt[i] === t) { m.grid[i] = 0; m.gt[i] = -1; }
      m.objs = m.objs.filter(o => o.t !== t); return true;
    }
    case 'auto': { applyEdit(m, t, { o: 'clear' }); autoBuild(m, t, rng(op.seed)); return true; }
  }
  return false;
}

// ---------- CONSTRUTOR AUTOMÁTICO (bots / botão "gerar") ----------
export function autoBuild(m, t, rnd) {
  const MX = x => t ? W - x : x, MT = tx => t ? MW - 1 - tx : tx;
  const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const wall = (tx, ty) => applyEdit(m, t, { o: 'walls', on: 1, tiles: [[MT(tx), ty]] });
  const add = (k, x, y, v) => {
    const n = m.objs.length;
    if (!applyEdit(m, t, { o: 'add', k, x: MX(x), y })) return null;
    const o = m.objs[k === 'portal' ? m.objs.length - 2 : n];
    if (v) { const vv = { ...v }; if (vv.dir != null && t) vv.dir = (vv.dir + 2) % 4; if (vv.bx != null) { const b = m.objs.find(q => q.id === o.link); applyEdit(m, t, { o: 'set', id: b.id, v: { x: MX(vv.bx), y: vv.by } }); delete vv.bx; delete vv.by; } applyEdit(m, t, { o: 'set', id: o.id, v: vv }); }
    return o;
  };
  const style = ri(0, 2);
  const X2 = ri(12, 15), RY = ri(7, 10), cy = 24;
  const gR = ri(cy - RY + 2, cy + RY - 3), gT = ri(5, X2 - 3), gB = ri(5, X2 - 3);
  // anel de proteção
  if (style !== 2) {
    for (let x = 1; x <= X2; x++) { if (x !== gT && x !== gT + 1) wall(x, cy - RY); if (x !== gB && x !== gB + 1) wall(x, cy + RY); }
    for (let y = cy - RY; y <= cy + RY; y++) if (y !== gR && y !== gR + 1) wall(X2, y);
    const doors = [[X2 * 16 + 8, gR * 16 + 16, { w: 8, h: 32 }], [gT * 16 + 16, (cy - RY) * 16 + 8, { w: 32, h: 8 }], [gB * 16 + 16, (cy + RY) * 16 + 8, { w: 32, h: 8 }]];
    const shut = ri(0, 2);
    add('barrier', doors[shut][0], doors[shut][1], doors[shut][2]);
    const fake = (shut + 1 + ri(0, 1)) % 3;
    if (rnd() < 0.6) add('holo', doors[fake][0], doors[fake][1], doors[fake][2].w === 8 ? { w: 16, h: 32 } : { w: 32, h: 16 });
    add('mine', X2 * 16 + 40, gR * 16 + 16); add('mine', gT * 16 + 16, (cy - RY) * 16 - 24);
    add('booster', X2 * 16 + 48, gR * 16 + 16, { dir: 0, w: 48, h: 16 });
  } else { // labirinto de corredores
    for (let k = 0; k < 4; k++) { const x = ri(4, 30), y = ri(6, 42), len = ri(4, 9), v = rnd() < 0.5; for (let i = 0; i < len; i++) wall(v ? x : x + i, v ? y + i : y); }
    add('mine', ri(14, 30) * 16, ri(10, 38) * 16); add('mine', ri(14, 30) * 16, ri(10, 38) * 16);
    add('barrier', ri(10, 20) * 16, cy * 16, { w: 8, h: 48 });
  }
  // campo
  for (let k = 0; k < ri(2, 4); k++) { const x = ri(X2 + 4, 33), y = ri(5, 42), len = ri(3, 6), v = rnd() < 0.5; for (let i = 0; i < len; i++) wall(v ? x : x + i, v ? y + i : y); }
  add('slime', (X2 + 6) * 16, gR * 16 + ri(-40, 40), { w: 48, h: 48 });
  add('pit', ri(X2 + 8, 30) * 16, ri(1, 0) ? ri(8, 16) * 16 : ri(32, 40) * 16, { w: 32, h: 32 });
  add('portal', 120, cy * 16 + (rnd() < .5 ? -70 : 70), { bx: ri(30, 34) * 16, by: ri(8, 40) * 16 });
  add('bumper', ri(18, 32) * 16, ri(8, 40) * 16); if (rnd() < .6) add('bumper', ri(18, 32) * 16, ri(8, 40) * 16);
  add('pillar', ri(16, 34) * 16, ri(6, 42) * 16); add('pillar', ri(16, 34) * 16, ri(6, 42) * 16);
  add('crate', ri(18, 33) * 16, ri(6, 42) * 16, rnd() < .5 ? { w: 16, h: 48 } : { w: 48, h: 16 });
  if (rnd() < .5) add('mine', ri(20, 34) * 16, ri(8, 40) * 16);
  carve(m, t, t); // garante caminho do próprio time
}

// ---------- NAVEGAÇÃO ----------
const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [1, -1, 1.41], [-1, 1, 1.41], [-1, -1, 1.41]];
export function navGrid(m, team, opt = {}) {
  const c = new Float32Array(MW * MH).fill(1), soft = opt.soft; // soft: obstáculos com custo alto ao invés de bloqueio
  const BL = soft ? 60 : Infinity;
  for (let i = 0; i < c.length; i++) if (m.grid[i]) c[i] = m.grid[i] === 2 ? Infinity : BL;
  if (!soft) for (let y = 1; y < MH - 1; y++) for (let x = 1; x < MW - 1; x++) { const i = y * MW + x; if (c[i] === 1 && (m.grid[i - 1] || m.grid[i + 1] || m.grid[i - MW] || m.grid[i + MW])) c[i] = 1.6; }
  const mg = R - 1;
  for (const o of m.objs) {
    const en = o.t !== team && o.t !== -1;
    let cost = 0;
    if (o.k === 'crate' || o.k === 'pillar' || o.k === 'bumper') cost = BL;
    else if (o.k === 'barrier' && en) cost = BL;
    else if (o.k === 'holo' && en && !(o.known && o.known[team])) cost = soft ? 0 : Infinity;
    else if (o.k === 'pit') cost = soft ? 0 : Infinity;
    else if (o.k === 'slime' && en) cost = 5;
    else if (o.k === 'mine' && en && o.known && o.known[team]) cost = soft ? 0 : 40;
    else continue;
    if (!cost) continue;
    const b = objBox(o), e = o.k === 'slime' ? -4 : o.k === 'mine' ? 12 : o.k === 'bumper' ? mg + 4 : mg;
    for (let ty = Math.max(1, ((b[1] - e) / TILE) | 0); ty <= Math.min(MH - 2, ((b[3] + e) / TILE) | 0); ty++)
      for (let tx = Math.max(1, ((b[0] - e) / TILE) | 0); tx <= Math.min(MW - 2, ((b[2] + e) / TILE) | 0); tx++) {
        const cx = tx * TILE + 8, cy = ty * TILE + 8, i = ty * MW + tx;
        const hit = o.w ? (cx > b[0] - e && cx < b[2] + e && cy > b[1] - e && cy < b[3] + e) : dist2(cx, cy, o.x, o.y) < (o.r + e) ** 2;
        if (hit) c[i] = cost === Infinity || c[i] === Infinity ? Infinity : Math.max(c[i], cost) + (cost === BL ? 0 : c[i] - 1);
      }
  }
  const portals = [];
  for (const o of m.objs) if (o.k === 'portal' && o.main) { const b = m.objs.find(q => q.id === o.link); if (b) portals.push([ti(o.x, o.y), ti(b.x, b.y)]); }
  return { c, portals };
}
const ti = (x, y) => clamp((y / TILE) | 0, 0, MH - 1) * MW + clamp((x / TILE) | 0, 0, MW - 1);
export function astar(nav, sx, sy, gx, gy, noPortal) {
  const { c } = nav, N = MW * MH, s = ti(sx, sy), g = ti(gx, gy);
  const gs = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const heap = [], hf = []; // binary heap of indices with f
  const push = (i, f) => { heap.push(i); hf.push(f); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (hf[p] <= hf[k]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; [hf[p], hf[k]] = [hf[k], hf[p]]; k = p; } };
  const pop = () => { const top = heap[0], li = heap.pop(), lf = hf.pop(); if (heap.length) { heap[0] = li; hf[0] = lf; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && hf[l] < hf[m]) m = l; if (r < heap.length && hf[r] < hf[m]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; [hf[m], hf[k]] = [hf[k], hf[m]]; k = m; } } return top; };
  const gxT = g % MW, gyT = (g / MW) | 0;
  const hh = i => { const dx = Math.abs(i % MW - gxT), dy = Math.abs(((i / MW) | 0) - gyT); return Math.max(dx, dy) + 0.41 * Math.min(dx, dy); };
  gs[s] = 0; push(s, hh(s));
  const pmap = new Map(); for (const [a, b] of nav.portals) { pmap.set(a, b); pmap.set(b, a); }
  const avoid = noPortal ? new Set(pmap.keys()) : null; if (avoid) { avoid.delete(s); avoid.delete(g); }
  let it = 0;
  while (heap.length && it++ < 9000) {
    const i = pop(); if (i === g) break; if (closed[i]) continue; closed[i] = 1;
    const x = i % MW, y = (i / MW) | 0;
    for (const [dx, dy, w] of NB) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= MW || ny >= MH) continue;
      const j = ny * MW + nx; if (c[j] === Infinity || (avoid && avoid.has(j))) continue;
      if (dx && dy && (c[y * MW + nx] === Infinity || c[ny * MW + x] === Infinity)) continue;
      const ng = gs[i] + w * c[j]; if (ng < gs[j]) { gs[j] = ng; from[j] = i; push(j, ng + hh(j)); }
    }
    const pj = avoid ? null : pmap.get(i); if (pj != null && gs[i] + 2 < gs[pj]) { gs[pj] = gs[i] + 2; from[pj] = i; push(pj, gs[pj] + hh(pj)); }
  }
  if (from[g] < 0 && g !== s) return null;
  const path = []; for (let i = g; i >= 0 && i !== s; i = from[i]) path.push(i); path.reverse();
  return path;
}
// valida a base do time t: 0 ok · 1 inimigo não alcança/não sai com a bandeira · 2 seu time não sai da base
export function baseOk(m, t) {
  const c = { x: W / 2, y: H / 2 }, z = ZONE[t];
  if (!astar(navGrid(m, 1 - t), c.x, c.y, z.x, z.y, 1)) return 1;
  if (!astar(navGrid(m, t), z.x, z.y, c.x, c.y)) return 2;
  return 0;
}
// abre brechas: garante que `forTeam` alcance a bandeira do time `t` partindo do centro
export function carve(m, t, forTeam) {
  const from = forTeam === t ? ZONE[t] : { x: W / 2, y: H / 2 }, to = forTeam === t ? { x: W / 2, y: H / 2 } : ZONE[t];
  if (astar(navGrid(m, forTeam), from.x, from.y, to.x, to.y, 1)) return 0;
  const path = astar(navGrid(m, forTeam, { soft: 1 }), from.x, from.y, to.x, to.y, 1) || [];
  let n = 0;
  for (const i of path) {
    const x = (i % MW) * TILE + 8, y = ((i / MW) | 0) * TILE + 8;
    for (const j of [i, i + 1, i - 1, i + MW, i - MW]) if (m.grid[j] === 1) { m.grid[j] = 0; m.gt[j] = -1; n++; }
    m.objs = m.objs.filter(o => {
      if (o.fixed || !['crate', 'pillar', 'bumper', 'barrier'].includes(o.k) || (o.k === 'barrier' && o.t === forTeam)) return true;
      const b = objBox(o); const hit = circRect(x, y, 14, b); if (hit) n++; return !hit;
    });
  }
  return n;
}

// ---------- ESTADO DE PARTIDA ----------
export function newPlayer(id, ci, team, bot) {
  return { id, ci, team, bot: bot ? { diff: bot, t: 0, seen: {}, path: null, pi: 0, role: 'atk', order: null, react: 0, stuck: 0, lx: 0, ly: 0 } : null,
    x: 0, y: 0, vx: 0, vy: 0, kx: 0, ky: 0, ang: team ? Math.PI : 0, in: { mx: 0, my: 0, ang: 0, lmb: 0, dn: 0, qn: 0, en: 0 }, ld: 0, lq: 0, le: 0,
    ch: -1, pt: 9, pc: 0, cdp: 0, cdd: 0, cds: 0, cde: 0, dt: 0, sh: 0, st: 0, fall: 0, resp: 0, pcd: 0, carry: -1, nop: 0, puls: 0,
    s: { caps: 0, grabs: 0, rets: 0, ko: 0, falls: 0 } };
}
export function newMatch(map, players, cfg) {
  const S = { phase: 'play', map, players, cfg, time: 0, caps: [0, 0], left: cfg.mode === 'time' ? cfg.minutes * 60 : 0, over: false, ot: false,
    flags: [0, 1].map(t => ({ t, st: 'home', x: ZONE[t].x, y: ZONE[t].y, c: -1, vx: 0, vy: 0, lock: 0, lockId: -1 })), ev: [], end: null, countdown: 3 };
  for (const o of map.objs) { if (o.k === 'mine') o.arm = 0; o.known = [o.t === 0, o.t === 1]; }
  S.navs = [navGrid(map, 0), navGrid(map, 1)];
  players.forEach((p, i) => spawn(S, p, i));
  assignRoles(S);
  return S;
}
function spawn(S, p, i = Math.random() * 8) {
  const z = ZONE[p.team], a = (i * 2.4) % (Math.PI * 2);
  p.x = z.x + Math.cos(a) * 20; p.y = z.y + Math.sin(a) * 20; p.vx = p.vy = p.kx = p.ky = 0; p.fall = 0; p.resp = 0; p.st = 0; p.ch = -1;
  p.ang = p.team ? Math.PI : 0;
}
function assignRoles(S) {
  for (const t of [0, 1]) {
    const bots = S.players.filter(p => p.team === t && p.bot), hum = S.players.filter(p => p.team === t && !p.bot).length;
    const n = bots.length + hum, def = n <= 1 ? 0 : Math.max(0, Math.round(n * 0.4) - (hum ? 0 : 0));
    bots.forEach((b, i) => b.bot.role = i < def ? 'def' : 'atk');
  }
}
const ev = (S, o) => S.ev.push(o);

// colisão círculo com tudo que é sólido para o time
function collide(S, p) {
  const m = S.map;
  const x0 = ((p.x - R) / TILE) | 0, x1 = ((p.x + R) / TILE) | 0, y0 = ((p.y - R) / TILE) | 0, y1 = ((p.y + R) / TILE) | 0;
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    if (tx < 0 || ty < 0 || tx >= MW || ty >= MH || !m.grid[ty * MW + tx]) continue;
    pushRect(p, [tx * TILE, ty * TILE, tx * TILE + TILE, ty * TILE + TILE]);
  }
  for (const o of m.objs) {
    if (o.k === 'crate' || (o.k === 'barrier' && o.t !== p.team)) { if (pushRect(p, objBox(o)) && o.k === 'barrier') ev(S, { e: 'sfx', s: 'barrier', x: p.x, y: p.y, q: 1 }); }
    else if (o.k === 'pillar' || o.k === 'bumper') {
      const d = Math.hypot(p.x - o.x, p.y - o.y), rr = o.r + R;
      if (d < rr && d > 0.01) {
        const nx = (p.x - o.x) / d, ny = (p.y - o.y) / d; p.x = o.x + nx * rr; p.y = o.y + ny * rr;
        if (o.k === 'bumper') { p.kx = nx * 300; p.ky = ny * 300; o.hit = S.time; ev(S, { e: 'sfx', s: 'bumper', x: o.x, y: o.y }); ev(S, { e: 'fx', f: 'ring', x: o.x, y: o.y, c: '#ffe14d' }); }
        else { const vn = p.kx * nx + p.ky * ny; if (vn < 0) { p.kx -= vn * nx * 1.5; p.ky -= vn * ny * 1.5; } }
      }
    }
  }
}
function pushRect(p, b) {
  const px = clamp(p.x, b[0], b[2]), py = clamp(p.y, b[1], b[3]);
  let dx = p.x - px, dy = p.y - py, d2 = dx * dx + dy * dy;
  if (d2 >= R * R) return false;
  if (d2 > 1e-6) { const d = Math.sqrt(d2); p.x = px + dx / d * R; p.y = py + dy / d * R; dx /= d; dy /= d; }
  else { // centro dentro: empurra pelo menor eixo
    const l = p.x - b[0], r = b[2] - p.x, t = p.y - b[1], bo = b[3] - p.y, mn = Math.min(l, r, t, bo);
    if (mn === l) { p.x = b[0] - R; dx = -1; dy = 0; } else if (mn === r) { p.x = b[2] + R; dx = 1; dy = 0; } else if (mn === t) { p.y = b[1] - R; dx = 0; dy = -1; } else { p.y = b[3] + R; dx = 0; dy = 1; }
  }
  const vn = p.kx * dx + p.ky * dy; if (vn < 0) { p.kx -= vn * dx * 1.6; p.ky -= vn * dy * 1.6; }
  return true;
}
const inRect = (x, y, b, s = 0) => x > b[0] + s && x < b[2] - s && y > b[1] + s && y < b[3] - s;

function dropFlag(S, p, why) {
  if (p.carry < 0) return; const f = S.flags[p.carry];
  f.st = 'dropped'; f.x = p.x; f.y = p.y; f.vx = p.vx * .3 + p.kx * .3; f.vy = p.vy * .3 + p.ky * .3; f.c = -1; f.lock = .5; f.lockId = p.id; p.carry = -1;
  ev(S, { e: 'sfx', s: 'drop', x: f.x, y: f.y }); ev(S, { e: 'msg', m: why ? `levou ${why} e soltou a bandeira dos ${f.t ? 'PRETOS' : 'BRANCOS'}!` : `a bandeira dos ${f.t ? 'PRETOS' : 'BRANCOS'} não passa pelo portal!`, t: p.team, ci: p.ci });
}
function returnFlag(S, f, p) {
  f.st = 'home'; f.x = ZONE[f.t].x; f.y = ZONE[f.t].y; f.c = -1; f.vx = f.vy = 0;
  ev(S, { e: 'sfx', s: 'return', x: f.x, y: f.y }); ev(S, { e: 'fx', f: 'ring', x: f.x, y: f.y, c: f.t ? '#ff3df0' : '#38f2ff' });
  ev(S, { e: 'msg', m: p ? `recuperou a bandeira dos ${f.t ? 'PRETOS' : 'BRANCOS'}!` : `A bandeira dos ${f.t ? 'PRETOS' : 'BRANCOS'} voltou pra casa.`, t: f.t, ci: p ? p.ci : -1 });
}

function punch(S, p) {
  const c = clamp((p.ch) / P.CHARGE_T, 0, 1); p.ch = -1; p.pt = 0; p.pc = c; p.cdp = P.PUNCH_CD;
  const full = c >= 1; let hit = false;
  for (const q of S.players) {
    if (q.team === p.team || q.fall || q.resp) continue;
    const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
    if (d > R * 2 + P.REACH + c * 5) continue;
    let da = Math.atan2(dy, dx) - p.ang; da = Math.atan2(Math.sin(da), Math.cos(da));
    if (Math.abs(da) > 1.3) continue; // arco do corte de sabre
    hit = true;
    const nx = dx / (d || 1), ny = dy / (d || 1);
    if (q.sh > 0) { p.kx -= nx * 160; p.ky -= ny * 160; ev(S, { e: 'sfx', s: 'block', x: q.x, y: q.y }); ev(S, { e: 'fx', f: 'spark', x: q.x - nx * 6, y: q.y - ny * 6, c: '#9ff' }); continue; }
    const k = 150 + 300 * c; q.kx += nx * k; q.ky += ny * k; q.ch = -1;
    ev(S, { e: 'sfx', s: full ? 'heavy' : 'hit', x: q.x, y: q.y, v: c }); ev(S, { e: 'fx', f: full ? 'boom' : 'hit', x: q.x - nx * 5, y: q.y - ny * 5, c: COLORS[p.ci].c });
    if (full) { q.st = 0.75; p.s.ko++; ev(S, { e: 'shake', v: 4, x: q.x, y: q.y }); if (q.carry >= 0) dropFlag(S, q, 'CORTE MÁXIMO'); }
  }
  if (!hit) ev(S, { e: 'sfx', s: full ? 'swingH' : 'swing', x: p.x, y: p.y });
}

export function step(S, dt) {
  if (S.end) return;
  if (S.countdown > 0) { const b = Math.ceil(S.countdown); S.countdown -= dt; if (Math.ceil(S.countdown) !== b) ev(S, { e: 'sfx', s: S.countdown <= 0 ? 'go' : 'beep' }); if (S.countdown > 0) return; }
  S.time += dt;
  if (S.cfg.mode === 'time' && !S.ot) { S.left -= dt; if (S.left <= 0) { S.left = 0; if (S.caps[0] !== S.caps[1]) return finish(S); S.ot = true; ev(S, { e: 'msg', m: 'EMPATE! PRORROGAÇÃO — quem capturar primeiro vence!', t: -1 }); ev(S, { e: 'sfx', s: 'overtime' }); } }
  for (const p of S.players) if (p.bot) think(S, p, dt);
  for (const p of S.players) updatePlayer(S, p, dt);
  // bolinha x bolinha
  const ps = S.players;
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
    const a = ps[i], b = ps[j]; if (a.fall || b.fall || a.resp || b.resp) continue;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d < R * 2 && d > 0.01) { const o = (R * 2 - d) / 2, nx = dx / d, ny = dy / d; a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o;
      const rv = (b.kx - a.kx) * nx + (b.ky - a.ky) * ny; if (rv < 0) { a.kx += rv * nx * .5; a.ky += rv * ny * .5; b.kx -= rv * nx * .5; b.ky -= rv * ny * .5; } }
  }
  for (const p of ps) if (!p.fall && !p.resp) collide(S, p);
  // minas
  for (const o of S.map.objs) {
    if (o.k !== 'mine') continue;
    if (o.arm > 0) { o.arm -= dt; continue; }
    for (const p of ps) {
      if (p.team === o.t || p.fall || p.resp || dist2(p.x, p.y, o.x, o.y) > 13 * 13) continue;
      o.arm = 8; o.known[p.team] = true; S.navs[p.team] = navGrid(S.map, p.team);
      for (const q of ps) { const d = Math.hypot(q.x - o.x, q.y - o.y); if (d < 34 && q.team !== o.t) { q.st = 1.2; q.kx += (q.x - o.x) / (d || 1) * 260; q.ky += (q.y - o.y) / (d || 1) * 260; if (q.carry >= 0) dropFlag(S, q, 'MINA'); } }
      ev(S, { e: 'sfx', s: 'mine', x: o.x, y: o.y }); ev(S, { e: 'fx', f: 'zap', x: o.x, y: o.y, c: o.t ? '#ff3df0' : '#38f2ff' }); ev(S, { e: 'shake', v: 6, x: o.x, y: o.y });
      break;
    }
  }
  // bandeiras
  for (const f of S.flags) {
    if (f.lock > 0) f.lock -= dt;
    if (f.st === 'carried') { const c = ps.find(p => p.id === f.c); if (!c) { f.st = 'dropped'; continue; } f.x = c.x; f.y = c.y;
      const own = S.flags[c.team];
      if (own.st === 'home' && dist2(c.x, c.y, ZONE[c.team].x, ZONE[c.team].y) < CAP_R * CAP_R) capture(S, c, f);
      continue; }
    if (f.st === 'dropped') {
      f.x += f.vx * dt; f.y += f.vy * dt; const k = Math.exp(-4 * dt); f.vx *= k; f.vy *= k;
      f.x = clamp(f.x, TILE + 4, W - TILE - 4); f.y = clamp(f.y, TILE + 4, H - TILE - 4);
      const tx = (f.x / TILE) | 0, ty = (f.y / TILE) | 0; if (S.map.grid[ty * MW + tx]) { f.x -= f.vx * dt * 2; f.y -= f.vy * dt * 2; f.vx = -f.vx * .3; f.vy = -f.vy * .3; }
      for (const o of S.map.objs) if (o.k === 'pit' && inRect(f.x, f.y, objBox(o), 2)) { returnFlag(S, f); break; }
      if (f.st !== 'dropped') continue;
    }
    for (const p of ps) {
      if (p.fall || p.resp || p.st > 0 || dist2(p.x, p.y, f.x, f.y) > (f.st === 'home' ? 15 * 15 : 13 * 13)) continue;
      if (p.team === f.t) { if (f.st === 'dropped') { returnFlag(S, f, p); p.s.rets++; } continue; }
      if (p.carry >= 0 || (f.lock > 0 && f.lockId === p.id)) continue;
      f.st = 'carried'; f.c = p.id; p.carry = f.t; p.s.grabs++;
      ev(S, { e: 'sfx', s: 'grab', x: f.x, y: f.y }); ev(S, { e: 'msg', m: `pegou a bandeira dos ${f.t ? 'PRETOS' : 'BRANCOS'}!`, t: p.team, ci: p.ci });
      if (p.bot && Math.random() < .5) say(S, p, 2);
      break;
    }
  }
}
function capture(S, p, f) {
  S.caps[p.team]++; p.s.caps++; p.carry = -1;
  f.st = 'home'; f.x = ZONE[f.t].x; f.y = ZONE[f.t].y; f.c = -1;
  ev(S, { e: 'sfx', s: 'capture', x: p.x, y: p.y, t: p.team }); ev(S, { e: 'fx', f: 'firework', x: p.x, y: p.y, c: p.team ? '#ff3df0' : '#38f2ff' }); ev(S, { e: 'shake', v: 8 });
  ev(S, { e: 'msg', m: `CAPTUROU! ${S.caps[0]} × ${S.caps[1]}`, t: p.team, ci: p.ci, big: 1 });
  if (S.ot || (S.cfg.mode === 'caps' && S.caps[p.team] >= S.cfg.caps)) finish(S);
}
function finish(S) {
  const w = S.caps[0] === S.caps[1] ? -1 : S.caps[0] > S.caps[1] ? 0 : 1;
  S.end = { w, caps: [...S.caps] }; ev(S, { e: 'sfx', s: 'end' }); ev(S, { e: 'end', w });
}

function updatePlayer(S, p, dt) {
  const inp = p.in;
  for (const k of ['cdp', 'cdd', 'cds', 'cde', 'dt', 'sh', 'st', 'pcd', 'puls']) if (p[k] > 0) p[k] -= dt;
  p.pt += dt;
  if (p.resp > 0) { p.resp -= dt; if (p.resp <= 0) { spawn(S, p); ev(S, { e: 'fx', f: 'spawn', x: p.x, y: p.y, c: p.team ? '#ff3df0' : '#38f2ff' }); } p.ld = inp.dn; p.lq = inp.qn; p.le = inp.en; return; }
  if (p.fall > 0) { p.fall -= dt; p.x += p.vx * dt * .3; p.y += p.vy * dt * .3; if (p.fall <= 0) { p.resp = 1.6; p.x = -999; } p.ld = inp.dn; p.lq = inp.qn; p.le = inp.en; return; }
  const free = p.st <= 0;
  let mx = inp.mx, my = inp.my; const ml = Math.hypot(mx, my); if (ml > 1) { mx /= ml; my /= ml; }
  if (free) p.ang = inp.ang;
  // modificadores de terreno
  let sp = P.SPEED * (p.carry >= 0 ? P.CARRY : 1) * (p.ch >= 0 ? .82 : 1) * (p.sh > 0 ? .7 : 1);
  let bx = 0, by = 0;
  for (const o of S.map.objs) {
    if (o.k === 'slime' && o.t !== p.team && inRect(p.x, p.y, objBox(o))) sp *= .45;
    else if (o.k === 'booster' && inRect(p.x, p.y, objBox(o), -3)) { const d = [[1, 0], [0, 1], [-1, 0], [0, -1]][o.dir || 0]; bx += d[0]; by += d[1]; }
    else if (o.k === 'pit' && p.dt <= 0 && inRect(p.x, p.y, objBox(o), 3)) {
      p.fall = .7; p.s.falls++; p.ch = -1;
      if (p.carry >= 0) { const f = S.flags[p.carry]; p.carry = -1; returnFlag(S, f); }
      ev(S, { e: 'sfx', s: 'fall', x: p.x, y: p.y }); return;
    } else if (o.k === 'portal' && p.pcd <= 0 && dist2(p.x, p.y, o.x, o.y) < 9 * 9) {
      const b = S.map.objs.find(q => q.id === o.link); if (!b) continue;
      if (p.carry >= 0) { const f = S.flags[p.carry], vl0 = Math.hypot(p.vx, p.vy) || 1; dropFlag(S, p, null); f.x = o.x - p.vx / vl0 * 16; f.y = o.y - p.vy / vl0 * 16; f.vx = f.vy = 0; f.lock = 1.2; }
      ev(S, { e: 'fx', f: 'warp', x: p.x, y: p.y, c: '#b46bff' });
      const vl = Math.hypot(p.vx, p.vy) || 1; p.x = b.x + p.vx / vl * 12; p.y = b.y + p.vy / vl * 12; p.pcd = 1; b.pcd = o.pcd = S.time;
      ev(S, { e: 'sfx', s: 'portal', x: p.x, y: p.y }); ev(S, { e: 'fx', f: 'warp', x: p.x, y: p.y, c: '#b46bff' }); break;
    }
  }
  const tx = free ? mx * sp : 0, ty = free ? my * sp : 0;
  const a = 1 - Math.exp(-14 * dt); p.vx += (tx - p.vx) * a; p.vy += (ty - p.vy) * a;
  if (bx || by) { p.kx += bx * 520 * dt; p.ky += by * 520 * dt; }
  const kd = Math.exp(-(p.dt > 0 ? 1.5 : 5) * dt); p.kx *= kd; p.ky *= kd;
  p.x += (p.vx + p.kx) * dt; p.y += (p.vy + p.ky) * dt;
  if (!free) { p.ch = -1; p.ld = inp.dn; p.lq = inp.qn; p.le = inp.en; return; }
  // ações
  if (inp.lmb && p.ch < 0 && p.cdp <= 0 && p.sh <= 0) { p.ch = 0; }
  if (p.ch >= 0) { const was = p.ch < P.CHARGE_T; p.ch += dt; if (was && p.ch >= P.CHARGE_T) ev(S, { e: 'sfx', s: 'full', x: p.x, y: p.y, id: p.id }); if (!inp.lmb) punch(S, p); }
  if (inp.dn !== p.ld && p.cdd <= 0) {
    let dx = mx, dy = my; if (!dx && !dy) { dx = Math.cos(p.ang); dy = Math.sin(p.ang); }
    const l = Math.hypot(dx, dy); p.kx = dx / l * P.DASH; p.ky = dy / l * P.DASH; p.dt = .2; p.cdd = p.carry >= 0 ? 1.6 : P.DASH_CD;
    ev(S, { e: 'sfx', s: 'dash', x: p.x, y: p.y }); ev(S, { e: 'fx', f: 'dust', x: p.x, y: p.y, c: '#c9b38a', a: Math.atan2(dy, dx) });
  }
  if (inp.qn !== p.lq && p.cds <= 0) { p.sh = P.SHIELD_T; p.cds = P.SHIELD_CD; p.ch = -1; ev(S, { e: 'sfx', s: 'shield', x: p.x, y: p.y }); }
  if (inp.en !== p.le && p.cde <= 0) {
    if (p.carry >= 0) { // arremessa a bandeira
      const f = S.flags[p.carry]; p.carry = -1; f.st = 'dropped'; f.c = -1; f.x = p.x + Math.cos(p.ang) * 10; f.y = p.y + Math.sin(p.ang) * 10;
      f.vx = Math.cos(p.ang) * 300 + p.vx; f.vy = Math.sin(p.ang) * 300 + p.vy; f.lock = .7; f.lockId = p.id; p.cde = 1.5;
      ev(S, { e: 'sfx', s: 'throw', x: p.x, y: p.y });
    } else { // pulso de varredura
      p.cde = P.PULSE_CD; p.puls = 0.6; let found = 0;
      for (const o of S.map.objs) if ((o.k === 'mine' || o.k === 'holo') && o.t !== p.team && dist2(o.x, o.y, p.x, p.y) < P.PULSE_R ** 2) { if (!o.known[p.team]) found++; o.known[p.team] = true; }
      if (found) S.navs[p.team] = navGrid(S.map, p.team);
      ev(S, { e: 'sfx', s: 'pulse', x: p.x, y: p.y }); ev(S, { e: 'fx', f: 'pulse', x: p.x, y: p.y, c: p.team ? '#ff3df0' : '#38f2ff', id: p.id });
    }
  }
  p.ld = inp.dn; p.lq = inp.qn; p.le = inp.en;
}

export function say(S, p, n) { p.bub = { n, t: S.time }; ev(S, { e: 'chat', id: p.id, n }); if (!p.bot) orderBots(S, p, n); }
function orderBots(S, p, n) {
  const mates = S.players.filter(q => q.bot && q.team === p.team).sort((a, b) => dist2(a.x, a.y, p.x, p.y) - dist2(b.x, b.y, p.x, p.y));
  if (!mates.length) return;
  const take = n === 3 ? mates.slice(0, 2) : mates.slice(0, 1);
  for (const b of take) { b.bot.order = { n, id: p.id, until: S.time + 14 }; if (Math.random() < .7) setTimeout(() => say(S, b, n === 3 ? 0 : n === 0 ? 0 : 1), 0); }
}

// ---------- IA DOS BOTS ----------
const PROF = {
  ruim:   { react: .5, think: .9, aim: .45, disc: .25, dodge: .05, dash: .1, pulse: .05, lead: 0, jitter: .5 },
  normal: { react: .3, think: .6, aim: .22, disc: .6, dodge: .22, dash: .3, pulse: .25, lead: .3, jitter: .25 },
  bom:    { react: .18, think: .4, aim: .1, disc: .85, dodge: .45, dash: .5, pulse: .5, lead: .6, jitter: .1 },
  mestre: { react: .09, think: .25, aim: .04, disc: 1, dodge: .7, dash: .7, pulse: .8, lead: 1, jitter: .03 },
};
function los(S, team, x0, y0, x1, y1) {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 8), c = S.navs[team].c;
  for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (c[ti(x, y)] === Infinity) return false;
    const ox = (x1 - x0) / d * 0, oy = 0; void ox; void oy; }
  // corredor com a largura da bolinha
  const nx = -(y1 - y0) / (d || 1) * (R - 1), ny = (x1 - x0) / (d || 1) * (R - 1);
  for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (c[ti(x + nx, y + ny)] === Infinity || c[ti(x - nx, y - ny)] === Infinity) return false; }
  return true;
}
function think(S, p, dt) {
  const B = p.bot, pr = PROF[B.diff] || PROF.normal, inp = p.in;
  if (p.fall || p.resp) { inp.mx = inp.my = 0; inp.lmb = 0; return; }
  // percepção com atraso humano
  B.react -= dt;
  if (B.react <= 0) { B.react = pr.react * (0.7 + Math.random() * .6); for (const q of S.players) if (q.team !== p.team) B.seen[q.id] = { x: q.x + (q.vx + q.kx) * pr.react * pr.lead, y: q.y + (q.vy + q.ky) * pr.react * pr.lead, ch: q.ch, carry: q.carry, ok: !q.fall && !q.resp }; }
  B.t -= dt;
  const my = S.flags[p.team], en = S.flags[1 - p.team];
  const enemies = S.players.filter(q => q.team !== p.team && B.seen[q.id] && B.seen[q.id].ok);
  let near = null, nd = 1e9; for (const q of enemies) { const s = B.seen[q.id], d = Math.hypot(s.x - p.x, s.y - p.y); if (d < nd) { nd = d; near = q; } }
  // ----- objetivo (decidido a cada "think")
  if (B.t <= 0 || !B.goal) {
    B.t = pr.think * (0.8 + Math.random() * .4);
    let g = null, mode = 'go';
    const ord = B.order && B.order.until > S.time ? B.order : null, leader = ord && S.players.find(q => q.id === ord.id);
    const mates = S.players.filter(q => q.team === p.team);
    const rank = (x, y) => mates.filter(q => !q.fall && !q.resp).sort((a, b) => dist2(a.x, a.y, x, y) - dist2(b.x, b.y, x, y)).indexOf(p);
    if (p.carry >= 0) { g = ZONE[p.team]; mode = 'carry'; if (my.st !== 'home' && dist2(p.x, p.y, g.x, g.y) < 70 * 70) { g = { x: g.x + (p.team ? 30 : -30), y: g.y + Math.sin(S.time) * 30 }; } }
    else if (my.st === 'dropped' && rank(my.x, my.y) < 2) { g = my; mode = 'ret'; }
    else if (my.st === 'carried' && rank(my.x, my.y) < Math.max(2, mates.length - 1)) { const c = S.players.find(q => q.id === my.c); const s = c && B.seen[c.id]; g = s ? { x: s.x, y: s.y } : my; mode = 'hunt'; B.target = c; }
    else if (en.st === 'dropped' && rank(en.x, en.y) < 2) { g = en; mode = 'grab'; }
    else if (ord && leader && ord.n === 0) { g = { x: leader.x - Math.cos(leader.ang) * 20, y: leader.y - Math.sin(leader.ang) * 20 }; mode = 'escort'; }
    else if (ord && leader && ord.n === 3) { g = leader; mode = 'escort'; }
    else if (en.st === 'carried') { const c = S.players.find(q => q.id === en.c); if (c && c !== p) { g = { x: c.x + (p.team ? 1 : -1) * 18, y: c.y + Math.sin(p.id) * 18 }; mode = 'escort'; } }
    if (!g) {
      const role = ord ? (ord.n === 1 ? 'def' : 'atk') : B.role;
      if (role === 'def') {
        const z = ZONE[p.team], intr = enemies.filter(q => { const s = B.seen[q.id]; return p.team ? s.x > MID[0] : s.x < MID[1]; });
        if (intr.length) { const q = intr.sort((a, b) => dist2(B.seen[a.id].x, B.seen[a.id].y, z.x, z.y) - dist2(B.seen[b.id].x, B.seen[b.id].y, z.x, z.y))[0]; g = B.seen[q.id]; mode = 'hunt'; B.target = q; }
        else { const a = S.time * .3 + p.id; g = { x: z.x + (p.team ? -1 : 1) * (70 + Math.sin(a) * 30), y: z.y + Math.cos(a * 1.3) * 80 }; mode = 'patrol'; }
      } else { g = en.st === 'home' ? ZONE[1 - p.team] : en; mode = 'atk'; }
    }
    B.mode = mode;
    const gx = g.x, gy = g.y;
    if (!B.goal || Math.hypot(gx - B.goal.x, gy - B.goal.y) > 24 || !B.path || B.repath) {
      B.goal = { x: gx, y: gy }; B.repath = 0;
      const path = astar(S.navs[p.team], p.x, p.y, gx, gy, p.carry >= 0);
      B.path = path ? path.map(i => ({ x: (i % MW) * TILE + 8, y: ((i / MW) | 0) * TILE + 8, i })) : null; B.pi = 0;
      if (B.path && B.path.length) B.path[B.path.length - 1] = { x: gx, y: gy };
    }
    if (pr.pulse > Math.random() * 3 && p.cde <= 0 && p.carry < 0 && (p.team ? p.x < MID[0] : p.x > MID[1])) inp.en++;
  }
  // ----- navegação
  let tx = B.goal ? B.goal.x : p.x, ty = B.goal ? B.goal.y : p.y;
  if (B.path && B.path.length) {
    while (B.pi < B.path.length - 1 && dist2(p.x, p.y, B.path[B.pi].x, B.path[B.pi].y) < 10 * 10) B.pi++;
    for (let k = Math.min(B.path.length - 1, B.pi + 4); k > B.pi; k--) { const w = B.path[k]; if (Math.abs(w.i - B.path[k - 1].i) < MW + 2 && los(S, p.team, p.x, p.y, w.x, w.y)) { B.pi = k; break; } }
    const w = B.path[B.pi]; tx = w.x; ty = w.y;
    if (dist2(p.x, p.y, tx, ty) > 140 * 140) B.repath = 1;
  }
  // ----- combate
  inp.lmb = p.ch >= 0 ? 1 : 0;
  let aimX = tx, aimY = ty;
  if (near && nd < 90 && los(S, p.team, p.x, p.y, B.seen[near.id].x, B.seen[near.id].y)) {
    const s = B.seen[near.id]; aimX = s.x; aimY = s.y;
    const reach = R * 2 + P.REACH;
    const hunting = B.mode === 'hunt' || B.mode === 'patrol' || B.mode === 'escort' || B.mode === 'ret' || nd < 40;
    if (p.carry >= 0) { // carregando: foge e esquiva
      if (nd < 34 && p.cdd <= 0 && Math.random() < pr.dash * dt * 8) { const a = Math.atan2(ty - p.y, tx - p.x); inp.ang = a; inp.dn++; }
      if (near.ch > .3 && nd < 30 && p.cds <= 0 && Math.random() < pr.dodge * dt * 6) inp.qn++;
      // passe para aliado (mestre/bom)
      if (pr.lead > .5 && nd < 30 && p.cde <= 0) { const m = S.players.find(q => q.team === p.team && q !== p && !q.fall && !q.resp && dist2(q.x, q.y, p.x, p.y) < 90 * 90 && dist2(q.x, q.y, near.x, near.y) > 60 * 60); if (m && Math.random() < dt * 4) { inp.ang = Math.atan2(m.y - p.y, m.x - p.x); inp.en++; } }
    } else if (hunting) {
      tx = s.x; ty = s.y;
      if (nd < 70 && p.ch < 0 && p.cdp <= 0) inp.lmb = 1;
      const full = p.ch >= P.CHARGE_T, needFull = s.carry >= 0 || Math.random() < pr.disc;
      if (p.ch >= 0 && nd < reach + 2 && (full || (!needFull && p.ch > .12) || (p.ch > .2 && Math.random() < (1 - pr.disc) * dt * 10))) inp.lmb = 0;
      if (full && nd > reach && nd < reach + 30 && p.cdd <= 0 && Math.random() < pr.dash * dt * 3) { inp.dn++; }
      if (nd < reach + 4 && p.ch >= 0 && p.ch < P.CHARGE_T * .8 && s.ch < 0 && pr.disc > .5) { tx = p.x - (s.x - p.x); ty = p.y - (s.y - p.y); } // recua enquanto carrega
    }
    if (near.ch > .35 && nd < 32 && p.cdd <= 0 && Math.random() < pr.dodge * dt * 5) { const a = Math.atan2(s.y - p.y, s.x - p.x) + (Math.random() < .5 ? 1.6 : -1.6); inp.mx = Math.cos(a); inp.my = Math.sin(a); inp.dn++; return; }
    if (near.ch > .4 && nd < 26 && p.cds <= 0 && p.ch < 0 && Math.random() < pr.dodge * dt * 3) inp.qn++;
  }
  // direção de movimento + desvio de aliados
  let dx = tx - p.x, dy = ty - p.y; const dl = Math.hypot(dx, dy);
  if (dl > 3) { dx /= dl; dy /= dl; } else { dx = dy = 0; }
  for (const q of S.players) if (q !== p && q.team === p.team) { const ex = p.x - q.x, ey = p.y - q.y, e = Math.hypot(ex, ey); if (e < 20 && e > .1) { dx += ex / e * .4; dy += ey / e * .4; } }
  // preso?
  B.stuck = Math.hypot(p.x - B.lx, p.y - B.ly) < 0.4 && dl > 8 ? B.stuck + dt : 0; B.lx = p.x; B.ly = p.y;
  if (B.stuck > .6) { B.repath = 1; B.t = 0; dx += Math.random() - .5; dy += Math.random() - .5; if (B.stuck > 1.2 && p.cdd <= 0) { inp.dn++; B.stuck = 0; } }
  const j = pr.jitter; inp.mx = dx + (Math.random() - .5) * j; inp.my = dy + (Math.random() - .5) * j;
  // dash de travessia
  if (p.carry < 0 && dl > 120 && p.cdd <= 0 && B.mode === 'atk' && Math.random() < pr.dash * dt * .6 && B.path && los(S, p.team, p.x, p.y, p.x + dx * 60, p.y + dy * 60)) { inp.ang = Math.atan2(dy, dx); inp.dn++; }
  inp.ang = Math.atan2(aimY - p.y, aimX - p.x) + (Math.random() - .5) * pr.aim;
}

// ---------- SNAPSHOT (rede) ----------
export function snap(S) {
  return {
    p: S.players.map(p => [p.id, Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, Math.round(p.ang * 100) / 100, p.ch >= 0 ? Math.round(p.ch * 100) / 100 : -1, Math.round(p.pt * 100) / 100, Math.round(p.pc * 100) / 100,
      p.st > 0 ? 1 : 0, p.sh > 0 ? 1 : 0, p.dt > 0 ? 1 : 0, p.fall > 0 ? Math.round(p.fall * 100) / 100 : 0, p.resp > 0 ? 1 : 0, p.carry, Math.round(Math.max(0, p.cdd) * 10) / 10,
      Math.round(Math.max(0, p.cds) * 10) / 10, Math.round(Math.max(0, p.cde) * 10) / 10, Math.round(p.vx), Math.round(p.vy)]),
    f: S.flags.map(f => [f.st === 'home' ? 0 : f.st === 'carried' ? 1 : 2, Math.round(f.x), Math.round(f.y), f.c]),
    m: S.map.objs.filter(o => o.k === 'mine' || o.k === 'holo').map(o => [o.id, o.arm > 0 ? 1 : 0, (o.known[0] ? 1 : 0) | (o.known[1] ? 2 : 0)]),
    c: S.caps, l: Math.round(S.left * 10) / 10, ot: S.ot ? 1 : 0, cd: Math.max(0, Math.round(S.countdown * 10) / 10), tm: Math.round(S.time * 100) / 100,
    st: S.players.map(p => [p.s.caps, p.s.grabs, p.s.rets, p.s.ko, p.s.falls]),
  };
}
