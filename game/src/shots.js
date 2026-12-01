// shots.js — the screenshot driver. The game reads ?shot=start|play|end
// (and &seed=N) and sets itself up in that exact state, deterministically,
// so the maker's screenshots are real renders of the game's own code: the
// title screen, a busy mid-wave fight, and the game-over screen with its
// final score. A normal visit without the parameter plays the game as usual.
// This is a play-testing aid, not a cheat: nothing here changes the rules.

import { VIEW_W, VIEW_H, PLAY_TOP } from './config.js';
import { makeEnemy, spawnEnemyForWave, makeEmber, makePowerup, burst, makeFloater } from './entities.js';
import { createWorld, startRun, beginWave } from './world.js';
import { COLORS } from './config.js';

export function readShotParams() {
  const q = new URLSearchParams(window.location.search);
  const shot = q.get('shot');
  const seed = Number.parseInt(q.get('seed') || '1', 10) || 1;
  return { shot, seed };
}

// Build a world already in the requested screenshot state.
export function buildShotWorld(shot, seed) {
  const world = createWorld(seed);
  if (shot === 'start') {
    world.state = 'title';
    // A few shards drift behind the title so the menu feels alive.
    for (let i = 0; i < 5; i++) {
      const kind = ['mote', 'dart', 'spitter', 'mine'][i % 4];
      const e = spawnEnemyForWave(kind, 2, world.rng);
      e.x = 120 + i * 220;
      e.y = 480 + (i % 2) * 130;
      world.enemies.push(e);
    }
    world.score = 0;
    world.displayScore = 0;
    world.wave = 1;
    return world;
  }

  if (shot === 'play') {
    startRun(world, seed);
    // Jump straight into a busy wave-3 fight: the player mid-field, shards
    // closing in, bolts in the air, embers to harvest, combo already hot.
    world.wave = 3;
    beginWave(world, 3);
    world.score = 1240;
    world.displayScore = 1240;
    world.combo = 3.5;
    world.comboTimer = 2.2;
    world.bestCombo = 3.5;
    world.lives = 3;
    world.player.x = VIEW_W / 2 - 40;
    world.player.y = VIEW_H - 190;
    const kinds = ['mote', 'mote', 'dart', 'spitter', 'mine', 'dart', 'mote'];
    kinds.forEach((kind, i) => {
      const e = spawnEnemyForWave(kind, 3, world.rng);
      e.x = 180 + i * 150 + (i % 2) * 40;
      e.y = 220 + (i % 3) * 90;
      world.enemies.push(e);
    });
    for (let i = 0; i < 4; i++) {
      world.embers.push(makeEmber(420 + i * 120, 560 - (i % 2) * 60, world.rng));
    }
    world.powerups.push(makePowerup(880, 420, 'spread', world.rng));
    world.bullets.push({ x: world.player.x, y: world.player.y - 60, vx: 0, vy: -720, radius: 5, friendly: true, dead: false, life: 1.6 });
    world.bullets.push({ x: world.player.x + 40, y: world.player.y - 110, vx: 40, vy: -720, radius: 5, friendly: true, dead: false, life: 1.6 });
    burst(world.particles, 560, 330, COLORS.shard, 18, 240, 0.7, 3);
    burst(world.particles, 760, 300, COLORS.ember, 12, 200, 0.6, 2);
    world.floaters.push(makeFloater(560, 300, '+120', COLORS.emberHot));
    world.floaters.push(makeFloater(880, 380, 'NEAR MISS +35', COLORS.emberHot));
    world.banner = 'WAVE 03';
    world.bannerTimer = 1.6;
    // Freeze the action for the shot: the frame is composed, not mid-blur.
    world.state = 'playing';
    world.frozen = true;
    return world;
  }

  if (shot === 'boss') {
    startRun(world, seed);
    // Wave 5: the Void Maw has woken, with escorts and a radial burst in
    // the air — the money shot for the cover row.
    world.wave = 5;
    beginWave(world, 5);
    world.score = 4860;
    world.displayScore = 4860;
    world.combo = 5;
    world.comboTimer = 2.4;
    world.bestCombo = 5;
    world.lives = 2;
    world.player.x = VIEW_W / 2;
    world.player.y = VIEW_H - 170;
    const boss = makeEnemy('boss', VIEW_W / 2 - 60, 320, 5, world.rng);
    boss.hp = 34;
    world.enemies.push(boss);
    for (const [kind, x, y] of [['dart', 300, 420], ['mote', 980, 400], ['spitter', 220, 260], ['mine', 1060, 300]]) {
      const e = makeEnemy(kind, x, y, 5, world.rng);
      world.enemies.push(e);
    }
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      world.enemyBullets.push({ x: boss.x + Math.cos(a) * 110, y: boss.y + Math.sin(a) * 110, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190, radius: 6, friendly: false, dead: false, life: 1.6 });
    }
    world.bullets.push({ x: world.player.x - 30, y: world.player.y - 120, vx: 0, vy: -720, radius: 5, friendly: true, dead: false, life: 1.6 });
    world.bullets.push({ x: world.player.x + 30, y: world.player.y - 90, vx: 30, vy: -720, radius: 5, friendly: true, dead: false, life: 1.6 });
    burst(world.particles, boss.x - 40, boss.y + 60, COLORS.boss, 22, 280, 0.7, 3);
    world.floaters.push(makeFloater(boss.x, boss.y - 100, 'THE VOID MAW', COLORS.boss));
    world.banner = 'WAVE 05 — THE VOID MAW';
    world.bannerTimer = 1.8;
    world.state = 'playing';
    world.frozen = true;
    return world;
  }

  if (shot === 'end') {
    startRun(world, seed);
    world.score = 8740;
    world.displayScore = 8740;
    world.finalScore = 8740;
    world.finalWave = 6;
    world.wave = 6;
    world.lives = 0;
    world.kills = 87;
    world.embersCollected = 64;
    world.nearMisses = 12;
    world.deathCause = 'Swallowed by the Void Maw';
    world.player.alive = false;
    world.state = 'gameover';
    burst(world.particles, VIEW_W / 2, VIEW_H - 200, COLORS.wisp, 40, 380, 1.0, 4);
    burst(world.particles, VIEW_W / 2, VIEW_H - 200, COLORS.shard, 26, 300, 0.9, 3);
    return world;
  }

  return null;
}

// A frozen world still animates its background a touch: advance only the
// clock used by twinkles and pulses, never the gameplay.
export function tickFrozen(world, dt) {
  world.time += dt;
  for (const p of world.particles) {
    p.life -= dt * 0.2;
    p.x += p.vx * dt * 0.2;
    p.y += p.vy * dt * 0.2;
    if (p.life <= 0) p.dead = true;
  }
  world.particles = world.particles.filter((p) => !p.dead);
}
