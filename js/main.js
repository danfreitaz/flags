// ===== FLAGS — orquestração: telas, lobby, construção, partida, rede =====
import { W, H, R, ZONE, TEAM, COLORS, DIFFS, CHATS, ELEMENTS, PALETTE, BUDGET, fmtTime, clamp, rng } from './config.js';
import { baseOk, newMap, packMap, unpackMap, applyEdit, autoBuild, carve, spent, newPlayer, newMatch, step, say, snap } from './sim.js';
import { Renderer, ballSprite, drawMinimap, drawIcon, glow } from './art.js';
import { Editor } from './editor.js';
import { initAudio, play, music, intensity, ambience, listener, setVol, getVol } from './audio.js';
import * as NET from './net.js';
import { installUiArt, icon, ic, Decor, dress } from './uiart.js';

const $ = s => document.querySelector(s), ui = $('#ui');
const cv = $('#game'), over = $('#over'), ox = over.getContext('2d');
const rend = new Renderer(cv);
installUiArt(); const decor = new Decor($('#decor'));
const PREPS = [30, 60, 90, 120, 150, 180, 0];
const A = { role: null, screen: 'menu', me: 0, myTeam: 0, L: null, net: null, map: null, S: null, editor: null, prep: 0, ready: {}, demo: null, paused: false, snaps: [], bubbles: {}, acc: 0, evq: [], lastSnap: 0, mapOut: false, dirty: false, nextId: 1, beat: null };
const keys = {}, mouse = { x: 0, y: 0, l: 0, wx: 0, wy: 0 }, I = { dn: 0, qn: 0, en: 0 };
const toast = (m, ms = 2600) => { const t = $('#toast'); t.textContent = m; t.style.display = 'block'; clearTimeout(toast.h); toast.h = setTimeout(() => t.style.display = 'none', ms); };
const esc = s => String(s).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
let audioOn = false;
addEventListener('pointerdown', () => { if (!audioOn) { audioOn = true; initAudio(); music(A.screen === 'play' ? 'play' : A.screen === 'build' ? 'build' : 'menu'); } }, true);

// ---------- DEMO (fundo animado do menu) ----------
function makeDemo() {
  const m = newMap(); autoBuild(m, 0, rng(Math.random() * 1e9)); autoBuild(m, 1, rng(Math.random() * 1e9)); carve(m, 0, 1); carve(m, 1, 0);
  const cs = [0, 1, 2, 3, 4, 5, 6, 7].sort(() => Math.random() - .5);
  const ps = Array.from({ length: 6 }, (_, i) => newPlayer(100 + i, cs[i], i % 2, ['bom', 'mestre', 'normal'][i % 3]));
  const S = newMatch(m, ps, { mode: 'caps', caps: 99 }); S.countdown = 0;
  rend.newFloor(); rend.bake(m); return S;
}
const flagsView = S => S.flags.map(f => ({ t: f.t, st: f.st === 'home' ? 0 : f.st === 'carried' ? 1 : 2, x: f.x, y: f.y, c: f.c }));

// ---------- TELAS ----------
function setScreen(s) { A.screen = s; ui.innerHTML = ''; tipHide(); rend.resize(s === 'build' ? 'build' : 'play'); resizeOver(); ambience(s === 'play'); decor.set(s === 'play' ? 'play' : s === 'build' ? 'build' : 'menu'); }

function hydrate(root = ui) { root.querySelectorAll('canvas[data-ball]').forEach(c => { const [t, ci] = c.dataset.ball.split(',').map(Number); c.width = c.height = 18; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(ballSprite(t, ci, .5), 0, 0); }); }
const ballC = (t, ci) => `<canvas data-ball="${t},${ci}"></canvas>`;
function bind(root = ui) { root.querySelectorAll('button,.chip,.item').forEach(b => { b.addEventListener('mouseenter', () => play('hover')); if (b.tagName === 'BUTTON') b.addEventListener('click', () => play('ui')); }); }
// ----- tooltips (data-tip / data-th) -----
const tipEl = $('#tip'); let tipFor = null;
function tipHide() { tipEl.style.display = 'none'; tipFor = null; }
function tipPos(e) { const w = tipEl.offsetWidth, h = tipEl.offsetHeight; let x = e.clientX + 18, y = e.clientY + 14; if (x + w > innerWidth - 8) x = e.clientX - w - 14; if (y + h > innerHeight - 8) y = innerHeight - h - 8; tipEl.style.left = x + 'px'; tipEl.style.top = y + 'px'; }
document.addEventListener('mouseover', e => { const t = e.target.closest && e.target.closest('[data-tip]'); if (!t) { if (tipFor) tipHide(); return; } if (t === tipFor) return; tipFor = t;
  tipEl.innerHTML = (t.dataset.th ? `<b>${t.dataset.ti ? `<img class="pi s" src="${t.dataset.ti}">` : ''}${t.dataset.th}</b>` : '') + t.dataset.tip; tipEl.style.display = 'block'; tipPos(e); });
document.addEventListener('mousemove', e => { if (tipFor) { if (!document.body.contains(tipFor)) return tipHide(); tipPos(e); } });
const tip = (th, txt, ico) => `data-th="${esc(th)}" data-tip="${esc(txt)}"${ico ? ` data-ti="${ico}"` : ''}`;
const DIFF_INFO = [
  ['RUIM', 'Reage devagar, mira torto e solta o corte antes da hora. Esquece que existe dash. Ótimo para aprender.'],
  ['NORMAL', 'Reação humana comum. Às vezes espera a carga cheia, desvia de vez em quando e usa o pulso no campo inimigo.'],
  ['BOM', 'Lê o jogo: antecipa seu movimento, carrega o corte máximo com paciência, desvia e usa escudo na hora certa.'],
  ['MESTRE', 'Reflexo afiado. Prevê trajetórias, quase sempre acerta o corte máximo, esquiva com dash e passa a bandeira pro aliado.'],
];

function showMenu() {
  leaveNet(); setScreen('menu'); music('menu'); if (!A.demo) A.demo = makeDemo();
  ui.innerHTML = `<div id="menu">
    <div class="signbox"><i class="bolt" style="left:8px;top:8px"></i><i class="bolt" style="right:8px;top:8px"></i><i class="bolt" style="left:8px;bottom:8px"></i><i class="bolt" style="right:8px;bottom:8px"></i>
      <div class="logo">FL<span>A</span>GS<small>CAPTURE A BANDEIRA</small></div></div>
    <div class="sub">MONTE SUA BASE · INVADA A DELES · TRAGA A BANDEIRA PRA CASA</div>
    <div class="frame menu-btns" id="mbox">
      <button class="btn pri" id="mSolo" ${tip('Jogar contra bots', 'Partida local: monte times com bots de 4 níveis e pratique suas bases.', icon('play'))}>${ic('play', '#38f2ff')} Jogar contra bots</button>
      <button class="btn mag" id="mHost" ${tip('Criar sala online', 'Você vira o anfitrião. Escolha um código de até 4 letras e passe pros amigos. Pública ou privada.', icon('tower', '#ff3df0'))}>${ic('tower', '#ff3df0')} Criar sala online</button>
      <button class="btn" id="mJoin" ${tip('Entrar com código', 'Digite o código de 4 letras que o anfitrião te passou.', icon('key'))}>${ic('key', '#ffd23f')} Entrar com código</button>
      <button class="btn" id="mRooms" ${tip('Salas públicas', 'Lista de salas abertas agora. Clique para entrar.', icon('list'))}>${ic('list', '#3fe07a')} Salas públicas</button>
      <button class="btn sm full" id="mCtl" ${tip('Manual da arena', 'Todos os controles e regras da captura.', icon('gear'))}>${ic('gear', '#b9bed6', 0, 's')} Controles & regras</button>
    </div>
    <div class="foot"><button class="btn sm" id="mSet" ${tip('Áudio', 'Volume da trilha e dos efeitos.')}>${ic('note', '#ff3df0', 0, 's')} Áudio</button><button class="btn sm" id="mFs" ${tip('Tela cheia', 'Atalho: T')}>${ic('full', '#38f2ff', 0, 's')} Tela cheia</button></div>
    <a class="pfl" href="https://playfreito.vercel.app/" target="_blank" rel="noopener" ${tip('PlayFreito', 'Abre o catálogo de jogos do Sistema Freito numa nova aba.', icon('play', '#ff3df0'))}><i class="pfl-led"></i>Encontre mais jogos no <strong>PlayFreito</strong><span class="pfl-ar">▸▸</span></a>
    <div class="ver">FLAGS // SISTEMA FREITO · ARENA-7</div></div>`;
  dress($('#mbox'), 3); bind();
  $('#mSolo').onclick = () => { A.role = 'solo'; A.me = 0; A.nextId = 1; A.L = newLobby(''); A.L.slots.push({ id: 0, ci: 0, team: 0, bot: null }); addBot(1, 'normal'); addBot(1, 'normal'); addBot(0, 'normal'); showLobby(); };
  $('#mHost').onclick = hostFlow; $('#mJoin').onclick = () => showJoin(); $('#mRooms').onclick = showRooms;
  $('#mCtl').onclick = showControls; $('#mSet').onclick = showSettings; $('#mFs').onclick = fullscreen;
}

function modal(html, cls = '', title = '', ico = '') {
  const d = document.createElement('div'); d.className = 'modal';
  d.innerHTML = `<div class="frame panel ${cls}"><button class="mclose" ${tip('Fechar', 'Atalho: Esc')}>${ic('x', '#ff3b4e', 0, 's')}</button>${title ? `<div class="ph"><span class="led"></span>${ico}<h2>${title}</h2><span class="led r"></span></div>` : ''}<div class="body">${html}</div></div>`;
  ui.appendChild(d); bind(d); dress(d.querySelector('.panel'), 2);
  d.querySelector('.mclose').onclick = () => { d.remove(); tipHide(); if (!$('#pauseM')) A.paused = false; };
  d.addEventListener('mousedown', e => { if (e.target === d) { d.remove(); tipHide(); } }); return d;
}

function showControls() {
  const k = (keys, txt, ico) => `<b>${keys}</b><span class="row" style="gap:10px;flex-wrap:nowrap">${ico ? ic(ico, '#38f2ff', 0, 's') : ''}<span>${txt}</span></span>`;
  modal(`<div class="ctl">
  ${k('W A S D', 'mover a bolinha', 'ball')}
  ${k('MOUSE ESQ.', 'adaga-sabre de luz: segure para carregar e solte para cortar em arco. <i style="color:var(--y)">Corte MÁXIMO</i> (carga cheia) atordoa e derruba a bandeira', 'bolt')}
  ${k('MOUSE DIR. / ESPAÇO', 'dash — desvia e pula por cima de fossos', 'dash')}
  ${k('Q / SHIFT', 'escudo — bloqueia cortes por um instante', 'shield')}
  ${k('E / ALT', 'pulso: revela minas e holo-paredes inimigas · com a bandeira: arremessa para um aliado', 'radar')}
  ${k('TAB', 'placar', 'list')}${k('MEIO · 1 2 3 4', 'comunicação rápida (bots aliados obedecem)', 'tower')}
  ${k('T', 'tela cheia', 'full')}${k('ESC / P', 'pausa', 'gear')}</div><div class="sep" style="margin:18px 0"></div>
  <div class="keys" style="font-size:19px;line-height:1.3">
  ① <b>PREPARAÇÃO</b> cada time monta a própria metade do mapa com paredes, barreiras, portais, armadilhas… sem ver o lado inimigo.<br>
  ② <b>PARTIDA</b> o mapa se revela. Encoste na bandeira inimiga para pegá-la — você fica mais lento.<br>
  ③ <b>CAPTURA</b> só vale se a SUA bandeira estiver em casa. Leve a inimiga até sua área.<br>
  ④ Bandeira no chão: se um dono encostar, ela volta pra casa na hora. Cair num fosso também devolve.<br>
  ⑤ Se alguém fechar a base por completo, a arena abre brechas automaticamente.</div>`, '', 'MANUAL DA ARENA', ic('gear', '#ffd23f', 0, 's'));
}

function showSettings() {
  const d = modal(`<div class="col" style="min-width:380px"><span class="lbl">${ic('note', '#ff3df0', 0, 's')} Música <span class="val" id="vm"></span></span><input type="range" id="sm" min="0" max="1" step=".05" value="${getVol('music')}" ${tip('Música', 'Trilha generativa: nunca toca igual duas vezes.')}>
  <span class="lbl">${ic('bolt', '#ffd23f', 0, 's')} Efeitos <span class="val" id="vs"></span></span><input type="range" id="ss" min="0" max="1" step=".05" value="${getVol('sfx')}" ${tip('Efeitos', 'Cortes de sabre, passos, portais, minas…')}></div>`, '', 'ÁUDIO', ic('note', '#ff3df0', 0, 's'));
  const u = () => { d.querySelector('#vm').textContent = Math.round(getVol('music') * 100) + '%'; d.querySelector('#vs').textContent = Math.round(getVol('sfx') * 100) + '%'; }; u();
  d.querySelector('#sm').oninput = e => { setVol('music', +e.target.value); u(); }; d.querySelector('#ss').oninput = e => { setVol('sfx', +e.target.value); u(); play('hit'); };
}

function fullscreen() { if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => { }); else document.exitFullscreen(); }

// ---------- LOBBY ----------
function newLobby(code) { return { code, pub: true, phase: 'lobby', cfg: { mode: 'time', minutes: 5, caps: 5, prep: 120 }, slots: [] }; }
const freeColor = L => [0, 1, 2, 3, 4, 5, 6, 7].find(c => !L.slots.some(s => s.ci === c));
function addBot(team, diff) { const L = A.L; if (L.slots.length >= 8) return; L.slots.push({ id: A.nextId++, ci: freeColor(L), team, bot: diff }); }
function lobbyChanged() { if (A.role === 'host') A.net.all({ t: 'lobby', L: A.L }); if (A.screen === 'lobby') renderLobby(); }
function showLobby() { setScreen('lobby'); music('menu'); renderLobby(); }
function renderLobby() {
  const L = A.L, isHost = A.role !== 'client', me = L.slots.find(s => s.id === A.me);
  const used = new Set(L.slots.map(s => s.ci));
  const chips = s => `<div class="chips">${COLORS.map((k, i) => `<span class="chip ${i === s.ci ? 'on' : used.has(i) ? 'used' : ''}" data-cs="${s.id}" data-ci="${i}" style="background:${k.c}" ${tip('Faixa ' + k.n, used.has(i) && i !== s.ci ? 'Já está em uso.' : i === s.ci ? 'Cor atual.' : 'Clique para usar esta cor.')}></span>`).join('')}</div>`;
  const diffs = s => `<div class="diffs">${DIFFS.map((d, i) => `<button class="ibtn ${d === s.bot ? 'on' : ''}" data-dd="${s.id}" data-d="${d}" ${tip('Bot ' + DIFF_INFO[i][0], DIFF_INFO[i][1], icon('bot', '#38f2ff', i))}>${ic('bot', '#38f2ff', i)}</button>`).join('')}</div>`;
  const slot = s => { const mine = s.id === A.me, canEdit = (s.bot && isHost) || mine;
    return `<div class="slot ${mine ? 'me' : ''}" style="--sc:${COLORS[s.ci].c}">${ballC(s.team, s.ci)}
      <div class="nm" style="color:${COLORS[s.ci].c}">${COLORS[s.ci].n}<small>${s.bot ? ic('bot', '#7d82a8', DIFFS.indexOf(s.bot), 's') + 'bot · ' + s.bot : ic('human', mine ? '#ffd23f' : '#7d82a8', 0, 's') + (mine ? 'você' : 'jogador')}</small></div>
      <div class="act">${(isHost && s.bot) || mine ? `<button class="ibtn" data-sw="${s.id}" ${tip('Trocar de time', 'Manda esta bolinha para o outro lado.', icon('swap'))}>${ic('swap')}</button>` : ''}
        ${isHost && s.bot ? `<button class="ibtn" data-rm="${s.id}" ${tip('Remover bot', 'Tira este bot da partida.', icon('x'))}>${ic('trash', '#ff3b4e')}</button>` : ''}</div>
      ${canEdit ? `<div class="opt">${chips(s)}${s.bot ? diffs(s) : ''}</div>` : ''}</div>`; };
  const teamCol = t => `<div class="frame team t${t} ${t ? 'm' : 'c'}"><div class="ph"><span class="led"></span><h2>${TEAM[t].name}</h2><span class="led r"></span></div><div class="lbl" style="justify-content:center">${ic('ball', t ? '#ff3df0' : '#38f2ff', 0, 's')} bolinhas ${t ? 'pretas' : 'brancas'} · ${L.slots.filter(s => s.team === t).length} na equipe</div>
    ${L.slots.filter(s => s.team === t).map(slot).join('')}
    ${isHost && L.slots.length < 8 ? `<button class="btn sm addb" data-add="${t}" ${tip('Adicionar bot', 'Entra com dificuldade normal e a primeira cor livre. Ajuste nos ícones.', icon('bot', '#38f2ff', 1))}>${ic('plus', '#3fe07a', 0, 's')} adicionar bot</button>` : ''}</div>`;
  const c = L.cfg, pi = PREPS.indexOf(c.prep);
  ui.innerHTML = `<div id="lobby"><div class="lob">${teamCol(0)}
   <div class="frame cfg col" id="cfgp"><div class="ph"><span class="led"></span><h2>${A.role !== 'solo' ? 'SALA' : 'PARTIDA LOCAL'}</h2><span class="led r"></span></div>
     ${A.role !== 'solo' ? `<div class="code" ${tip('Código da sala', 'Passe este código para os amigos entrarem. Também funciona o link do site com ?sala=' + L.code)}>${L.code}</div>
       ${isHost ? `<div class="row spread"><button class="btn sm" id="cpy" ${tip('Copiar', 'Copia o código para a área de transferência.')}>${ic('copy', '#ffd23f', 0, 's')} copiar</button><div class="seg"><button class="${L.pub ? 'on' : ''}" id="pub1" ${tip('Pública', 'Aparece na lista de salas públicas.')}>pública</button><button class="${!L.pub ? 'on' : ''}" id="pub0" ${tip('Privada', 'Só entra quem tiver o código.')}>privada</button></div></div>` : ''}<div class="sep"></div>` : ''}
     <span class="lbl" ${tip('Vitória', 'Por tempo: quem tiver mais capturas quando o relógio zerar (empate → prorrogação). Por capturas: quem chegar primeiro no número.')}>${ic('flag', '#ffd23f', 0, 's')} vitória por</span><div class="seg"><button class="${c.mode === 'time' ? 'on' : ''}" data-mode="time" ${isHost ? '' : 'disabled'}>${ic('clock', '#38f2ff', 0, 's')}tempo</button><button class="${c.mode === 'caps' ? 'on' : ''}" data-mode="caps" ${isHost ? '' : 'disabled'}>${ic('flag', '#ff3df0', 0, 's')}capturas</button></div>
     ${c.mode === 'time' ? `<span class="lbl">duração <span class="val">${c.minutes} min</span></span><input type="range" id="rMin" min="3" max="10" value="${c.minutes}" ${isHost ? '' : 'disabled'} ${tip('Duração', 'De 3 a 10 minutos. Padrão: 5.')}>`
      : `<span class="lbl">capturas para vencer <span class="val">${c.caps}</span></span><input type="range" id="rCap" min="3" max="10" value="${c.caps}" ${isHost ? '' : 'disabled'} ${tip('Capturas', 'De 3 a 10. Padrão: 5.')}>`}
     <span class="lbl">${ic('gear', '#3fe07a', 0, 's')} preparação <span class="val">${c.prep ? fmtTime(c.prep) : 'sem limite'}</span></span><input type="range" id="rPrep" min="0" max="6" value="${pi < 0 ? 3 : pi}" ${isHost ? '' : 'disabled'} ${tip('Fase de preparação', 'Tempo para montar as bases: 30s a 3min, ou sem limite. Acaba antes se todos clicarem PRONTO.')}>
     <div class="sep"></div>
     <div class="row spread"><button class="btn sm" id="back" ${tip('Sair', 'Volta para o menu.')}>${ic('back', '#b9bed6', 0, 's')} sair</button>${isHost ? `<button class="btn pri" id="go" ${tip('Começar', 'Vai para a fase de preparação das bases.')}>${ic('play', '#38f2ff', 0, 's')} começar</button>` : '<span class="lbl"><span class="led"></span> aguardando o anfitrião…</span>'}</div>
   </div>${teamCol(1)}</div></div>`;
  hydrate(); bind(); dress($('#cfgp'), 2); ui.querySelectorAll('.team').forEach(t => dress(t, 1));
  const pick = (ci, team) => { if (A.role === 'client') return A.net.send({ t: 'pick', ci, team }); const s = L.slots.find(s => s.id === A.me); if (ci != null && !L.slots.some(q => q.ci === ci && q !== s)) s.ci = ci; if (team != null) s.team = team; lobbyChanged(); };
  ui.querySelectorAll('[data-cs]').forEach(b => b.onclick = () => { play('ui'); const id = +b.dataset.cs, ci = +b.dataset.ci; if (id === A.me) return pick(ci, null); const s = L.slots.find(s => s.id === id); if (s && !L.slots.some(q => q.ci === ci)) { s.ci = ci; lobbyChanged(); } });
  ui.querySelectorAll('[data-sw]').forEach(b => b.onclick = () => { const id = +b.dataset.sw; if (id === A.me) return pick(null, me ? 1 - me.team : 0); const s = L.slots.find(s => s.id === id); s.team = 1 - s.team; lobbyChanged(); });
  $('#back').onclick = showMenu;
  if (!isHost) return;
  ui.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { addBot(+b.dataset.add, 'normal'); lobbyChanged(); });
  ui.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { L.slots = L.slots.filter(s => s.id !== +b.dataset.rm); tipHide(); lobbyChanged(); });
  ui.querySelectorAll('[data-dd]').forEach(b => b.onclick = () => { L.slots.find(s => s.id === +b.dataset.dd).bot = b.dataset.d; lobbyChanged(); });
  ui.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { c.mode = b.dataset.mode; lobbyChanged(); });
  const rr = (id, f) => { const e = $(id); if (e) { e.oninput = () => { f(+e.value); const v = e.previousElementSibling.querySelector('.val'); if (v) v.textContent = id === '#rMin' ? c.minutes + ' min' : id === '#rCap' ? c.caps : (c.prep ? fmtTime(c.prep) : 'sem limite'); }; e.onchange = lobbyChanged; } };
  rr('#rMin', v => c.minutes = v); rr('#rCap', v => c.caps = v); rr('#rPrep', v => c.prep = PREPS[v]);
  if ($('#cpy')) $('#cpy').onclick = () => { navigator.clipboard?.writeText(L.code); toast('Código copiado: ' + L.code); };
  if ($('#pub1')) { $('#pub1').onclick = () => { L.pub = true; beat(); lobbyChanged(); }; $('#pub0').onclick = () => { L.pub = false; NET.rooms.del(L.code); lobbyChanged(); }; }
  $('#go').onclick = () => { if (!L.slots.some(s => s.team === 0) || !L.slots.some(s => s.team === 1)) return toast('Cada time precisa de pelo menos uma bolinha!'); tipHide(); startBuild(); };
}

// ---------- REDE ----------
async function hostFlow() {
  const d = modal(`<h2>CRIAR SALA</h2><br><div class="col" style="align-items:center"><span class="lbl">código (até 4 letras)</span><input type="text" id="code" maxlength="4" value="${NET.randCode()}"><button class="btn mag" id="ok">criar ⌂</button></div>`);
  const inp = d.querySelector('#code'); inp.oninput = () => inp.value = inp.value.toUpperCase().replace(/[^A-Z]/g, ''); inp.select();
  d.querySelector('#ok').onclick = async () => {
    const code = inp.value || NET.randCode(); toast('Abrindo sala ' + code + '…');
    try {
      A.net = await NET.host(code, { join: onJoin, leave: onLeave, data: onHostData });
      A.role = 'host'; A.me = 0; A.nextId = 1; A.L = newLobby(code); A.L.slots.push({ id: 0, ci: 0, team: 0, bot: null });
      A.beat = setInterval(beat, 10000); beat(); toast('Sala ' + code + ' criada! Passe o código para os amigos.'); showLobby();
    } catch (e) { toast(e.message === 'taken' ? 'Esse código já está em uso. Tente outro.' : 'Falha ao abrir a sala (rede).'); }
  };
}
function beat() { const L = A.L; if (A.role !== 'host' || !L || !L.pub) return; NET.rooms.beat({ code: L.code, peer: A.net.id, players: L.slots.filter(s => !s.bot).length, phase: L.phase, mode: L.cfg.mode === 'time' ? L.cfg.minutes + ' min' : L.cfg.caps + ' capturas' }); }
function onJoin(pid) {
  const L = A.L;
  if (L.phase !== 'lobby') { A.net.send(pid, { t: 'deny', m: 'Partida em andamento — tente daqui a pouco.' }); setTimeout(() => A.net.kick(pid), 300); return; }
  if (L.slots.filter(s => !s.bot).length >= 8) { A.net.send(pid, { t: 'deny', m: 'Sala cheia.' }); setTimeout(() => A.net.kick(pid), 300); return; }
  if (L.slots.length >= 8) { const b = L.slots.findLast(s => s.bot); L.slots = L.slots.filter(s => s !== b); }
  const n0 = L.slots.filter(s => s.team === 0).length, n1 = L.slots.length - n0;
  const s = { id: A.nextId++, ci: freeColor(L), team: n0 <= n1 ? 0 : 1, bot: null, pid }; L.slots.push(s);
  A.net.send(pid, { t: 'welcome', id: s.id }); lobbyChanged(); play('ready'); toast(COLORS[s.ci].n + ' entrou na sala');
}
function onLeave(pid) {
  const L = A.L; if (!L) return; const s = L.slots.find(s => s.pid === pid); if (!s) return;
  toast(COLORS[s.ci].n + ' saiu');
  if (L.phase === 'lobby') { L.slots = L.slots.filter(q => q !== s); lobbyChanged(); }
  else { s.bot = 'normal'; s.pid = null; if (A.S) { const p = A.S.players.find(p => p.id === s.id); if (p) p.bot = newPlayer(0, 0, 0, 'normal').bot; } delete A.ready[s.id]; checkReady(); }
}
function onHostData(pid, m) {
  const L = A.L, s = L.slots.find(s => s.pid === pid); if (!s) return;
  switch (m.t) {
    case 'pick': if (L.phase !== 'lobby') return; if (m.ci != null && !L.slots.some(q => q.ci === m.ci && q !== s)) s.ci = m.ci; if (m.team === 0 || m.team === 1) s.team = m.team; lobbyChanged(); break;
    case 'edit': if (L.phase === 'build' && applyEdit(A.map, s.team, m.op)) mapChanged(); break;
    case 'ready': if (L.phase === 'build') { A.ready[s.id] = !!m.v; play('ready'); checkReady(); } break;
    case 'in': if (A.S) { const p = A.S.players.find(p => p.id === s.id); if (p && !p.bot) { const i = m.i; p.in = { mx: clamp(i[0], -1, 1), my: clamp(i[1], -1, 1), ang: +i[2] || 0, lmb: i[3] ? 1 : 0, dn: i[4] | 0, qn: i[5] | 0, en: i[6] | 0 }; } } break;
    case 'chat': if (A.S && !(s.lastChat > performance.now() - 800)) { s.lastChat = performance.now(); const p = A.S.players.find(p => p.id === s.id); if (p) say(A.S, p, clamp(m.n | 0, 0, 3)); } break;
  }
}
function showJoin(prefill = '') {
  const d = modal(`<h2>ENTRAR NA SALA</h2><br><div class="col" style="align-items:center"><span class="lbl">digite o código</span><input type="text" id="code" maxlength="4" value="${prefill}"><button class="btn pri" id="ok">entrar ▶</button></div>`);
  const inp = d.querySelector('#code'); inp.focus(); inp.oninput = () => inp.value = inp.value.toUpperCase().replace(/[^A-Z]/g, '');
  const go = () => joinFlow(inp.value); d.querySelector('#ok').onclick = go; inp.onkeydown = e => { if (e.key === 'Enter') go(); };
}
async function joinFlow(code) {
  if (!code) return; toast('Conectando em ' + code + '…', 9000);
  try {
    A.net = await NET.join(code, { data: onClientData, close: () => { if (A.role === 'client') { toast('Conexão com o anfitrião perdida.'); showMenu(); } } });
    A.role = 'client'; A.L = newLobby(code); A.net.send({ t: 'hello' }); toast('Conectado!');
  } catch (e) { toast(e.message === 'notfound' ? 'Sala ' + code + ' não encontrada.' : 'Não foi possível conectar.'); }
}
async function showRooms() {
  const d = modal(`<h2>SALAS PÚBLICAS</h2><br><div class="rooms" id="rl"><span class="dim">procurando…</span></div><br><div class="row spread"><button class="btn sm" id="rf">↻ atualizar</button><button class="btn sm" id="cd">⌨ tenho um código</button></div>`);
  const load = async () => { const l = d.querySelector('#rl'); const rs = await NET.rooms.list(); l.innerHTML = rs.length ? rs.map(r => `<div class="room" data-c="${esc(r.code)}"><b>${esc(r.code)}</b><span>${r.players}/8 jogadores</span><span class="dim">${esc(r.mode || '')}</span><span class="tag">${r.phase === 'lobby' ? 'NO LOBBY' : 'EM JOGO'}</span></div>`).join('') : '<span class="dim">Nenhuma sala pública agora. Crie a sua!</span>';
    l.querySelectorAll('.room').forEach(r => r.onclick = () => { d.remove(); joinFlow(r.dataset.c); }); };
  d.querySelector('#rf').onclick = load; d.querySelector('#cd').onclick = () => { d.remove(); showJoin(); }; load();
}
function onClientData(m) {
  switch (m.t) {
    case 'deny': toast(m.m); break;
    case 'welcome': A.me = m.id; break;
    case 'lobby': A.L = m.L; if (A.screen !== 'lobby') { A.S = null; showLobby(); } else renderLobby(); break;
    case 'build': A.L.cfg = m.cfg; A.L.slots = m.slots; A.map = unpackMap(m.map); A.prep = m.prep; A.ready = {}; enterBuild(); break;
    case 'map': A.map = unpackMap(m.map); A.dirty = true; break;
    case 'prep': A.prep = m.left; A.ready = m.ready; break;
    case 'play': A.L.slots = m.slots; A.map = unpackMap(m.map); A.snaps = []; enterPlay(m.carved); break;
    case 's': A.snaps.push({ s: m.s, at: performance.now() }); if (A.snaps.length > 30) A.snaps.shift(); handleEvents(m.e); break;
  }
}
function leaveNet() {
  clearInterval(A.beat); clearInterval(A.inT);
  if (A.net) { if (A.role === 'host') NET.rooms.del(A.L.code); try { A.net.close(); } catch (e) { } }
  A.net = null; A.role = null; A.S = null; A.editor = null;
}
addEventListener('beforeunload', () => { if (A.role === 'host' && A.L) NET.rooms.del(A.L.code); });

// ---------- CONSTRUÇÃO ----------
function startBuild() {
  const L = A.L; L.phase = 'build'; A.map = newMap(); A.ready = {};
  for (const t of [0, 1]) if (!L.slots.some(s => s.team === t && !s.bot)) autoBuild(A.map, t, rng(Math.random() * 1e9));
  A.prep = L.cfg.prep || 0;
  if (A.role === 'host') { A.net.all({ t: 'build', cfg: L.cfg, slots: L.slots, map: packMap(A.map), prep: A.prep }); beat(); }
  enterBuild();
}
function mapChanged() { A.dirty = true; if (A.role === 'host') A.mapOut = true; }
function sendOp(op) { if (A.role === 'client') A.net.send({ t: 'edit', op }); else if (applyEdit(A.map, A.myTeam, op)) mapChanged(); }
function checkReady() {
  if (A.screen !== 'build' || A.role === 'client') return;
  const hum = A.L.slots.filter(s => !s.bot);
  if (hum.length && hum.every(s => A.ready[s.id])) { const bad = [0, 1].filter(t => baseOk(A.map, t)); if (!bad.length) startPlay(); else if (!checkReady.w || performance.now() - checkReady.w > 4000) { checkReady.w = performance.now(); toast(`Base dos ${bad.map(t => TEAM[t].name).join(' e ')} inválida — precisa reajustar!`); } }
}
function enterBuild() {
  const me = A.L.slots.find(s => s.id === A.me); A.myTeam = me ? me.team : 0;
  setScreen('build'); music('build'); rend.newFloor(); A.dirty = true;
  A.editor = new Editor(rend, A.myTeam, () => A.map, sendOp, onSel);
  const T = A.myTeam;
  ui.innerHTML = `<div id="pal" class="frame ${T ? 'm' : 'c'}"><div class="ph" style="--pc:${TEAM[T].neon}"><span class="led"></span><h2>CONSTRUÇÃO</h2><span class="led r"></span></div><div class="lbl" style="justify-content:center">${ic('flag', TEAM[T].neon, 0, 's')} base dos ${TEAM[T].name}</div>
    <div class="budget" ${tip('Créditos', 'Orçamento do time para construir. Cada item custa créditos; apagar devolve.', icon('coin', '#ffd23f'))}><div id="bud"></div><span id="budT"></span></div>
    <div class="items">${PALETTE.map(k => `<div class="item" data-k="${k}" ${tip(ELEMENTS[k].n.toUpperCase() + ' · ' + ELEMENTS[k].cost + (k === 'wall' ? ' por bloco' : '') + ' ¢', ELEMENTS[k].d + (ELEMENTS[k].min ? '<br><br><span class=dim>Redimensionável' + (ELEMENTS[k].w ? ', esticável' : '') + '. R gira, F espelha, D duplica.</span>' : ''))}><canvas width="64" height="64"></canvas><b>${ELEMENTS[k].n}</b><i>${ELEMENTS[k].cost}${k === 'wall' ? '/bloco' : ''} ¢</i></div>`).join('')}</div>
    <div class="sep"></div>
    <div class="keys"><b>ARRASTE</b>ou <b>CLIQUE</b> no item e depois no mapa<br><b>CLIQUE</b>seleciona · arraste move<br><b>ALÇAS</b>esticam · <b>SCROLL</b> tamanho<br><b>R</b>gira <b>F</b>espelha <b>D</b>duplica <b>DEL</b>apaga<br><b>BOTÃO DIR.</b>apaga paredes/itens</div></div>
   <div id="btop"><div class="row"><div class="frame s timer" ${tip('Preparação', 'Tempo restante para montar. Termina antes se todos estiverem PRONTOS.', icon('clock'))}>${ic('clock', '#38f2ff')}<span id="ptime">--:--</span></div><div class="frame s" style="padding:4px 8px" ${tip('Prontos', 'Jogadores humanos que já confirmaram. Bots estão sempre prontos.')}><div class="lbl" style="margin-bottom:6px">${ic('check', '#3fe07a', 0, 's')} prontos</div><div class="readyl" id="rdy"></div></div></div>
    <div class="row"><button class="btn sm" id="bAuto" ${tip('Gerar base', 'Monta uma base automática com o orçamento todo. Substitui o que você fez.', icon('gear'))}>${ic('gear', '#38f2ff', 0, 's')} gerar base</button><button class="btn sm" id="bClr" ${tip('Limpar', 'Apaga tudo da sua metade e devolve os créditos.', icon('trash', '#ff3b4e'))}>${ic('trash', '#ff3b4e', 0, 's')} limpar</button><button class="btn ok" id="bRdy" ${tip('Pronto', 'Confirma que sua base está montada. Clique de novo para desfazer.')}>${ic('check', '#3fe07a', 0, 's')} <span>PRONTO</span></button></div></div>
   <div id="bwarn" class="frame s"><img class="pi l" src="${icon('x', '#ff3b4e')}"><div><b>BASE INVÁLIDA</b><span id="bwarnT"></span></div></div>
   <div id="seltb" class="frame s"><button data-a="rot" ${tip('Girar', 'Atalho: R')}>${ic('rot', '#38f2ff')}</button><button data-a="mir" ${tip('Espelhar', 'Atalho: F')}>${ic('mirror', '#38f2ff')}</button><button data-a="dup" ${tip('Duplicar', 'Cria uma cópia ao lado (se couber e houver créditos). Atalho: D')}>${ic('dup', '#ffd23f')}</button><button data-a="min" ${tip('Diminuir', 'Atalho: − ou scroll')}>${ic('minus', '#b9bed6')}</button><button data-a="plus" ${tip('Aumentar', 'Atalho: + ou scroll')}>${ic('plus', '#b9bed6')}</button><button data-a="del" ${tip('Apagar', 'Devolve os créditos. Atalho: Del')}>${ic('trash', '#ff3b4e')}</button></div>`;
  dress($('#pal'), 2); A.holeT = 0;
  bind();
  ui.querySelectorAll('.item').forEach(it => {
    const k = it.dataset.k;
    it.onmousedown = ev => { ev.preventDefault(); tipHide(); A.editor.startDrag(k); if (k !== 'wall') play('ui'); };
  });
  $('#bAuto').onclick = () => sendOp({ o: 'auto', seed: Math.random() * 1e9 | 0 });
  $('#bClr').onclick = () => sendOp({ o: 'clear' });
  $('#bRdy').onclick = () => { const v = !A.ready[A.me]; if (v && A.baseBad) { play('deny'); toast('Sua base está inválida: o inimigo precisa conseguir chegar e sair com a bandeira!'); return; } if (A.role === 'client') A.net.send({ t: 'ready', v }); A.ready[A.me] = v; play('ready'); checkReady(); };
  ui.querySelectorAll('#seltb button').forEach(b => b.onclick = () => { const o = A.editor.selObj(); if (!o) return; ({ rot: () => A.editor.rotate(o), mir: () => A.editor.mirror(o), dup: () => A.editor.dup(o), min: () => A.editor.scale(o, -1), plus: () => A.editor.scale(o, 1), del: () => { sendOp({ o: 'del', id: o.id }); A.editor.select(null); } })[b.dataset.a](); });
}
function onSel(o) { const tb = $('#seltb'); if (!tb) return; tb.style.display = o ? 'flex' : 'none'; }
function buildUI(rt) {
  const T = A.myTeam, sp = spent(A.map, T);
  const b = $('#bud'); if (!b) return;
  b.style.width = (100 - sp / BUDGET * 100) + '%'; $('#budT').textContent = `${BUDGET - sp} / ${BUDGET} créditos`;
  $('#ptime').textContent = A.L.cfg.prep ? fmtTime(A.prep) : '∞'; $('#ptime').style.color = A.L.cfg.prep && A.prep < 10 ? 'var(--r)' : '';
  $('#rdy').innerHTML = A.L.slots.filter(s => !s.bot).map(s => `<span data-th="${COLORS[s.ci].n}" data-tip="${A.ready[s.id] ? 'pronto' : 'montando…'}" style="background:${A.ready[s.id] ? COLORS[s.ci].c : '#1a1b28'}"></span>`).join('');
  $('#bRdy span').textContent = A.ready[A.me] ? 'PRONTO!' : 'PRONTO'; $('#bRdy').classList.toggle('pri', !!A.ready[A.me]);
  ui.querySelectorAll('.item').forEach(it => { const k = it.dataset.k; it.classList.toggle('poor', ELEMENTS[k].cost > BUDGET - sp); it.classList.toggle('on', A.editor.tool === k || A.editor.drag === k || A.editor.place === k);
    if (rt - (it._t || 0) > .08) { it._t = rt; drawIcon(it.querySelector('canvas'), k, T, rt, rend); } });
  if (rt - (A.valT || 0) > .35 || A.valT > rt) { A.valT = rt; const bad = baseOk(A.map, T); A.baseBad = bad; const w = $('#bwarn');
    if (w) { w.style.display = bad ? 'flex' : 'none'; if (bad) $('#bwarnT').textContent = bad === 1 ? 'O time inimigo não consegue alcançar sua bandeira e voltar a pé com ela (portais não levam a bandeira). Abra uma passagem!' : 'Seu próprio time ficou preso: abra uma saída da área da bandeira!'; }
    if (bad && A.ready[A.me]) { A.ready[A.me] = false; if (A.role === 'client') A.net.send({ t: 'ready', v: false }); toast('Base ficou inválida — PRONTO cancelado.'); } }
  if (rt - A.holeT > 1) { A.holeT = rt; const [a, b] = rend.toScreen(0, 0), [c, d] = rend.toScreen(W, H), h = [Math.max(250, a), Math.max(0, b), Math.min(innerWidth, c) - Math.max(250, a), Math.min(innerHeight, d) - Math.max(0, b)].map(Math.round); if (String(h) !== String(decor.hole)) decor.set('build', h); }
  const o = A.editor.selObj(), tb = $('#seltb');
  if (o && tb) { const [sx, sy] = rend.toScreen(o.x, (o.h ? o.y - o.h / 2 : o.y - (o.r || 5)) - 10); tb.style.display = 'flex'; tb.style.left = sx + 'px'; tb.style.top = sy + 'px'; }
}

// ---------- PARTIDA ----------
function startPlay() {
  const L = A.L; L.phase = 'play';
  const carved = carve(A.map, 0, 1) + carve(A.map, 1, 0);
  const ps = L.slots.map(s => newPlayer(s.id, s.ci, s.team, s.bot));
  A.S = newMatch(A.map, ps, L.cfg);
  if (A.role === 'host') { A.net.all({ t: 'play', slots: L.slots, map: packMap(A.map), carved }); beat(); }
  enterPlay(carved);
}
function enterPlay(carved) {
  const me = A.L.slots.find(s => s.id === A.me); A.myTeam = me ? me.team : 0;
  setScreen('play'); music('play'); play('reveal'); rend.bake(A.map); A.bubbles = {}; A.paused = false; A.acc = 0; rend.parts.length = 0;
  ui.innerHTML = `<div id="miniw" class="frame s" ${tip('Minimapa', 'Bandeiras, aliados e inimigos à vista. Pulso (E) revela armadilhas.', icon('radar'))}><canvas id="mini"></canvas></div>
   <div id="score"><div class="s a" ${tip(TEAM[0].name, 'Capturas do time branco. Abaixo: onde está a bandeira deles.', icon('flag', '#38f2ff'))}>0<span class="fst" id="f0"></span></div><div class="t" id="clock" ${tip('Relógio', 'Tempo restante ou meta de capturas. Empate no tempo → prorrogação: a próxima captura vence.', icon('clock'))}>5:00<small id="mode"></small></div><div class="s b" ${tip(TEAM[1].name, 'Capturas do time preto. Abaixo: onde está a bandeira deles.', icon('flag', '#ff3df0'))}>0<span class="fst" id="f1"></span></div></div>
   <div id="feed"></div><div id="ann"></div>
   <div id="abil"><div class="ab" id="aD" ${tip('Dash', 'Arrancada rápida: desvia de cortes e pula fossos. Mais lento com a bandeira.', icon('dash'))}>${ic('dash', '#38f2ff', 0, 'l')}<span class="k">DIR/ESPAÇO</span><div class="cd"></div></div>
     <div class="col" style="align-items:center;gap:6px"><div class="charge"><div id="chg"></div></div><span class="lbl" id="hint">segure o clique · solte no alvo</span></div>
     <div class="ab" id="aQ" ${tip('Escudo', 'Bloqueia cortes de sabre por um instante. Recarga de 4s.', icon('shield'))}>${ic('shield', '#3fe07a', 0, 'l')}<span class="k">Q/SHIFT</span><div class="cd"></div></div><div class="ab" id="aE" ${tip('Pulso / Passe', 'Sem bandeira: revela minas e holo-paredes. Com bandeira: arremessa para o aliado mais próximo.', icon('radar'))}><img class="pi l" id="eic" src="${icon('radar', '#ff3df0')}"><span class="k">E/ALT</span><div class="cd"></div></div></div>
   <div id="board"></div><div id="wheel">${CHATS.map((c, i) => `<div data-i="${i}" style="left:${50 + Math.cos(i * Math.PI / 2 - Math.PI / 2) * 38}%;top:${50 + Math.sin(i * Math.PI / 2 - Math.PI / 2) * 38}%">${i + 1} · ${c}</div>`).join('')}</div>`;
  const mini = $('#mini'); mini.width = 520; mini.height = 312;
  setTimeout(() => announce(carved ? `A ARENA ABRIU ${carved} BRECHA${carved > 1 ? 'S' : ''}!` : 'MAPA REVELADO!', TEAM[A.myTeam].neon), 50);
  if (A.role === 'client') { clearInterval(A.inT); A.inT = setInterval(() => { const p = myView(); const i = localInput(p); A.net.send({ t: 'in', i: [i.mx, i.my, Math.round(i.ang * 100) / 100, i.lmb, i.dn, i.qn, i.en] }); }, 33); }
}
function localInput(p) {
  const k = keys, mx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0), my = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0);
  const ang = p ? Math.atan2(mouse.wy - p.y, mouse.wx - p.x) : 0;
  return { mx, my, ang, lmb: mouse.l && !A.paused ? 1 : 0, dn: I.dn, qn: I.qn, en: I.en };
}
function sendChat(n) { if (A.screen !== 'play') return; if (A.role === 'client') A.net.send({ t: 'chat', n }); else if (A.S) { const p = A.S.players.find(p => p.id === A.me); if (p && !(A.lastChat > performance.now() - 800)) { A.lastChat = performance.now(); say(A.S, p, n); } } }
function announce(m, c = '#fff', ms = 1800) { const a = $('#ann'); if (!a) return; a.textContent = m; a.style.textShadow = `0 0 20px ${c},4px 4px 0 #05050a`; a.classList.remove('show'); void a.offsetWidth; a.classList.add('show'); clearTimeout(announce.h); announce.h = setTimeout(() => a.classList.remove('show'), ms); }
function feed(e) {
  const f = $('#feed'); if (!f) return; const d = document.createElement('div'); d.className = 'fd t' + (e.t === 1 ? 1 : 0);
  d.innerHTML = (e.ci >= 0 ? `<b style="color:${COLORS[e.ci].c}">${COLORS[e.ci].n}</b> ` : '') + esc(e.m); f.prepend(d);
  while (f.children.length > 6) f.lastChild.remove(); setTimeout(() => d.remove(), 6500);
}
function handleEvents(evs) {
  if (!evs) return;
  const rt = performance.now() / 1000;
  for (const e of evs) {
    if (e.e === 'sfx') { play(e.s, e.x, e.y, e.v); if (e.s === 'bumper' && A.map) { const b = A.map.objs.find(o => o.k === 'bumper' && Math.abs(o.x - e.x) < 1 && Math.abs(o.y - e.y) < 1); if (b) b.hit = rt; } }
    else if (e.e === 'fx') rend.fx(e);
    else if (e.e === 'shake') { if (e.x == null || Math.hypot(e.x - listener.x, e.y - listener.y) < 260) rend.shake = Math.max(rend.shake, e.v); }
    else if (e.e === 'msg') { feed(e); if (e.big) announce(e.m.replace('CAPTUROU!', (e.t ? 'PRETOS' : 'BRANCOS') + ' CAPTURARAM!'), TEAM[e.t].neon, 2200);
      else if (/pegou a bandeira/.test(e.m)) announce(e.t === A.myTeam ? 'BANDEIRA INIMIGA NA MÃO! LEVE PRA BASE!' : 'ROUBARAM NOSSA BANDEIRA!', e.t === A.myTeam ? TEAM[A.myTeam].neon : '#ff3b4e'); else if (e.t === -1) announce(e.m, '#ffd23f', 2600); }
    else if (e.e === 'chat') { A.bubbles[e.id] = { n: e.n, t: rt }; play('chat'); }
    else if (e.e === 'end') setTimeout(() => showEnd(e.w), 2600);
  }
}
function myView() {
  if (A.S) return A.S.players.find(p => p.id === A.me);
  const v = clientView(); return v && v.players.find(p => p.id === A.me);
}
let cvCache = null;
function clientView() {
  const sn = A.snaps; if (!sn.length) return null;
  const now = performance.now(), rtm = now - 90; let a = sn[0], b = sn[0];
  for (let i = sn.length - 1; i >= 0; i--) if (sn[i].at <= rtm) { a = sn[i]; b = sn[i + 1] || sn[i]; break; }
  const k = b === a ? 0 : clamp((rtm - a.at) / (b.at - a.at), 0, 1);
  if (cvCache && cvCache.now === now) return cvCache.v;
  const slots = A.L.slots, pa = new Map(a.s.p.map(r => [r[0], r]));
  const players = b.s.p.map((r, i) => { const o = pa.get(r[0]) || r, s = slots.find(s => s.id === r[0]) || { ci: 0, team: 0 };
    const lerp = j => o[j] + (r[j] - o[j]) * k; let da = r[3] - o[3]; da = Math.atan2(Math.sin(da), Math.cos(da));
    return { id: r[0], ci: s.ci, team: s.team, x: Math.abs(r[1] - o[1]) > 60 ? r[1] : lerp(1), y: Math.abs(r[2] - o[2]) > 60 ? r[2] : lerp(2), ang: o[3] + da * k, ch: r[4], pt: r[5], pc: r[6], st: r[7], sh: r[8], dt: r[9], fall: r[10], resp: r[11], carry: r[12], cdd: r[13], cds: r[14], cde: r[15], vx: r[16], vy: r[17], s: b.s.st[i] }; });
  const fa = a.s.f, flags = b.s.f.map((f, t) => ({ t, st: f[0], x: fa[t][1] + (f[1] - fa[t][1]) * k, y: fa[t][2] + (f[2] - fa[t][2]) * k, c: f[3] }));
  for (const [id, arm, kn] of b.s.m) { const o = A.map.objs.find(o => o.id === id); if (o) { o.arm = arm ? 1 : 0; o.known = [!!(kn & 1), !!(kn & 2)]; } }
  const v = { players, flags, caps: b.s.c, left: b.s.l, ot: b.s.ot, cd: b.s.cd };
  cvCache = { now, v }; return v;
}
function viewState() {
  if (A.S) { const S = A.S; return { players: S.players, flags: flagsView(S), caps: S.caps, left: S.left, ot: S.ot, cd: S.countdown, me: S.players.find(p => p.id === A.me) }; }
  const v = clientView(); if (!v) return null; v.me = v.players.find(p => p.id === A.me); return v;
}
function hud(v, rt) {
  const me = v.me, cfg = A.L.cfg;
  const sc = $('#score'); if (!sc) return;
  sc.children[0].firstChild.nodeValue = v.caps[0]; sc.children[2].firstChild.nodeValue = v.caps[1];
  $('#clock').firstChild.nodeValue = v.ot ? 'PRORROG.' : cfg.mode === 'time' ? fmtTime(v.left) : `${cfg.caps} ⚑`;
  $('#mode').textContent = v.ot ? 'próxima captura vence' : cfg.mode === 'time' ? 'tempo' : 'capturas p/ vencer';
  for (const f of v.flags) { const el = $('#f' + f.t); const txt = f.st === 0 ? 'EM CASA' : f.st === 1 ? 'ROUBADA!' : 'NO CHÃO'; if (el.textContent !== txt) { el.textContent = txt; el.style.color = f.st === 0 ? 'var(--dim)' : f.st === 1 ? 'var(--r)' : 'var(--y)'; } }
  if (me) {
    const cd = (id, val, max) => { const e = $(id + ' .cd'); e.style.transform = `scaleY(${clamp(val / max, 0, 1)})`; };
    cd('#aD', A.S ? me.cdd : me.cdd, me.carry >= 0 ? 1.6 : 1); cd('#aQ', A.S ? me.cds : me.cds, 4); cd('#aE', A.S ? me.cde : me.cde, me.carry >= 0 ? 1.5 : 8);
    const ek = me.carry >= 0 ? 'flag' : 'radar'; if (A.eic !== ek) { A.eic = ek; $('#eic').src = icon(ek, ek === 'flag' ? '#ffd23f' : '#ff3df0'); }
    const c = me.ch >= 0 ? Math.min(1, me.ch / .5) : 0, ch = $('#chg'); ch.style.width = c * 100 + '%'; ch.classList.toggle('full', c >= 1);
    $('#hint').textContent = me.carry >= 0 ? (A.S && A.S.flags[me.team].st !== 'home' || (!A.S && v.flags[me.team].st !== 0) ? 'sua bandeira precisa estar em casa!' : 'leve a bandeira até sua área!') : c >= 1 ? 'CORTE MÁXIMO PRONTO!' : 'segure o clique · solte no alvo';
  }
  intensity(v.flags.some(f => f.st === 1) ? .2 : 0);
}
function drawOverlay(v, rt) {
  const X = ox; X.clearRect(0, 0, over.width, over.height);
  const z = rend.zoom, font = Math.max(10, Math.round(z * 3.2));
  X.font = `${font}px 'Press Start 2P',monospace`; X.textAlign = 'center'; X.textBaseline = 'middle';
  if (v) {
    for (const p of v.players) { const b = A.bubbles[p.id]; if (!b || rt - b.t > 2.6 || p.resp) continue;
      const [sx, sy] = rend.toScreen(p.x, p.y - 20), txt = CHATS[b.n], w = X.measureText(txt).width + font * 1.4, h = font * 2.1;
      X.globalAlpha = Math.min(1, (2.6 - (rt - b.t)) * 3); X.fillStyle = 'rgba(8,9,16,.92)'; X.fillRect(sx - w / 2, sy - h, w, h); X.fillStyle = COLORS[p.ci].c; X.fillRect(sx - w / 2, sy - 3, w, 3); X.fillRect(sx - 3, sy, 6, 4);
      X.fillStyle = '#fff'; X.fillText(txt, sx, sy - h / 2 - 1); X.globalAlpha = 1; }
    // setas para bandeiras fora da tela
    for (const f of v.flags) { const [sx, sy] = rend.toScreen(f.x, f.y - 8); const m = 50; if (sx > m && sx < innerWidth - m && sy > m && sy < innerHeight - m) continue;
      const cx = innerWidth / 2, cy = innerHeight / 2, a = Math.atan2(sy - cy, sx - cx), ex = clamp(sx, m, innerWidth - m), ey = clamp(sy, m + 60, innerHeight - m);
      X.save(); X.translate(ex, ey); X.rotate(a); X.fillStyle = TEAM[f.t].neon; X.shadowColor = TEAM[f.t].neon; X.shadowBlur = 12; X.beginPath(); X.moveTo(18, 0); X.lineTo(-8, -11); X.lineTo(-3, 0); X.lineTo(-8, 11); X.fill(); X.restore();
      X.fillStyle = TEAM[f.t].neon; X.font = `${Math.round(font * .7)}px 'Press Start 2P'`; X.fillText(f.st === 0 ? '⚑' : f.st === 1 ? '!⚑!' : '⚑?', ex - Math.cos(a) * 26, ey - Math.sin(a) * 26); X.font = `${font}px 'Press Start 2P',monospace`; }
    if (v.cd > 0) { const n = Math.ceil(v.cd); X.font = `${font * 5}px 'Press Start 2P'`; X.fillStyle = '#fff'; X.shadowColor = TEAM[A.myTeam].neon; X.shadowBlur = 30; X.globalAlpha = .5 + (v.cd % 1) * .5; X.fillText(n, innerWidth / 2, innerHeight / 2); X.shadowBlur = 0; X.globalAlpha = 1; }
  }
  if (A.paused) { X.fillStyle = 'rgba(3,3,8,.6)'; X.fillRect(0, 0, over.width, over.height); }
}
function scoreboard(show, v) {
  const b = $('#board'); if (!b) return; b.style.display = show ? 'flex' : 'none'; if (!show || !v) return;
  const st = p => p.s.caps != null ? [p.s.caps, p.s.grabs, p.s.rets, p.s.ko, p.s.falls] : p.s;
  const rows = [...v.players].sort((a, c) => a.team - c.team || st(c)[0] - st(a)[0]);
  b.innerHTML = `<div class="frame panel"><div class="ph"><span class="led"></span>${ic('list', '#ffd23f', 0, 's')}<h2>PLACAR · ${v.caps[0]} × ${v.caps[1]}</h2><span class="led r"></span></div><table><thead><tr><th></th><th>COR</th><th>${ic('flag', '#ffd23f', 0, 's')}CAPT.</th><th>${ic('bolt', '#ff3df0', 0, 's')}ROUBOS</th><th>${ic('shield', '#3fe07a', 0, 's')}RESG.</th><th>${ic('bolt', '#ffd23f', 0, 's')}MÁX.</th><th>${ic('x', '#ff3b4e', 0, 's')}QUEDAS</th></tr></thead><tbody>
   ${rows.map(p => { const s = st(p) || [0, 0, 0, 0, 0], sl = A.L.slots.find(q => q.id === p.id); return `<tr class="t${p.team}"><td>${ballC(p.team, p.ci)}</td><td style="color:${COLORS[p.ci].c}">${COLORS[p.ci].n}${sl && sl.bot ? ' <span class="dim">(bot)</span>' : ''}${p.id === A.me ? ' ◂' : ''}</td>${s.map(n => `<td>${n}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div>`;
  b.querySelectorAll('canvas').forEach(c => { c.style.cssText = 'position:static;width:28px;height:28px'; }); hydrate(b);
}
function showEnd(w) {
  if (A.screen !== 'play') return;
  const v = viewState(); A.L.phase = 'end';
  const win = w < 0 ? 'EMPATE!' : `${TEAM[w].name} VENCEM!`, mine = w === A.myTeam;
  music('end'); ambience(false);
  const d = modal(`<div id="endS"><div class="win" style="color:${w < 0 ? '#ffd23f' : TEAM[w].neon};text-shadow:0 0 24px ${w < 0 ? '#ffd23f' : TEAM[w].neon},4px 4px 0 #05050a">${win}</div>
   <div style="text-align:center" class="lbl">${w < 0 ? 'ninguém levou essa' : mine ? 'vitória do seu time!' : 'derrota… revanche?'} · ${v ? v.caps[0] + ' × ' + v.caps[1] : ''}</div><br><div id="endB"></div><br>
   <div class="row spread">${A.role !== 'client' ? `<button class="btn pri" id="again">${ic('rot', '#38f2ff', 0, 's')} jogar de novo</button>` : '<span class="lbl">aguardando o anfitrião…</span>'}<button class="btn" id="menuB">${ic('back', '#b9bed6', 0, 's')} menu</button></div></div>`, '', 'FIM DE JOGO', ic('flag', '#ffd23f', 0, 's'));
  d.onmousedown = null; d.querySelector('.mclose').remove();
  const bb = $('#board'); scoreboard(true, v); if (bb) { d.querySelector('#endB').innerHTML = bb.querySelector('table').outerHTML; bb.style.display = 'none'; hydrate(d); d.querySelectorAll('canvas').forEach(c => c.style.cssText = 'position:static;width:28px;height:28px'); }
  if ($('#again')) $('#again').onclick = () => { A.S = null; A.L.phase = 'lobby'; if (A.role === 'host') { A.net.all({ t: 'lobby', L: A.L }); beat(); } showLobby(); };
  $('#menuB').onclick = showMenu;
}
function pauseMenu() {
  if (A.screen !== 'play' || $('#pauseM')) return;
  if (A.role === 'solo') A.paused = true;
  const d = modal(`<div id="pauseM" class="col" style="align-items:stretch;min-width:300px"><button class="btn pri" id="cont">${ic('play', '#38f2ff', 0, 's')} continuar</button><button class="btn" id="aud">${ic('note', '#ff3df0', 0, 's')} áudio</button><button class="btn" id="ctl">${ic('gear', '#ffd23f', 0, 's')} controles</button><button class="btn mag" id="quit">${ic('back', '#ff3df0', 0, 's')} sair da partida</button></div>`, '', 'PAUSA', ic('gear', '#38f2ff', 0, 's'));
  const close = () => { ui.querySelectorAll('.modal').forEach(m => m.remove()); A.paused = false; };
  d.querySelector('#cont').onclick = close; d.querySelector('#aud').onclick = showSettings; d.querySelector('#ctl').onclick = showControls; d.querySelector('#quit').onclick = showMenu;
  d.addEventListener('mousedown', e => { if (e.target === d) close(); }); d.querySelector('.mclose').onclick = close;
}

// ---------- ENTRADA ----------
function resizeOver() { over.width = innerWidth; over.height = innerHeight; }
addEventListener('resize', () => { rend.resize(A.screen === 'build' ? 'build' : 'play'); resizeOver(); decor.resize(); A.holeT = 0; });
addEventListener('contextmenu', e => { if (e.target === cv || e.target === over || A.screen === 'play' || A.screen === 'build') e.preventDefault(); });
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  if (['Tab', 'AltLeft', 'AltRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) { keys[e.code] = 1; return; }
  keys[e.code] = 1;
  if (e.code === 'KeyT') fullscreen();
  if (A.screen === 'build' && A.editor && A.editor.key(e.code)) return;
  if (A.screen !== 'play') { if (e.code === 'Escape') { const m = ui.querySelector('.modal'); if (m) m.remove(); } return; }
  if (e.code === 'Escape' || e.code === 'KeyP') { const ms = [...ui.querySelectorAll('.modal')], top = ms[ms.length - 1]; if (top && !top.querySelector('#pauseM') && !top.querySelector('#endS')) { top.remove(); return; } const m = $('#pauseM'); if (m) { m.closest('.modal').remove(); A.paused = false; } else pauseMenu(); }
  if (A.paused) return;
  if (e.code === 'Space') I.dn++;
  if (e.code === 'KeyQ' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') I.qn++;
  if (e.code === 'KeyE' || e.code === 'AltLeft' || e.code === 'AltRight') I.en++;
  if (/^Digit[1-4]$/.test(e.code)) sendChat(+e.code[5] - 1);
});
addEventListener('keyup', e => { keys[e.code] = 0; });
addEventListener('blur', () => { for (const k in keys) keys[k] = 0; mouse.l = 0; });
let wheelAt = null;
addEventListener('mousemove', e => {
  mouse.x = e.clientX; mouse.y = e.clientY;
  if (A.screen === 'build' && A.editor) A.editor.moveE(e);
  if (wheelAt) { const a = Math.atan2(e.clientY - wheelAt.y, e.clientX - wheelAt.x), d = Math.hypot(e.clientX - wheelAt.x, e.clientY - wheelAt.y); const i = d > 25 ? ((Math.round((a + Math.PI / 2) / (Math.PI / 2)) % 4) + 4) % 4 : -1; wheelAt.i = i; document.querySelectorAll('#wheel div').forEach((x, j) => x.classList.toggle('on', j === i)); }
});
cv.addEventListener('mousedown', e => {
  if (A.screen === 'build' && A.editor) { if (e.clientX > 250) A.editor.down(e); return; }
  if (A.screen !== 'play' || A.paused) return;
  if (e.button === 0) mouse.l = 1; else if (e.button === 2) I.dn++;
  else if (e.button === 1) { e.preventDefault(); const w = $('#wheel'); if (w) { wheelAt = { x: e.clientX, y: e.clientY, i: -1 }; w.style.display = 'block'; w.style.left = e.clientX + 'px'; w.style.top = e.clientY + 'px'; } }
});
addEventListener('mouseup', e => {
  if (e.button === 0) mouse.l = 0;
  if (A.screen === 'build' && A.editor) { if (A.editor.drag) { if (e.clientX > 250) A.editor.dropAt(e); else A.editor.arm(A.editor.drag); } else A.editor.up(e); }
  if (e.button === 1 && wheelAt) { if (wheelAt.i >= 0) sendChat(wheelAt.i); wheelAt = null; const w = $('#wheel'); if (w) w.style.display = 'none'; }
});
cv.addEventListener('wheel', e => { if (A.screen === 'build' && A.editor && A.editor.wheel(e)) e.preventDefault(); }, { passive: false });
cv.addEventListener('mouseleave', () => { if (A.editor) A.editor.mouse.in = false; });

// ---------- LOOP ----------
let last = performance.now(), hudT = 0, miniT = 0;
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; const rt = now / 1000;
  const scr = A.screen;
  if (scr !== 'play') decor.frame(dt);
  if (scr === 'menu' || scr === 'lobby') {
    const S = A.demo || (A.demo = makeDemo());
    for (let i = 0; i < 2; i++) { step(S, dt / 2); if (S.ev.length > 200) S.ev.length = 0; }
    for (const e of S.ev) if (e.e === 'fx') rend.fx(e); S.ev.length = 0;
    if (S.end || S.time > 240) A.demo = makeDemo();
    const alive = S.players.filter(p => !p.resp && !p.fall), tgt = S.players.find(p => p.carry >= 0) || alive[(rt / 12 | 0) % Math.max(1, alive.length)] || { x: 640, y: 384 };
    rend.frame({ map: S.map, players: S.players, flags: flagsView(S), time: rt, team: 0, focus: { x: tgt.x || 640, y: tgt.y || 384 }, mode: 'play' }, dt);
    ox.clearRect(0, 0, over.width, over.height);
  } else if (scr === 'build') {
    if (A.role !== 'client' && A.L.cfg.prep) { A.prep -= dt; if (A.prep <= 0) { A.prep = 0; startPlay(); requestAnimationFrame(loop); return; } }
    if (A.role === 'host') { if (A.mapOut && rt - (A.mapT || 0) > .1) { A.mapT = rt; A.mapOut = false; A.net.all({ t: 'map', map: packMap(A.map) }); } if (rt - (A.prepT || 0) > .5) { A.prepT = rt; A.net.all({ t: 'prep', left: A.prep, ready: A.ready }); } }
    if (A.role === 'client' && A.L.cfg.prep) A.prep = Math.max(0, A.prep - dt);
    if (A.dirty) { A.dirty = false; rend.bake(A.map); }
    rend.frame({ map: A.map, players: [], flags: [0, 1].map(t => ({ t, st: 0, x: ZONE[t].x, y: ZONE[t].y })), time: rt, team: A.myTeam, mode: 'build', editor: A.editor }, dt);
    buildUI(rt); ox.clearRect(0, 0, over.width, over.height);
  } else if (scr === 'play') {
    if (A.S) { // solo / host
      const S = A.S, me = S.players.find(p => p.id === A.me);
      if (me && !me.bot) me.in = localInput(me);
      if (!A.paused) { A.acc += dt; while (A.acc >= 1 / 60) { A.acc -= 1 / 60; step(S, 1 / 60); if (S.ev.length) { handleEvents(S.ev); if (A.role === 'host') A.evq.push(...S.ev); S.ev.length = 0; } } }
      if (A.role === 'host' && rt - A.lastSnap > .05) { A.lastSnap = rt; A.net.all({ t: 's', s: snap(S), e: A.evq }); A.evq = []; }
    }
    const v = viewState();
    if (v) {
      const me = v.me, focus = me && !me.resp ? me : (v.players.find(p => p.team === A.myTeam && !p.resp) || { x: ZONE[A.myTeam].x, y: ZONE[A.myTeam].y });
      listener.x = focus.x; listener.y = focus.y;
      const aim = me ? { x: (mouse.x - innerWidth / 2) / rend.zoom, y: (mouse.y - innerHeight / 2) / rend.zoom } : null;
      rend.frame({ map: A.map, players: v.players, flags: v.flags, time: rt, team: A.myTeam, focus, aim, mode: 'play', me: A.me }, dt);
      [mouse.wx, mouse.wy] = rend.toWorld(mouse.x, mouse.y);
      if (rt - hudT > .05) { hudT = rt; hud(v, rt); }
      if (rt - miniT > .1) { miniT = rt; const m = $('#mini'); if (m) drawMinimap(m.getContext('2d'), { map: A.map, players: v.players, flags: v.flags, team: A.myTeam, me: A.me }, m.width); }
      scoreboard(!!keys.Tab, v);
      drawOverlay(v, rt);
    }
  }
  requestAnimationFrame(loop);
}
rend.resize('play'); resizeOver(); showMenu(); requestAnimationFrame(loop);
const qc = new URLSearchParams(location.search).get('sala'); if (qc) setTimeout(() => showJoin(qc.toUpperCase().slice(0, 4)), 300);
