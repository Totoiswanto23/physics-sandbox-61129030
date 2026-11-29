// Tumble Yard boot: fixed-step loop, ?shot= staging for screenshots, and the
// debug handle the playtest uses (window.__tumble). Sound starts on the first
// user gesture; the game runs fine without it.
import { FIELD, STEP } from './config.js';
import { createWorld, stepGame, SCREEN_TITLE } from './world.js';
import { createInput } from './input.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { ensureAudio, playThud, playBoom, playCreak, playChime } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = FIELD.width;
canvas.height = FIELD.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? 7) || 7;

let world;
let ui;
if (shotName) {
  // Screenshot staging: build the scene with the real game functions, then
  // render one frame. No animation loop — the frame is the staged state.
  const staged = stageShot(shotName, seed);
  world = staged.world;
  ui = { mouseX: -100, mouseY: -100, mouseIn: false, down: false };
  world.screen = staged.screen;
  render(ctx, world, ui);
  window.__tumble = { world, staged: true, shot: shotName };
} else {
  world = createWorld(seed);
  ui = createInput(canvas, world);
  window.__tumble = { world, ui, staged: false };
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      stepGame(world, STEP);
      const sound = world.lastSound;
      world.lastSound = null;
      if (sound === 'boom') playBoom();
      else if (sound === 'thud') playThud(world.lastImpact ?? 20);
      else if (sound === 'creak') playCreak();
      else if (sound === 'chime') playChime();
    }
    render(ctx, world, ui);
    requestAnimationFrame(frame);
  }
  // The title screen advances its own clock so the "click to play" blinks.
  setInterval(() => {
    if (world.screen === SCREEN_TITLE) world.time += 0.1;
  }, 100);
  document.addEventListener('pointerdown', ensureAudio, { once: true });
  document.addEventListener('keydown', ensureAudio, { once: true });
  requestAnimationFrame(frame);
}
