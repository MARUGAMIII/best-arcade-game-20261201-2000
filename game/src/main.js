// main.js — the entry point: canvas setup, the game loop, the state machine
// (title → playing → waveclear → playing … → game over), and the wiring
// between input, world, audio and render. One frame is: read input, step the
// world, paint the frame, clear the edge-triggered keys.

import { VIEW_W, VIEW_H } from './config.js';
import { createWorld, startRun, updateWorld, updateWaveClear } from './world.js';
import { render } from './render.js';
import { createInput } from './input.js';
import { readShotParams, buildShotWorld, tickFrozen } from './shots.js';
import * as sfx from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

let best = 0;
let world = null;
let frozen = false;

// Play-test hook: the CDP driver reads the live state through this, and any
// uncaught page error is recorded here for the test run to report.
window.__emberErrors = [];
window.addEventListener('error', (event) => {
  window.__emberErrors.push(String(event.message || event.error || 'unknown error'));
});
window.__emberDebug = () => {
  if (!world) return { state: 'none' };
  return {
    state: world.state,
    score: world.score,
    wave: world.wave,
    lives: world.lives,
    enemies: world.enemies.length,
    bullets: world.bullets.length,
    embers: world.embers.length,
    kills: world.kills,
    playerX: Math.round(world.player.x),
    playerY: Math.round(world.player.y),
    errors: window.__emberErrors.length,
  };
};

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW_W * dpr;
  canvas.height = VIEW_H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function newRun(seed) {
  world = createWorld(seed);
  startRun(world, seed);
  announce('Wave 1. Blast the shards, harvest the embers.');
}

function setup() {
  resize();
  window.addEventListener('resize', resize);
  const input = createInput(canvas);
  const { shot, seed } = readShotParams();

  if (shot) {
    world = buildShotWorld(shot, seed);
    frozen = shot === 'play' || shot === 'boss';
    if (!world) world = createWorld(seed);
    if (world.state === 'gameover') best = Math.max(best, world.finalScore);
  } else {
    world = createWorld((Date.now() % 2147483647) | 0);
    world.state = 'title';
  }

  let last = performance.now();
  let statusTimer = 0;

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    // Global keys, whatever the state.
    if (input.wasPressed('KeyM')) {
      const muted = sfx.toggleMute();
      announce(muted ? 'Sound muted.' : 'Sound on.');
    }

    if (world.state === 'title') {
      if (input.wasPressed('Enter') || input.wasPressed('Space') || input.mouse.down) {
        sfx.ensureAudio();
        newRun((Date.now() % 2147483647) | 0);
        input.mouse.down = false;
      }
    } else if (world.state === 'playing') {
      if (!frozen) {
        if (input.wasPressed('KeyP') || input.wasPressed('Escape')) {
          world.state = 'paused';
          announce('Paused.');
        } else {
          updateWorld(world, input, dt);
        }
      } else {
        tickFrozen(world, dt);
      }
      if (world.state === 'gameover') {
        best = Math.max(best, world.finalScore);
        announce(`Game over. Final score ${world.finalScore}. Press R to fly again.`);
      }
    } else if (world.state === 'waveclear') {
      updateWaveClear(world, dt);
    } else if (world.state === 'paused') {
      if (input.wasPressed('KeyP') || input.wasPressed('Escape') || input.mouse.down) {
        world.state = 'playing';
        input.mouse.down = false;
        announce('Resumed.');
      }
    } else if (world.state === 'gameover') {
      if (input.wasPressed('KeyR') || input.wasPressed('Enter') || input.mouse.down) {
        sfx.ensureAudio();
        newRun((Date.now() % 2147483647) | 0);
        input.mouse.down = false;
      }
    }

    // Screen-reader status, updated a few times a second during play.
    statusTimer += dt;
    if (world.state === 'playing' && statusTimer > 2) {
      statusTimer = 0;
      announce(`Score ${world.score}, wave ${world.wave}, ${world.lives} lives.`);
    }

    render(ctx, world, best);
    input.endFrame();
    requestAnimationFrame(frame);
  }

  // Any first gesture unlocks audio (browsers demand a gesture).
  window.addEventListener('pointerdown', () => sfx.ensureAudio(), { once: true });
  window.addEventListener('keydown', () => sfx.ensureAudio(), { once: true });

  requestAnimationFrame(frame);
}

setup();
