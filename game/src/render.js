// render.js — everything the player sees, painted on one canvas: the reef
// background with its parallax starfield and nebulae, the glowing wisp and
// shards, the HUD strip (score at the top, wave on the left, lives in the
// right corner), and the title, pause, wave-clear and game-over screens.
// All art is drawn in code: no image files, no fonts from the network.

import { COLORS, PLAYER, VIEW_W, VIEW_H, PLAY_TOP } from './config.js';

let nebulae = null;

function getNebulae() {
  if (nebulae) return nebulae;
  nebulae = [
    { x: 180, y: 240, r: 260, color: COLORS.nebulaA },
    { x: 1080, y: 180, r: 220, color: COLORS.nebulaB },
    { x: 640, y: 620, r: 300, color: COLORS.nebulaC },
    { x: 950, y: 560, r: 180, color: COLORS.nebulaA },
  ];
  return nebulae;
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function glowCircle(ctx, x, y, r, color, blur) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.fillStyle = color;
  circle(ctx, x, y, r);
  ctx.restore();
}

function drawBackground(ctx, world) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, COLORS.bgMid);
  g.addColorStop(1, COLORS.bgDeep);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Nebula blobs, slow and soft.
  ctx.save();
  ctx.globalAlpha = 0.5;
  for (const n of getNebulae()) {
    const rg = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    rg.addColorStop(0, n.color);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
  }
  ctx.restore();

  // Parallax starfield: three depths, drifting down at different speeds.
  for (const s of world.stars) {
    const y = PLAY_TOP + (((s.y - PLAY_TOP + world.time * 12 * s.z) % (VIEW_H - PLAY_TOP)) + (VIEW_H - PLAY_TOP)) % (VIEW_H - PLAY_TOP);
    const twinkle = 0.5 + 0.5 * Math.sin(world.time * 2 + s.tw);
    ctx.globalAlpha = 0.25 + 0.55 * twinkle * s.z;
    ctx.fillStyle = '#cfe9ff';
    circle(ctx, s.x, y, s.r);
  }
  ctx.globalAlpha = 1;

  // A faint reef line under the HUD: the top of the playfield.
  ctx.strokeStyle = COLORS.hudLine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, PLAY_TOP);
  ctx.lineTo(VIEW_W, PLAY_TOP);
  ctx.stroke();
}

function drawPlayer(ctx, player, time) {
  // Engine trail.
  for (let i = player.trail.length - 1; i >= 0; i--) {
    const t = player.trail[i];
    const a = (1 - i / player.trail.length) * 0.35;
    ctx.globalAlpha = a;
    ctx.fillStyle = COLORS.ember;
    circle(ctx, t.x, t.y, 7 * (1 - i / player.trail.length) + 2);
  }
  ctx.globalAlpha = 1;

  const blink = player.invuln > 0 && Math.floor(time * 14) % 2 === 0;
  if (blink) ctx.globalAlpha = 0.35;

  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.angle + Math.PI / 2);
  // The wisp: a dart of light with ember wings.
  ctx.shadowColor = COLORS.wisp;
  ctx.shadowBlur = 22;
  ctx.fillStyle = COLORS.wisp;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(13, 12);
  ctx.lineTo(5, 8);
  ctx.lineTo(0, 14);
  ctx.lineTo(-5, 8);
  ctx.lineTo(-13, 12);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.wispCore;
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(6, 8);
  ctx.lineTo(0, 5);
  ctx.lineTo(-6, 8);
  ctx.closePath();
  ctx.fill();
  // Ember core.
  glowCircle(ctx, 0, 0, 4 + Math.sin(time * 6) * 1, COLORS.emberHot, 12);
  ctx.restore();

  if (player.shield) {
    ctx.save();
    ctx.strokeStyle = 'rgba(126, 240, 255, 0.7)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(player.x, player.y, 30 + Math.sin(time * 4) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawEnemy(ctx, enemy, time) {
  const flash = enemy.flash > 0;
  const color = flash ? '#ffffff' : enemy.color;
  ctx.save();
  ctx.translate(enemy.x, enemy.y);
  ctx.shadowColor = enemy.color;
  ctx.shadowBlur = 16;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;

  if (enemy.kind === 'mote') {
    // A jagged shard: a spinning diamond with a dark heart.
    ctx.rotate(enemy.t * 1.4);
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(13, 0);
    ctx.lineTo(0, 20);
    ctx.lineTo(-13, 0);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.shardDark;
    circle(ctx, 0, 0, 6);
  } else if (enemy.kind === 'dart') {
    ctx.rotate(Math.atan2(enemy.vy, enemy.vx));
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-12, -11);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, 11);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff3d6';
    circle(ctx, 4, 0, 3);
  } else if (enemy.kind === 'spitter') {
    // A hex pod with a pulsing eye.
    ctx.rotate(enemy.t * 0.7);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * 22;
      const py = Math.sin(a) * 22;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    const pulse = 5 + Math.sin(time * 5 + enemy.seed * 9) * 2;
    glowCircle(ctx, 0, 0, pulse, '#ffffff', 10);
  } else if (enemy.kind === 'mine') {
    // A spiked orb, throbbing red.
    const pulse = 1 + Math.sin(time * 6 + enemy.seed * 7) * 0.12;
    ctx.scale(pulse, pulse);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + enemy.t * 0.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12);
      ctx.lineTo(Math.cos(a) * 22, Math.sin(a) * 22);
      ctx.lineTo(Math.cos(a + 0.25) * 12, Math.sin(a + 0.25) * 12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#2a0505';
    circle(ctx, 0, 0, 11);
    ctx.fillStyle = '#ffd2d2';
    circle(ctx, -3, -3, 3);
  } else if (enemy.kind === 'boss') {
    // The Void Maw: a big ringed maw with a hungry core.
    ctx.rotate(Math.sin(enemy.t * 0.6) * 0.2);
    ctx.beginPath();
    ctx.arc(0, 0, 64, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#1a0208';
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.fill();
    // Teeth around the rim.
    ctx.fillStyle = '#ffd9e2';
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + enemy.t * 0.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 48, Math.sin(a) * 48);
      ctx.lineTo(Math.cos(a + 0.18) * 48, Math.sin(a + 0.18) * 48);
      ctx.lineTo(Math.cos(a + 0.09) * 34, Math.sin(a + 0.09) * 34);
      ctx.closePath();
      ctx.fill();
    }
    const corePulse = 14 + Math.sin(time * 7) * 4;
    glowCircle(ctx, 0, 0, corePulse, COLORS.emberHot, 26);
    // Health is shown as a bar above the boss as well as in the HUD.
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(-50, -84, 100, 7);
    ctx.fillStyle = COLORS.boss;
    ctx.fillRect(-50, -84, 100 * (enemy.hp / enemy.maxHp), 7);
  }
  ctx.restore();
}

function drawBullets(ctx, world) {
  for (const b of world.bullets) {
    glowCircle(ctx, b.x, b.y, b.radius, COLORS.bullet, 10);
    ctx.fillStyle = '#fffbe0';
    circle(ctx, b.x, b.y, 2.5);
  }
  for (const b of world.enemyBullets) {
    glowCircle(ctx, b.x, b.y, b.radius, COLORS.ebullet, 10);
    ctx.fillStyle = '#ffe3f1';
    circle(ctx, b.x, b.y, 2.5);
  }
}

function drawPickups(ctx, world, time) {
  for (const e of world.embers) {
    const blink = e.life < 2 && Math.floor(time * 8) % 2 === 0;
    if (blink) continue;
    const r = e.radius + Math.sin(e.t * 4) * 1.5;
    glowCircle(ctx, e.x, e.y, r, COLORS.ember, 12);
    ctx.fillStyle = COLORS.emberHot;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.t);
    ctx.fillRect(-3.5, -3.5, 7, 7);
    ctx.restore();
  }
  for (const p of world.powerups) {
    const blink = p.life < 2 && Math.floor(time * 8) % 2 === 0;
    if (blink) continue;
    const label = p.kind === 'spread' ? 'S' : p.kind === 'rapid' ? 'R' : p.kind === 'shield' ? 'A' : '+';
    const color = p.kind === 'life' ? COLORS.ok : p.kind === 'shield' ? COLORS.wisp : COLORS.bullet;
    glowCircle(ctx, p.x, p.y, p.radius, color, 14);
    ctx.fillStyle = '#0a0618';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, p.x, p.y + 1);
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    circle(ctx, p.x, p.y, p.size * (p.life / p.maxLife) + 0.5);
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, world) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.font = 'bold 15px monospace';
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawHeart(ctx, x, y, size, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-9, -3, -6, -11, 0, -5);
  ctx.bezierCurveTo(6, -11, 9, -3, 0, 5);
  ctx.closePath();
  if (filled) {
    ctx.shadowColor = COLORS.shard;
    ctx.shadowBlur = 8;
    ctx.fillStyle = COLORS.shard;
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(255,93,122,0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

// The HUD strip: score big at the top centre, wave number at the top left,
// lives (hearts) counted in the top-right corner, combo under the score.
export function drawHud(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(7, 5, 16, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, PLAY_TOP);
  ctx.strokeStyle = COLORS.hudLine;
  ctx.beginPath();
  ctx.moveTo(0, PLAY_TOP);
  ctx.lineTo(VIEW_W, PLAY_TOP);
  ctx.stroke();

  // Wave, top left.
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.muted;
  ctx.font = 'bold 13px monospace';
  ctx.fillText('WAVE', 28, 24);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 30px monospace';
  ctx.fillText(String(world.wave).padStart(2, '0'), 28, 54);

  // Score, top centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.muted;
  ctx.font = 'bold 13px monospace';
  ctx.fillText('SCORE', VIEW_W / 2, 18);
  ctx.fillStyle = COLORS.emberHot;
  ctx.font = 'bold 36px monospace';
  ctx.fillText(String(world.displayScore).padStart(6, '0'), VIEW_W / 2, 46);

  // Combo bar under the score.
  if (world.combo > 1) {
    const w = 150;
    const frac = Math.min(1, world.comboTimer / 2.6);
    ctx.fillStyle = COLORS.emberHot;
    ctx.font = 'bold 12px monospace';
    ctx.fillText(`COMBO x${world.combo.toFixed(1)}`, VIEW_W / 2, 70);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(VIEW_W / 2 - w / 2, 78, w, 4);
    ctx.fillStyle = COLORS.ember;
    ctx.fillRect(VIEW_W / 2 - w / 2, 78, w * frac, 4);
  }

  // Lives, top-right corner.
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.muted;
  ctx.font = 'bold 13px monospace';
  ctx.fillText('LIVES', VIEW_W - 28, 20);
  for (let i = 0; i < PLAYER.maxLives; i++) {
    drawHeart(ctx, VIEW_W - 36 - i * 30, 52, 15, i < world.lives);
  }

  // Active power-ups, under the lives.
  const player = world.player;
  let py = 78;
  ctx.textAlign = 'right';
  ctx.font = 'bold 12px monospace';
  if (player.spreadTimer > 0) {
    ctx.fillStyle = COLORS.bullet;
    ctx.fillText(`TRIPLE ${Math.ceil(player.spreadTimer)}s`, VIEW_W - 28, py);
    py += 16;
  }
  if (player.rapidTimer > 0) {
    ctx.fillStyle = COLORS.bullet;
    ctx.fillText(`RAPID ${Math.ceil(player.rapidTimer)}s`, VIEW_W - 28, py);
    py += 16;
  }
  if (player.shield) {
    ctx.fillStyle = COLORS.wisp;
    ctx.fillText('AEGIS SHIELD', VIEW_W - 28, py);
  }

  // Dash cooldown pip, bottom-left of the HUD strip.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.muted;
  ctx.font = 'bold 11px monospace';
  const dashReady = player.dashCooldown <= 0;
  ctx.fillStyle = dashReady ? COLORS.ok : 'rgba(157,148,199,0.6)';
  ctx.fillText(dashReady ? 'DASH READY [SHIFT]' : 'DASH …', 28, 76);

  ctx.restore();
}

function drawBanner(ctx, world) {
  if (world.bannerTimer <= 0) return;
  const a = Math.min(1, world.bannerTimer);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 44px monospace';
  ctx.shadowColor = COLORS.wisp;
  ctx.shadowBlur = 24;
  ctx.fillStyle = COLORS.text;
  ctx.fillText(world.banner, VIEW_W / 2, 190);
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(7, 5, 16, 0.82)';
  ctx.strokeStyle = COLORS.hudLine;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawTitle(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(7, 5, 16, 0.55)';
  ctx.fillRect(0, PLAY_TOP, VIEW_W, VIEW_H - PLAY_TOP);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = 'bold 84px monospace';
  ctx.shadowColor = COLORS.ember;
  ctx.shadowBlur = 34;
  ctx.fillStyle = COLORS.emberHot;
  ctx.fillText('EMBERDRIFT', VIEW_W / 2, 220);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 20px monospace';
  ctx.fillStyle = COLORS.wisp;
  ctx.fillText('PILOT THE EMBER-WISP THROUGH THE SHATTERED REEF', VIEW_W / 2, 282);

  panel(ctx, VIEW_W / 2 - 330, 330, 660, 210);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 17px monospace';
  const lines = [
    'MOVE  —  WASD / ARROWS  or  MOUSE',
    'FIRE  —  HOLD SPACE  or  MOUSE BUTTON',
    'DASH  —  SHIFT  (brief invulnerability)',
    'BLAST shards  •  HARVEST embers  •  GRAZE for combo',
    'WAVE 5, 10, 15 … the VOID MAW wakes',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 364 + i * 32));
  ctx.fillStyle = COLORS.emberHot;
  ctx.font = 'bold 24px monospace';
  ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', VIEW_W / 2, 596);
  ctx.fillStyle = COLORS.muted;
  ctx.font = '15px monospace';
  ctx.fillText('P pause   •   M mute   •   R restart after game over', VIEW_W / 2, 640);
  ctx.fillText('Best run this session is kept on the game-over screen.', VIEW_W / 2, 668);
  ctx.restore();
}

function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(7, 5, 16, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 56px monospace';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 20);
  ctx.font = '18px monospace';
  ctx.fillStyle = COLORS.muted;
  ctx.fillText('Press P or click to resume', VIEW_W / 2, VIEW_H / 2 + 30);
  ctx.restore();
}

function drawWaveClear(ctx, world) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 46px monospace';
  ctx.shadowColor = COLORS.ok;
  ctx.shadowBlur = 22;
  ctx.fillStyle = COLORS.ok;
  ctx.fillText(`WAVE ${world.wave} CLEAR!`, VIEW_W / 2, VIEW_H / 2 - 60);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 20px monospace';
  ctx.fillStyle = COLORS.emberHot;
  ctx.fillText(`WAVE BONUS +${SCORE_WAVE_BONUS(world)}`, VIEW_W / 2, VIEW_H / 2 - 8);
  ctx.fillStyle = COLORS.muted;
  ctx.font = '17px monospace';
  ctx.fillText('Next wave incoming — hold position, wisp.', VIEW_W / 2, VIEW_H / 2 + 30);
  ctx.restore();
}

function SCORE_WAVE_BONUS(world) {
  return 250 * world.wave;
}

export function drawGameOver(ctx, world, best) {
  ctx.save();
  ctx.fillStyle = 'rgba(7, 5, 16, 0.62)';
  ctx.fillRect(0, PLAY_TOP, VIEW_W, VIEW_H - PLAY_TOP);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = 'bold 72px monospace';
  ctx.shadowColor = COLORS.shard;
  ctx.shadowBlur = 30;
  ctx.fillStyle = COLORS.shard;
  ctx.fillText('GAME OVER', VIEW_W / 2, 230);
  ctx.shadowBlur = 0;

  ctx.fillStyle = COLORS.muted;
  ctx.font = 'bold 15px monospace';
  ctx.fillText('THE WISP FADES — THE REEF KEEPS YOUR EMBERS', VIEW_W / 2, 292);

  panel(ctx, VIEW_W / 2 - 300, 330, 600, 230);
  ctx.fillStyle = COLORS.muted;
  ctx.font = 'bold 14px monospace';
  ctx.fillText('FINAL SCORE', VIEW_W / 2, 362);
  ctx.fillStyle = COLORS.emberHot;
  ctx.font = 'bold 64px monospace';
  ctx.fillText(String(world.finalScore).padStart(6, '0'), VIEW_W / 2, 420);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 19px monospace';
  ctx.fillText(`WAVE ${world.finalWave}   •   ${world.kills} SHARDS DOWN   •   ${world.embersCollected} EMBERS`, VIEW_W / 2, 482);
  ctx.fillStyle = COLORS.muted;
  ctx.font = '15px monospace';
  ctx.fillText(world.deathCause || 'The reef claims another wisp.', VIEW_W / 2, 516);
  ctx.fillStyle = best > world.finalScore ? COLORS.muted : COLORS.ok;
  ctx.font = 'bold 16px monospace';
  ctx.fillText(best > world.finalScore ? `SESSION BEST  ${best}` : 'NEW SESSION BEST!', VIEW_W / 2, 544);

  ctx.fillStyle = COLORS.emberHot;
  ctx.font = 'bold 22px monospace';
  ctx.fillText('PRESS R OR CLICK TO FLY AGAIN', VIEW_W / 2, 620);
  ctx.restore();
}

// The whole frame: background, entities, HUD, then the state overlay.
export function render(ctx, world, best) {
  ctx.save();
  if (world.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawBackground(ctx, world);
  if (world.state !== 'title') {
    drawPickups(ctx, world, world.time);
    for (const enemy of world.enemies) drawEnemy(ctx, enemy, world.time);
    if (world.player.alive) drawPlayer(ctx, world.player, world.time);
    drawBullets(ctx, world);
    drawParticles(ctx, world);
    drawFloaters(ctx, world);
  }
  ctx.restore();

  drawHud(ctx, world);
  if (world.state === 'playing' || world.state === 'waveclear') drawBanner(ctx, world);
  if (world.state === 'title') drawTitle(ctx, world);
  if (world.state === 'paused') drawPaused(ctx);
  if (world.state === 'waveclear') drawWaveClear(ctx, world);
  if (world.state === 'gameover') drawGameOver(ctx, world, best);
}
