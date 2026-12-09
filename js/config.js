// ===== FLAGS — constantes compartilhadas =====
export const TILE = 16, MW = 80, MH = 48, W = MW * TILE, H = MH * TILE;
export const R = 7;                       // raio da bolinha
export const BUDGET = 160;                // créditos de construção por time
export const ZONE = [{ x: 104, y: 384 }, { x: W - 104, y: 384 }]; // centro da área da bandeira
export const CAP_R = 40, NOBUILD_R = 64;
export const BUILD_X = [[TILE, 37 * TILE], [43 * TILE, W - TILE]]; // faixa construível de cada time
export const MID = [37 * TILE, 43 * TILE];
export const TEAM = [
  { name: 'BRANCOS', neon: '#38f2ff', neon2: '#1b8fb0', ball: 'w' },
  { name: 'PRETOS', neon: '#ff3df0', neon2: '#a01a9a', ball: 'b' },
];
export const COLORS = [
  { k: 'amarelo', n: 'Amarelo', c: '#ffd23f' },
  { k: 'azul', n: 'Azul', c: '#3f8cff' },
  { k: 'vermelho', n: 'Vermelho', c: '#ff3b4e' },
  { k: 'verde', n: 'Verde', c: '#3fe07a' },
  { k: 'laranja', n: 'Laranja', c: '#ff8a1f' },
  { k: 'marrom', n: 'Marrom', c: '#a8642f' },
  { k: 'rosa', n: 'Rosa', c: '#ff7fd0' },
  { k: 'roxo', n: 'Roxo', c: '#a46bff' },
];
export const DIFFS = ['ruim', 'normal', 'bom', 'mestre'];
export const CHATS = ['Vem comigo!', 'Defende a base!', 'Pega a bandeira!', 'Socorro!'];

// Elementos de construção. shape: tile | rect | circle | point | pair
export const ELEMENTS = {
  wall:    { n: 'Parede', cost: 1, shape: 'tile', d: 'Arraste no mapa para erguer paredes em linha reta. Bloqueia todo mundo. 1 crédito por bloco. Botão direito apaga.' },
  crate:   { n: 'Contêiner', cost: 4, shape: 'rect', w: 32, h: 16, min: 16, max: 96, d: 'Bloco de carga sólido. Estique pelas alças, gire e redimensione. Cobertura contra cortes.' },
  barrier: { n: 'Barreira de Energia', cost: 6, shape: 'rect', w: 48, h: 8, min: 16, max: 96, thin: 1, d: 'Campo de força do seu time: aliados atravessam, inimigos batem nele. Ótima porta secreta.' },
  holo:    { n: 'Holo-Parede', cost: 5, shape: 'rect', w: 32, h: 16, min: 16, max: 96, d: 'Parede falsa. Para o inimigo parece uma parede de verdade, mas todos atravessam. Pulso (E) revela.' },
  pillar:  { n: 'Pilar', cost: 3, shape: 'circle', r: 10, min: 6, max: 22, d: 'Coluna de concreto redonda. Sólida para todos. Use o scroll para redimensionar.' },
  bumper:  { n: 'Bumper Neon', cost: 5, shape: 'circle', r: 10, min: 7, max: 18, d: 'Ricocheteia com força quem encostar. Pode jogar invasores de volta… ou dentro de um fosso.' },
  booster: { n: 'Esteira', cost: 5, shape: 'rect', w: 48, h: 16, min: 16, max: 112, dir: 1, d: 'Esteira de aceleração na direção da seta. Gire para mudar a direção, espelhe para inverter.' },
  slime:   { n: 'Piche Tóxico', cost: 6, shape: 'rect', w: 48, h: 48, min: 16, max: 112, d: 'Poça grudenta: inimigos ficam bem lentos aqui. Seu time passa normal.' },
  pit:     { n: 'Fosso', cost: 8, shape: 'rect', w: 32, h: 32, min: 16, max: 80, d: 'Buraco sem fundo. QUALQUER um que cair volta para a base (e a bandeira volta pra casa). Dá pra pular com o dash.' },
  mine:    { n: 'Mina de Pulso', cost: 6, shape: 'point', r: 5, d: 'Invisível para o inimigo. Atordoa, arremessa e derruba a bandeira. Rearma em 8s.' },
  portal:  { n: 'Portal', cost: 12, shape: 'pair', r: 9, d: 'Par de portais ligados. Teleporta qualquer um entre as duas pontas. Arraste cada ponta para onde quiser.' },
};
export const PALETTE = ['wall', 'crate', 'barrier', 'holo', 'pillar', 'bumper', 'booster', 'slime', 'pit', 'mine', 'portal'];

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist2 = (ax, ay, bx, by) => (ax - bx) ** 2 + (ay - by) ** 2;
export function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
export const fmtTime = s => { s = Math.max(0, Math.ceil(s)); return `${(s / 60) | 0}:${String(s % 60).padStart(2, '0')}`; };
