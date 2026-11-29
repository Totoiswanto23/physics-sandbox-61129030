// Screenshot scenes behind ?shot=start|play|collapse|build. Each one plays the
// real game forward from a fresh world for a fixed number of steps, using the
// same spawn / place / explode functions a player uses, so every frame is what
// a short real session looks like — and the same seed always gives the same
// frame.
import { GROUND_Y, STEP } from './config.js';
import { createWorld, placePart, stepGame, SCREEN_TITLE, SCREEN_PLAY, setBanner } from './world.js';

// Build a plank ramp and drive a car down it while balls roll: parts in motion.
// The ramp goes on the LEFT, clear of the demo car, so the car drives free.
function stagePlay(world) {
  world.screen = SCREEN_PLAY;
  // A ramp of planks leaning on the left shelf.
  for (let i = 0; i < 4; i += 1) {
    world.tool = 'plank';
    world.ghostAngle = -0.35;
    placePart(world, 150 + i * 62, 560 - i * 34);
  }
  world.ghostAngle = 0;
  // A ball above the top of the ramp, ready to roll down it.
  world.tool = 'ball';
  placePart(world, 336, 400);
  world.tool = 'balloon';
  placePart(world, 700, 540);
  world.tool = 'ball';
  placePart(world, 760, 300);
  // Drive the demo car to the right for 1.5 seconds: still mid-drive at capture,
  // and the balloon is still inside the frame.
  for (const b of world.bodies) if (b.motor) b.driveDir = 1;
  for (let i = 0; i < 1.5 / STEP; i += 1) stepGame(world, STEP);
  return SCREEN_PLAY;
}

// Stack a tall tower on open ground, blow its base out, freeze it mid-collapse.
function stageCollapse(world) {
  world.screen = SCREEN_PLAY;
  const cx = 700;
  // Seven boxes stacked with a plank roof, slightly leaning.
  for (let row = 0; row < 7; row += 1) {
    world.tool = 'box';
    placePart(world, cx + row * 2, GROUND_Y - 24 - row * 49);
  }
  world.tool = 'plank';
  world.ghostAngle = 0;
  placePart(world, cx + 12, GROUND_Y - 24 - 7 * 49 - 8);
  // Let it settle, then plant a bomb at its foot and let it blow.
  for (let i = 0; i < 1.2 / STEP; i += 1) stepGame(world, STEP);
  world.tool = 'bomb';
  placePart(world, cx - 40, GROUND_Y - 40);
  for (let i = 0; i < 1.45 / STEP; i += 1) stepGame(world, STEP);
  // One more nudge of frames so debris is visibly airborne, not settled.
  for (let i = 0; i < 0.35 / STEP; i += 1) stepGame(world, STEP);
  setBanner(world, 'BOOM! The tower comes down!', 3);
  return SCREEN_PLAY;
}

// Build a tall welded crane-tower reaching for the star, with a balloon rising.
// Two boxes side by side at the base give the tower a real footing. The demo
// car is parked for this scene so it cannot drive into the tower's base.
function stageBuild(world) {
  world.screen = SCREEN_PLAY;
  for (const b of world.bodies) if (b.motor) b.motor = false;
  const x = 880;
  world.tool = 'box';
  placePart(world, x - 28, GROUND_Y - 24);
  placePart(world, x + 28, GROUND_Y - 24);
  world.tool = 'plank';
  world.ghostAngle = 0;
  placePart(world, x, GROUND_Y - 56);
  // Alternate boxes and planks into a tower that climbs toward the star.
  // One layer is a 48-tall box plus a 16-tall plank = 64 px.
  for (let row = 1; row <= 5; row += 1) {
    world.tool = 'box';
    placePart(world, x, GROUND_Y - 24 - row * 64);
    world.tool = 'plank';
    world.ghostAngle = 0;
    placePart(world, x, GROUND_Y - 56 - row * 64);
  }
  world.ghostAngle = 0;
  // A balloon rising in open sky beside the tower, and a box crowning the top
  // (a ball would roll off the moment the top plank tilts a hair).
  world.tool = 'balloon';
  placePart(world, x - 180, 380);
  world.tool = 'box';
  placePart(world, x, GROUND_Y - 56 - 5 * 64 - 8 - 24);
  world.tool = 'plank';
  setBanner(world, `STRUCTURE UP! ${world.partsPlaced} parts — reach for the star!`, 4);
  for (let i = 0; i < 1.0 / STEP; i += 1) stepGame(world, STEP);
  return SCREEN_PLAY;
}

/**
 * Set the world to the named scene and return the screen to draw over it.
 * Any unknown name is the title scene.
 */
export function stageShot(name, seed) {
  const world = createWorld(seed);
  if (name === 'play') return { world, screen: stagePlay(world) };
  if (name === 'collapse') return { world, screen: stageCollapse(world) };
  if (name === 'build') return { world, screen: stageBuild(world) };
  // start: title over the fresh demo yard, settled for half a second.
  world.screen = SCREEN_TITLE;
  for (let i = 0; i < 0.5 / STEP; i += 1) stepGame(world, STEP);
  return { world, screen: SCREEN_TITLE };
}
