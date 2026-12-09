// ===== FLAGS — editor da fase de preparação =====
import { TILE, MW, MH, W, H, ZONE, NOBUILD_R, BUILD_X, ELEMENTS, BUDGET, TEAM, clamp } from './config.js';
import { objBox, canPlace, canWall, wallLine, spent } from './sim.js';
import { play } from './audio.js';

export class Editor {
  constructor(rend, team, getMap, send, onSel) {
    this.r = rend; this.team = team; this.getMap = getMap; this.send = send; this.onSel = onSel;
    this.tool = null; this.drag = null; this.place = null; this.sel = null; this.paint = null; this.move = null; this.size = null; this.mouse = { x: 0, y: 0, in: false };
  }
  get map() { return this.getMap(); }
  world(e) { const [x, y] = this.r.toWorld(e.clientX, e.clientY); return { x, y }; }
  hit(x, y) {
    const objs = this.map.objs;
    for (let i = objs.length - 1; i >= 0; i--) { const o = objs[i]; if (o.t !== this.team || o.fixed) continue;
      if (o.w) { const b = objBox(o), e = Math.min(o.w, o.h) < 12 ? 4 : 1; if (x > b[0] - e && x < b[2] + e && y > b[1] - e - 6 && y < b[3] + e) return o; }
      else if (Math.hypot(x - o.x, y - o.y) < (o.r || 5) + 4) return o; }
    return null;
  }
  handles(o) {
    if (!o) return [];
    if (o.w) { const b = objBox(o); return [{ k: 'r', x: b[2], y: o.y }, { k: 'l', x: b[0], y: o.y }, { k: 'b', x: o.x, y: b[3] }, { k: 't', x: o.x, y: b[1] }]; }
    if (ELEMENTS[o.k].min) return [{ k: 'c', x: o.x + o.r, y: o.y }];
    return [];
  }
  selObj() { return this.sel != null ? this.map.objs.find(o => o.id === this.sel) : null; }
  select(o) { this.sel = o ? o.id : null; this.onSel(o); }
  setTool(t) { this.tool = t; this.place = null; if (t) this.select(null); }
  // arrastar item da paleta
  startDrag(k) { if (k === 'wall') { this.setTool(this.tool === 'wall' ? null : 'wall'); play('ui'); return; } this.drag = k; this.tool = null; this.place = null; this.select(null); }
  arm(k) { this.drag = null; this.place = this.place === k ? null : k; }
  down(e) {
    const p = this.world(e); this.mouse = { ...p, in: true };
    const tx = (p.x / TILE) | 0, ty = (p.y / TILE) | 0;
    if (this.place && e.button === 0 && this.hit(p.x, p.y)) this.place = null;
    if (this.place) { if (e.button === 0) { this.drag = this.place; this.dropAt(e); } else this.place = null; return; }
    if (e.button === 2) { const o = this.hit(p.x, p.y); if (o) { this.send({ o: 'del', id: o.id }); play('erase'); this.select(null); return; } this.paint = { a: [tx, ty], b: [tx, ty], on: 0 }; return; }
    if (e.button !== 0) return;
    if (this.tool === 'wall') { this.paint = { a: [tx, ty], b: [tx, ty], on: 1 }; return; }
    const so = this.selObj();
    for (const h of this.handles(so)) if (Math.hypot(h.x - p.x, h.y - p.y) < 5) { this.size = { id: so.id, k: h.k, o0: { ...so } }; return; }
    const o = this.hit(p.x, p.y);
    if (o) { this.select(o); this.move = { id: o.id, dx: o.x - p.x, dy: o.y - p.y, o0: { x: o.x, y: o.y } }; play('ui', null, null, .5); }
    else this.select(null);
  }
  moveE(e) {
    const p = this.world(e); this.mouse = { ...p, in: true };
    if (this.paint) { this.paint.b = [(p.x / TILE) | 0, (p.y / TILE) | 0]; return; }
    const m = this.map;
    if (this.move) { const o = m.objs.find(q => q.id === this.move.id); if (!o) return; const nx = Math.round((p.x + this.move.dx) / 4) * 4, ny = Math.round((p.y + this.move.dy) / 4) * 4;
      const n = { ...o, x: nx, y: ny }; if (canPlace(this.team, objBox(n))) { o.x = nx; o.y = ny; } this.onSel(o); }
    if (this.size) { const o = m.objs.find(q => q.id === this.size.id); if (!o) return; const o0 = this.size.o0, e2 = ELEMENTS[o.k], n = { ...o };
      const snap = v => Math.round(v / 8) * 8, mn = e2.thin ? 8 : e2.min;
      if (this.size.k === 'c') n.r = clamp(Math.round(Math.hypot(p.x - o.x, p.y - o.y)), e2.min, e2.max);
      else if (this.size.k === 'r' || this.size.k === 'l') { const fixed = this.size.k === 'r' ? o0.x - o0.w / 2 : o0.x + o0.w / 2; const w = clamp(snap(Math.abs(p.x - fixed)), mn, e2.max); n.w = w; n.x = this.size.k === 'r' ? fixed + w / 2 : fixed - w / 2; }
      else { const fixed = this.size.k === 'b' ? o0.y - o0.h / 2 : o0.y + o0.h / 2; const h = clamp(snap(Math.abs(p.y - fixed)), mn, e2.max); n.h = h; n.y = this.size.k === 'b' ? fixed + h / 2 : fixed - h / 2; }
      if (canPlace(this.team, objBox(n))) Object.assign(o, n); this.onSel(o); }
  }
  up(e) {
    const p = this.world(e);
    if (this.paint) {
      const tiles = wallLine(...this.paint.a, ...this.paint.b).filter(([x, y]) => this.paint.on ? canWall(this.map, this.team, x, y) : (this.map.grid[y * MW + x] === 1 && this.map.gt[y * MW + x] === this.team));
      if (tiles.length) { this.send({ o: 'walls', on: this.paint.on, tiles }); play(this.paint.on ? 'place' : 'erase'); } else if (this.paint.on) play('deny');
      this.paint = null; return;
    }
    if (this.move) { const o = this.map.objs.find(q => q.id === this.move.id); if (o && (o.x !== this.move.o0.x || o.y !== this.move.o0.y)) { const v = { x: o.x, y: o.y }; o.x = this.move.o0.x; o.y = this.move.o0.y; this.send({ o: 'set', id: o.id, v }); play('place'); this.r.fx({ f: 'place', x: v.x, y: v.y }); } this.move = null; return; }
    if (this.size) { const o = this.map.objs.find(q => q.id === this.size.id); if (o) { const v = { x: o.x, y: o.y, w: o.w, h: o.h, r: o.r }; Object.assign(o, this.size.o0); this.send({ o: 'set', id: o.id, v }); play('wall'); } this.size = null; return; }
  }
  dropAt(e) { // soltar item arrastado da paleta
    const k = this.drag; this.drag = null; if (!k) return;
    const p = this.world(e); const x = Math.round(p.x / 4) * 4, y = Math.round(p.y / 4) * 4;
    if (!this.ghostOk(k, x, y)) { play('deny'); return; }
    this.send({ o: 'add', k, x, y }); play('place'); this.r.fx({ f: 'place', x, y });
  }
  ghostOk(k, x, y) {
    const e = ELEMENTS[k]; if (BUDGET - spent(this.map, this.team) < e.cost) return false;
    const o = { x, y, ...(e.w ? { w: e.w, h: e.h } : { r: e.r }) }; if (!canPlace(this.team, objBox(o))) return false;
    if (k === 'portal') return canPlace(this.team, objBox({ x: x + 40, y, r: e.r })) || canPlace(this.team, objBox({ x: x - 40, y, r: e.r }));
    return true;
  }
  key(code) {
    const o = this.selObj();
    if (code === 'Escape') { this.setTool(null); this.drag = null; this.select(null); return true; }
    if (!o) return false;
    if (code === 'KeyR') { this.rotate(o); return true; }
    if (code === 'KeyF') { this.mirror(o); return true; }
    if (code === 'KeyD') { this.dup(o); return true; }
    if (code === 'Delete' || code === 'Backspace') { this.send({ o: 'del', id: o.id }); play('erase'); this.select(null); return true; }
    if (code === 'Equal' || code === 'NumpadAdd') { this.scale(o, 1); return true; }
    if (code === 'Minus' || code === 'NumpadSubtract') { this.scale(o, -1); return true; }
    return false;
  }
  dup(o) { const n0 = this.map.nid; this.send({ o: 'dup', id: o.id }); play('wall');
    let k = 0; const f = () => { const m = this.map, c = m.objs.filter(q => q.t === this.team && q.id >= n0 && (q.k !== 'portal' || q.main)).pop(); if (c) this.select(c); else if (++k < 8) setTimeout(f, 60); else play('deny'); }; f(); }
  rotate(o) { const v = o.w ? { w: o.h, h: o.w } : {}; if (o.dir != null) v.dir = (o.dir + 1) % 4; this.send({ o: 'set', id: o.id, v }); play('wall'); }
  mirror(o) { const v = {}; if (o.dir != null) v.dir = (o.dir + 2) % 4; else if (o.k === 'portal') { const b = this.map.objs.find(q => q.id === o.link); if (b) { this.send({ o: 'set', id: b.id, v: { x: o.x, y: o.y } }); v.x = b.x; v.y = b.y; } } else if (o.w) { v.x = o.x; } this.send({ o: 'set', id: o.id, v }); play('wall'); }
  scale(o, s) { const e = ELEMENTS[o.k]; if (!e.min) return; const v = o.w ? { w: o.w + s * 8, h: o.h + (o.h > 8 ? s * 8 : 0) } : { r: o.r + s * 2 }; this.send({ o: 'set', id: o.id, v }); play('wall'); }
  wheel(e) { const o = this.selObj() || this.hit(this.mouse.x, this.mouse.y); if (o) { this.scale(o, e.deltaY < 0 ? 1 : -1); return true; } return false; }

  drawWorld(x, t) {
    const T = this.team, m = this.map, nc = TEAM[T].neon;
    // grade da área construível
    x.globalAlpha = .07; x.fillStyle = nc;
    for (let tx = BUILD_X[T][0] / 16; tx <= BUILD_X[T][1] / 16; tx++) x.fillRect(tx * 16, 16, 1, H - 32);
    for (let ty = 1; ty < MH; ty++) x.fillRect(BUILD_X[T][0], ty * 16, BUILD_X[T][1] - BUILD_X[T][0], 1);
    x.globalAlpha = .5; x.strokeStyle = nc; x.setLineDash([4, 3]); x.lineDashOffset = -t * 10; x.strokeRect(BUILD_X[T][0] + .5, 16.5, BUILD_X[T][1] - BUILD_X[T][0] - 1, H - 33);
    x.strokeStyle = '#ff3b4e'; x.beginPath(); x.arc(ZONE[T].x, ZONE[T].y, NOBUILD_R, 0, 7); x.stroke(); x.setLineDash([]); x.globalAlpha = 1;
    x.globalAlpha = .07; x.fillStyle = '#ff3b4e'; x.beginPath(); x.arc(ZONE[T].x, ZONE[T].y, NOBUILD_R, 0, 7); x.fill(); x.globalAlpha = 1;
    // portais: linha de ligação
    for (const o of m.objs) if (o.k === 'portal' && o.main && o.t === T) { const b = m.objs.find(q => q.id === o.link); if (!b) continue; x.strokeStyle = '#b46bff88'; x.setLineDash([2, 3]); x.lineDashOffset = -t * 12; x.beginPath(); x.moveTo(o.x, o.y); x.lineTo(b.x, b.y); x.stroke(); x.setLineDash([]); }
    // setas das esteiras
    // pré-visualização de parede
    if (this.paint) {
      for (const [tx, ty] of wallLine(...this.paint.a, ...this.paint.b)) {
        const ok = this.paint.on ? canWall(m, T, tx, ty) : (m.grid[ty * MW + tx] === 1 && m.gt[ty * MW + tx] === T);
        x.globalAlpha = .55; x.fillStyle = this.paint.on ? (ok ? nc : '#ff3b4e') : (ok ? '#ff3b4e' : '#555'); x.fillRect(tx * 16 + 1, ty * 16 + 1, 14, 14); x.globalAlpha = 1;
      }
    } else if (this.tool === 'wall' && this.mouse.in) { const tx = (this.mouse.x / 16) | 0, ty = (this.mouse.y / 16) | 0; x.globalAlpha = .4 + Math.sin(t * 8) * .15; x.strokeStyle = canWall(m, T, tx, ty) ? nc : '#ff3b4e'; x.strokeRect(tx * 16 + .5, ty * 16 + .5, 15, 15); x.globalAlpha = 1; }
    // fantasma do item arrastado
    if ((this.drag || this.place) && this.mouse.in) {
      const k = this.drag || this.place, e = ELEMENTS[k], gx = Math.round(this.mouse.x / 4) * 4, gy = Math.round(this.mouse.y / 4) * 4, ok = this.ghostOk(k, gx, gy);
      x.globalAlpha = .45 + Math.sin(t * 10) * .1; x.fillStyle = ok ? nc : '#ff3b4e';
      if (e.w) x.fillRect(gx - e.w / 2, gy - e.h / 2, e.w, e.h); else { x.beginPath(); x.arc(gx, gy, e.r, 0, 7); x.fill(); if (k === 'portal') { x.beginPath(); x.arc(gx + 40, gy, e.r, 0, 7); x.fill(); } }
      x.globalAlpha = 1;
    }
    // seleção
    const o = this.selObj();
    if (o) { const b = objBox(o); x.strokeStyle = '#fff'; x.globalAlpha = .6 + Math.sin(t * 8) * .3; x.setLineDash([3, 2]); x.lineDashOffset = -t * 15; x.strokeRect(b[0] - 2.5, b[1] - 8.5, b[2] - b[0] + 5, b[3] - b[1] + 11); x.setLineDash([]); x.globalAlpha = 1;
      for (const h of this.handles(o)) { x.fillStyle = '#05050a'; x.fillRect(h.x - 3, h.y - 3, 7, 7); x.fillStyle = nc; x.fillRect(h.x - 2, h.y - 2, 5, 5); }
      if (o.k === 'portal') { const b2 = m.objs.find(q => q.id === o.link); if (b2) { x.strokeStyle = '#fff8'; x.strokeRect(b2.x - 10.5, b2.y - 10.5, 21, 21); } } }
    // passa o mouse sobre um objeto
    if (!this.drag && !this.place && !this.tool && this.mouse.in && !this.move) { const h = this.hit(this.mouse.x, this.mouse.y); if (h && h.id !== this.sel) { const b = objBox(h); x.strokeStyle = nc + '99'; x.strokeRect(b[0] - 1.5, b[1] - 7.5, b[2] - b[0] + 3, b[3] - b[1] + 9); } }
  }
}
