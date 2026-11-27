'use strict';
// ===== Leveldaten =====
// Das Spielfeld ist 1600 Pixel breit. Der Ninja steht links.
// B(material, x, b, breite, höhe): x = linke Kante, b = Höhe der Unterkante über dem Boden.
// Materialien: 'wood' (Bambus), 'ice' (Eis), 'stone' (Stein), 'barrel' (Knallfass), 'rock' (Felsen, unzerstörbar)
// hut(...) baut zwei Stützen mit einem Dach darauf (Dachoberkante = b + h + 20).
// E(x, b, {helmet: true, move: [von, bis, tempo]}) setzt einen bösen Ninja (Füße auf Höhe b).

function B(mat, x, b, w, h) { return { mat, x, b, w, h }; }
function hut(mat, x, b, w = 160, h = 100, roof = mat) {
  return [B(mat, x, b, 20, h), B(mat, x + w - 20, b, 20, h), B(roof, x, b + h, w, 20)];
}
function E(x, b, opt) { return Object.assign({ x, b }, opt || {}); }

const WORLD_NAMES = { bamboo: 'Bambuswald', ice: 'Eisberge', volcano: 'Vulkanburg', boss: 'Schattenturm' };

const LEVELS = [
  // ---------- Welt 1: Bambuswald ----------
  {
    name: 'Erster Wurf', theme: 'bamboo', ammo: { normal: 3 },
    hint: '↑ ↓ = Zielen    ← → = Kraft    Leertaste = Werfen!',
    blocks: [B('wood', 880, 0, 60, 60)],
    enemies: [E(910, 60), E(1200, 0)],
  },
  {
    name: 'Die Bambushütte', theme: 'bamboo', ammo: { normal: 4 },
    hint: 'Triff die Stützen – dann kracht das Dach herunter!',
    blocks: [...hut('wood', 850, 0), ...hut('wood', 1200, 0)],
    enemies: [E(930, 0), E(930, 120), E(1280, 0)],
  },
  {
    name: 'Der Bambusturm', theme: 'bamboo', ammo: { normal: 4 },
    hint: 'Ein Treffer ganz unten bringt den ganzen Turm ins Wanken!',
    blocks: [...hut('wood', 900, 0), ...hut('wood', 900, 120), ...hut('wood', 900, 240), B('wood', 1250, 0, 60, 60)],
    enemies: [E(980, 0), E(980, 120), E(980, 240), E(980, 360), E(1280, 60)],
  },
  // ---------- Welt 2: Eisberge ----------
  {
    name: 'Eisige Festung', theme: 'ice', ammo: { normal: 3, fire: 2 },
    hint: 'Neu: Feuer-Shurikan (Taste 2)! Er explodiert – sogar Stein geht kaputt.',
    blocks: [B('stone', 780, 0, 30, 160), ...hut('ice', 850, 0, 180), ...hut('stone', 1200, 0)],
    enemies: [E(940, 0), E(940, 120), E(1280, 0)],
  },
  {
    name: 'Gletscher-Türme', theme: 'ice', ammo: { normal: 3, triple: 2 },
    hint: 'Neu: Dreifach-Shurikan (Taste 3)! Drücke im Flug die Leertaste.',
    blocks: [...hut('ice', 900, 0, 140), ...hut('ice', 900, 120, 140), ...hut('ice', 1250, 0, 140)],
    enemies: [E(970, 0), E(970, 120), E(970, 240), E(1320, 0), E(1320, 120)],
  },
  {
    name: 'Schneesturm-Burg', theme: 'ice', ammo: { normal: 3, fire: 1, triple: 1 },
    hint: 'Rote Fässer explodieren, wenn du sie triffst!',
    blocks: [B('stone', 850, 0, 40, 100), B('stone', 1110, 0, 40, 100), B('ice', 850, 100, 300, 20),
      ...hut('wood', 880, 120, 240), B('barrel', 1260, 0, 50, 60)],
    enemies: [E(1000, 0), E(1000, 120), E(1000, 240), E(1340, 0), E(1410, 0)],
  },
  // ---------- Welt 3: Vulkanburg ----------
  {
    name: 'Das Vulkan-Tor', theme: 'volcano', ammo: { normal: 3, blitz: 2 },
    hint: 'Neu: Blitz-Shurikan (Taste 4)! Leertaste im Flug = schießt durch alles.',
    blocks: [B('stone', 800, 0, 40, 200), B('stone', 1000, 0, 40, 200), B('stone', 800, 200, 240, 30)],
    enemies: [E(920, 0), E(920, 230, { helmet: true }), E(1300, 0, { move: [1180, 1460, 70] })],
  },
  {
    name: 'Die Lava-Brücke', theme: 'volcano', ammo: { normal: 3, fire: 1, triple: 1, blitz: 1 },
    hint: 'Ninjas mit Helm brauchen zwei Treffer!',
    blocks: [B('rock', 1150, 0, 120, 250), ...hut('wood', 1150, 250, 120),
      B('wood', 850, 0, 20, 140), B('wood', 1050, 0, 20, 140), B('wood', 850, 140, 220, 20)],
    enemies: [E(1210, 250, { helmet: true }), E(1210, 370), E(960, 160, { move: [880, 1040, 60] }), E(960, 0)],
  },
  {
    name: 'Feuerberg-Festung', theme: 'volcano', ammo: { normal: 4, fire: 2, triple: 1, blitz: 1 },
    hint: 'Die große Festung! Plane deine Würfe gut.',
    blocks: [B('stone', 900, 0, 30, 120), B('stone', 1170, 0, 30, 120), B('wood', 900, 120, 300, 20),
      B('ice', 930, 140, 20, 100), B('ice', 1150, 140, 20, 100), B('ice', 930, 240, 240, 20),
      ...hut('wood', 990, 260, 120), B('barrel', 1000, 0, 50, 60), B('barrel', 1080, 0, 50, 60)],
    enemies: [E(960, 0), E(1145, 0), E(1050, 140, { helmet: true }), E(1050, 260), E(1050, 380, { helmet: true }),
      E(1420, 0, { move: [1320, 1520, 90] })],
  },
  // ---------- Boss ----------
  {
    name: 'Der Schattenmeister', theme: 'boss', ammo: { normal: 4, fire: 2, triple: 2, blitz: 1 },
    hint: 'Besiege den Schattenmeister! Keine Sorge: Du bekommst Nachschub.',
    blocks: [B('rock', 850, 0, 160, 180), B('rock', 1150, 0, 160, 300), B('rock', 1400, 0, 160, 120),
      B('wood', 850, 180, 20, 80), B('wood', 1150, 300, 20, 80), B('wood', 1400, 120, 20, 80),
      B('barrel', 1070, 0, 50, 60), B('barrel', 1335, 0, 50, 60)],
    enemies: [E(940, 180), E(1490, 120)],
    boss: { hp: 10, spots: [[940, 180], [1240, 300], [1490, 120]], start: 1 },
  },
];
