// Mouse and keyboard input for Tumble Yard: toolbar clicks, part placement,
// grab-dragging, erasing, and the keyboard shortcuts. The canvas is fixed at
// 1280x720 internally, so pointer coordinates are scaled from the element.
import { FIELD, TOOLBAR_Y, TOOLS } from './config.js';
import { SCREEN_TITLE, SCREEN_PLAY, placePart, eraseAt, bodyAt, cycleGravity, toggleWind, clearPlayerParts, saveWorld, loadWorld, toolDef } from './world.js';
import { toolbarRects, topButtonRects } from './render.js';
import { ensureAudio, playClick, playPlace, playPop, setMuted, isMuted } from './audio.js';

export function createInput(canvas, world) {
  const ui = { mouseX: -100, mouseY: -100, mouseIn: false, down: false };
  const rects = toolbarRects();
  const topRects = topButtonRects();

  function toGame(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  function hitToolbar(x, y) {
    for (const [id, rect] of Object.entries(rects)) {
      if (x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h) return id;
    }
    return null;
  }

  function hitTop(x, y) {
    for (const [id, rect] of Object.entries(topRects)) {
      if (x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h) return id;
    }
    return null;
  }

  function doTopAction(id) {
    ensureAudio();
    playClick();
    if (id === 'save') {
      if (saveWorld(world, window.localStorage)) world.banner = 'Saved! Load it back anytime.';
      else world.banner = 'Save failed in this browser.';
      world.bannerUntil = world.time + 2;
    } else if (id === 'load') {
      if (loadWorld(world, window.localStorage)) world.banner = 'Loaded your saved build!';
      else world.banner = 'Nothing saved yet — build something first.';
      world.bannerUntil = world.time + 2;
    } else if (id === 'clear') {
      clearPlayerParts(world);
      world.banner = 'Cleared — fresh yard, tower rebuilt.';
      world.bannerUntil = world.time + 2;
    } else if (id === 'pause') {
      world.paused = !world.paused;
    } else if (id === 'mute') {
      world.muted = !world.muted;
      setMuted(world.muted);
    }
  }

  canvas.addEventListener('pointermove', (event) => {
    const p = toGame(event);
    ui.mouseX = p.x;
    ui.mouseY = p.y;
    ui.mouseIn = true;
    if (world.drag) {
      world.drag.x = p.x;
      world.drag.y = p.y;
    }
  });
  canvas.addEventListener('pointerleave', () => {
    ui.mouseIn = false;
    if (world.drag) world.drag = null;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  canvas.addEventListener('pointerdown', (event) => {
    ensureAudio();
    const p = toGame(event);
    ui.mouseX = p.x;
    ui.mouseY = p.y;
    ui.down = true;
    if (world.screen === SCREEN_TITLE) {
      world.screen = SCREEN_PLAY;
      playClick();
      return;
    }
    const top = hitTop(p.x, p.y);
    if (top) {
      doTopAction(top);
      return;
    }
    const toolId = hitToolbar(p.x, p.y);
    if (toolId) {
      if (toolId === 'gravity') {
        const mode = cycleGravity(world);
        world.banner = mode.label;
        world.bannerUntil = world.time + 1.6;
      } else if (toolId === 'wind') {
        const on = toggleWind(world);
        world.banner = on ? 'Wind is blowing!' : 'Wind stopped.';
        world.bannerUntil = world.time + 1.6;
      } else {
        world.tool = toolId;
      }
      playClick();
      return;
    }
    if (p.y > TOOLBAR_Y - 6 || p.y < 50) return;
    const tool = toolDef(world.tool);
    if (event.button === 2 || tool.kind === 'erase') {
      if (eraseAt(world, p.x, p.y)) playPop();
      return;
    }
    if (tool.kind === 'grab') {
      const body = bodyAt(world, p.x, p.y);
      if (body) {
        world.drag = { body, x: p.x, y: p.y };
        playClick();
      }
      return;
    }
    if (tool.kind === 'part' || tool.kind === 'car' || tool.kind === 'bomb') {
      if (placePart(world, p.x, p.y)) playPlace();
    }
  });

  canvas.addEventListener('pointerup', () => {
    ui.down = false;
    world.drag = null;
  });

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    world.ghostAngle += event.deltaY > 0 ? Math.PI / 12 : -Math.PI / 12;
  }, { passive: false });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    const tool = TOOLS.find((t) => t.key === key);
    if (tool) {
      world.tool = tool.id;
      playClick();
      return;
    }
    if (key === 'g') {
      const mode = cycleGravity(world);
      world.banner = mode.label;
      world.bannerUntil = world.time + 1.6;
    } else if (key === 'w') {
      const on = toggleWind(world);
      world.banner = on ? 'Wind is blowing!' : 'Wind stopped.';
      world.bannerUntil = world.time + 1.6;
    } else if (key === 'q') {
      world.ghostAngle -= Math.PI / 12;
    } else if (key === 'e') {
      world.ghostAngle += Math.PI / 12;
    } else if (key === 'r') {
      world.ghostAngle += Math.PI / 4;
    } else if (key === ' ' || key === 'p') {
      event.preventDefault();
      world.paused = !world.paused;
    } else if (key === 'm') {
      world.muted = !world.muted;
      setMuted(world.muted);
    } else if (key === 's') {
      doTopAction('save');
    } else if (key === 'l') {
      doTopAction('load');
    } else if (key === 'c') {
      doTopAction('clear');
    } else if (key === 'arrowleft') {
      setDrive(world, -1);
    } else if (key === 'arrowright') {
      setDrive(world, 1);
    }
  });
  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (key === 'arrowleft' || key === 'arrowright') setDrive(world, 1);
  });

  return ui;
}

function setDrive(world, dir) {
  for (const b of world.bodies) {
    if (b.motor && !b.dead) b.driveDir = dir;
  }
}
