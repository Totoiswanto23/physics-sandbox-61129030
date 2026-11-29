// The world: bodies, joints, challenges and the sandbox state. This module is
// pure logic (no DOM, no canvas) so the same code runs in the browser and in
// the Node simulation tests. The demo scene, the star challenge and the tower
// challenge all live here.
import { FIELD, GROUND_Y, STAR, TOWER_PLATFORM, SHELF_PLATFORM, GRAVITY_MODES, TOOLS } from './config.js';
import { createBody, makeWeld, makePin, stepWorld, explode, shapesTouch, touchPoint } from './physics.js';
import { makeRng } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';

const SAVE_KEY = 'tumbleyard-save-v1';

export function createWorld(seed = 7) {
  const world = {
    seed,
    rng: makeRng(seed),
    time: 0,
    screen: SCREEN_TITLE,
    bodies: [],
    joints: [],
    particles: [],
    gravityMode: 0,
    gravityScale: GRAVITY_MODES[0].scale,
    wind: 0,
    windOn: false,
    paused: false,
    tool: 'plank',
    ghostAngle: 0,
    score: 0,
    partsPlaced: 0,
    toppled: 0,
    toppledTotal: 0,
    starReached: false,
    starTime: 0,
    banner: null,
    bannerUntil: 0,
    shake: 0,
    drag: null,
    events: [],
    towerBlocks: [],
    highestReach: 0,
    muted: false,
  };
  buildStatic(world);
  buildDemo(world);
  return world;
}

function buildStatic(world) {
  const ground = createBody({ shape: 'box', x: FIELD.width / 2, y: GROUND_Y + 70, w: FIELD.width + 400, h: 140, material: 'wood', isStatic: true });
  const leftWall = createBody({ shape: 'box', x: -30, y: FIELD.height / 2, w: 60, h: FIELD.height * 2, material: 'wood', isStatic: true });
  const rightWall = createBody({ shape: 'box', x: FIELD.width + 30, y: FIELD.height / 2, w: 60, h: FIELD.height * 2, material: 'wood', isStatic: true });
  const ceiling = createBody({ shape: 'box', x: FIELD.width / 2, y: -90, w: FIELD.width + 400, h: 60, material: 'wood', isStatic: true });
  const shelf = createBody({ shape: 'box', x: SHELF_PLATFORM.x + SHELF_PLATFORM.w / 2, y: SHELF_PLATFORM.y + SHELF_PLATFORM.h / 2, w: SHELF_PLATFORM.w, h: SHELF_PLATFORM.h, material: 'steel', isStatic: true });
  const towerBase = createBody({ shape: 'box', x: TOWER_PLATFORM.x + TOWER_PLATFORM.w / 2, y: TOWER_PLATFORM.y + TOWER_PLATFORM.h / 2, w: TOWER_PLATFORM.w, h: TOWER_PLATFORM.h, material: 'steel', isStatic: true });
  world.bodies.push(ground, leftWall, rightWall, ceiling, shelf, towerBase);
  world.statics = { ground, shelf, towerBase };
}

// The demo scene every fresh game opens with: a block tower to topple on the
// right platform, a car and some balls on the left, and the star up high.
export function buildDemo(world) {
  world.towerBlocks = [];
  const baseY = TOWER_PLATFORM.y - 24;
  const cx = TOWER_PLATFORM.x + TOWER_PLATFORM.w / 2;
  for (let row = 0; row < 4; row += 1) {
    const count = 4 - row;
    const y = baseY - row * 49;
    for (let i = 0; i < count; i += 1) {
      const x = cx + (i - (count - 1) / 2) * 50;
      const block = createBody({ shape: 'box', x, y, w: 48, h: 48, material: 'wood' });
      world.bodies.push(block);
      world.towerBlocks.push(block);
    }
  }
  world.toppledTotal = world.towerBlocks.length;
  // Three bouncy balls on the left shelf.
  for (let i = 0; i < 3; i += 1) {
    const ball = createBody({ shape: 'circle', x: 120 + i * 62, y: SHELF_PLATFORM.y - 22, r: 19, material: 'rubber' });
    world.bodies.push(ball);
  }
  spawnCar(world, 420, GROUND_Y);
}

export function spawnCar(world, x, y) {
  // y is the ground line the wheels sit on: wheels on the ground, chassis
  // resting on the wheel tops, axles pinned at the wheel centres.
  const chassis = createBody({ shape: 'box', x, y: y - 63, w: 118, h: 26, material: 'steel' });
  const wheelL = createBody({ shape: 'circle', x: x - 38, y: y - 25, r: 25, material: 'rubber', motor: true });
  const wheelR = createBody({ shape: 'circle', x: x + 38, y: y - 25, r: 25, material: 'rubber', motor: true });
  world.bodies.push(chassis, wheelL, wheelR);
  world.joints.push(makePin(chassis, wheelL, wheelL.x, wheelL.y));
  world.joints.push(makePin(chassis, wheelR, wheelR.x, wheelR.y));
  return { chassis, wheelL, wheelR };
}

export function toolDef(id) {
  return TOOLS.find((t) => t.id === id) ?? TOOLS[0];
}

// Place the selected part at (x, y). Parts that touch another body weld to it,
// so players build real structures instead of loose piles.
export function placePart(world, x, y) {
  const tool = toolDef(world.tool);
  if (tool.kind === 'car') {
    spawnCar(world, x, y);
    world.partsPlaced += 1;
    return true;
  }
  if (tool.kind === 'bomb') {
    const bomb = createBody({ shape: 'circle', x, y, r: 15, material: 'steel', isBomb: true, fuse: 1.4 });
    world.bodies.push(bomb);
    world.partsPlaced += 1;
    return true;
  }
  if (tool.kind !== 'part') return false;
  const body = createBody({
    shape: tool.shape,
    x,
    y,
    w: tool.w,
    h: tool.h,
    r: tool.r,
    angle: world.ghostAngle,
    material: tool.material,
    born: world.time,
  });
  world.bodies.push(body);
  world.partsPlaced += 1;
  weldTouching(world, body);
  return true;
}

// Weld the new body to every body it overlaps or nearly touches. Structures
// never weld to the ground or walls (they should be able to slide and fall),
// but the two platforms can anchor a build.
export function weldTouching(world, body) {
  for (const other of world.bodies) {
    if (other === body || other.dead || other.isBomb) continue;
    if (other.isStatic && other !== world.statics.shelf && other !== world.statics.towerBase) continue;
    if (shapesTouch(body, other, 8)) {
      const point = touchPoint(body, other);
      world.joints.push(makeWeld(body, other, point.x, point.y));
    }
  }
}

export function eraseAt(world, x, y) {
  const body = bodyAt(world, x, y);
  if (!body || body.isStatic) return false;
  body.dead = true;
  world.joints = world.joints.filter((j) => j.a !== body && j.b !== body);
  return true;
}

export function bodyAt(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i -= 1) {
    const b = world.bodies[i];
    if (b.isStatic || b.dead) continue;
    if (b.shape === 'circle') {
      if (Math.hypot(x - b.x, y - b.y) <= b.r + 2) return b;
    } else {
      const c = Math.cos(-b.angle);
      const s = Math.sin(-b.angle);
      const dx = x - b.x;
      const dy = y - b.y;
      const lx = dx * c - dy * s;
      const ly = dx * s + dy * c;
      if (Math.abs(lx) <= b.w / 2 + 2 && Math.abs(ly) <= b.h / 2 + 2) return b;
    }
  }
  return null;
}

export function clearPlayerParts(world) {
  for (const b of world.bodies) {
    if (!b.isStatic) b.dead = true;
  }
  world.joints = [];
  world.particles = [];
  world.starReached = false;
  world.toppled = 0;
  world.score = 0;
  world.partsPlaced = 0;
  buildDemo(world);
}

export function cycleGravity(world) {
  world.gravityMode = (world.gravityMode + 1) % GRAVITY_MODES.length;
  world.gravityScale = GRAVITY_MODES[world.gravityMode].scale;
  return GRAVITY_MODES[world.gravityMode];
}

export function toggleWind(world) {
  world.windOn = !world.windOn;
  world.wind = world.windOn ? 260 : 0;
  return world.windOn;
}

export function setBanner(world, text, seconds = 2.6) {
  world.banner = text;
  world.bannerUntil = world.time + seconds;
}

function addParticles(world, x, y, count, color, speed, gravity) {
  for (let i = 0; i < count; i += 1) {
    const a = world.rng() * Math.PI * 2;
    const v = speed * (0.3 + world.rng() * 0.7);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - speed * 0.25,
      life: 0.5 + world.rng() * 0.7,
      maxLife: 1.2,
      size: 2 + world.rng() * 4,
      color,
      gravity: gravity ?? 900,
    });
  }
}

// One fixed step of the whole game: physics, challenges, particles, events.
export function stepGame(world, dt) {
  if (world.paused) return;
  world.time += dt;
  world.events = [];
  stepWorld(world, dt);
  for (const event of world.events) {
    if (event.type === 'explode') {
      event.body.dead = true;
      explode(world, event.x, event.y, 250);
      addParticles(world, event.x, event.y, 46, '#ff9a3c', 420, 700);
      addParticles(world, event.x, event.y, 26, '#5a5f6b', 260, 300);
      addParticles(world, event.x, event.y, 14, '#ffe08a', 520, 500);
      world.shake = 14;
      world.lastSound = 'boom';
    } else if (event.type === 'impact' && event.strength > 60) {
      addParticles(world, event.x, event.y, 3, '#d8c9a3', 120, 900);
      world.lastSound = 'thud';
      world.lastImpact = event.strength;
    } else if (event.type === 'break') {
      addParticles(world, event.x, event.y, 8, '#c9a25f', 160, 900);
      world.lastSound = 'creak';
    }
  }
  // Star challenge: any dynamic body touching the star wins it.
  if (!world.starReached) {
    for (const b of world.bodies) {
      if (b.isStatic || b.dead) continue;
      if (Math.hypot(b.x - STAR.x, b.y - STAR.y) < STAR.r + (b.shape === 'circle' ? b.r : 24)) {
        world.starReached = true;
        world.starTime = world.time;
        world.score += 500;
        setBanner(world, '★ STAR REACHED! +500 ★', 3.5);
        addParticles(world, STAR.x, STAR.y, 60, '#ffd94a', 380, 500);
        world.lastSound = 'chime';
        break;
      }
    }
  }
  // Topple challenge: tower blocks that fell off the platform count.
  for (const block of world.towerBlocks) {
    if (!block.counted && !block.dead && (block.y > TOWER_PLATFORM.y + 120 || block.x < TOWER_PLATFORM.x - 40 || block.x > TOWER_PLATFORM.x + TOWER_PLATFORM.w + 40)) {
      block.counted = true;
      world.toppled += 1;
      world.score += 25;
      if (world.toppled === world.toppledTotal) setBanner(world, 'TOWER TOPPLED! All blocks down! +bonus 100', 3.5);
      if (world.toppled === world.toppledTotal) world.score += 100;
    }
  }
  // Highest reach tracking (how high any player part has climbed).
  for (const b of world.bodies) {
    if (!b.isStatic && !b.dead) {
      const reach = GROUND_Y - b.y;
      if (reach > world.highestReach) world.highestReach = reach;
    }
  }
  // Particles.
  for (const p of world.particles) {
    p.life -= dt;
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 30);
  if (world.banner && world.time > world.bannerUntil) world.banner = null;
}

export function dynamicCount(world) {
  return world.bodies.filter((b) => !b.isStatic && !b.dead).length;
}

export function serialize(world) {
  const parts = world.bodies
    .filter((b) => !b.isStatic && !b.dead && !b.isBomb)
    .map((b) => ({ shape: b.shape, x: Math.round(b.x), y: Math.round(b.y), angle: b.angle, w: b.w, h: b.h, r: b.r, material: b.material, motor: b.motor }));
  return JSON.stringify({ version: 1, score: world.score, parts });
}

export function saveWorld(world, storage) {
  try {
    storage.setItem(SAVE_KEY, serialize(world));
    return true;
  } catch {
    return false;
  }
}

export function loadWorld(world, storage) {
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.parts)) return false;
    for (const b of world.bodies) if (!b.isStatic) b.dead = true;
    world.joints = [];
    world.particles = [];
    for (const p of data.parts) {
      const body = createBody({ shape: p.shape, x: p.x, y: p.y, angle: p.angle, w: p.w, h: p.h, r: p.r, material: p.material, motor: p.motor });
      world.bodies.push(body);
      weldTouching(world, body);
    }
    world.score = data.score ?? 0;
    world.starReached = false;
    world.toppled = 0;
    return true;
  } catch {
    return false;
  }
}
