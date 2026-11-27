'use strict';
// Grundwerte der Spielwelt (alle Angaben in Spielfeld-Pixeln)
const W = 1600, H = 900, GROUND = 800, GRAV = 900;
const LAUNCH = { x: 202, y: GROUND - 116 };
const PLAYER_POS = { x: 165, y: GROUND - 58 };

const MATERIALS = {
  wood:   { hp: 1, pass: 0.55 },
  ice:    { hp: 1, pass: 0.8 },
  stone:  { hp: 2, pass: 0 },
  barrel: { hp: 1, pass: 0.5 },
  rock:   { hp: 999, pass: 0, fixed: true },
};

const SHURIKEN_TYPES = [
  { id: 'normal', name: 'Shurikan', key: '1', color: '#dfe7f0', glow: null,      special: null },
  { id: 'fire',   name: 'Feuer',    key: '2', color: '#ff7a2f', glow: '#ff9a3c', special: 'Leertaste: Explosion!' },
  { id: 'triple', name: 'Dreifach', key: '3', color: '#3fd4c4', glow: '#6ff2e2', special: 'Leertaste: Teilen!' },
  { id: 'blitz',  name: 'Blitz',    key: '4', color: '#ffd93d', glow: '#fff07a', special: 'Leertaste: Blitzschuss!' },
];
const TYPE_IDS = SHURIKEN_TYPES.map(t => t.id);

function makeBlock(w, mat, x, y, bw, bh) {
  const m = MATERIALS[mat];
  let hp = m.hp;
  if (mat === 'wood' && bw * bh >= 5000) hp = 2;
  return { id: w.nextId++, mat, x, y, w: bw, h: bh, hp, maxHp: hp, vy: 0,
    falling: false, tip: 0, dead: false, fixed: !!m.fixed };
}

function makeEnemy(w, x, y, d) {
  d = d || {};
  return { id: w.nextId++, x, y, r: 26, hp: d.helmet ? 2 : 1, helmet: !!d.helmet,
    move: d.move || null, dir: -1, vy: 0, falling: false, fallFrom: y, dead: false,
    hurt: 0, seed: (x * 7.31) % 10 };
}

function makeBoss(w, d) {
  const spots = d.spots.map(([x, b]) => ({ x, y: GROUND - b }));
  const s = d.start || 0;
  return { id: w.nextId++, hp: d.hp, maxHp: d.hp, spots, spot: s, x: spots[s].x, y: spots[s].y,
    r: 55, timer: 6, jump: null, jumps: 0, hurt: 0, dead: false, warn: 0 };
}

function makeShuriken(w, type, x, y, vx, vy) {
  return { id: w.nextId++, type, x, y, vx, vy, r: 13, rot: 0, dead: false, fade: 0,
    hits: [], dash: false, dashT: 0, used: false, age: 0, bounces: 0, trail: [] };
}
