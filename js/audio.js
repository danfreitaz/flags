// ===== FLAGS — áudio procedural: trilha generativa cyberpunk + efeitos =====
let ac = null, master, mus, sfx, comp, rev, dly, noiseBuf, ambient = null;
const vol = { music: +(localStorage.flagsMus ?? .55), sfx: +(localStorage.flagsSfx ?? .8) };
export const listener = { x: 640, y: 384 };

export function initAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  ac = new (window.AudioContext || window.webkitAudioContext)();
  comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = .004; comp.release.value = .2;
  master = ac.createGain(); master.gain.value = .9; comp.connect(master); master.connect(ac.destination);
  mus = ac.createGain(); mus.gain.value = vol.music * .55; mus.connect(comp);
  sfx = ac.createGain(); sfx.gain.value = vol.sfx; sfx.connect(comp);
  // reverb com IR gerado
  rev = ac.createConvolver(); const len = ac.sampleRate * 2.8, ir = ac.createBuffer(2, len, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
  rev.buffer = ir; const rg = ac.createGain(); rg.gain.value = .35; rev.connect(rg); rg.connect(comp);
  // delay com feedback filtrado
  dly = ac.createDelay(2); const fb = ac.createGain(), lp = ac.createBiquadFilter(), dg = ac.createGain();
  fb.gain.value = .38; lp.type = 'lowpass'; lp.frequency.value = 2600; dg.gain.value = .3;
  dly.connect(lp); lp.connect(fb); fb.connect(dly); lp.connect(dg); dg.connect(comp); dg.connect(rev);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  setInterval(sched, 25);
}
export function setVol(k, v) { vol[k] = v; localStorage['flags' + (k === 'music' ? 'Mus' : 'Sfx')] = v; if (!ac) return; (k === 'music' ? mus : sfx).gain.setTargetAtTime(k === 'music' ? v * .55 : v, ac.currentTime, .05); }
export const getVol = k => vol[k];

// ---------- blocos ----------
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function env(g, t, a, peak, d, sus, r, end) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(sus, t + a, d); g.gain.setTargetAtTime(0.0001, end, r); }
function out(node, dest, pan = 0, sendRev = 0, sendDly = 0) {
  let n = node;
  if (pan) { const p = ac.createStereoPanner(); p.pan.value = pan; n.connect(p); n = p; }
  n.connect(dest);
  if (sendRev) { const g = ac.createGain(); g.gain.value = sendRev; n.connect(g); g.connect(rev); }
  if (sendDly) { const g = ac.createGain(); g.gain.value = sendDly; n.connect(g); g.connect(dly); }
}
function noise(t, dur, type, f, q, gain, dest, pan, rv = 0, a = .002, fEnd) {
  const s = ac.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = .8 + Math.random() * .4;
  const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); if (fEnd) fl.frequency.exponentialRampToValueAtTime(fEnd, t + dur); fl.Q.value = q;
  const g = ac.createGain(); env(g, t, a, gain, dur * .3, gain * .2, dur * .25, t + dur * .6);
  s.connect(fl); fl.connect(g); out(g, dest, pan, rv); s.start(t, Math.random()); s.stop(t + dur + .5);
}
function tone(t, f, dur, type, gain, dest, o = {}) {
  const osc = ac.createOscillator(); osc.type = type; osc.frequency.setValueAtTime(f, t);
  if (o.fEnd) osc.frequency.exponentialRampToValueAtTime(o.fEnd, t + (o.fT || dur));
  if (o.det) osc.detune.value = o.det;
  const g = ac.createGain(); env(g, t, o.a || .003, gain, o.d || dur * .3, o.s ?? gain * .3, o.r || dur * .3, t + dur);
  let n = osc;
  if (o.lp) { const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = o.q || 1; fl.frequency.setValueAtTime(o.lp, t); if (o.lpEnd) fl.frequency.exponentialRampToValueAtTime(o.lpEnd, t + (o.lpT || dur)); osc.connect(fl); n = fl; }
  if (o.vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 5.5; lg.gain.value = o.vib; l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + dur + 1); }
  n.connect(g); out(g, dest, o.pan || 0, o.rv || 0, o.dl || 0);
  osc.start(t); osc.stop(t + dur + (o.r || dur * .3) * 5 + .1);
  return osc;
}

// ---------- TRILHA GENERATIVA ----------
const SCALES = { aeolian: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], harm: [0, 2, 3, 5, 7, 8, 11] };
const PROGS = [[0, 5, 3, 4], [0, 3, 5, 4], [0, 6, 5, 6], [0, 5, 2, 4], [0, 3, 0, 4], [5, 3, 0, 4], [0, 1, 0, 6], [0, 4, 5, 3]];
const KICKS = ['x...x...x...x...', 'x.....x...x.....', 'x...x...x..x.x..', 'x..x..x...x..x..', 'x.......x.x.....'];
const BASSR = ['x.x.x.x.x.x.x.x.', 'x..x..x.x..x..x.', 'x...x.xx..x.x...', 'xx.x.xx.x.x.xx.x', 'x.....x.x.....x.'];
const M = { on: false, mood: 'menu', int: .3, target: .3, bpm: 100, step: 0, bar: 0, next: 0, root: 45, scale: SCALES.aeolian, prog: PROGS[0], sec: null, secLeft: 0, motif: null, lastLead: 0 };
const R = a => a[Math.floor(Math.random() * a.length)];
export function music(mood) { M.mood = mood; M.target = mood === 'menu' ? .3 : mood === 'build' ? .55 : mood === 'end' ? .25 : .8; if (!M.on) { M.on = true; newKey(); M.next = ac ? ac.currentTime + .1 : 0; M.secLeft = 0; } M.secLeft = Math.min(M.secLeft, 2); }
export function intensity(v) { M.boost = v; }
function newKey() { M.root = 40 + Math.floor(Math.random() * 9); M.scale = SCALES[R(Object.keys(SCALES))]; M.prog = R(PROGS); M.bpm = 92 + Math.floor(Math.random() * 20); }
function deg(d, oct = 0) { const s = M.scale, n = s.length; const o = Math.floor(d / n); return M.root + s[((d % n) + n) % n] + 12 * (o + oct); }
function newSection() {
  const I = Math.min(1, M.int + (M.boost || 0));
  const types = I < .4 ? ['ambient', 'intro', 'soft'] : I < .65 ? ['soft', 'groove', 'tense', 'break'] : ['groove', 'drive', 'drive', 'break', 'build', 'tense'];
  let type = R(types); if (M.sec && M.sec.type === type && Math.random() < .6) type = R(types);
  if (Math.random() < .22) newKey(); else if (Math.random() < .35) M.prog = R(PROGS);
  const L = { ambient: 'p', intro: 'pah', soft: 'phab', groove: 'pkshbaq', tense: 'kshbaqz', drive: 'kshbalqz', break: 'pal', build: 'khsbaq' }[type];
  M.sec = { type, L, kick: R(KICKS), bass: R(BASSR), arpRate: R([2, 2, 1, 4]), arpPat: Array.from({ length: 8 }, () => Math.floor(Math.random() * 5)), hatOpen: Math.random() < .5, swing: Math.random() * .08 };
  M.motif = Array.from({ length: 8 }, () => ({ d: Math.floor(Math.random() * 7) - 2, on: Math.random() < .55, len: R([1, 2, 2, 3]) }));
  M.secLeft = R([8, 8, 16]);
}
function sched() {
  if (!ac || !M.on) return;
  M.int += (M.target - M.int) * .02;
  const spb = 60 / M.bpm / 4;
  while (M.next < ac.currentTime + .12) {
    if (M.step % 16 === 0) { if (M.secLeft <= 0) newSection(); M.secLeft--; M.bar++; }
    playStep(M.next, M.step % 16, spb);
    M.next += spb * (M.step % 2 ? 1 - M.sec.swing : 1 + M.sec.swing); M.step++;
  }
}
function playStep(t, s, spb) {
  const S = M.sec, L = S.L, chordDeg = M.prog[(M.bar >> 1) % M.prog.length] ?? 0, d = mus;
  const has = c => L.includes(c), bar4 = M.bar % 4 === 3;
  if (has('p') && s === 0 && M.bar % 2 === 0) { // pad
    for (const k of [0, 2, 4, 6]) for (const det of [-9, 9]) tone(t, mtof(deg(chordDeg + k, 1)), spb * 30, 'sawtooth', .022, d, { a: 1.2, d: 2, s: .018, r: 1.2, lp: 900 + M.int * 900, det, rv: .5, pan: det / 30 });
  }
  if (has('k') && S.kick[s] === 'x' && !(bar4 && s > 11 && S.type !== 'drive')) { tone(t, 150, .35, 'sine', .9, d, { fEnd: 42, fT: .12, s: 0, d: .09, r: .12 }); noise(t, .02, 'highpass', 3000, .7, .15, d); }
  if (has('s') && (s === 4 || s === 12)) { noise(t, .18, 'bandpass', 1900, .9, .45, d, 0, .25); tone(t, 190, .1, 'triangle', .25, d, { fEnd: 140, s: 0 }); }
  if (has('s') && bar4 && s >= 13 && S.type === 'build') noise(t, .1, 'bandpass', 2200, 1, .25, d, 0, .2);
  if (has('h') && s % 2 === 0) noise(t, (S.hatOpen && s % 8 === 6) ? .22 : .04, 'highpass', 7500, .5, s % 4 === 2 ? .14 : .08, d, (s % 4 - 1.5) * .15);
  if (has('h') && M.int > .6 && s % 2 === 1 && Math.random() < .5) noise(t, .025, 'highpass', 9000, .5, .05, d, .3);
  if (has('b') && S.bass[s] === 'x') { const n = deg(chordDeg, -1) + (s % 8 === 6 && Math.random() < .3 ? 12 : 0); tone(t, mtof(n), spb * 1.6, 'sawtooth', .22, d, { lp: 180, lpEnd: 900 + M.int * 600, lpT: .03, q: 6, s: .08, d: .08, r: .06 }); tone(t, mtof(n - 12), spb * 1.6, 'square', .1, d, { lp: 300, s: .05 }); }
  if (has('a') && s % S.arpRate === 0) { const k = S.arpPat[(s / S.arpRate) % 8 | 0]; const n = deg(chordDeg + [0, 2, 4, 7, 9][k], 1 + (k > 3 ? 1 : 0)); tone(t, mtof(n), spb * .9, 'square', .045, d, { lp: 2400, lpEnd: 600, lpT: .12, s: 0, d: .05, r: .05, dl: .5, pan: Math.sin(M.step * .7) * .4 }); }
  if (has('l') && s % 2 === 0) { const m = M.motif[(s / 2) % 8 | 0]; if (m.on && Math.random() < .85) { const v = M.bar % 4 === 3 ? 1 : 0; tone(t, mtof(deg(chordDeg + m.d + v, 2)), spb * 2 * m.len, 'sawtooth', .05, d, { lp: 2200, a: .02, s: .035, vib: 4, dl: .35, rv: .3, det: 5 }); } }
  if (has('q') && Math.random() < .07) tone(t, 400 + Math.random() * 2200, .05, 'square', .03, d, { fEnd: 80 + Math.random() * 200, s: 0, dl: .6, pan: Math.random() - .5 });
  if (has('z') && s === 0 && M.bar % 8 === 0) noise(t, spb * 14, 'bandpass', 300, 4, .12, d, 0, .4, spb * 12, 4000); // riser
}

// ---------- AMBIENTE (vento de areia + zumbido neon) ----------
export function ambience(on) {
  if (!ac) return;
  if (on && !ambient) {
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = .7;
    const g = ac.createGain(); g.gain.value = .04; const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = .07; lg.gain.value = 300; l.connect(lg); lg.connect(f.frequency);
    const h = ac.createOscillator(); h.type = 'sawtooth'; h.frequency.value = 60; const hf = ac.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 180; const hg = ac.createGain(); hg.gain.value = .012;
    s.connect(f); f.connect(g); g.connect(sfx); h.connect(hf); hf.connect(hg); hg.connect(sfx); s.start(); l.start(); h.start();
    ambient = { stop: () => { s.stop(); l.stop(); h.stop(); } };
  } else if (!on && ambient) { ambient.stop(); ambient = null; }
}

// ---------- EFEITOS ----------
export function play(name, x, y, v = 1) {
  if (!ac) return;
  const t = ac.currentTime, d = sfx;
  let pan = 0, g = 1;
  if (x != null) { const dx = x - listener.x, dy = y - listener.y, dist = Math.hypot(dx, dy); pan = Math.max(-1, Math.min(1, dx / 260)); g = Math.max(0, 1 - dist / 520); if (g <= .02) return; g = g * g * .85 + .15 * (g > .3 ? 1 : g); }
  const o = (f, dur, type, gain, opt = {}) => tone(t + (opt.at || 0), f, dur, type, gain * g, d, { pan, ...opt });
  const n = (dur, type, f, q, gain, opt = {}) => noise(t + (opt.at || 0), dur, type, f, q, gain * g, d, pan, opt.rv || 0, opt.a || .002, opt.fEnd);
  switch (name) {
    case 'swing': o(150, .16, 'sawtooth', .08, { fEnd: 95, lp: 1400, s: 0, vib: 30 }); o(300, .14, 'sine', .07, { fEnd: 190, s: 0 }); n(.12, 'bandpass', 2600, 2, .14, { fEnd: 700 }); break;
    case 'swingH': o(120, .26, 'sawtooth', .12, { fEnd: 70, lp: 1800, s: 0, vib: 40 }); o(240, .24, 'sine', .1, { fEnd: 140, s: 0 }); n(.22, 'bandpass', 3200, 2, .22, { fEnd: 500 }); break;
    case 'hit': o(160, .18, 'sawtooth', .16, { fEnd: 60, lp: 2200, s: 0 }); n(.14, 'highpass', 3500, 1, .3, { fEnd: 6000 }); o(1600 + Math.random() * 600, .06, 'square', .05, { fEnd: 400, s: 0 }); o(90, .1, 'sine', .35, { fEnd: 50, s: 0 }); break;
    case 'heavy': o(110, .45, 'sawtooth', .2, { fEnd: 40, lp: 2600, s: 0, vib: 50 }); n(.3, 'highpass', 3000, 1, .3, { fEnd: 7000 }); o(120, .3, 'sine', .9, { fEnd: 35, s: 0, fT: .2 }); n(.25, 'lowpass', 2000, 1, .55, { fEnd: 200, rv: .3 }); n(.05, 'highpass', 4000, 1, .3); o(2200, .06, 'square', .06, { fEnd: 600, s: 0 }); break;
    case 'block': o(1300, .15, 'triangle', .2, { fEnd: 1700, s: 0, rv: .4 }); o(2600, .1, 'sine', .1, { s: 0 }); break;
    case 'full': o(880, .08, 'square', .06, { s: 0 }); o(1320, .12, 'square', .06, { s: 0, at: .05, dl: .3 }); break;
    case 'dash': n(.22, 'bandpass', 600, 1.5, .35, { fEnd: 2400, a: .02 }); break;
    case 'shield': o(220, .5, 'sawtooth', .07, { lp: 900, vib: 8, rv: .4 }); o(440, .5, 'sine', .08, { vib: 6 }); break;
    case 'pulse': o(1800, .9, 'sine', .12, { fEnd: 900, s: .02, rv: .6, dl: .4 }); o(60, .4, 'sine', .3, { fEnd: 40, s: 0 }); break;
    case 'throw': n(.25, 'bandpass', 800, 2, .3, { fEnd: 3000, a: .01 }); o(500, .15, 'triangle', .1, { fEnd: 900, s: 0 }); break;
    case 'grab': [0, 4, 7, 12].forEach((s, i) => o(mtof(72 + s), .15, 'square', .09, { at: i * .06, lp: 3000, s: .03, dl: .3 })); break;
    case 'drop': [12, 7, 3, 0].forEach((s, i) => o(mtof(62 + s), .14, 'sawtooth', .08, { at: i * .05, lp: 1800, s: .02 })); n(.2, 'lowpass', 600, 1, .3); break;
    case 'return': [0, 7, 12, 19].forEach((s, i) => o(mtof(67 + s), .3, 'triangle', .12, { at: i * .07, rv: .5, s: .04 })); break;
    case 'capture': { [0, 4, 7, 11, 14].forEach((s, i) => { o(mtof(60 + s), 1.4, 'sawtooth', .06, { at: i * .05, lp: 2400, rv: .6, det: 8, s: .04, r: .6 }); o(mtof(72 + s), .25, 'square', .05, { at: .35 + i * .07, dl: .5 }); }); n(1.6, 'bandpass', 1200, .5, .25, { a: .3, rv: .5 }); o(55, .8, 'sine', .6, { fEnd: 40 }); break; }
    case 'mine': o(70, .5, 'sawtooth', .4, { lp: 600, fEnd: 30, s: 0 }); n(.4, 'bandpass', 3000, 3, .4, { fEnd: 300 }); for (let i = 0; i < 5; i++) o(1000 + Math.random() * 3000, .03, 'square', .07, { at: i * .04, s: 0 }); break;
    case 'bumper': o(300, .25, 'square', .14, { fEnd: 900, fT: .06, lp: 2500, s: 0, rv: .2 }); break;
    case 'barrier': o(120, .12, 'sawtooth', .06, { lp: 1200, s: 0 }); n(.08, 'highpass', 5000, 1, .06); break;
    case 'portal': o(200, .5, 'sine', .18, { fEnd: 1600, s: .05, rv: .6, dl: .3 }); n(.4, 'bandpass', 1500, 6, .12, { fEnd: 6000 }); break;
    case 'fall': o(900, 1, 'triangle', .14, { fEnd: 80, s: .1, rv: .5 }); break;
    case 'beep': o(660, .15, 'square', .12, { s: 0, lp: 3000 }); break;
    case 'go': o(1320, .4, 'square', .12, { lp: 4000, s: .05, rv: .3 }); o(660, .4, 'sawtooth', .08, { lp: 2000 }); break;
    case 'overtime': [0, 3, 0, 3].forEach((s, i) => o(mtof(57 + s), .2, 'sawtooth', .1, { at: i * .2, lp: 1500 })); break;
    case 'end': [0, 7, 12, 16, 19].forEach((s, i) => o(mtof(60 + s), 1.8, 'triangle', .1, { at: i * .12, rv: .7, s: .05, r: .8 })); break;
    case 'ui': o(1100, .05, 'square', .05 * v, { s: 0, lp: 3500 }); break;
    case 'hover': o(1800, .025, 'sine', .03, { s: 0 }); break;
    case 'place': o(160, .1, 'square', .12, { fEnd: 90, lp: 900, s: 0 }); n(.05, 'highpass', 3000, 1, .08); break;
    case 'wall': o(240 + Math.random() * 40, .05, 'square', .06, { lp: 1200, s: 0 }); break;
    case 'erase': n(.08, 'bandpass', 1200, 2, .12, { fEnd: 300 }); break;
    case 'deny': o(140, .15, 'square', .08, { lp: 800, s: 0 }); o(110, .15, 'square', .08, { at: .08, lp: 800, s: 0 }); break;
    case 'chat': o(1500, .06, 'sine', .08, { s: 0 }); o(2000, .06, 'sine', .07, { at: .07, s: 0 }); break;
    case 'ready': o(880, .1, 'square', .08, { s: 0 }); o(1320, .2, 'square', .08, { at: .08, s: .02, dl: .3 }); break;
    case 'reveal': n(1.2, 'bandpass', 400, 1, .3, { a: .4, fEnd: 5000, rv: .5 }); o(55, 1.4, 'sawtooth', .2, { lp: 400, lpEnd: 2000, a: .5, rv: .4 }); break;
  }
}
