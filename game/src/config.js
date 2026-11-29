// Tumble Yard — shared constants: field size, materials, tools and tuning.
// Everything the physics, world, render and input modules agree on lives here.
export const FIELD = { width: 1280, height: 720 };
export const GROUND_Y = 600;
export const TOOLBAR_Y = 632;
export const STEP = 1 / 60;
export const GRAVITY = 1500;

// Materials: density (mass per area), bounciness, grip and look.
export const MATERIALS = {
  wood: { density: 0.0016, restitution: 0.12, friction: 0.65, color: '#b07a3e', dark: '#8a5c28', light: '#d9a55f', label: 'Wood' },
  steel: { density: 0.0048, restitution: 0.05, friction: 0.38, color: '#8d99a8', dark: '#5d6875', light: '#c3cedb', label: 'Steel' },
  rubber: { density: 0.0013, restitution: 0.78, friction: 0.95, color: '#3e5f8a', dark: '#2a4260', light: '#6d8fb8', label: 'Rubber' },
  balloon: { density: 0.0004, restitution: 0.45, friction: 0.25, color: '#e2574c', dark: '#b23a30', light: '#f28b80', label: 'Balloon' },
};

// Gravity modes the player cycles with G.
export const GRAVITY_MODES = [
  { id: 'earth', label: 'Gravity: Earth', scale: 1 },
  { id: 'moon', label: 'Gravity: Moon', scale: 0.35 },
  { id: 'zero', label: 'Gravity: Zero-G', scale: 0 },
];

// Toolbar tools, in order. kind 'part' spawns a body, 'car' spawns a vehicle,
// 'bomb' spawns a timed bomb, 'grab' drags bodies, 'erase' deletes bodies.
export const TOOLS = [
  { id: 'plank', label: 'Plank', key: '1', kind: 'part', shape: 'box', w: 132, h: 16, material: 'wood' },
  { id: 'box', label: 'Box', key: '2', kind: 'part', shape: 'box', w: 48, h: 48, material: 'wood' },
  { id: 'beam', label: 'Beam', key: '3', kind: 'part', shape: 'box', w: 160, h: 14, material: 'steel' },
  { id: 'ball', label: 'Ball', key: '4', kind: 'part', shape: 'circle', r: 19, material: 'rubber' },
  { id: 'wheel', label: 'Wheel', key: '5', kind: 'part', shape: 'circle', r: 27, material: 'rubber' },
  { id: 'balloon', label: 'Balloon', key: '6', kind: 'part', shape: 'circle', r: 23, material: 'balloon' },
  { id: 'car', label: 'Car', key: '7', kind: 'car' },
  { id: 'bomb', label: 'Bomb', key: '8', kind: 'bomb' },
  { id: 'grab', label: 'Grab', key: '9', kind: 'grab' },
  { id: 'erase', label: 'Erase', key: '0', kind: 'erase' },
];

// The star the player tries to reach and the tower they try to topple.
export const STAR = { x: 1010, y: 92, r: 34 };
export const TOWER_PLATFORM = { x: 960, y: 430, w: 260, h: 18 };
export const SHELF_PLATFORM = { x: 60, y: 420, w: 240, h: 18 };
