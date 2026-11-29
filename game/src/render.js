// All drawing for Tumble Yard: sky, ground, platforms, bodies with material
// texture, joints, particles, the HUD and the build toolbar. Pure canvas 2D.
import { FIELD, GROUND_Y, TOOLBAR_Y, STAR, TOWER_PLATFORM, SHELF_PLATFORM, MATERIALS, TOOLS, GRAVITY_MODES } from './config.js';
import { bodyVertices } from './physics.js';
import { SCREEN_TITLE } from './world.js';

export const TOP_BUTTONS = [
  { id: 'save', label: 'Save', key: 'S' },
  { id: 'load', label: 'Load', key: 'L' },
  { id: 'clear', label: 'Clear', key: 'C' },
  { id: 'pause', label: 'Pause', key: 'P' },
  { id: 'mute', label: 'Sound', key: 'M' },
];

export function topButtonRects() {
  const rects = {};
  let x = FIELD.width - 16 - TOP_BUTTONS.length * 76;
  for (const button of TOP_BUTTONS) {
    rects[button.id] = { x, y: 8, w: 70, h: 30 };
    x += 76;
  }
  return rects;
}

export function toolbarRects() {
  const rects = {};
  const count = TOOLS.length + 2; // tools + gravity + wind toggles
  const gap = 8;
  const w = (FIELD.width - gap * (count + 1)) / count;
  let x = gap;
  for (const tool of TOOLS) {
    rects[tool.id] = { x, y: TOOLBAR_Y + 8, w, h: 72 };
    x += w + gap;
  }
  rects.gravity = { x, y: TOOLBAR_Y + 8, w, h: 72 };
  x += w + gap;
  rects.wind = { x, y: TOOLBAR_Y + 8, w, h: 72 };
  return rects;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSky(ctx, world) {
  const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  sky.addColorStop(0, '#7ec3ee');
  sky.addColorStop(0.55, '#bfe3f7');
  sky.addColorStop(1, '#eef7e0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Sun.
  ctx.fillStyle = '#ffd94a';
  ctx.beginPath();
  ctx.arc(1120, 84, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 217, 74, 0.25)';
  ctx.beginPath();
  ctx.arc(1120, 84, 52, 0, Math.PI * 2);
  ctx.fill();
  // Drifting clouds (positions from fixed hashes, so they never jump).
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  for (let i = 0; i < 6; i += 1) {
    const baseX = ((i * 263 + 80) % 1400) - 60;
    const x = ((baseX + world.time * (6 + i * 2)) % 1400) - 60;
    const y = 60 + ((i * 97) % 180);
    const s = 0.7 + ((i * 37) % 10) / 14;
    ctx.beginPath();
    ctx.ellipse(x, y, 52 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 34 * s, y + 5 * s, 36 * s, 13 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 36 * s, y + 6 * s, 32 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills.
  ctx.fillStyle = '#a8d18d';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(220, 470, 480, GROUND_Y);
  ctx.quadraticCurveTo(760, 500, 1000, GROUND_Y);
  ctx.quadraticCurveTo(1160, 520, FIELD.width, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  // Wind streaks.
  if (world.windOn) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i += 1) {
      const y = 90 + ((i * 53) % 460);
      const x = ((i * 197 + world.time * 260) % 1400) - 60;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 46, y);
      ctx.stroke();
    }
  }
}

function drawStar(ctx, world) {
  const pulse = 1 + 0.12 * Math.sin(world.time * 3);
  const x = STAR.x;
  const y = STAR.y;
  const r = STAR.r * pulse;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = world.starReached ? '#ffe98a' : '#ffd94a';
  ctx.strokeStyle = '#e8a91c';
  ctx.lineWidth = 3;
  ctx.shadowColor = '#ffd94a';
  ctx.shadowBlur = world.starReached ? 34 : 18;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const ang = (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = Math.cos(ang) * rad;
    const py = Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#7a5b00';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(world.starReached ? 'REACHED!' : 'REACH THE STAR', x, y + r + 20);
}

function drawGround(ctx) {
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(0, GROUND_Y, FIELD.width, FIELD.height - GROUND_Y);
  ctx.fillStyle = '#8f6a3f';
  for (let x = 0; x < FIELD.width; x += 64) {
    ctx.fillRect(x, GROUND_Y + 34, 34, 6);
    ctx.fillRect(x + 24, GROUND_Y + 78, 40, 6);
  }
  ctx.fillStyle = '#5da24a';
  ctx.fillRect(0, GROUND_Y, FIELD.width, 12);
  ctx.fillStyle = '#79bd63';
  ctx.fillRect(0, GROUND_Y, FIELD.width, 5);
  // A little fence on the left, a sign on the right.
  ctx.strokeStyle = '#8a5c28';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(18, GROUND_Y - 34);
  ctx.lineTo(18, GROUND_Y);
  ctx.moveTo(66, GROUND_Y - 34);
  ctx.lineTo(66, GROUND_Y);
  ctx.moveTo(8, GROUND_Y - 24);
  ctx.lineTo(76, GROUND_Y - 24);
  ctx.moveTo(8, GROUND_Y - 12);
  ctx.lineTo(76, GROUND_Y - 12);
  ctx.stroke();
}

function drawPlatform(ctx, platform, label) {
  ctx.fillStyle = '#6b4a26';
  ctx.fillRect(platform.x - 4, platform.y, platform.w + 8, platform.h + 10);
  ctx.fillStyle = '#a97c46';
  ctx.fillRect(platform.x, platform.y, platform.w, platform.h);
  ctx.fillStyle = '#c49a5e';
  ctx.fillRect(platform.x, platform.y, platform.w, 4);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, platform.x + platform.w / 2, platform.y - 8);
}

function drawBody(ctx, b) {
  const mat = MATERIALS[b.material];
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  if (b.shape === 'circle') {
    const grad = ctx.createRadialGradient(-b.r * 0.3, -b.r * 0.3, b.r * 0.2, 0, 0, b.r);
    grad.addColorStop(0, mat.light);
    grad.addColorStop(1, mat.dark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 2;
    ctx.stroke();
    if (b.material === 'balloon') {
      ctx.strokeStyle = '#7a7a7a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, b.r);
      ctx.quadraticCurveTo(6, b.r + 22, -2, b.r + 40);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.ellipse(-b.r * 0.35, -b.r * 0.4, b.r * 0.22, b.r * 0.32, -0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.motor) {
      // Wheel hub + spokes.
      ctx.strokeStyle = mat.dark;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, b.r * 0.45, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 4; i += 1) {
        const a = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * b.r * 0.45, Math.sin(a) * b.r * 0.45);
        ctx.lineTo(Math.cos(a) * b.r * 0.9, Math.sin(a) * b.r * 0.9);
        ctx.stroke();
      }
      ctx.fillStyle = '#dfe6ee';
      ctx.beginPath();
      ctx.arc(0, 0, b.r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(-b.r * 0.3, -b.r * 0.35, b.r * 0.28, b.r * 0.18, -0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (b.isBomb) {
      ctx.fillStyle = '#2b2f36';
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff5a3c';
      ctx.beginPath();
      ctx.arc(0, 0, b.r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      const blink = Math.sin(b.fuse * 18) > 0;
      ctx.fillStyle = blink ? '#ffe08a' : '#fff';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.fuse > 0 ? b.fuse.toFixed(1) : '!', 0, 1);
      ctx.textBaseline = 'alphabetic';
    }
  } else {
    const grad = ctx.createLinearGradient(0, -b.h / 2, 0, b.h / 2);
    grad.addColorStop(0, mat.light);
    grad.addColorStop(0.5, mat.color);
    grad.addColorStop(1, mat.dark);
    ctx.fillStyle = grad;
    ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 2;
    ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
    if (b.material === 'wood') {
      ctx.strokeStyle = 'rgba(90, 58, 20, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-b.w / 2 + 6, 0);
      ctx.lineTo(b.w / 2 - 6, 0);
      ctx.stroke();
      ctx.fillStyle = 'rgba(90, 58, 20, 0.6)';
      for (const kx of [-b.w / 2 + 8, b.w / 2 - 8]) {
        ctx.beginPath();
        ctx.arc(kx, 0, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (b.material === 'steel') {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      for (const kx of [-b.w / 2 + 10, 0, b.w / 2 - 10]) {
        ctx.beginPath();
        ctx.arc(kx, 0, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawJoints(ctx, world) {
  ctx.fillStyle = '#3a3f47';
  for (const joint of world.joints) {
    if (joint.kind !== 'weld') continue;
    for (const anchor of joint.anchors) {
      const c = Math.cos(joint.a.angle);
      const s = Math.sin(joint.a.angle);
      const x = joint.a.x + anchor.a.x * c - anchor.a.y * s;
      const y = joint.a.y + anchor.a.x * s + anchor.a.y * c;
      ctx.beginPath();
      ctx.arc(x, y, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c8ccd4';
      ctx.beginPath();
      ctx.arc(x, y, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3a3f47';
    }
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawGhost(ctx, world, ui) {
  if (!ui.mouseIn || ui.mouseY > TOOLBAR_Y - 6 || ui.mouseY < 52) return;
  const tool = TOOLS.find((t) => t.id === world.tool);
  if (!tool) return;
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.translate(ui.mouseX, ui.mouseY);
  if (tool.kind === 'part') {
    ctx.rotate(world.ghostAngle);
    const mat = MATERIALS[tool.material];
    ctx.fillStyle = mat.color;
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 2;
    if (tool.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, tool.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillRect(-tool.w / 2, -tool.h / 2, tool.w, tool.h);
      ctx.strokeRect(-tool.w / 2, -tool.h / 2, tool.w, tool.h);
    }
  } else if (tool.kind === 'car') {
    ctx.fillStyle = MATERIALS.steel.color;
    ctx.fillRect(-59, -34, 118, 26);
    ctx.fillStyle = MATERIALS.rubber.color;
    ctx.beginPath();
    ctx.arc(-38, -2, 25, 0, Math.PI * 2);
    ctx.arc(38, -2, 25, 0, Math.PI * 2);
    ctx.fill();
  } else if (tool.kind === 'bomb') {
    ctx.fillStyle = '#2b2f36';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Drag line from the grabbed body to the mouse.
  if (world.drag) {
    ctx.strokeStyle = 'rgba(40, 40, 40, 0.6)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(world.drag.body.x, world.drag.body.y);
    ctx.lineTo(ui.mouseX, ui.mouseY);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawToolbar(ctx, world, ui) {
  ctx.fillStyle = 'rgba(24, 30, 40, 0.92)';
  ctx.fillRect(0, TOOLBAR_Y, FIELD.width, FIELD.height - TOOLBAR_Y);
  ctx.fillStyle = '#3a4556';
  ctx.fillRect(0, TOOLBAR_Y, FIELD.width, 2);
  const rects = toolbarRects();
  const drawButton = (rect, label, key, selected, icon) => {
    const hover = ui.mouseX >= rect.x && ui.mouseX <= rect.x + rect.w && ui.mouseY >= rect.y && ui.mouseY <= rect.y + rect.h;
    ctx.fillStyle = selected ? '#ffd94a' : hover ? '#2e3a4d' : '#232c3b';
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 9);
    ctx.fill();
    ctx.strokeStyle = selected ? '#e8a91c' : '#4a576c';
    ctx.lineWidth = selected ? 3 : 1.5;
    ctx.stroke();
    icon(rect.x + rect.w / 2, rect.y + 26);
    ctx.fillStyle = selected ? '#3a2f00' : '#e8ecf2';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + 52);
    ctx.fillStyle = selected ? '#6b5a00' : '#8b98ab';
    ctx.font = '11px sans-serif';
    ctx.fillText(`[${key}]`, rect.x + rect.w / 2, rect.y + 66);
  };
  for (const tool of TOOLS) {
    const rect = rects[tool.id];
    drawButton(rect, tool.label, tool.key, world.tool === tool.id, (cx, cy) => {
      const mat = MATERIALS[tool.material ?? 'wood'];
      ctx.fillStyle = mat.color;
      ctx.strokeStyle = mat.dark;
      ctx.lineWidth = 2;
      if (tool.kind === 'part' && tool.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(cx, cy, Math.min(16, tool.r * 0.6), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (tool.kind === 'part') {
        const w = Math.min(58, tool.w * 0.42);
        const h = Math.max(6, tool.h);
        ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
        ctx.strokeRect(cx - w / 2, cy - h / 2, w, h);
      } else if (tool.kind === 'car') {
        ctx.fillStyle = MATERIALS.steel.color;
        ctx.fillRect(cx - 26, cy - 8, 52, 12);
        ctx.fillStyle = MATERIALS.rubber.color;
        ctx.beginPath();
        ctx.arc(cx - 16, cy + 6, 8, 0, Math.PI * 2);
        ctx.arc(cx + 16, cy + 6, 8, 0, Math.PI * 2);
        ctx.fill();
      } else if (tool.kind === 'bomb') {
        ctx.fillStyle = '#2b2f36';
        ctx.beginPath();
        ctx.arc(cx, cy, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff5a3c';
        ctx.beginPath();
        ctx.arc(cx, cy, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (tool.kind === 'grab') {
        ctx.strokeStyle = '#e8ecf2';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx + 6, cy + 6);
        ctx.lineTo(cx + 14, cy + 14);
        ctx.stroke();
      } else if (tool.kind === 'erase') {
        ctx.strokeStyle = '#ff6b5e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx - 9, cy - 9);
        ctx.lineTo(cx + 9, cy + 9);
        ctx.moveTo(cx + 9, cy - 9);
        ctx.lineTo(cx - 9, cy + 9);
        ctx.stroke();
      }
    });
  }
  const gravity = GRAVITY_MODES[world.gravityMode];
  drawButton(rects.gravity, gravity.label.replace('Gravity: ', ''), 'G', false, (cx, cy) => {
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath();
    ctx.moveTo(cx, cy + 10);
    ctx.lineTo(cx - 9, cy - 6);
    ctx.lineTo(cx + 9, cy - 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e8ecf2';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('↓', cx, cy - 12);
  });
  drawButton(rects.wind, world.windOn ? 'Wind: ON' : 'Wind', 'W', world.windOn, (cx, cy) => {
    ctx.strokeStyle = '#bfe3f7';
    ctx.lineWidth = 2.5;
    for (const dy of [-8, 0, 8]) {
      ctx.beginPath();
      ctx.moveTo(cx - 18, cy + dy);
      ctx.quadraticCurveTo(cx, cy + dy - 5, cx + 18, cy + dy);
      ctx.stroke();
    }
  });
}

function drawHud(ctx, world, ui) {
  ctx.fillStyle = 'rgba(24, 30, 40, 0.88)';
  ctx.fillRect(0, 0, FIELD.width, 46);
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TUMBLE YARD', 16, 31);
  ctx.fillStyle = '#e8ecf2';
  ctx.font = 'bold 15px sans-serif';
  const parts = world.bodies.filter((b) => !b.isStatic && !b.dead).length;
  const reachM = (world.highestReach / 50).toFixed(1);
  ctx.textAlign = 'center';
  ctx.fillText(`SCORE ${world.score}   ·   PARTS ${parts}   ·   TOPPLED ${world.toppled}/${world.toppledTotal}   ·   REACH ${reachM} m`, 620, 30);
  const rects = topButtonRects();
  for (const button of TOP_BUTTONS) {
    const rect = rects[button.id];
    const hover = ui.mouseX >= rect.x && ui.mouseX <= rect.x + rect.w && ui.mouseY >= rect.y && ui.mouseY <= rect.y + rect.h;
    const active = (button.id === 'pause' && world.paused) || (button.id === 'mute' && world.muted);
    ctx.fillStyle = active ? '#ffd94a' : hover ? '#2e3a4d' : '#232c3b';
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 7);
    ctx.fill();
    ctx.strokeStyle = '#4a576c';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = active ? '#3a2f00' : '#e8ecf2';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${button.label} [${button.key}]`, rect.x + rect.w / 2, rect.y + 20);
  }
  // Banner for big moments.
  if (world.banner) {
    ctx.save();
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ffd94a';
    ctx.strokeStyle = '#7a5b00';
    ctx.lineWidth = 5;
    ctx.strokeText(world.banner, FIELD.width / 2, 108);
    ctx.fillText(world.banner, FIELD.width / 2, 108);
    ctx.restore();
  }
  if (world.paused) {
    ctx.fillStyle = 'rgba(24, 30, 40, 0.45)';
    ctx.fillRect(0, 46, FIELD.width, TOOLBAR_Y - 46);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P to resume', FIELD.width / 2, 300);
  }
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(18, 24, 36, 0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 72px sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 16;
  ctx.fillText('TUMBLE YARD', FIELD.width / 2, 210);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('Build it. Break it. Reach the star.', FIELD.width / 2, 258);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = '#dfe6ee';
  const lines = [
    'Pick a part from the toolbar, click to place it — parts weld together where they touch.',
    'Drive the car with ← →, spin the wheels, drop a bomb, flip gravity, call the wind.',
    'Topple the tower on the right platform (+25 a block) and build high enough to touch the star (+500).',
    'Drag bodies with the Grab tool · wheel or Q / E rotates a part · right-click erases.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 320 + i * 30));
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 28px sans-serif';
  const blink = 0.6 + 0.4 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillText('CLICK TO PLAY', FIELD.width / 2, 500);
  ctx.globalAlpha = 1;
}

export function render(ctx, world, ui) {
  ctx.save();
  if (world.shake > 0) {
    ctx.translate((world.rng() - 0.5) * world.shake, (world.rng() - 0.5) * world.shake);
  }
  drawSky(ctx, world);
  drawStar(ctx, world);
  drawGround(ctx);
  drawPlatform(ctx, SHELF_PLATFORM, 'SHELF');
  drawPlatform(ctx, TOWER_PLATFORM, 'TOPPLE THE TOWER');
  for (const b of world.bodies) {
    if (b.dead || b.isStatic) continue;
    drawBody(ctx, b);
  }
  drawJoints(ctx, world);
  drawParticles(ctx, world);
  drawGhost(ctx, world, ui);
  ctx.restore();
  drawToolbar(ctx, world, ui);
  drawHud(ctx, world, ui);
  if (world.screen === SCREEN_TITLE) drawTitle(ctx, world);
}
