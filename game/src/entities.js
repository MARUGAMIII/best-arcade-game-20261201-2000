// entities.js — the things that fly around the reef: the player wisp, the
// four shard kinds plus the Void Maw boss, bolts, embers, power-ups and the
// sparks and floating score text that make hits feel like hits. Each factory
// returns a plain object; each update function moves one kind for one frame.

import { COLORS, ENEMIES, PLAYER, VIEW_W, VIEW_H, PLAY_TOP } from './config.js';
import { range, pick } from './random.js';

export function makePlayer() {
  return {
    x: VIEW_W / 2,
    y: VIEW_H - 140,
    vx: 0,
    vy: 0,
    radius: PLAYER.radius,
    angle: -Math.PI / 2,
    fireTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashX: 0,
    dashY: 0,
    invuln: 0,
    shield: false,
    spreadTimer: 0,
    rapidTimer: 0,
    trail: [],
    alive: true,
  };
}

export function makeBullet(x, y, vx, vy, friendly) {
  return { x, y, vx, vy, radius: friendly ? PLAYER.bulletRadius : 6, friendly, dead: false, life: 1.6 };
}

export function makeEnemy(kind, x, y, wave, rng) {
  const base = ENEMIES[kind];
  const hpBonus = wave >= 6 && kind !== 'boss' ? 1 : 0;
  return {
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: base.radius,
    hp: base.hp + hpBonus,
    maxHp: base.hp + hpBonus,
    speed: base.speed,
    score: base.score,
    color: base.color,
    t: range(rng, 0, Math.PI * 2),
    seed: rng(),
    fireTimer: range(rng, 1.2, 2.6),
    flash: 0,
    dead: false,
    nearMissed: false,
    // Boss-only fields.
    phase: 0,
    burstTimer: 0,
  };
}

export function spawnEnemyForWave(kind, wave, rng) {
  const x = range(rng, 40, VIEW_W - 40);
  const y = range(rng, PLAY_TOP + 10, PLAY_TOP + 90);
  const enemy = makeEnemy(kind, x, y, wave, rng);
  if (kind === 'dart') {
    enemy.vx = pick(rng, [-1, 1]) * enemy.speed;
    enemy.vy = enemy.speed * 0.55;
  } else if (kind === 'mote') {
    enemy.vy = enemy.speed * 0.5;
  } else if (kind === 'mine') {
    enemy.vx = range(rng, -30, 30);
    enemy.vy = enemy.speed * 0.4;
  }
  return enemy;
}

export function makeEmber(x, y, rng) {
  return {
    x, y,
    vx: range(rng, -25, 25),
    vy: range(rng, 20, 60),
    radius: 8,
    t: range(rng, 0, Math.PI * 2),
    value: 25,
    dead: false,
    life: 9,
  };
}

export function makePowerup(x, y, kind, rng) {
  return {
    x, y,
    vx: 0,
    vy: 42,
    radius: 14,
    kind, // 'spread' | 'rapid' | 'shield' | 'life'
    t: range(rng, 0, Math.PI * 2),
    dead: false,
    life: 11,
  };
}

export function makeParticle(x, y, color, speed, life, size) {
  const angle = Math.random() * Math.PI * 2;
  const v = speed * (0.3 + Math.random() * 0.7);
  return {
    x, y,
    vx: Math.cos(angle) * v,
    vy: Math.sin(angle) * v,
    color,
    life,
    maxLife: life,
    size,
    dead: false,
  };
}

export function burst(particles, x, y, color, count, speed, life, size) {
  for (let i = 0; i < count; i++) {
    particles.push(makeParticle(x, y, color, speed, life * (0.6 + Math.random() * 0.6), size));
  }
}

export function makeFloater(x, y, text, color) {
  return { x, y, text, color, life: 1.1, maxLife: 1.1, dead: false };
}

// --- per-frame movement -------------------------------------------------

export function updatePlayer(player, input, dt) {
  const axis = input.moveAxis();
  const len = Math.hypot(axis.x, axis.y) || 1;
  const ax = (axis.x / len) * PLAYER.accel;
  const ay = (axis.y / len) * PLAYER.accel;

  if (player.dashTimer > 0) {
    player.dashTimer -= dt;
    player.vx = player.dashX * PLAYER.dashSpeed;
    player.vy = player.dashY * PLAYER.dashSpeed;
  } else {
    player.vx += ax * dt;
    player.vy += ay * dt;
    // Mouse steering: drift gently toward the cursor when it moved lately
    // and no keys are held, so mouse-only play works.
    if (axis.x === 0 && axis.y === 0 && input.mouse.moved) {
      const dx = input.mouse.x - player.x;
      const dy = input.mouse.y - player.y;
      const d = Math.hypot(dx, dy);
      if (d > 24) {
        player.vx += (dx / d) * PLAYER.accel * 0.55 * dt;
        player.vy += (dy / d) * PLAYER.accel * 0.55 * dt;
      }
    }
    const damp = Math.exp(-PLAYER.friction * dt);
    player.vx *= damp;
    player.vy *= damp;
    const speed = Math.hypot(player.vx, player.vy);
    const max = PLAYER.speed;
    if (speed > max) {
      player.vx = (player.vx / speed) * max;
      player.vy = (player.vy / speed) * max;
    }
  }

  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = Math.max(24, Math.min(VIEW_W - 24, player.x));
  player.y = Math.max(PLAY_TOP + 24, Math.min(VIEW_H - 24, player.y));

  if (Math.hypot(player.vx, player.vy) > 40) {
    player.angle = Math.atan2(player.vy, player.vx);
  }
  player.fireTimer -= dt;
  player.dashCooldown -= dt;
  player.invuln -= dt;
  player.spreadTimer -= dt;
  player.rapidTimer -= dt;

  player.trail.unshift({ x: player.x, y: player.y });
  if (player.trail.length > 14) player.trail.pop();
}

export function startDash(player, input) {
  if (player.dashCooldown > 0 || player.dashTimer > 0) return false;
  const axis = input.moveAxis();
  let dx = axis.x;
  let dy = axis.y;
  if (dx === 0 && dy === 0) {
    dx = Math.cos(player.angle);
    dy = Math.sin(player.angle);
  }
  const len = Math.hypot(dx, dy) || 1;
  player.dashX = dx / len;
  player.dashY = dy / len;
  player.dashTimer = PLAYER.dashTime;
  player.dashCooldown = PLAYER.dashCooldown;
  player.invuln = Math.max(player.invuln, 0.25);
  return true;
}

export function updateEnemy(enemy, player, dt, world) {
  enemy.t += dt;
  enemy.flash = Math.max(0, enemy.flash - dt * 6);
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const dist = Math.hypot(dx, dy) || 1;

  if (enemy.kind === 'mote') {
    // Slow hunter: drifts toward the player, wobbling side to side.
    enemy.vx = (dx / dist) * enemy.speed * 0.7 + Math.cos(enemy.t * 2.1) * 46;
    enemy.vy = (dy / dist) * enemy.speed * 0.7 + 26;
  } else if (enemy.kind === 'dart') {
    // Fast zig-zag: bounces off the walls, dives when above the player.
    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;
    if (enemy.x < 30 || enemy.x > VIEW_W - 30) enemy.vx *= -1;
    if (enemy.y > VIEW_H - 60) enemy.vy = -Math.abs(enemy.vy);
    if (enemy.y < PLAY_TOP + 20) enemy.vy = Math.abs(enemy.vy);
    return;
  } else if (enemy.kind === 'spitter') {
    // Hovers near the top third and fires aimed bolts.
    const targetY = PLAY_TOP + 110 + Math.sin(enemy.t * 0.8 + enemy.seed * 6) * 60;
    enemy.vy = (targetY - enemy.y) * 1.4;
    enemy.vx = Math.cos(enemy.t * 1.3) * 34;
    enemy.fireTimer -= dt;
    if (enemy.fireTimer <= 0 && enemy.y < player.y - 40) {
      enemy.fireTimer = 2.4 - Math.min(0.9, world.wave * 0.05);
      world.enemyBullets.push(makeBullet(enemy.x, enemy.y + enemy.radius, (dx / dist) * 240, (dy / dist) * 240, false));
    }
  } else if (enemy.kind === 'mine') {
    // Drifts down slowly, pulsing; dangerous up close.
    enemy.vx = Math.cos(enemy.t * 1.7 + enemy.seed * 8) * 30;
    enemy.vy = enemy.speed * 0.5;
    if (enemy.y > VIEW_H - 40) enemy.y = PLAY_TOP + 30;
  } else if (enemy.kind === 'boss') {
    updateBoss(enemy, player, dt, world);
    return;
  }

  enemy.x += enemy.vx * dt;
  enemy.y += enemy.vy * dt;
  enemy.x = Math.max(20, Math.min(VIEW_W - 20, enemy.x));
  if (enemy.y > VIEW_H + 40) {
    // A shard that slips past the bottom loops back to the top: the reef
    // never lets the player win by waiting it out.
    enemy.y = PLAY_TOP + 20;
    enemy.x = 40 + ((enemy.seed * 997 + enemy.t * 13) % (VIEW_W - 80));
  }
}

function updateBoss(boss, player, dt, world) {
  boss.burstTimer -= dt;
  const dx = player.x - boss.x;
  const dy = player.y - boss.y;
  const dist = Math.hypot(dx, dy) || 1;
  // Phase 1: sweep side to side, firing aimed triples.
  // Phase 2 (below half health): faster, adds a radial burst.
  const enraged = boss.hp <= boss.maxHp / 2;
  const speed = boss.speed * (enraged ? 1.7 : 1);
  boss.x += Math.cos(boss.t * 0.9) * speed * 1.6 * dt;
  boss.y += Math.sin(boss.t * 0.5) * 18 * dt;
  boss.x = Math.max(90, Math.min(VIEW_W - 90, boss.x));
  boss.y = Math.max(PLAY_TOP + 70, Math.min(300, boss.y));
  boss.fireTimer -= dt;
  if (boss.fireTimer <= 0) {
    boss.fireTimer = enraged ? 1.1 : 1.6;
    for (const off of [-0.22, 0, 0.22]) {
      const a = Math.atan2(dy, dx) + off;
      world.enemyBullets.push(makeBullet(boss.x, boss.y + 30, Math.cos(a) * 260, Math.sin(a) * 260, false));
    }
  }
  if (enraged && boss.burstTimer <= 0) {
    boss.burstTimer = 3.2;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      world.enemyBullets.push(makeBullet(boss.x, boss.y, Math.cos(a) * 190, Math.sin(a) * 190, false));
    }
  }
}

export function updateBullet(bullet, dt) {
  bullet.x += bullet.vx * dt;
  bullet.y += bullet.vy * dt;
  bullet.life -= dt;
  if (bullet.x < -20 || bullet.x > VIEW_W + 20 || bullet.y < PLAY_TOP - 30 || bullet.y > VIEW_H + 20 || bullet.life <= 0) {
    bullet.dead = true;
  }
}

export function updateEmber(ember, dt) {
  ember.t += dt;
  ember.x += ember.vx * dt + Math.sin(ember.t * 3) * 12 * dt;
  ember.y += ember.vy * dt;
  ember.life -= dt;
  if (ember.life <= 0 || ember.y > VIEW_H + 20) ember.dead = true;
}

export function updatePowerup(powerup, dt) {
  powerup.t += dt;
  powerup.y += powerup.vy * dt;
  powerup.x += Math.sin(powerup.t * 2) * 20 * dt;
  powerup.life -= dt;
  if (powerup.life <= 0 || powerup.y > VIEW_H + 20) powerup.dead = true;
}

export function updateParticle(particle, dt) {
  particle.x += particle.vx * dt;
  particle.y += particle.vy * dt;
  particle.vx *= Math.exp(-2.2 * dt);
  particle.vy *= Math.exp(-2.2 * dt);
  particle.life -= dt;
  if (particle.life <= 0) particle.dead = true;
}

export function updateFloater(floater, dt) {
  floater.y -= 42 * dt;
  floater.life -= dt;
  if (floater.life <= 0) floater.dead = true;
}
