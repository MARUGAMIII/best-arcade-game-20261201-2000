// world.js — the run itself: score, combo, lives, waves, spawning,
// collisions and the risk-reward rules (near misses and embers pay extra).
// The world owns no drawing and no input; main.js drives it one frame at a
// time and render.js paints whatever it holds.

import { COLORS, COMBO, PLAYER, POWERUPS, SCORE, VIEW_W, VIEW_H, PLAY_TOP, wavePlan } from './config.js';
import { makeRng, range, pick, pickWeighted, chance } from './random.js';
import {
  makePlayer, makeBullet, makeEmber, makePowerup, makeEnemy, spawnEnemyForWave,
  updatePlayer, updateEnemy, updateBullet, updateEmber, updatePowerup,
  updateParticle, updateFloater, burst, makeFloater, startDash,
} from './entities.js';
import * as sfx from './audio.js';

export function createWorld(seed) {
  return {
    rng: makeRng(seed),
    state: 'title', // 'title' | 'playing' | 'paused' | 'waveclear' | 'gameover'
    score: 0,
    displayScore: 0,
    bestCombo: 1,
    combo: 1,
    comboTimer: 0,
    lives: PLAYER.startLives,
    wave: 1,
    waveState: 'intro', // 'intro' | 'fighting' | 'clear'
    waveTimer: 0,
    spawnQueue: 0,
    spawnTimer: 0,
    plan: null,
    player: makePlayer(),
    enemies: [],
    bullets: [],
    enemyBullets: [],
    embers: [],
    powerups: [],
    particles: [],
    floaters: [],
    stars: makeStars(),
    shake: 0,
    time: 0,
    kills: 0,
    embersCollected: 0,
    nearMisses: 0,
    nextExtraLifeAt: SCORE.extraLifeAt,
    waveClearTimer: 0,
    bossSpawned: false,
    banner: '',
    bannerTimer: 0,
    deathCause: '',
    finalScore: 0,
    finalWave: 1,
  };
}

function makeStars() {
  const stars = [];
  for (let i = 0; i < 130; i++) {
    stars.push({
      x: Math.random() * VIEW_W,
      y: PLAY_TOP + Math.random() * (VIEW_H - PLAY_TOP),
      z: 0.25 + Math.random() * 0.75,
      r: 0.6 + Math.random() * 1.6,
      tw: Math.random() * Math.PI * 2,
    });
  }
  return stars;
}

export function startRun(world, seed) {
  world.rng = makeRng(seed);
  world.score = 0;
  world.displayScore = 0;
  world.combo = 1;
  world.bestCombo = 1;
  world.comboTimer = 0;
  world.lives = PLAYER.startLives;
  world.wave = 1;
  world.player = makePlayer();
  world.enemies = [];
  world.bullets = [];
  world.enemyBullets = [];
  world.embers = [];
  world.powerups = [];
  world.particles = [];
  world.floaters = [];
  world.shake = 0;
  world.time = 0;
  world.kills = 0;
  world.embersCollected = 0;
  world.nearMisses = 0;
  world.nextExtraLifeAt = SCORE.extraLifeAt;
  world.bossSpawned = false;
  world.deathCause = '';
  beginWave(world, 1);
  world.state = 'playing';
}

export function beginWave(world, wave) {
  world.wave = wave;
  world.plan = wavePlan(wave);
  world.spawnQueue = world.plan.budget;
  world.spawnTimer = 0.6;
  world.waveState = 'fighting';
  world.bossSpawned = false;
  world.banner = wave % 5 === 0 ? `WAVE ${wave} — THE VOID MAW` : `WAVE ${wave}`;
  world.bannerTimer = 2.2;
  if (wave % 5 === 0) sfx.playBossRoar();
}

function spawnOne(world) {
  const plan = world.plan;
  if (plan.boss && !world.bossSpawned) {
    world.bossSpawned = true;
    const boss = makeEnemy('boss', VIEW_W / 2, PLAY_TOP + 80, world.wave, world.rng);
    boss.speed = 46;
    world.enemies.push(boss);
    return;
  }
  const kind = pickWeighted(world.rng, [
    ['mote', plan.mix.mote],
    ['dart', plan.mix.dart],
    ['spitter', plan.mix.spitter],
    ['mine', plan.mix.mine],
  ]);
  const enemy = spawnEnemyForWave(kind, world.wave, world.rng);
  enemy.speed *= plan.speedMul;
  world.enemies.push(enemy);
}

export function addScore(world, base, x, y, label) {
  const gained = Math.round(base * world.combo);
  world.score += gained;
  world.floaters.push(makeFloater(x, y, `+${gained}${label ? ' ' + label : ''}`, COLORS.emberHot));
  if (world.score >= world.nextExtraLifeAt) {
    world.nextExtraLifeAt += SCORE.extraLifeAt;
    if (world.lives < PLAYER.maxLives) {
      world.lives++;
      world.floaters.push(makeFloater(world.player.x, world.player.y - 30, 'EXTRA LIFE!', COLORS.ok));
      sfx.playExtraLife();
    }
  }
  return gained;
}

function raiseCombo(world) {
  world.combo = Math.min(COMBO.max, world.combo + COMBO.step);
  world.bestCombo = Math.max(world.bestCombo, world.combo);
  world.comboTimer = COMBO.decayDelay;
}

function dropLoot(world, enemy) {
  // Embers: shards shatter into 1-3 harvestable embers.
  const n = enemy.kind === 'boss' ? 8 : enemy.kind === 'spitter' ? 2 : 1;
  for (let i = 0; i < n; i++) {
    world.embers.push(makeEmber(enemy.x + range(world.rng, -14, 14), enemy.y + range(world.rng, -14, 14), world.rng));
  }
  if (enemy.kind === 'boss') {
    world.powerups.push(makePowerup(enemy.x, enemy.y, 'life', world.rng));
    return;
  }
  if (chance(world.rng, POWERUPS.dropChance)) {
    const kind = chance(world.rng, POWERUPS.lifeChance)
      ? 'life'
      : pick(world.rng, ['spread', 'rapid', 'shield', 'spread', 'rapid']);
    world.powerups.push(makePowerup(enemy.x, enemy.y, kind, world.rng));
  }
}

function killEnemy(world, enemy, byBullet) {
  enemy.dead = true;
  world.kills++;
  raiseCombo(world);
  addScore(world, enemy.score, enemy.x, enemy.y, enemy.kind === 'boss' ? 'MAW DOWN!' : '');
  burst(world.particles, enemy.x, enemy.y, enemy.color, enemy.kind === 'boss' ? 70 : 22, enemy.kind === 'boss' ? 420 : 260, 0.7, enemy.kind === 'boss' ? 5 : 3);
  burst(world.particles, enemy.x, enemy.y, COLORS.emberHot, 10, 200, 0.5, 2);
  world.shake = Math.max(world.shake, enemy.kind === 'boss' ? 14 : 5);
  sfx.playExplosion(enemy.kind === 'boss' || enemy.kind === 'spitter');
  dropLoot(world, enemy);
  if (enemy.kind === 'mine') {
    // A mine pops into a ring of slow bolts: dying near one still hurts.
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + world.rng();
      world.enemyBullets.push(makeBullet(enemy.x, enemy.y, Math.cos(a) * 150, Math.sin(a) * 150, false));
    }
  }
  if (byBullet && world.enemies.every((e) => e.dead || e === enemy)) {
    // Last shard of the wave falls: the wave is about to clear.
  }
}

function hurtPlayer(world, cause) {
  const player = world.player;
  if (player.invuln > 0 || world.state !== 'playing') return;
  if (player.shield) {
    player.shield = false;
    player.invuln = 1.4;
    world.shake = Math.max(world.shake, 8);
    burst(world.particles, player.x, player.y, COLORS.wisp, 26, 300, 0.6, 3);
    world.floaters.push(makeFloater(player.x, player.y - 30, 'SHIELD DOWN', COLORS.wisp));
    sfx.playHit();
    return;
  }
  world.lives--;
  world.combo = 1;
  world.comboTimer = 0;
  player.invuln = PLAYER.invulnTime;
  world.shake = 12;
  burst(world.particles, player.x, player.y, COLORS.shard, 34, 380, 0.8, 4);
  burst(world.particles, player.x, player.y, COLORS.wisp, 18, 260, 0.6, 3);
  sfx.playHit();
  if (world.lives <= 0) {
    player.alive = false;
    world.finalScore = world.score;
    world.finalWave = world.wave;
    world.deathCause = cause;
    world.state = 'gameover';
    sfx.playGameOver();
    burst(world.particles, player.x, player.y, COLORS.wispCore, 60, 460, 1.1, 4);
  }
}

function firePlayer(world) {
  const player = world.player;
  const interval = player.rapidTimer > 0 ? PLAYER.rapidFireInterval : PLAYER.fireInterval;
  if (player.fireTimer > 0) return;
  player.fireTimer = interval;
  const spread = player.spreadTimer > 0 ? 3 : 1;
  for (let i = 0; i < spread; i++) {
    const off = (i - (spread - 1) / 2) * 0.14;
    const vx = Math.sin(off) * PLAYER.bulletSpeed;
    const vy = -Math.cos(off) * PLAYER.bulletSpeed;
    world.bullets.push(makeBullet(player.x, player.y - 20, vx, vy, true));
  }
  sfx.playShoot();
}

function collide(world) {
  const player = world.player;
  // Player bolts vs enemies.
  for (const bullet of world.bullets) {
    if (bullet.dead) continue;
    for (const enemy of world.enemies) {
      if (enemy.dead) continue;
      const dx = bullet.x - enemy.x;
      const dy = bullet.y - enemy.y;
      const r = bullet.radius + enemy.radius;
      if (dx * dx + dy * dy < r * r) {
        bullet.dead = true;
        enemy.hp--;
        enemy.flash = 1;
        burst(world.particles, bullet.x, bullet.y, COLORS.bullet, 4, 160, 0.3, 2);
        if (enemy.hp <= 0) killEnemy(world, enemy, true);
        break;
      }
    }
  }
  // Enemy bolts vs player.
  for (const bullet of world.enemyBullets) {
    if (bullet.dead) continue;
    const dx = bullet.x - player.x;
    const dy = bullet.y - player.y;
    const r = bullet.radius + player.radius - 4;
    if (dx * dx + dy * dy < r * r) {
      bullet.dead = true;
      hurtPlayer(world, 'Caught by a void bolt');
    }
  }
  // Enemies vs player, with a near-miss bonus for grazing a shard.
  for (const enemy of world.enemies) {
    if (enemy.dead) continue;
    const dx = enemy.x - player.x;
    const dy = enemy.y - player.y;
    const d = Math.hypot(dx, dy);
    const r = enemy.radius + player.radius - 4;
    if (d < r) {
      hurtPlayer(world, enemy.kind === 'boss' ? 'Swallowed by the Void Maw' : `Ram by a ${enemy.kind} shard`);
      enemy.hp -= 1;
      enemy.flash = 1;
      if (enemy.hp <= 0) killEnemy(world, enemy, false);
    } else if (!enemy.nearMissed && d < r + 26 && player.invuln <= 0) {
      enemy.nearMissed = true;
      world.nearMisses++;
      addScore(world, SCORE.nearMiss, enemy.x, enemy.y - enemy.radius, 'NEAR MISS');
      raiseCombo(world);
    }
  }
  // Embers vs player: harvest them for score and combo.
  for (const ember of world.embers) {
    if (ember.dead) continue;
    const dx = ember.x - player.x;
    const dy = ember.y - player.y;
    const r = ember.radius + player.radius + 6;
    if (dx * dx + dy * dy < r * r) {
      ember.dead = true;
      world.embersCollected++;
      raiseCombo(world);
      addScore(world, ember.value, ember.x, ember.y, '');
      burst(world.particles, ember.x, ember.y, COLORS.ember, 6, 140, 0.4, 2);
      sfx.playPickup(world.combo);
    }
  }
  // Power-ups vs player.
  for (const powerup of world.powerups) {
    if (powerup.dead) continue;
    const dx = powerup.x - player.x;
    const dy = powerup.y - player.y;
    const r = powerup.radius + player.radius + 4;
    if (dx * dx + dy * dy < r * r) {
      powerup.dead = true;
      applyPowerup(world, powerup.kind);
    }
  }
}

function applyPowerup(world, kind) {
  const player = world.player;
  if (kind === 'spread') {
    player.spreadTimer = POWERUPS.spreadSeconds;
    world.floaters.push(makeFloater(player.x, player.y - 30, 'TRIPLE SHOT!', COLORS.bullet));
  } else if (kind === 'rapid') {
    player.rapidTimer = POWERUPS.rapidSeconds;
    world.floaters.push(makeFloater(player.x, player.y - 30, 'RAPID FIRE!', COLORS.bullet));
  } else if (kind === 'shield') {
    player.shield = true;
    world.floaters.push(makeFloater(player.x, player.y - 30, 'AEGIS SHIELD', COLORS.wisp));
  } else if (kind === 'life') {
    if (world.lives < PLAYER.maxLives) {
      world.lives++;
      world.floaters.push(makeFloater(player.x, player.y - 30, '+1 LIFE', COLORS.ok));
    } else {
      addScore(world, 500, player.x, player.y - 30, 'MAX LIVES +500');
    }
  }
  sfx.playPowerup();
}

function sweep(list) {
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i].dead) list.splice(i, 1);
  }
}

// One frame of a live run. Called only while state is 'playing'.
export function updateWorld(world, input, dt) {
  world.time += dt;
  const player = world.player;

  if (input.wasPressed('ShiftLeft') || input.wasPressed('ShiftRight')) {
    if (startDash(player, input)) sfx.playDash();
  }
  updatePlayer(player, input, dt);
  if (input.firing()) firePlayer(world);

  // Spawning.
  if (world.spawnQueue > 0) {
    world.spawnTimer -= dt;
    if (world.spawnTimer <= 0) {
      world.spawnTimer = world.plan.spawnInterval;
      world.spawnQueue--;
      spawnOne(world);
    }
  }

  for (const enemy of world.enemies) updateEnemy(enemy, player, dt, world);
  for (const bullet of world.bullets) updateBullet(bullet, dt);
  for (const bullet of world.enemyBullets) updateBullet(bullet, dt);
  for (const ember of world.embers) updateEmber(ember, dt);
  for (const powerup of world.powerups) updatePowerup(powerup, dt);
  for (const p of world.particles) updateParticle(p, dt);
  for (const f of world.floaters) updateFloater(f, dt);

  collide(world);
  sweep(world.enemies);
  sweep(world.bullets);
  sweep(world.enemyBullets);
  sweep(world.embers);
  sweep(world.powerups);
  sweep(world.particles);
  sweep(world.floaters);

  // Combo decay.
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
  } else if (world.combo > 1) {
    world.combo = Math.max(1, world.combo - COMBO.decayRate * dt);
  }

  // The display score counts up toward the real one: the HUD feels alive.
  world.displayScore += Math.ceil((world.score - world.displayScore) * Math.min(1, dt * 8));
  if (world.displayScore > world.score) world.displayScore = world.score;

  world.bannerTimer = Math.max(0, world.bannerTimer - dt);
  world.shake = Math.max(0, world.shake - dt * 26);

  // Wave clear: queue empty, field empty, player alive.
  if (world.state === 'playing' && world.spawnQueue === 0 && world.enemies.length === 0) {
    const bonus = SCORE.waveClearBase * world.wave;
    addScore(world, bonus, VIEW_W / 2, VIEW_H / 2 - 60, 'WAVE BONUS');
    world.floaters.push(makeFloater(VIEW_W / 2, VIEW_H / 2 - 20, `WAVE ${world.wave} CLEAR`, COLORS.ok));
    sfx.playWaveClear();
    world.state = 'waveclear';
    world.waveClearTimer = 2.4;
  }
}

// The short breather between waves; then the next wave begins.
export function updateWaveClear(world, dt) {
  world.waveClearTimer -= dt;
  world.time += dt;
  for (const p of world.particles) updateParticle(p, dt);
  for (const f of world.floaters) updateFloater(f, dt);
  for (const ember of world.embers) updateEmber(ember, dt);
  sweep(world.particles);
  sweep(world.floaters);
  sweep(world.embers);
  world.displayScore += Math.ceil((world.score - world.displayScore) * Math.min(1, dt * 8));
  if (world.displayScore > world.score) world.displayScore = world.score;
  world.shake = Math.max(0, world.shake - dt * 26);
  if (world.waveClearTimer <= 0) {
    beginWave(world, world.wave + 1);
    world.state = 'playing';
  }
}
