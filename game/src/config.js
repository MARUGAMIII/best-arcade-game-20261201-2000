// config.js — every tuning number for EMBERDRIFT lives here, in one place,
// so balancing the game means editing this file and no other.
// The game is an original neon arcade shooter: pilot the ember-wisp Kestrel
// through the Shattered Reef, blast void shards, harvest star-embers, and
// survive waves that get faster and meaner. Nothing here copies any existing
// commercial game: the names, shapes, colours and rules are our own.

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const PLAY_TOP = 84; // gameplay area starts below the HUD strip

export const COLORS = {
  bgDeep: '#070510',
  bgMid: '#120a2e',
  nebulaA: '#3b1d6e',
  nebulaB: '#0e3a5c',
  nebulaC: '#5c1d3a',
  ember: '#ffb347',
  emberHot: '#ffd97a',
  wisp: '#7ef0ff',
  wispCore: '#eafcff',
  shard: '#ff5d7a',
  shardDark: '#a11e3f',
  dart: '#ff9f43',
  spitter: '#c86bff',
  mine: '#ff4d4d',
  boss: '#ff2e63',
  bullet: '#ffe66d',
  ebullet: '#ff7ab8',
  text: '#f4f1ff',
  muted: '#9d94c7',
  hudLine: 'rgba(126, 240, 255, 0.35)',
  danger: '#ff5d7a',
  ok: '#7dff9e',
};

export const PLAYER = {
  radius: 16,
  speed: 340,
  accel: 2600,
  friction: 6.5,
  fireInterval: 0.16,
  rapidFireInterval: 0.085,
  bulletSpeed: 720,
  bulletRadius: 5,
  dashSpeed: 950,
  dashTime: 0.16,
  dashCooldown: 1.1,
  invulnTime: 2.0,
  maxLives: 5,
  startLives: 3,
};

export const SCORE = {
  mote: 50,
  dart: 80,
  spitter: 120,
  mine: 150,
  boss: 2000,
  ember: 25,
  nearMiss: 10,
  waveClearBase: 250,
  extraLifeAt: 10000,
};

export const COMBO = {
  max: 8,
  step: 0.5,
  decayDelay: 2.6,
  decayRate: 1.2,
};

export const POWERUPS = {
  dropChance: 0.12,
  spreadSeconds: 12,
  rapidSeconds: 10,
  lifeChance: 0.02,
};

// Enemy shape, speed and health per kind. Wave scaling is applied in world.js.
export const ENEMIES = {
  mote:    { radius: 18, hp: 1, speed: 95,  score: SCORE.mote,    color: COLORS.shard },
  dart:    { radius: 14, hp: 1, speed: 235, score: SCORE.dart,    color: COLORS.dart },
  spitter: { radius: 22, hp: 3, speed: 70,  score: SCORE.spitter, color: COLORS.spitter },
  mine:    { radius: 16, hp: 2, speed: 55,  score: SCORE.mine,    color: COLORS.mine },
  boss:    { radius: 64, hp: 60, speed: 46, score: SCORE.boss,    color: COLORS.boss },
};

// How a wave is built: budget grows with the wave, mixes shift toward the
// nastier kinds, and every 5th wave the Void Maw shows up.
export function wavePlan(wave) {
  const budget = 6 + wave * 3;
  const mix = { mote: 1.0, dart: 0, spitter: 0, mine: 0 };
  if (wave >= 2) mix.dart = 0.22;
  if (wave >= 3) mix.spitter = 0.16;
  if (wave >= 4) mix.mine = 0.12;
  const total = mix.mote + mix.dart + mix.spitter + mix.mine;
  for (const k of Object.keys(mix)) mix[k] /= total;
  return {
    budget,
    mix,
    spawnInterval: Math.max(0.35, 1.15 - wave * 0.07),
    speedMul: 1 + (wave - 1) * 0.06,
    hpBonus: wave >= 6 ? 1 : 0,
    boss: wave % 5 === 0,
  };
}
