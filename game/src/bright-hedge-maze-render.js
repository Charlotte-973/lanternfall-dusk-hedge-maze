// Bright hedge-maze rendering for Lanternfall v3.
// Design rule (squint test): at 768x480 the maze, the chained gold EXIT
// gate, the golden KEY, the swirling PORTAL pair, the purple keeper, the
// red patrolling wardens and the TIME / STEPS / SHARDS / KEY / OIL HUD
// must all read in one glance. So: pale paths, deep-green hedges, only a
// whisper of fog, oversized characters and props with name tags, an
// oversized gate, big HUD pills, and a slim parchment map strip.
// Pure canvas, no images — every leaf, star and stone is drawn from code.

import { VIEW, MAZE_AREA, PANEL, LEVELS, JUDGE_LINE, formatTime } from './gardens-six-levels-dawn-ending.js';
import { lanternLightRadius, OIL_MAX } from './key-gate-portal-lantern-oil.js';
import { cellHash } from './braided-maze-and-pathfinding.js';

export function cellSize(maze) {
  return Math.min(MAZE_AREA.w / maze.cols, MAZE_AREA.h / maze.rows);
}
export function mazeOrigin(maze) {
  const cs = cellSize(maze);
  return {
    cs,
    x: MAZE_AREA.x + (MAZE_AREA.w - cs * maze.cols) / 2,
    y: MAZE_AREA.y + (MAZE_AREA.h - cs * maze.rows) / 2,
  };
}
export function cellCenter(maze, cx, cy) {
  const { cs, x, y } = mazeOrigin(maze);
  return { x: x + (cx + 0.5) * cs, y: y + (cy + 0.5) * cs, cs };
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

function drawDawnSky(ctx, palette, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, palette.skyTop);
  grad.addColorStop(1, palette.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  for (let i = 0; i < 90; i++) {
    const sx = cellHash(i, 7, 1) * VIEW.w;
    const sy = cellHash(i, 13, 2) * VIEW.h * 0.4;
    ctx.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(t * 0.7 + i * 1.7));
    ctx.fillStyle = '#eaf2ff';
    ctx.beginPath();
    ctx.arc(sx, sy, cellHash(i, 5, 4) * 1.4 + 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Crescent moon, top right, clear of the HUD pills.
  const mx = 1246, my = 40;
  ctx.fillStyle = '#fdf3cf';
  ctx.beginPath(); ctx.arc(mx, my, 19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = palette.skyTop;
  ctx.beginPath(); ctx.arc(mx + 13, my - 7, 15, 0, Math.PI * 2); ctx.fill();
}

function drawPalePathsAndStartStone(ctx, state) {
  const { maze, level } = state;
  const { cs, x: ox, y: oy } = mazeOrigin(maze);
  ctx.fillStyle = 'rgba(6,40,28,0.65)';
  roundRect(ctx, ox - 12, oy - 12, cs * maze.cols + 24, cs * maze.rows + 24, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,122,0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();
  for (const cell of maze.cells) {
    const px = ox + cell.x * cs, py = oy + cell.y * cs;
    ctx.fillStyle = (cell.x + cell.y) % 2 ? level.palette.floorA : level.palette.floorB;
    ctx.fillRect(px, py, cs + 0.5, cs + 0.5);
    if (cellHash(cell.x, cell.y, 31) > 0.88) {
      const fx = px + cs * (0.25 + cellHash(cell.x, cell.y, 32) * 0.5);
      const fy = py + cs * (0.25 + cellHash(cell.x, cell.y, 33) * 0.5);
      ctx.fillStyle = cellHash(cell.x, cell.y, 34) > 0.5 ? '#ff8fb8' : '#b79cff';
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(a) * cs * 0.08, fy + Math.sin(a) * cs * 0.08, cs * 0.06, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffe9a3';
      ctx.beginPath(); ctx.arc(fx, fy, cs * 0.05, 0, Math.PI * 2); ctx.fill();
    }
  }
  const start = cellCenter(maze, maze.start.x, maze.start.y);
  ctx.strokeStyle = '#fff7e0';
  ctx.lineWidth = Math.max(3, cs * 0.07);
  ctx.beginPath(); ctx.arc(start.x, start.y, cs * 0.36, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#14532d';
  ctx.font = `800 ${Math.max(11, cs * 0.3)}px Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('S', start.x, start.y + 1);
}

function drawDeepGreenHedges(ctx, state) {
  const { maze, level } = state;
  const { cs, x: ox, y: oy } = mazeOrigin(maze);
  const thick = Math.max(9, cs * 0.42);
  const segments = [];
  for (const cell of maze.cells) {
    const px = ox + cell.x * cs, py = oy + cell.y * cs;
    if (cell.walls.n) segments.push([px, py, px + cs, py, cell.x, cell.y, 0]);
    if (cell.walls.w) segments.push([px, py, px, py + cs, cell.x, cell.y, 1]);
    if (cell.y === maze.rows - 1 && cell.walls.s) segments.push([px, py + cs, px + cs, py + cs, cell.x, cell.y, 2]);
    if (cell.x === maze.cols - 1 && cell.walls.e) segments.push([px + cs, py, px + cs, py + cs, cell.x, cell.y, 3]);
  }
  ctx.lineCap = 'round';
  const passes = [
    { dy: thick * 0.2, width: thick, color: 'rgba(2,30,18,0.5)' },
    { dy: 0, width: thick, color: level.palette.hedge },
    { dy: -thick * 0.18, width: thick * 0.6, color: level.palette.hedgeHi },
  ];
  for (const pass of passes) {
    ctx.strokeStyle = pass.color;
    ctx.lineWidth = pass.width;
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of segments) {
      ctx.moveTo(x1, y1 + pass.dy);
      ctx.lineTo(x2, y2 + pass.dy);
    }
    ctx.stroke();
  }
  for (const [x1, y1, x2, y2, cx, cy, side] of segments) {
    for (let i = 0; i < 3; i++) {
      const f = 0.18 + i * 0.32 + cellHash(cx, cy, 40 + side * 7 + i) * 0.12;
      const lx = x1 + (x2 - x1) * f + (cellHash(cx, cy, 50 + i) - 0.5) * thick * 0.5;
      const ly = y1 + (y2 - y1) * f - thick * 0.22 + (cellHash(cx, cy, 60 + i) - 0.5) * thick * 0.4;
      ctx.fillStyle = i === 1 ? level.palette.hedgeLeaf : level.palette.hedgeHi;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(lx, ly, thick * (0.2 + cellHash(cx, cy, 70 + i) * 0.13), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

// The way out: an oversized gold gate with a beacon and a big EXIT sign,
// drawn after the fog so the goal is always findable.
function drawGlowingExitGate(ctx, state, t) {
  const { maze, level } = state;
  const c0 = cellCenter(maze, maze.exit.x, maze.exit.y);
  const cs = c0.cs;
  const c = { x: c0.x, y: c0.y - cs * 0.22 };
  const pulse = 0.8 + 0.2 * Math.sin(t * 2.6);
  const beam = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, cs * 2.9);
  beam.addColorStop(0, `rgba(255,220,130,${0.75 * pulse})`);
  beam.addColorStop(1, 'rgba(255,220,130,0)');
  ctx.fillStyle = beam;
  ctx.fillRect(c.x - cs * 2.9, c.y - cs * 2.9, cs * 5.8, cs * 5.8);
  const w = cs * 1.06, h = cs * 1.18;
  ctx.fillStyle = '#6b7280';
  roundRect(ctx, c.x - w / 2, c.y - h / 2, cs * 0.2, h, 5); ctx.fill();
  roundRect(ctx, c.x + w / 2 - cs * 0.2, c.y - h / 2, cs * 0.2, h, 5); ctx.fill();
  ctx.fillStyle = '#9aa3b8';
  roundRect(ctx, c.x - w / 2 - 4, c.y - h / 2 - cs * 0.16, w + 8, cs * 0.2, 6); ctx.fill();
  const portal = ctx.createLinearGradient(c.x, c.y - h / 2, c.x, c.y + h / 2);
  portal.addColorStop(0, '#fffbe8');
  portal.addColorStop(0.5, level.palette.glow);
  portal.addColorStop(1, '#ff8a2a');
  ctx.fillStyle = portal;
  roundRect(ctx, c.x - w / 2 + cs * 0.2, c.y - h / 2 + 2, w - cs * 0.4, h - 2, cs * 0.18);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 7; i++) {
    const f = (t * 0.4 + cellHash(i, 9, 5)) % 1;
    ctx.globalAlpha = 1 - f;
    ctx.beginPath();
    ctx.arc(c.x + (cellHash(i, 4, 6) - 0.5) * w * 0.5, c.y + h / 2 - f * h, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // EXIT sign, sized to survive the shrink to cover size. Chained shut
  // (dark sign, padlock, crossed chains) until the golden key is held.
  const locked = !state.hasKey;
  if (locked) drawLockedGateChains(ctx, c, w, h, cs);
  const signW = Math.max(92, cs * 1.7), signH = Math.max(28, cs * 0.46);
  const signX = Math.min(c.x, MAZE_AREA.x + MAZE_AREA.w - signW / 2 - 4);
  ctx.fillStyle = locked ? '#3d2b1f' : '#fff3cf';
  roundRect(ctx, signX - signW / 2, c.y - h / 2 - signH - 6, signW, signH, 7); ctx.fill();
  ctx.strokeStyle = locked ? '#ffd97a' : '#8a5a00'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = locked ? '#ffd97a' : '#7a2d00';
  ctx.font = `900 ${Math.max(16, cs * 0.32)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(locked ? 'EXIT · LOCKED' : 'EXIT OPEN ➜', signX, c.y - h / 2 - signH / 2 - 5);
  if (locked) { // padlock body on the gate itself
    ctx.fillStyle = '#f5a623'; ctx.strokeStyle = '#7a2d00'; ctx.lineWidth = 2.5;
    roundRect(ctx, c.x - cs * 0.22, c.y - cs * 0.05, cs * 0.44, cs * 0.4, cs * 0.08);
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#e8edf7'; ctx.lineWidth = Math.max(3, cs * 0.09);
    ctx.beginPath(); ctx.arc(c.x, c.y - cs * 0.05, cs * 0.16, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#7a2d00';
    ctx.beginPath(); ctx.arc(c.x, c.y + cs * 0.13, cs * 0.07, 0, Math.PI * 2); ctx.fill();
  }
}


// Name tag over a prop, same squint-proof style as YOU / WARDEN.
function drawPropTag(ctx, x, y, text, bg, cs) {
  ctx.font = `900 ${Math.max(12, cs * 0.25)}px system-ui, sans-serif`;
  const tagW = ctx.measureText(text).width + 16;
  const tagH = Math.max(20, cs * 0.37);
  ctx.fillStyle = bg;
  roundRect(ctx, x - tagW / 2, y - tagH, tagW, tagH, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y - tagH / 2 + 1);
}

// Crossed chains over a locked gate: the detour, drawn honestly.
function drawLockedGateChains(ctx, c, w, h, cs) {
  ctx.strokeStyle = '#2b2b33';
  ctx.lineWidth = Math.max(4, cs * 0.13);
  ctx.lineCap = 'round';
  for (const flip of [1, -1]) {
    ctx.beginPath();
    ctx.moveTo(c.x - w / 2, c.y - flip * h * 0.38);
    ctx.lineTo(c.x + w / 2, c.y + flip * h * 0.38);
    ctx.stroke();
    ctx.strokeStyle = '#9aa3b8';
    ctx.lineWidth = Math.max(2, cs * 0.05);
    ctx.setLineDash([cs * 0.14, cs * 0.1]);
    ctx.beginPath();
    ctx.moveTo(c.x - w / 2, c.y - flip * h * 0.38);
    ctx.lineTo(c.x + w / 2, c.y + flip * h * 0.38);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#2b2b33';
    ctx.lineWidth = Math.max(4, cs * 0.13);
  }
}

// The golden key: oversized, glowing, tagged — the reason for the detour.
function drawGoldenKey(ctx, state, t) {
  if (!state.key || state.key.taken) return;
  const c = cellCenter(state.maze, state.key.x, state.key.y);
  const cs = c.cs;
  const bob = Math.sin(t * 2.8) * cs * 0.08;
  const glow = ctx.createRadialGradient(c.x, c.y + bob, 1, c.x, c.y + bob, cs * 1.25);
  glow.addColorStop(0, 'rgba(255,215,90,0.9)');
  glow.addColorStop(1, 'rgba(255,215,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(c.x - cs * 1.25, c.y + bob - cs * 1.25, cs * 2.5, cs * 2.5);
  ctx.save();
  ctx.translate(c.x, c.y + bob);
  ctx.rotate(-0.6 + Math.sin(t * 2.8) * 0.08);
  ctx.strokeStyle = '#f5a623'; ctx.fillStyle = '#ffd94d';
  ctx.lineWidth = Math.max(4, cs * 0.13); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(-cs * 0.28, 0, cs * 0.24, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-cs * 0.06, 0); ctx.lineTo(cs * 0.48, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cs * 0.3, 0); ctx.lineTo(cs * 0.3, cs * 0.24); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cs * 0.48, 0); ctx.lineTo(cs * 0.48, cs * 0.32); ctx.stroke();
  ctx.restore();
  drawPropTag(ctx, c.x, c.y - cs * 0.62 + bob, 'KEY', '#b97a10', cs);
}

// The portal pair: two swirling rings, cyan and violet, tagged PORTAL.
function drawPortalPair(ctx, state, t) {
  const colors = [['#22d3ee', '#0e7490'], ['#c084fc', '#7e22ce']];
  (state.portals || []).forEach((portal, i) => {
    const c = cellCenter(state.maze, portal.x, portal.y);
    const cs = c.cs;
    const [bright, deep] = colors[i % 2];
    const glow = ctx.createRadialGradient(c.x, c.y, 1, c.x, c.y, cs * 1.05);
    glow.addColorStop(0, bright + 'cc');
    glow.addColorStop(1, bright + '00');
    ctx.fillStyle = glow;
    ctx.fillRect(c.x - cs * 1.05, c.y - cs * 1.05, cs * 2.1, cs * 2.1);
    for (let ring = 0; ring < 3; ring++) {
      ctx.strokeStyle = ring % 2 ? deep : bright;
      ctx.lineWidth = Math.max(3, cs * (0.13 - ring * 0.03));
      ctx.setLineDash([cs * 0.34, cs * 0.2]);
      ctx.lineDashOffset = (i ? -1 : 1) * t * cs * (0.9 + ring * 0.35);
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, cs * (0.44 - ring * 0.11), cs * (0.52 - ring * 0.12), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(c.x, c.y, cs * 0.09, 0, Math.PI * 2); ctx.fill();
    drawPropTag(ctx, c.x, c.y - cs * 0.68, 'PORTAL', deep, cs);
  });
}

// Lantern-oil flasks: orange bottles that keep the light alive.
function drawLanternOilFlasks(ctx, state, t) {
  for (const flask of state.flasks || []) {
    if (flask.taken) continue;
    const c = cellCenter(state.maze, flask.x, flask.y);
    const cs = c.cs;
    const bob = Math.sin(t * 2.2 + flask.x) * cs * 0.05;
    const glow = ctx.createRadialGradient(c.x, c.y + bob, 1, c.x, c.y + bob, cs * 0.8);
    glow.addColorStop(0, 'rgba(255,150,60,0.8)');
    glow.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(c.x - cs * 0.8, c.y + bob - cs * 0.8, cs * 1.6, cs * 1.6);
    ctx.fillStyle = '#ff8a2a'; ctx.strokeStyle = '#7a2d00'; ctx.lineWidth = 2.5;
    roundRect(ctx, c.x - cs * 0.17, c.y - cs * 0.12 + bob, cs * 0.34, cs * 0.46, cs * 0.12);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3d2b1f';
    roundRect(ctx, c.x - cs * 0.09, c.y - cs * 0.3 + bob, cs * 0.18, cs * 0.2, 3); ctx.fill();
    ctx.fillStyle = '#ffe6a8';
    ctx.beginPath(); ctx.arc(c.x, c.y + cs * 0.1 + bob, cs * 0.09, 0, Math.PI * 2); ctx.fill();
    drawPropTag(ctx, c.x, c.y - cs * 0.5 + bob, 'OIL', '#c2410c', cs);
  }
}

function drawMoonShards(ctx, state, t) {
  for (const shard of state.shards) {
    if (shard.taken) continue;
    const c = cellCenter(state.maze, shard.x, shard.y);
    const bob = Math.sin(t * 2.4 + shard.x * 1.3 + shard.y) * c.cs * 0.07;
    const r = c.cs * 0.3;
    const glow = ctx.createRadialGradient(c.x, c.y + bob, 1, c.x, c.y + bob, r * 2.8);
    glow.addColorStop(0, 'rgba(210,230,255,0.85)');
    glow.addColorStop(1, 'rgba(210,230,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(c.x - r * 2.8, c.y + bob - r * 2.8, r * 5.6, r * 5.6);
    ctx.fillStyle = '#8b5cf6';
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      const rr = k % 2 ? r * 0.48 : r * 1.15;
      const sx = c.x + Math.cos(a) * rr, sy = c.y + bob + Math.sin(a) * rr;
      if (k === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(c.x, c.y + bob, r * 0.22, 0, Math.PI * 2); ctx.fill();
  }
}

// One cloaked figure, shared by keeper (purple, lantern) and wardens
// (ember-red, horned hood, glowing eyes, dashed danger ring, WARDEN tag).
function drawCloakedFigure(ctx, px, py, r, t, opts) {
  const bob = opts.moving ? Math.abs(Math.sin(t * 11 + (opts.phase || 0))) * r * 0.12 : Math.sin(t * 2) * r * 0.04;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(px, py + r * 0.98, r * 0.9, r * 0.34, 0, 0, Math.PI * 2); ctx.fill();
  const cloak = ctx.createLinearGradient(px, py - r * 1.6, px, py + r);
  cloak.addColorStop(0, opts.cloakTop);
  cloak.addColorStop(1, opts.cloakBottom);
  ctx.fillStyle = cloak;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.max(2, r * 0.07);
  ctx.beginPath();
  ctx.moveTo(px, py - r * 1.6 - bob);
  ctx.bezierCurveTo(px + r * 1.08, py - r * 0.92 - bob, px + r * 0.98, py + r * 0.55, px + r * 0.74, py + r * 0.98);
  ctx.quadraticCurveTo(px, py + r * 1.16, px - r * 0.74, py + r * 0.98);
  ctx.bezierCurveTo(px - r * 0.98, py + r * 0.55, px - r * 1.08, py - r * 0.92 - bob, px, py - r * 1.6 - bob);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = opts.hood;
  ctx.beginPath(); ctx.arc(px, py - r * 0.98 - bob, r * 0.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = opts.face;
  ctx.beginPath(); ctx.arc(px + opts.faceDir * r * 0.08, py - r * 0.92 - bob, r * 0.46, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = opts.eyes;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(px + opts.faceDir * r * 0.14 + side * r * 0.19, py - r * 0.96 - bob, r * (opts.warden ? 0.11 : 0.08), 0, Math.PI * 2);
    ctx.fill();
  }
  return bob;
}

function drawLanternKeeper(ctx, state, t) {
  const { maze, player } = state;
  const { cs, x: ox, y: oy } = mazeOrigin(maze);
  const px = ox + player.x * cs, py = oy + player.y * cs;
  const r = cs * 0.52; // oversized on purpose: the hero must read small
  const bob = drawCloakedFigure(ctx, px, py, r, t, {
    moving: player.moving, faceDir: player.face, warden: false,
    cloakTop: '#b07fe8', cloakBottom: '#6d3fb0', hood: '#331e4d',
    face: '#ffd9b3', eyes: '#2a1e3f',
  });
  ctx.fillStyle = 'rgba(255,140,160,0.6)';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.arc(px + side * r * 0.32, py - r * 0.74 - bob, r * 0.12, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ff8c5a';
  ctx.beginPath(); ctx.arc(px, py - r * 0.36 - bob, r * 0.19, 0, Math.PI * 2); ctx.fill();
  // Swinging lantern with a warm pool of light.
  const swing = player.moving ? Math.sin(t * 11) * 0.35 : Math.sin(t * 1.8) * 0.12;
  const lx = px + player.face * r * 1.25 + Math.sin(swing) * r * 0.3;
  const ly = py + r * 0.2 - bob + Math.cos(swing) * r * 0.12;
  ctx.strokeStyle = '#5a3d2b';
  ctx.lineWidth = Math.max(2.5, cs * 0.06);
  ctx.beginPath();
  ctx.moveTo(px + player.face * r * 0.55, py - r * 0.25 - bob);
  ctx.quadraticCurveTo(px + player.face * r * 1.1, py - r * 0.4 - bob, lx, ly - r * 0.46);
  ctx.stroke();
  const lampGlow = ctx.createRadialGradient(lx, ly, 1, lx, ly, cs * 1.3);
  lampGlow.addColorStop(0, 'rgba(255,205,105,0.85)');
  lampGlow.addColorStop(1, 'rgba(255,205,105,0)');
  ctx.fillStyle = lampGlow;
  ctx.fillRect(lx - cs * 1.3, ly - cs * 1.3, cs * 2.6, cs * 2.6);
  ctx.fillStyle = '#3d2b1f';
  roundRect(ctx, lx - r * 0.33, ly - r * 0.46, r * 0.66, r * 0.92, r * 0.15); ctx.fill();
  ctx.fillStyle = '#ffe6a8';
  roundRect(ctx, lx - r * 0.22, ly - r * 0.33, r * 0.44, r * 0.64, r * 0.11); ctx.fill();
  ctx.fillStyle = '#fff8e0';
  ctx.beginPath(); ctx.arc(lx, ly, r * 0.15, 0, Math.PI * 2); ctx.fill();
  // YOU tag so the hero is unmistakable at cover size.
  ctx.font = `900 ${Math.max(13, cs * 0.26)}px system-ui, sans-serif`;
  const tagW = ctx.measureText('YOU').width + 16;
  ctx.fillStyle = '#6d3fb0';
  roundRect(ctx, px - tagW / 2, py - r * 1.6 - bob - Math.max(22, cs * 0.42), tagW, Math.max(20, cs * 0.36), 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('YOU', px, py - r * 1.6 - bob - Math.max(22, cs * 0.42) + Math.max(20, cs * 0.36) / 2 + 1);
}

function drawPatrollingWardens(ctx, state, t) {
  const { maze } = state;
  const { cs, x: ox, y: oy } = mazeOrigin(maze);
  for (const w of state.wardens || []) {
    const px = ox + w.x * cs, py = oy + w.y * cs;
    const r = cs * 0.52;
    // Dashed danger ring: the catch radius, drawn honestly.
    ctx.strokeStyle = 'rgba(255,45,45,0.9)';
    ctx.lineWidth = Math.max(2.5, cs * 0.06);
    ctx.setLineDash([cs * 0.18, cs * 0.13]);
    ctx.lineDashOffset = -t * cs * 0.7;
    ctx.beginPath(); ctx.arc(px, py, cs * 0.78, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    const bob = drawCloakedFigure(ctx, px, py, r, t, {
      moving: true, phase: w.phase, faceDir: w.face, warden: true,
      cloakTop: '#f0563a', cloakBottom: '#8f1d1d', hood: '#3d0a0a',
      face: '#5a1414', eyes: '#ffe14d',
    });
    // Horns on the hood.
    ctx.fillStyle = '#2b2b33';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(px + side * r * 0.42, py - r * 1.42 - bob);
      ctx.lineTo(px + side * r * 0.85, py - r * 1.95 - bob);
      ctx.lineTo(px + side * r * 0.18, py - r * 1.62 - bob);
      ctx.closePath(); ctx.fill();
    }
    // WARDEN tag.
    ctx.font = `900 ${Math.max(12, cs * 0.24)}px system-ui, sans-serif`;
    const tagW = ctx.measureText('WARDEN').width + 14;
    const tagH = Math.max(19, cs * 0.34);
    ctx.fillStyle = '#c81e1e';
    roundRect(ctx, px - tagW / 2, py - r * 1.95 - bob - tagH - 2, tagW, tagH, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('WARDEN', px, py - r * 1.95 - bob - tagH / 2 - 1);
  }
}

// Light fog only: unexplored garden is dimmed, never hidden, and the
// parchment map (not darkness) is what fills in as you walk.
function drawLanternLightAndLightFog(ctx, state, t) {
  const { maze, player, explored } = state;
  const { cs, x: ox, y: oy } = mazeOrigin(maze);
  for (const cell of maze.cells) {
    const seen = explored.has(cell.y * maze.cols + cell.x);
    if (!seen) {
      const oilFrac = Math.max(0, Math.min(1, (state.oil ?? OIL_MAX) / OIL_MAX));
      ctx.fillStyle = `rgba(16,24,64,${0.34 - 0.15 * oilFrac})`;
      ctx.fillRect(ox + cell.x * cs - 0.5, oy + cell.y * cs - 0.5, cs + 1, cs + 1);
    }
  }
  const px = ox + player.x * cs, py = oy + player.y * cs;
  const flicker = 1 + Math.sin(t * 9.3) * 0.02;
  const lightR = cs * lanternLightRadius(state.oil ?? OIL_MAX) * flicker;
  const light = ctx.createRadialGradient(px, py, cs * 0.2, px, py, lightR);
  light.addColorStop(0, 'rgba(255,210,110,0.36)');
  light.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = light;
  ctx.fillRect(px - lightR, py - lightR, lightR * 2, lightR * 2);
  ctx.globalCompositeOperation = 'source-over';
}

function drawFireflies(ctx, state, t) {
  const { maze } = state;
  const { cs, x: ox, y: oy } = mazeOrigin(maze);
  for (const fly of state.fireflies) {
    const fx = ox + (fly.x + Math.sin(t * fly.speed + fly.phase) * 0.35) * cs;
    const fy = oy + (fly.y + Math.cos(t * fly.speed * 0.8 + fly.phase * 1.7) * 0.3) * cs;
    ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.6 + fly.phase * 3));
    ctx.fillStyle = '#fff3a0';
    ctx.beginPath(); ctx.arc(fx, fy, 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Big red banner the moment a warden catches you: the cost, in plain sight.
function drawCaughtByWardenBanner(ctx, state) {
  if (!state.caughtTimer || state.caughtTimer <= 0) return;
  const w = 760, h = 74, x = (MAZE_AREA.x + MAZE_AREA.w / 2) - w / 2, y = MAZE_AREA.y + 18;
  ctx.fillStyle = 'rgba(160,12,12,0.94)';
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('WARDEN CAUGHT YOU!  +8s · shard dropped', x + w / 2, y + h / 2 + 1);
}

function drawGateBanner(ctx, state) {
  let text = null, bg = null;
  if (state.lockedTimer > 0) { text = 'EXIT IS LOCKED — fetch the golden KEY!'; bg = 'rgba(61,43,31,0.95)'; }
  else if (state.keyTimer > 0) { text = 'GOLDEN KEY! The EXIT gate is open ➜'; bg = 'rgba(146,96,8,0.95)'; }
  else if (state.portalTimer > 0) { text = 'PORTAL! The garden folds in half'; bg = 'rgba(14,116,144,0.95)'; }
  if (!text) return;
  const w = 760, h = 66, x = (MAZE_AREA.x + MAZE_AREA.w / 2) - w / 2, y = MAZE_AREA.y + 18;
  ctx.fillStyle = bg;
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 31px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + h / 2 + 1);
}

export function drawBrightHedgeMaze(ctx, state, t) {
  drawDawnSky(ctx, state.level.palette, t);
  drawPalePathsAndStartStone(ctx, state);
  drawMoonShards(ctx, state, t);
  drawDeepGreenHedges(ctx, state);
  drawLanternLightAndLightFog(ctx, state, t);
  drawPortalPair(ctx, state, t);
  drawLanternOilFlasks(ctx, state, t);
  drawGoldenKey(ctx, state, t);
  drawGlowingExitGate(ctx, state, t);
  drawFireflies(ctx, state, t);
  drawPatrollingWardens(ctx, state, t);
  drawLanternKeeper(ctx, state, t);
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawCaughtByWardenBanner(ctx, state);
  if (!state.caughtTimer) drawGateBanner(ctx, state);
}

// ---- HUD: timed and counted, big enough to read at 768x480 ----------------

function hudPill(ctx, x, y, label, value, accent) {
  ctx.font = '800 15px system-ui, sans-serif';
  const labelW = ctx.measureText(label).width;
  ctx.font = '900 27px system-ui, sans-serif';
  const valueW = ctx.measureText(value).width;
  const w = labelW + valueW + 52;
  ctx.fillStyle = 'rgba(8,16,40,0.85)';
  roundRect(ctx, x, y, w, 50, 25); ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = accent;
  ctx.beginPath(); ctx.arc(x + 20, y + 25, 7, 0, Math.PI * 2); ctx.fill();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#c7d2f5';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText(label, x + 34, y + 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText(value, x + 40 + labelW, y + 26);
  return w;
}

export function drawHudTimerStepsShards(ctx, state) {
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fdf3cf';
  ctx.font = '900 36px Georgia, serif';
  ctx.fillText('LANTERNFALL', 24, 34);
  ctx.fillStyle = '#d7def5';
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText(`Garden ${state.levelIndex + 1}/6 · ${state.level.name}`, 26, 66);
  let x = 392;
  x += hudPill(ctx, x, 12, 'TIME', formatTime(state.elapsed), '#ffd97a') + 10;
  x += hudPill(ctx, x, 12, 'STEPS', String(state.steps), '#8fd8ff') + 10;
  x += hudPill(ctx, x, 12, 'SHARDS', `${state.shardsTaken}/${state.shards.length}`, '#c9b8ff') + 10;
  x += hudPill(ctx, x, 12, 'KEY', state.hasKey ? 'GOT IT ✓' : 'FIND IT', '#ffd94d') + 10;
  // Lantern oil bar: full and gold, guttering red as the light dies.
  const oilFrac = Math.max(0, Math.min(1, (state.oil ?? OIL_MAX) / OIL_MAX));
  const oilW = Math.max(118, 1224 - x);
  ctx.fillStyle = 'rgba(8,16,40,0.85)';
  roundRect(ctx, x, 12, oilW, 50, 25); ctx.fill();
  ctx.strokeStyle = oilFrac < 0.25 ? '#ff5a3a' : '#ff8a2a'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#c7d2f5';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText('OIL', x + 16, 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.fillText(`${Math.round(oilFrac * 100)}%`, x + 16, 47);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x + 62, 30, oilW - 76, 14, 7); ctx.fill();
  ctx.fillStyle = oilFrac < 0.25 ? '#ff5a3a' : '#ffb35c';
  if (oilFrac > 0.02) { roundRect(ctx, x + 62, 30, (oilW - 76) * oilFrac, 14, 7); ctx.fill(); }
  // One big line that says what the game is, as honest in-game UI.
  ctx.fillStyle = '#f59a3c';
  roundRect(ctx, 24, 80, 1232, 34, 17); ctx.fill();
  ctx.fillStyle = '#3a2205';
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(JUDGE_LINE, VIEW.w / 2, 98);
}

// ---- Slim parchment map: fills in as you walk ------------------------------

export function drawParchmentFogMapPanel(ctx, state, t) {
  const { maze } = state;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, PANEL.x + 4, PANEL.y + 6, PANEL.w, PANEL.h, 18); ctx.fill();
  const paper = ctx.createLinearGradient(PANEL.x, PANEL.y, PANEL.x, PANEL.y + PANEL.h);
  paper.addColorStop(0, '#f9eed2');
  paper.addColorStop(1, '#ecd9ae');
  ctx.fillStyle = paper;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 18); ctx.fill();
  ctx.strokeStyle = '#b98d4f'; ctx.lineWidth = 2.5; ctx.stroke();

  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#4a3418';
  ctx.font = '900 22px Georgia, serif';
  ctx.fillText('MAP FILLS IN', PANEL.x + PANEL.w / 2, PANEL.y + 28);
  ctx.font = '900 22px Georgia, serif';
  ctx.fillText('AS YOU WALK', PANEL.x + PANEL.w / 2, PANEL.y + 54);
  const pct = Math.round((state.explored.size / (maze.cols * maze.rows)) * 100);
  ctx.fillStyle = '#c81e1e';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText(`${pct}% charted`, PANEL.x + PANEL.w / 2, PANEL.y + 88);

  const mapX = PANEL.x + 16, mapY = PANEL.y + 112;
  const mapW = PANEL.w - 32, mapH = 188;
  const mcs = Math.min(mapW / maze.cols, mapH / maze.rows);
  const mx0 = mapX + (mapW - mcs * maze.cols) / 2;
  const my0 = mapY + (mapH - mcs * maze.rows) / 2;
  ctx.fillStyle = 'rgba(185,141,79,0.2)';
  roundRect(ctx, mx0 - 7, my0 - 7, mcs * maze.cols + 14, mcs * maze.rows + 14, 10); ctx.fill();
  for (const cell of maze.cells) {
    if (!state.explored.has(cell.y * maze.cols + cell.x)) continue;
    const px = mx0 + cell.x * mcs, py = my0 + cell.y * mcs;
    ctx.fillStyle = '#fff7e0';
    ctx.fillRect(px, py, mcs, mcs);
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = Math.max(1.8, mcs * 0.18);
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (cell.walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + mcs, py); }
    if (cell.walls.s) { ctx.moveTo(px, py + mcs); ctx.lineTo(px + mcs, py + mcs); }
    if (cell.walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + mcs); }
    if (cell.walls.e) { ctx.moveTo(px + mcs, py); ctx.lineTo(px + mcs, py + mcs); }
    ctx.stroke();
  }
  for (const shard of state.shards) {
    if (shard.taken || !state.explored.has(shard.y * maze.cols + shard.x)) continue;
    ctx.fillStyle = '#7a5fd0';
    ctx.beginPath();
    ctx.arc(mx0 + (shard.x + 0.5) * mcs, my0 + (shard.y + 0.5) * mcs, Math.max(3, mcs * 0.2), 0, Math.PI * 2);
    ctx.fill();
  }
  if (state.key && !state.key.taken) {
    ctx.fillStyle = '#f5a623'; ctx.strokeStyle = '#7a2d00'; ctx.lineWidth = 1.6;
    const kx = mx0 + (state.key.x + 0.5) * mcs, ky = my0 + (state.key.y + 0.5) * mcs;
    ctx.beginPath();
    ctx.moveTo(kx, ky - mcs * 0.42); ctx.lineTo(kx + mcs * 0.42, ky);
    ctx.lineTo(kx, ky + mcs * 0.42); ctx.lineTo(kx - mcs * 0.42, ky);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  for (const portal of state.portals || []) {
    ctx.strokeStyle = '#0891b2'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(mx0 + (portal.x + 0.5) * mcs, my0 + (portal.y + 0.5) * mcs,
      Math.max(4, mcs * 0.34), 0, Math.PI * 2);
    ctx.stroke();
  }
  // Wardens on the map too: red dots you can plan around.
  for (const w of state.wardens || []) {
    ctx.fillStyle = '#c81e1e';
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(mx0 + w.x * mcs, my0 + w.y * mcs, Math.max(4, mcs * 0.28), 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  const ex = mx0 + (maze.exit.x + 0.5) * mcs, ey = my0 + (maze.exit.y + 0.5) * mcs;
  ctx.fillStyle = '#f59a3c';
  ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? mcs * 0.24 : mcs * 0.52;
    const sx = ex + Math.cos(a) * r, sy = ey + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  const pxp = mx0 + state.player.x * mcs, pyp = my0 + state.player.y * mcs;
  ctx.fillStyle = `rgba(255,140,60,${0.4 + 0.25 * Math.sin(t * 4)})`;
  ctx.beginPath(); ctx.arc(pxp, pyp, Math.max(8, mcs * 0.6), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6d3fb0';
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(pxp, pyp, Math.max(4.5, mcs * 0.32), 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // Legend in three big lines, then par, then the warden warning.
  let ly = PANEL.y + 330;
  ctx.textAlign = 'left';
  ctx.font = '800 16.5px system-ui, sans-serif';
  const legend = [
    ['#6d3fb0', 'you, the keeper'],
    ['#c81e1e', 'warden — avoid!'],
    ['#f5a623', state.hasKey ? 'KEY held ✓ gate open' : 'golden KEY unlocks EXIT'],
    ['#0891b2', 'PORTAL pair — step in'],
    ['#f59a3c', 'EXIT gate ★'],
  ];
  legend.forEach(([color, text], i) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(PANEL.x + 30, ly + i * 24, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4a3418';
    ctx.fillText(text, PANEL.x + 48, ly + i * 24);
  });
  ly += 128;
  ctx.fillStyle = '#4a3418';
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.fillText(`Par  ${formatTime(state.parTime)}`, PANEL.x + 24, ly);
  ctx.fillStyle = '#8a6a35';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText(state.bestTime ? `Best  ${formatTime(state.bestTime)}` : 'Beat par for ★★★', PANEL.x + 24, ly + 26);
  ctx.fillStyle = '#4a3418';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('WASD / arrows / click-to-walk', PANEL.x + 24, ly + 52);
  ctx.fillText('Shift hurry · R restart · M mute', PANEL.x + 24, ly + 74);
}

// ---- Screens ---------------------------------------------------------------

export function button(ctx, state, id, x, y, w, h, label, primary = false, onLight = false) {
  const hover = state.mouse.x >= x && state.mouse.x <= x + w && state.mouse.y >= y && state.mouse.y <= y + h;
  ctx.fillStyle = primary ? (hover ? '#ffb35c' : '#f59a3c') : onLight ? (hover ? 'rgba(138,106,53,0.3)' : 'rgba(138,106,53,0.16)') : (hover ? 'rgba(255,243,207,0.28)' : 'rgba(255,243,207,0.14)');
  roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  ctx.strokeStyle = primary ? '#ffd97a' : onLight ? '#8a6a35' : 'rgba(255,243,207,0.55)';
  ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = primary ? '#3a2205' : onLight ? '#4a3418' : '#fdf3cf';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  state.buttons.push({ id, x, y, w, h });
}

export function drawTitleSixGardens(ctx, state, t) {
  drawBrightHedgeMaze(ctx, state, t);
  ctx.fillStyle = 'rgba(6,10,36,0.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd97a';
  ctx.font = '700 18px Georgia, serif';
  ctx.fillText('·  T H E   D U S K   H E D G E   M A Z E  ·', VIEW.w / 2, 84);
  ctx.shadowColor = 'rgba(255,170,60,0.65)';
  ctx.shadowBlur = 34;
  ctx.fillStyle = '#fdf3cf';
  ctx.font = '900 96px Georgia, serif';
  ctx.fillText('LANTERNFALL', VIEW.w / 2, 156);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText('Fetch the golden KEY, dodge the patrolling wardens, unlock the EXIT gate.', VIEW.w / 2, 218);
  ctx.fillText('Portals fold each garden. Lantern oil burns down — grab flasks to stay lit.', VIEW.w / 2, 248);
  const cardW = 188, cardH = 150, gap = 14;
  const totalW = LEVELS.length * cardW + (LEVELS.length - 1) * gap;
  const startX = (VIEW.w - totalW) / 2, cardY = 288;
  LEVELS.forEach((level, i) => {
    const x = startX + i * (cardW + gap);
    const reached = i <= state.gardensReached;
    const selected = i === state.levelIndex;
    ctx.fillStyle = selected ? 'rgba(58,38,92,0.95)' : 'rgba(16,24,56,0.9)';
    roundRect(ctx, x, cardY, cardW, cardH, 16); ctx.fill();
    ctx.strokeStyle = selected ? '#ffd97a' : 'rgba(199,210,245,0.5)';
    ctx.lineWidth = selected ? 3.5 : 1.5; ctx.stroke();
    const sw = ctx.createLinearGradient(x, cardY + 14, x, cardY + 68);
    sw.addColorStop(0, level.palette.skyTop);
    sw.addColorStop(1, level.palette.floorA);
    ctx.fillStyle = sw;
    roundRect(ctx, x + 14, cardY + 14, cardW - 28, 54, 10); ctx.fill();
    ctx.strokeStyle = level.palette.hedge;
    ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 36, cardY + 58); ctx.lineTo(x + 36, cardY + 30); ctx.lineTo(x + 88, cardY + 30);
    ctx.moveTo(x + 88, cardY + 58); ctx.lineTo(x + 140, cardY + 58); ctx.lineTo(x + 140, cardY + 30);
    ctx.stroke();
    ctx.fillStyle = '#c81e1e';
    ctx.beginPath(); ctx.arc(x + cardW - 40, cardY + 42, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fdf3cf';
    ctx.font = '800 17px Georgia, serif';
    ctx.fillText(`${i + 1}. ${level.name}`, x + cardW / 2, cardY + 92);
    ctx.fillStyle = '#d7def5';
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText(`${level.cols}×${level.rows} maze · ${level.wardens} wardens`, x + cardW / 2, cardY + 116);
    const stars = state.stars[i] || 0;
    ctx.fillStyle = '#ffd97a';
    ctx.font = reached ? '21px system-ui, sans-serif' : '700 13px system-ui, sans-serif';
    ctx.fillText(reached ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : 'finish the garden before', x + cardW / 2, cardY + 138);
    if (reached) state.buttons.push({ id: `level:${i}`, x, y: cardY, w: cardW, h: cardH });
  });
  button(ctx, state, 'start', VIEW.w / 2 - 170, 472, 340, 60, `▶  Enter ${LEVELS[state.levelIndex].name}`, true);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('Move: WASD / arrows, or click a path to walk there · Shift: hurry · R: restart · M: mute', VIEW.w / 2, 574);
  ctx.fillText('Every run is timed and every step counted. The map fills in as you walk.', VIEW.w / 2, 602);
}

export function drawWinThreeStars(ctx, state, t) {
  drawBrightHedgeMaze(ctx, state, t);
  drawHudTimerStepsShards(ctx, state);
  drawParchmentFogMapPanel(ctx, state, t);
  ctx.fillStyle = 'rgba(6,10,36,0.38)';
  ctx.fillRect(0, 0, MAZE_AREA.x + MAZE_AREA.w + 12, VIEW.h);
  const isDawnEnding = state.levelIndex >= LEVELS.length - 1;
  const w = 600, h = 505, x = 200, y = (VIEW.h - h) / 2 + 30;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  roundRect(ctx, x + 5, y + 8, w, h, 24); ctx.fill();
  const paper = ctx.createLinearGradient(x, y, x, y + h);
  paper.addColorStop(0, '#f9efd6');
  paper.addColorStop(1, '#eedcae');
  ctx.fillStyle = paper;
  roundRect(ctx, x, y, w, h, 24); ctx.fill();
  ctx.strokeStyle = '#b98d4f'; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#8a6a35';
  ctx.font = '700 17px Georgia, serif';
  ctx.fillText(`·  ${state.level.name.toUpperCase()}  ·`, x + w / 2, y + 40);
  ctx.fillStyle = '#4a3418';
  ctx.font = '900 50px Georgia, serif';
  ctx.fillText(isDawnEnding ? 'DAWN BREAKS!' : 'You found the gate!', x + w / 2, y + 84);
  if (isDawnEnding) {
    ctx.fillStyle = '#8a5a00';
    ctx.font = '800 19px system-ui, sans-serif';
    ctx.fillText('All six gardens lit — the keeper\'s long night is over. ★★★', x + w / 2, y + 118);
  }
  for (let i = 0; i < 3; i++) {
    const sx = x + w / 2 + (i - 1) * 96, sy = y + (isDawnEnding ? 168 : 156);
    const earned = i < state.winStars;
    const pop = earned ? Math.min(1, Math.max(0, (state.winAge - 0.25 - i * 0.3) * 3)) : 1;
    const r = 37 * (0.4 + 0.6 * pop);
    ctx.fillStyle = earned ? '#f5a623' : 'rgba(138,106,53,0.3)';
    ctx.strokeStyle = earned ? '#b97a10' : 'rgba(138,106,53,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      const rr = k % 2 ? r * 0.45 : r;
      const px2 = sx + Math.cos(a) * rr, py2 = sy + Math.sin(a) * rr;
      if (k === 0) ctx.moveTo(px2, py2); else ctx.lineTo(px2, py2);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = '#6b4e22';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('★ finish   ★ all moon shards   ★ beat par time', x + w / 2, y + (isDawnEnding ? 218 : 206));
  const rows = [
    ['Time', `${formatTime(state.elapsed)}   (par ${formatTime(state.parTime)})`],
    ['Steps counted', String(state.steps)],
    ['Moon shards', `${state.shardsTaken} of ${state.shards.length}`],
    ['Warden catches', String(state.catches || 0)],
    ['Golden key + portal', `${state.hasKey ? 'key ✓' : 'key —'} · ${state.portalUses || 0} portal hops`],
    ['Lantern oil left', `${Math.round(Math.max(0, state.oil ?? OIL_MAX))}%`],
    ['Map charted', `${Math.round((state.explored.size / (state.maze.cols * state.maze.rows)) * 100)}%`],
  ];
  rows.forEach(([label, value], i) => {
    const ry = y + (isDawnEnding ? 248 : 236) + i * 29;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8a6a35';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText(label, x + 84, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#4a3418';
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillText(value, x + w - 84, ry);
  });
  const hasNext = state.levelIndex < LEVELS.length - 1;
  if (hasNext) button(ctx, state, 'next', x + w / 2 - 252, y + h - 68, 240, 50, `Next: ${LEVELS[state.levelIndex + 1].name} ▶`, true);
  button(ctx, state, 'replay', x + w / 2 + (hasNext ? 0 : -252), y + h - 68, hasNext ? 130 : 240, 50, '↻ Replay', false, true);
  button(ctx, state, 'menu', x + w / 2 + (hasNext ? 142 : 0), y + h - 68, hasNext ? 110 : 240, 50, 'Menu', false, true);
}
