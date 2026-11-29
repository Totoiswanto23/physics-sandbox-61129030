// Tumble Yard physics: a small original 2D rigid-body engine written for this
// game. Bodies are boxes or circles with mass from their material; contacts are
// solved with sequential impulses (normal + friction, restitution by material),
// welds hold built structures together until stress breaks them, and pin joints
// let wheels spin on axles. No library, no copied code.
import { GRAVITY, MATERIALS } from './config.js';

let nextId = 1;

export function createBody(opts) {
  const mat = MATERIALS[opts.material ?? 'wood'];
  const body = {
    id: nextId,
    shape: opts.shape,
    x: opts.x,
    y: opts.y,
    vx: 0,
    vy: 0,
    angle: opts.angle ?? 0,
    av: 0,
    w: opts.w ?? 0,
    h: opts.h ?? 0,
    r: opts.r ?? 0,
    material: opts.material ?? 'wood',
    restitution: mat.restitution,
    friction: mat.friction,
    isStatic: opts.isStatic ?? false,
    isBomb: opts.isBomb ?? false,
    fuse: opts.fuse ?? 0,
    motor: opts.motor ?? false,
    driveDir: 1,
    balloon: opts.material === 'balloon',
    dead: false,
    born: opts.born ?? 0,
  };
  nextId += 1;
  const area = body.shape === 'circle' ? Math.PI * body.r * body.r : body.w * body.h;
  const mass = body.isStatic ? 0 : Math.max(0.05, area * mat.density);
  body.mass = mass;
  body.invMass = body.isStatic ? 0 : 1 / mass;
  if (body.isStatic) {
    body.inertia = 0;
    body.invInertia = 0;
  } else if (body.shape === 'circle') {
    body.inertia = 0.5 * mass * body.r * body.r;
    body.invInertia = 1 / body.inertia;
  } else {
    body.inertia = (mass * (body.w * body.w + body.h * body.h)) / 12;
    body.invInertia = 1 / body.inertia;
  }
  return body;
}

export function bodyVertices(b) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  const hw = b.w / 2;
  const hh = b.h / 2;
  const corners = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
  return corners.map(([lx, ly]) => ({ x: b.x + lx * c - ly * s, y: b.y + lx * s + ly * c }));
}

function pointInBox(px, py, box) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const dx = px - box.x;
  const dy = py - box.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  return Math.abs(lx) <= box.w / 2 + 0.5 && Math.abs(ly) <= box.h / 2 + 0.5;
}

function closestPointOnBox(box, px, py) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const dx = px - box.x;
  const dy = py - box.y;
  let lx = dx * c - dy * s;
  let ly = dx * s + dy * c;
  const cx = Math.max(-box.w / 2, Math.min(box.w / 2, lx));
  const cy = Math.max(-box.h / 2, Math.min(box.h / 2, ly));
  const inside = cx === lx && cy === ly;
  const cc = Math.cos(box.angle);
  const ss = Math.sin(box.angle);
  return { x: box.x + cx * cc - cy * ss, y: box.y + cx * ss + cy * cc, inside };
}

// Contacts: the normal points from a toward b, point is where they touch, pen
// is how deep they overlap. Box-vs-box returns up to TWO points — the extreme
// corners along the contact — so a box resting on another has a real base and
// a restoring torque instead of balancing on one averaged point.
// Shapes within CONTACT_SLOP of each other also count (speculative contact):
// the velocity solver then holds a resting body up before it penetrates, and
// the positional correction only moves bodies that truly overlap (pen > slop).
const CONTACT_SLOP = 1.5;
function collide(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    const min = a.r + b.r;
    if (dist >= min + CONTACT_SLOP || dist === 0) return [];
    return [{ nx: dx / dist, ny: dy / dist, px: (a.x + b.x) / 2, py: (a.y + b.y) / 2, pen: Math.max(0, min - dist) }];
  }
  if (a.shape === 'circle' && b.shape === 'box') {
    const cp = closestPointOnBox(b, a.x, a.y);
    const dx = a.x - cp.x;
    const dy = a.y - cp.y;
    const dist = Math.hypot(dx, dy);
    if (cp.inside) {
      // Centre inside the box: push out along the line between the centres.
      const nx = b.x - a.x;
      const ny = b.y - a.y;
      const len = Math.hypot(nx, ny) || 1;
      return [{ nx: nx / len, ny: ny / len, px: a.x, py: a.y, pen: a.r + 4 }];
    }
    if (dist >= a.r + CONTACT_SLOP) return [];
    return [{ nx: -dx / dist, ny: -dy / dist, px: cp.x, py: cp.y, pen: Math.max(0, a.r - dist) }];
  }
  if (a.shape === 'box' && b.shape === 'circle') {
    const hits = collide(b, a);
    return hits.map((hit) => ({ nx: -hit.nx, ny: -hit.ny, px: hit.px, py: hit.py, pen: hit.pen }));
  }
  // Box vs box: separating-axis test on both bodies' axes.
  const axes = [];
  for (const body of [a, b]) {
    const c = Math.cos(body.angle);
    const s = Math.sin(body.angle);
    axes.push({ x: c, y: s });
    axes.push({ x: -s, y: c });
  }
  let bestOverlap = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const project = (body) => {
      let min = Infinity;
      let max = -Infinity;
      for (const v of bodyVertices(body)) {
        const d = v.x * axis.x + v.y * axis.y;
        if (d < min) min = d;
        if (d > max) max = d;
      }
      return [min, max];
    };
    const [minA, maxA] = project(a);
    const [minB, maxB] = project(b);
    const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
    if (overlap <= -CONTACT_SLOP) return [];
    if (overlap < bestOverlap) {
      bestOverlap = overlap;
      bestAxis = axis;
    }
  }
  let nx = bestAxis.x;
  let ny = bestAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  const points = [];
  for (const v of bodyVertices(a)) if (pointInBox(v.x, v.y, b)) points.push(v);
  for (const v of bodyVertices(b)) if (pointInBox(v.x, v.y, a)) points.push(v);
  if (points.length === 0) {
    return [{ nx, ny, px: (a.x + b.x) / 2, py: (a.y + b.y) / 2, pen: bestOverlap }];
  }
  // Keep the two points farthest apart along the contact tangent: for a box
  // resting flat these are its two bottom corners.
  const tx = -ny;
  const ty = nx;
  let lo = points[0];
  let hi = points[0];
  let loD = Infinity;
  let hiD = -Infinity;
  for (const p of points) {
    const d = p.x * tx + p.y * ty;
    if (d < loD) { loD = d; lo = p; }
    if (d > hiD) { hiD = d; hi = p; }
  }
  const chosen = lo === hi ? [lo] : [lo, hi];
  // Alternate which corner comes first on successive solves is done by the
  // caller (it reverses the contact list); the pair keeps its order here.
  return chosen.map((p) => ({ nx, ny, px: p.x, py: p.y, pen: bestOverlap }));
}

function cross2(ax, ay, bx, by) {
  return ax * by - ay * bx;
}

function applyImpulse(body, ix, iy, px, py) {
  if (body.invMass === 0) return;
  body.vx += ix * body.invMass;
  body.vy += iy * body.invMass;
  const rx = px - body.x;
  const ry = py - body.y;
  body.av += cross2(rx, ry, ix, iy) * body.invInertia;
}

function solveContact(a, b, c) {
  const rx1 = c.px - a.x;
  const ry1 = c.py - a.y;
  const rx2 = c.px - b.x;
  const ry2 = c.py - b.y;
  const rn1 = cross2(rx1, ry1, c.nx, c.ny);
  const rn2 = cross2(rx2, ry2, c.nx, c.ny);
  const denom = a.invMass + b.invMass + rn1 * rn1 * a.invInertia + rn2 * rn2 * b.invInertia;
  if (denom === 0) return 0;
  // Relative velocity at the contact point, before the normal impulse.
  const relVelocity = () => {
    const vax = a.vx - a.av * ry1;
    const vay = a.vy + a.av * rx1;
    const vbx = b.vx - b.av * ry2;
    const vby = b.vy + b.av * rx2;
    return [vbx - vax, vby - vay];
  };
  let [rvx, rvy] = relVelocity();
  const vn = rvx * c.nx + rvy * c.ny;
  let jn = 0;
  if (vn < 0) {
    const e = vn < -30 ? Math.min(a.restitution, b.restitution) : 0;
    jn = (-(1 + e) * vn) / denom;
    applyImpulse(a, -jn * c.nx, -jn * c.ny, c.px, c.py);
    applyImpulse(b, jn * c.nx, jn * c.ny, c.px, c.py);
  }
  // Friction from the FRESH relative velocity (after the normal impulse), so
  // the rotation a normal impulse creates at one corner is not converted into
  // a slide by the next corner's friction budget.
  [rvx, rvy] = relVelocity();
  const tx = -c.ny;
  const ty = c.nx;
  const vt = rvx * tx + rvy * ty;
  const mu = Math.sqrt(a.friction * b.friction);
  let jt = -vt / denom;
  const maxFriction = mu * Math.abs(jn);
  jt = Math.max(-maxFriction, Math.min(maxFriction, jt));
  applyImpulse(a, -jt * tx, -jt * ty, c.px, c.py);
  applyImpulse(b, jt * tx, jt * ty, c.px, c.py);
  return Math.abs(jn);
}

function positionalCorrection(a, b, c) {
  // Once per substep, so the fraction is the whole correction for the step.
  const percent = 0.4;
  const slop = 0.5;
  const totalInv = a.invMass + b.invMass;
  if (totalInv === 0) return;
  const mag = (Math.max(c.pen - slop, 0) / totalInv) * percent;
  a.x -= c.nx * mag * a.invMass;
  a.y -= c.ny * mag * a.invMass;
  b.x += c.nx * mag * b.invMass;
  b.y += c.ny * mag * b.invMass;
}

// A weld holds two bodies at two anchor points (local to each body). It breaks
// when the anchors are pulled too far apart.
export function makeWeld(a, b, px, py) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const tx = -dy / len;
  const ty = dx / len;
  const spread = 20;
  const toLocal = (body, wx, wy) => {
    const c = Math.cos(-body.angle);
    const s = Math.sin(-body.angle);
    const ddx = wx - body.x;
    const ddy = wy - body.y;
    return { x: ddx * c - ddy * s, y: ddx * s + ddy * c };
  };
  const anchors = [];
  for (const sign of [1, -1]) {
    const wx = px + tx * spread * sign;
    const wy = py + ty * spread * sign;
    anchors.push({ a: toLocal(a, wx, wy), b: toLocal(b, wx, wy) });
  }
  return { kind: 'weld', a, b, anchors, broken: false, stress: 0 };
}

export function makePin(a, b, px, py) {
  const toLocal = (body, wx, wy) => {
    const c = Math.cos(-body.angle);
    const s = Math.sin(-body.angle);
    const ddx = wx - body.x;
    const ddy = wy - body.y;
    return { x: ddx * c - ddy * s, y: ddx * s + ddy * c };
  };
  return { kind: 'pin', a, b, anchors: [{ a: toLocal(a, px, py), b: toLocal(b, px, py) }], broken: false, stress: 0 };
}

function anchorWorld(body, local) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return { x: body.x + local.x * c - local.y * s, y: body.y + local.x * s + local.y * c };
}

// Move a body by a positional correction applied at a point (linear + angular),
// the position-based twin of applyImpulse.
function applyPosition(body, ix, iy, px, py) {
  if (body.invMass === 0) return;
  body.x += ix * body.invMass;
  body.y += iy * body.invMass;
  const rx = px - body.x;
  const ry = py - body.y;
  body.angle += cross2(rx, ry, ix, iy) * body.invInertia;
}

// A weld holds two bodies at two anchor points on their shared interface.
// Solved positionally, ONCE per substep: the anchors are pulled together by
// a fraction of the gap, which corrects the position without ever demanding
// a velocity — so a weld can never drag a resting body into its neighbour
// the way a velocity bias does when the gap cannot close.
function solveJoint(joint) {
  if (joint.broken) return;
  for (const anchor of joint.anchors) {
    const pa = anchorWorld(joint.a, anchor.a);
    const pb = anchorWorld(joint.b, anchor.b);
    const ex = pb.x - pa.x;
    const ey = pb.y - pa.y;
    const err = Math.hypot(ex, ey);
    const breakAt = joint.kind === 'pin' ? 26 : 15;
    if (err > breakAt) {
      joint.broken = true;
      joint.stress = err;
      return;
    }
    joint.stress = Math.max(joint.stress * 0.9, err);
    if (err < 0.05) continue;
    const nx = ex / err;
    const ny = ey / err;
    const rx1 = pa.x - joint.a.x;
    const ry1 = pa.y - joint.a.y;
    const rx2 = pb.x - joint.b.x;
    const ry2 = pb.y - joint.b.y;
    const rn1 = cross2(rx1, ry1, nx, ny);
    const rn2 = cross2(rx2, ry2, nx, ny);
    const denom = joint.a.invMass + joint.b.invMass + rn1 * rn1 * joint.a.invInertia + rn2 * rn2 * joint.b.invInertia;
    if (denom === 0) continue;
    const lambda = (err * 0.3) / denom;
    applyPosition(joint.a, lambda * nx, lambda * ny, pa.x, pa.y);
    applyPosition(joint.b, -lambda * nx, -lambda * ny, pb.x, pb.y);
  }
}

// Damp the relative velocity at a joint's anchors so welded structures stop
// buzzing. Called once per substep, never inside the iteration loop.
function dampJoint(joint) {
  if (joint.broken) return;
  for (const anchor of joint.anchors) {
    const pa = anchorWorld(joint.a, anchor.a);
    const pb = anchorWorld(joint.b, anchor.b);
    const ex = pb.x - pa.x;
    const ey = pb.y - pa.y;
    const err = Math.hypot(ex, ey);
    if (err < 0.05) continue;
    const nx = ex / err;
    const ny = ey / err;
    const rx1 = pa.x - joint.a.x;
    const ry1 = pa.y - joint.a.y;
    const rx2 = pb.x - joint.b.x;
    const ry2 = pb.y - joint.b.y;
    const rn1 = cross2(rx1, ry1, nx, ny);
    const rn2 = cross2(rx2, ry2, nx, ny);
    const denom = joint.a.invMass + joint.b.invMass + rn1 * rn1 * joint.a.invInertia + rn2 * rn2 * joint.b.invInertia;
    if (denom === 0) continue;
    const vax = joint.a.vx - joint.a.av * ry1;
    const vay = joint.a.vy + joint.a.av * rx1;
    const vbx = joint.b.vx - joint.b.av * ry2;
    const vby = joint.b.vy + joint.b.av * rx2;
    const vn = (vbx - vax) * nx + (vby - vay) * ny;
    // Slow the approach: a is pushed away from b, b away from a, along the
    // error direction. (The sign matters: the other way round amplifies the
    // relative velocity instead of damping it.)
    const damp = (-vn * 0.3) / denom;
    applyImpulse(joint.a, -damp * nx, -damp * ny, pa.x, pa.y);
    applyImpulse(joint.b, damp * nx, damp * ny, pb.x, pb.y);
  }
}

// Advance the world one fixed step. `env` carries gravity scale, wind and the
// drag spring; `events` collects what happened (impacts, breaks, explosions).
export function stepWorld(world, dt) {
  const sub = 2;
  const h = dt / sub;
  for (let s = 0; s < sub; s += 1) {
    const grav = GRAVITY * world.gravityScale;
    const windAccel = world.wind * (0.6 + 0.4 * Math.sin(world.time * 0.9));
    for (const b of world.bodies) {
      if (b.isStatic || b.dead) continue;
      const g = b.balloon ? -grav * 0.55 : grav;
      b.vy += g * h;
      b.vx += windAccel * (b.balloon ? 2.2 : 0.5) * h;
      if (b.motor) {
        const target = b.driveDir * 9;
        b.av += (target - b.av) * Math.min(1, h * 14);
      }
      if (world.drag && world.drag.body === b) {
        const dx = world.drag.x - b.x;
        const dy = world.drag.y - b.y;
        b.vx += (dx * 28 - b.vx * 9) * h;
        b.vy += (dy * 28 - b.vy * 9) * h;
      }
      // Light air drag keeps speeds sane and stacks calm.
      b.vx *= 1 - 0.12 * h;
      b.vy *= 1 - 0.02 * h;
      b.av *= 1 - 0.35 * h;
      // Balloons rise gently instead of rocketing to the ceiling.
      if (b.balloon) {
        if (b.vy < -260) b.vy = -260;
        if (b.vx > 200) b.vx = 200;
        if (b.vx < -200) b.vx = -200;
      }
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.angle += b.av * h;
      const speed = Math.hypot(b.vx, b.vy);
      if (speed > 2400) {
        b.vx *= 2400 / speed;
        b.vy *= 2400 / speed;
      }
      if (b.isBomb && b.fuse > 0) {
        b.fuse -= h;
        if (b.fuse <= 0) world.events.push({ type: 'explode', x: b.x, y: b.y, body: b });
      }
      if (b.y > 950 || b.x < -260 || b.x > 1540 || b.y < -420) b.dead = true;
    }
    const contacts = [];
    const bodies = world.bodies;
    for (let i = 0; i < bodies.length; i += 1) {
      const a = bodies[i];
      if (a.dead) continue;
      for (let j = i + 1; j < bodies.length; j += 1) {
        const b = bodies[j];
        if (b.dead || (a.isStatic && b.isStatic)) continue;
        for (const hit of collide(a, b)) contacts.push({ a, b, ...hit });
      }
    }
    // Thirty iterations: a stack's weight has to propagate through every
    // layer, and fewer iterations leave a steady downward creep that grows
    // with the height of the stack.
    for (let iter = 0; iter < 30; iter += 1) {
      // Alternate the sweep direction so no contact always gets solved first.
      const sweep = iter % 2 === 0 ? contacts : [...contacts].reverse();
      for (const c of sweep) {
        const impulse = solveContact(c.a, c.b, c);
        if (impulse > 26 && world.events.length < 40) {
          world.events.push({ type: 'impact', x: c.px, y: c.py, strength: impulse });
        }
      }
    }
    // Joints once per substep, after the contacts: positionally, then damped.
    for (const joint of world.joints) solveJoint(joint);
    for (const joint of world.joints) dampJoint(joint);
    // De-penetration once per substep, after the joints, so a weld that
    // nudged a body into its neighbour is separated again right away.
    for (const c of contacts) positionalCorrection(c.a, c.b, c);
    for (const joint of world.joints) {
      if (joint.broken && !joint.reported) {
        joint.reported = true;
        world.events.push({ type: 'break', x: (joint.a.x + joint.b.x) / 2, y: (joint.a.y + joint.b.y) / 2 });
      }
    }
  }
  world.bodies = world.bodies.filter((b) => !b.dead);
  world.joints = world.joints.filter((j) => !j.broken && !j.a.dead && !j.b.dead);
}

// Do two shapes overlap, or come within `gap` pixels of each other? Used to
// decide whether a freshly placed part welds to its neighbour.
export function shapesTouch(a, b, gap) {
  if (a.shape === 'circle' && b.shape === 'circle') {
    return Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r + gap;
  }
  if (a.shape === 'circle' && b.shape === 'box') {
    const cp = closestPointOnBox(b, a.x, a.y);
    return Math.hypot(a.x - cp.x, a.y - cp.y) < a.r + gap;
  }
  if (a.shape === 'box' && b.shape === 'circle') return shapesTouch(b, a, gap);
  // Box vs box: separating-axis test with both boxes grown by gap / 2.
  const grown = (body) => ({ ...body, w: body.w + gap, h: body.h + gap });
  const ga = grown(a);
  const gb = grown(b);
  const axes = [];
  for (const body of [ga, gb]) {
    const c = Math.cos(body.angle);
    const s = Math.sin(body.angle);
    axes.push({ x: c, y: s });
    axes.push({ x: -s, y: c });
  }
  for (const axis of axes) {
    const project = (body) => {
      let min = Infinity;
      let max = -Infinity;
      for (const v of bodyVertices(body)) {
        const d = v.x * axis.x + v.y * axis.y;
        if (d < min) min = d;
        if (d > max) max = d;
      }
      return [min, max];
    };
    const [minA, maxA] = project(ga);
    const [minB, maxB] = project(gb);
    if (Math.min(maxA, maxB) - Math.max(minA, minB) <= 0) return false;
  }
  return true;
}

// The point on a body's surface facing a direction: a circle's rim, a box's
// face centre. Used to find where two touching shapes meet.
function surfacePoint(body, ux, uy) {
  if (body.shape === 'circle') return { x: body.x + ux * body.r, y: body.y + uy * body.r };
  const c = Math.cos(-body.angle);
  const s = Math.sin(-body.angle);
  const lx = ux * c - uy * s;
  const ly = ux * s + uy * c;
  let px;
  let py;
  if (Math.abs(lx) >= Math.abs(ly)) {
    px = Math.sign(lx) * body.w / 2;
    py = 0;
  } else {
    px = 0;
    py = Math.sign(ly) * body.h / 2;
  }
  const cc = Math.cos(body.angle);
  const ss = Math.sin(body.angle);
  return { x: body.x + px * cc - py * ss, y: body.y + px * ss + py * cc };
}

// The point where two touching shapes meet, on their shared interface: the
// midpoint of the two surface points facing each other. Welds anchor here so
// they agree with the contacts about where the bodies rest, instead of
// pulling them toward the midpoint of their centres (which sits inside the
// lower body and fights the contact that holds the upper one up).
export function touchPoint(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const sa = surfacePoint(a, ux, uy);
  const sb = surfacePoint(b, -ux, -uy);
  return { x: (sa.x + sb.x) / 2, y: (sa.y + sb.y) / 2 };
}
export function explode(world, x, y, radius) {
  const hit = [];
  for (const b of world.bodies) {
    if (b.isStatic || b.dead) continue;
    const dx = b.x - x;
    const dy = b.y - y;
    const dist = Math.hypot(dx, dy);
    if (dist > radius) continue;
    const power = 1 - dist / radius;
    const nx = dist === 0 ? 0 : dx / dist;
    const ny = dist === 0 ? -1 : dy / dist;
    const kick = 620 * power + 160;
    b.vx += nx * kick;
    b.vy += ny * kick - 120 * power;
    b.av += (world.rng() - 0.5) * 14 * power;
    hit.push(b);
  }
  for (const j of world.joints) {
    const mx = (j.a.x + j.b.x) / 2;
    const my = (j.a.y + j.b.y) / 2;
    if (Math.hypot(mx - x, my - y) < radius) j.broken = true;
  }
  return hit;
}
