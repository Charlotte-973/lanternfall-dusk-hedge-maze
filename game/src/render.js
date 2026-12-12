// All drawing for Lanternfall: the dusk garden, hedge walls, fog of war,
// the lantern keeper, the parchment map that fills in as you explore, and
// the title / win screens. Pure canvas, no images — every leaf, star and
// stone is drawn from code so the game works offline from its own files.

import { VIEW, MAZE_AREA, PANEL, LEVELS, formatTime } from './config.js';
import { cellHash } from './maze.js';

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

function drawSky(ctx, palette, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, palette.skyTop);
  grad.addColorStop(1, palette.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Stars, twinkling on a hash so they never move between frames.
  for (let i = 0; i < 150; i++) {
    const sx = cellHash(i, 7, 1) * VIEW.w;
    const sy = cellHash(i, 13, 2) * VIEW.h * 0.55;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.7 + i * 1.7));
    ctx.globalAlpha = tw * (0.35 + cellHash(i, 3, 3) * 0.6);
    ctx.fillStyle = '#eaf2ff';
    ctx.beginPath();
    ctx.arc(sx, sy, cellHash(i, 5, 4) * 1.5 + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Crescent moon, top right.
  const mx = 1218, my = 46;
  const halo = ctx.createRadialGradient(mx, my, 4, mx, my, 58);
  halo.addColorStop(0, 'rgba(255,240,190,0.5)');
  halo.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(mx - 60, my - 60, 120, 120);
  ctx.fillStyle = '#fdf3cf';
  ctx.beginPath(); ctx.arc(mx, my, 21, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = palette.skyTop;
  ctx.beginPath(); ctx.arc(mx + 15, my - 8, 16, 0, Math.PI * 2); ctx.fill();
}

function drawFloor(ctx, state) {
  const { maze, level } = state;
  const { cs, x: ox, y: oy } = mazeOrigin(maze);
  // Garden bed under the whole maze.
  ctx.fillStyle = 'rgba(4,18,16,0.55)';
  roundRect(ctx, ox - 14, oy - 14, cs * maze.cols + 28, cs * maze.rows + 28, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,122,0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();

  for (const cell of maze.cells) {
    const px = ox + cell.x * cs, py = oy + cell.y * cs;
    ctx.fillStyle = (cell.x + cell.y) % 2 ? level.palette.floorA : level.palette.floorB;
    ctx.fillRect(px, py, cs + 0.5, cs + 0.5);
    // Moss speckles and the odd tiny flower, stable per cell.
    for (let i = 0; i < 3; i++) {
      const hx = px + cellHash(cell.x, cell.y, 10 + i) * cs;
      const hy = py + cellHash(cell.x, cell.y, 20 + i) * cs;
      ctx.fillStyle = 'rgba(255,255,220,0.07)';
      ctx.beginPath(); ctx.arc(hx, hy, cs * 0.045, 0, Math.PI * 2); ctx.fill();
    }
    if (cellHash(cell.x, cell.y, 31) > 0.86) {
      const fx = px + cs * (0.25 + cellHash(cell.x, cell.y, 32) * 0.5);
      const fy = py + cs * (0.25 + cellHash(cell.x, cell.y, 33) * 0.5);
      ctx.fillStyle = cellHash(cell.x, cell.y, 34) > 0.5 ? '#ffb7d5' : '#c9b8ff';
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(a) * cs * 0.07, fy + Math.sin(a) * cs * 0.07, cs * 0.055, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffe9a3';
      ctx.beginPath(); ctx.arc(fx, fy, cs * 0.045, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Start stone circle.
  const start = cellCenter(maze, maze.start.x, maze.start.y);
  ctx.strokeStyle = 'rgba(240,230,200,0.65)';
  ctx.lineWidth = Math.max(2, cs * 0.06);
  ctx.beginPath(); ctx.arc(start.x, start.y, cs * 0.34, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(240,230,200,0.8)';
  ctx.font = `700 ${Math.max(9, cs * 0.24)}px Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('S', start.x, start.y + 1);
}

function drawHedges(ctx, state) {
  const { maze, level } = state;
  const { cs, x: ox, y: oy } = mazeOrigin(maze);
  const thick = Math.max(8, cs * 0.40);
  const segments = [];
  for (const cell of maze.cells) {
    const px = ox + cell.x * cs, py = oy + cell.y * cs;
    if (cell.walls.n) segments.push([px, py, px + cs, py, cell.x, cell.y, 0]);
    if (cell.walls.w) segments.push([px, py, px, py + cs, cell.x, cell.y, 1]);
    if (cell.y === maze.rows - 1 && cell.walls.s) segments.push([px, py + cs, px + cs, py + cs, cell.x, cell.y, 2]);
    if (cell.x === maze.cols - 1 && cell.walls.e) segments.push([px + cs, py, px + cs, py + cs, cell.x, cell.y, 3]);
  }
  ctx.lineCap = 'round';
  // Shadow pass, body pass, highlight pass — hedges read as rounded topiary.
  const passes = [
    { dy: thick * 0.22, width: thick, color: 'rgba(2,10,8,0.45)' },
    { dy: 0, width: thick, color: level.palette.hedge },
    { dy: -thick * 0.18, width: thick * 0.62, color: level.palette.hedgeHi },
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
  // Leaf clusters sprinkled along every hedge segment.
  for (const [x1, y1, x2, y2, cx, cy, side] of segments) {
    for (let i = 0; i < 3; i++) {
      const f = 0.18 + i * 0.32 + cellHash(cx, cy, 40 + side * 7 + i) * 0.12;
      const lx = x1 + (x2 - x1) * f + (cellHash(cx, cy, 50 + i) - 0.5) * thick * 0.5;
      const ly = y1 + (y2 - y1) * f - thick * 0.22 + (cellHash(cx, cy, 60 + i) - 0.5) * thick * 0.4;
      ctx.fillStyle = i === 1 ? level.palette.hedgeLeaf : level.palette.hedgeHi;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(lx, ly, thick * (0.20 + cellHash(cx, cy, 70 + i) * 0.13), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawExitGate(ctx, state, t) {
  const { maze, level } = state;
  const c = cellCenter(maze, maze.exit.x, maze.exit.y);
  const cs = c.cs;
  const pulse = 0.75 + 0.25 * Math.sin(t * 2.4);
  // Beacon of light so the way out is always worth finding, even in fog.
  const beam = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, cs * 2.6);
  beam.addColorStop(0, `rgba(255,220,130,${0.55 * pulse})`);
  beam.addColorStop(1, 'rgba(255,220,130,0)');
  ctx.fillStyle = beam;
  ctx.fillRect(c.x - cs * 2.6, c.y - cs * 2.6, cs * 5.2, cs * 5.2);
  // Stone pillars and arch.
  const w = cs * 0.74, h = cs * 0.80;
  ctx.fillStyle = '#8d93a8';
  roundRect(ctx, c.x - w / 2, c.y - h / 2, cs * 0.16, h, 4); ctx.fill();
  roundRect(ctx, c.x + w / 2 - cs * 0.16, c.y - h / 2, cs * 0.16, h, 4); ctx.fill();
  ctx.fillStyle = '#a7adc0';
  roundRect(ctx, c.x - w / 2 - 3, c.y - h / 2 - cs * 0.13, w + 6, cs * 0.17, 5); ctx.fill();
  // Glowing portal between the pillars.
  const portal = ctx.createLinearGradient(c.x, c.y - h / 2, c.x, c.y + h / 2);
  portal.addColorStop(0, '#fff6d8');
  portal.addColorStop(0.55, level.palette.glow);
  portal.addColorStop(1, '#ff9d4d');
  ctx.fillStyle = portal;
  ctx.globalAlpha = 0.92;
  roundRect(ctx, c.x - w / 2 + cs * 0.16, c.y - h / 2 + 2, w - cs * 0.32, h - 2, cs * 0.16);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Rising sparkles inside the portal.
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 6; i++) {
    const f = ((t * 0.35 + cellHash(i, 9, 5)) % 1);
    const sx = c.x + (cellHash(i, 4, 6) - 0.5) * w * 0.55;
    const sy = c.y + h / 2 - f * h;
    ctx.globalAlpha = 1 - f;
    ctx.beginPath(); ctx.arc(sx, sy, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // EXIT sign on the arch.
  ctx.fillStyle = '#fdf3cf';
  roundRect(ctx, c.x - cs * 0.34, c.y - h / 2 - cs * 0.19, cs * 0.68, cs * 0.3, 6); ctx.fill();
  ctx.strokeStyle = '#8a6a35'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#2a1e3f';
  ctx.font = `800 ${Math.max(10, cs * 0.24)}px Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', c.x, c.y - h / 2 - cs * 0.04);
}

function drawShards(ctx, state, t) {
  for (const shard of state.shards) {
    if (shard.taken) continue;
    const c = cellCenter(state.maze, shard.x, shard.y);
    const bob = Math.sin(t * 2.2 + shard.x * 1.3 + shard.y) * c.cs * 0.07;
    const r = c.cs * 0.24;
    const glow = ctx.createRadialGradient(c.x, c.y + bob, 1, c.x, c.y + bob, r * 2.6);
    glow.addColorStop(0, 'rgba(190,220,255,0.65)');
    glow.addColorStop(1, 'rgba(190,220,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(c.x - r * 2.6, c.y + bob - r * 2.6, r * 5.2, r * 5.2);
    // Crescent moon shard.
    ctx.fillStyle = '#eaf4ff';
    ctx.beginPath(); ctx.arc(c.x, c.y + bob, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = state.level.palette.floorA;
    ctx.beginPath(); ctx.arc(c.x + r * 0.45, c.y + bob - r * 0.3, r * 0.82, 0, Math.PI * 2); ctx.fill();
  }
}

function drawKeeper(ctx, state, t) {
  const { maze, player } = state;
  const { cs, x: ox, y: oy } = mazeOrigin(maze);
  const px = ox + player.x * cs, py = oy + player.y * cs;
  const r = cs * 0.44;
  const bob = player.moving ? Math.abs(Math.sin(t * 11)) * cs * 0.05 : Math.sin(t * 2) * cs * 0.015;
  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(px, py + r * 0.95, r * 0.85, r * 0.32, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak: a rounded teardrop in deep plum with a gold trim.
  const cloakGrad = ctx.createLinearGradient(px, py - r * 1.5, px, py + r);
  cloakGrad.addColorStop(0, '#9668c4');
  cloakGrad.addColorStop(1, '#5b3a86');
  ctx.fillStyle = cloakGrad;
  ctx.beginPath();
  ctx.moveTo(px, py - r * 1.55 - bob);
  ctx.bezierCurveTo(px + r * 1.05, py - r * 0.9 - bob, px + r * 0.95, py + r * 0.55, px + r * 0.72, py + r * 0.95);
  ctx.quadraticCurveTo(px, py + r * 1.12, px - r * 0.72, py + r * 0.95);
  ctx.bezierCurveTo(px - r * 0.95, py + r * 0.55, px - r * 1.05, py - r * 0.9 - bob, px, py - r * 1.55 - bob);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,122,0.75)';
  ctx.lineWidth = Math.max(1.5, cs * 0.035);
  ctx.beginPath();
  ctx.moveTo(px - r * 0.72, py + r * 0.95);
  ctx.quadraticCurveTo(px, py + r * 1.12, px + r * 0.72, py + r * 0.95);
  ctx.stroke();
  // Hood opening and face.
  ctx.fillStyle = '#331e4d';
  ctx.beginPath(); ctx.arc(px, py - r * 0.95 - bob, r * 0.58, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath(); ctx.arc(px + player.face * r * 0.08, py - r * 0.9 - bob, r * 0.44, 0, Math.PI * 2); ctx.fill();
  // Eyes look toward travel direction; cheeks for charm.
  ctx.fillStyle = '#2a1e3f';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(px + player.face * r * 0.14 + side * r * 0.18, py - r * 0.94 - bob, r * 0.075, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,140,160,0.55)';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(px + side * r * 0.3, py - r * 0.74 - bob, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }
  // Scarf knot.
  ctx.fillStyle = '#ff8c5a';
  ctx.beginPath(); ctx.arc(px, py - r * 0.38 - bob, r * 0.17, 0, Math.PI * 2); ctx.fill();
  // Lantern on a swinging arm, on the side the keeper faces.
  const swing = player.moving ? Math.sin(t * 11) * 0.35 : Math.sin(t * 1.8) * 0.12;
  const lx = px + player.face * r * 1.15 + Math.sin(swing) * r * 0.3;
  const ly = py + r * 0.18 - bob + Math.cos(swing) * r * 0.12;
  ctx.strokeStyle = '#5a3d2b';
  ctx.lineWidth = Math.max(2, cs * 0.05);
  ctx.beginPath();
  ctx.moveTo(px + player.face * r * 0.55, py - r * 0.25 - bob);
  ctx.quadraticCurveTo(px + player.face * r * 1.05, py - r * 0.35 - bob, lx, ly - r * 0.42);
  ctx.stroke();
  const lampGlow = ctx.createRadialGradient(lx, ly, 1, lx, ly, cs * 1.15);
  lampGlow.addColorStop(0, 'rgba(255,205,105,0.75)');
  lampGlow.addColorStop(1, 'rgba(255,205,105,0)');
  ctx.fillStyle = lampGlow;
  ctx.fillRect(lx - cs * 1.15, ly - cs * 1.15, cs * 2.3, cs * 2.3);
  ctx.fillStyle = '#3d2b1f';
  roundRect(ctx, lx - r * 0.3, ly - r * 0.42, r * 0.6, r * 0.84, r * 0.14); ctx.fill();
  ctx.fillStyle = '#ffe6a8';
  roundRect(ctx, lx - r * 0.2, ly - r * 0.3, r * 0.4, r * 0.58, r * 0.1); ctx.fill();
  ctx.fillStyle = '#fff8e0';
  ctx.beginPath(); ctx.arc(lx, ly, r * 0.13, 0, Math.PI * 2); ctx.fill();
}

function drawFogAndLight(ctx, state, t) {
  const { maze, player, explored } = state;
  const { cs, x: ox, y: oy } = mazeOrigin(maze);
  // Fog: unexplored cells are night-dark, explored-but-distant cells dim.
  // The exit beacon and shard glints are drawn after fog in drawWorld, so
  // the goal always beckons through the dark.
  for (const cell of maze.cells) {
    const d = Math.hypot(cell.x + 0.5 - player.x, cell.y + 0.5 - player.y);
    const seen = explored.has(cell.y * maze.cols + cell.x);
    let alpha = 0;
    if (!seen) alpha = 0.74;
    else if (d > 3.2) alpha = Math.min(0.42, 0.10 + (d - 3.2) * 0.07);
    if (alpha > 0.01) {
      ctx.fillStyle = `rgba(7,10,30,${alpha})`;
      ctx.fillRect(ox + cell.x * cs - 0.5, oy + cell.y * cs - 0.5, cs + 1, cs + 1);
    }
  }
  // Lantern light pool around the keeper (additive warmth).
  const px = ox + player.x * cs, py = oy + player.y * cs;
  const flicker = 1 + Math.sin(t * 9.3) * 0.02 + Math.sin(t * 23.7) * 0.015;
  const light = ctx.createRadialGradient(px, py, cs * 0.2, px, py, cs * 3.1 * flicker);
  light.addColorStop(0, 'rgba(255,196,96,0.34)');
  light.addColorStop(0.55, 'rgba(255,170,80,0.14)');
  light.addColorStop(1, 'rgba(255,160,70,0)');
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = light;
  ctx.fillRect(px - cs * 3.2, py - cs * 3.2, cs * 6.4, cs * 6.4);
  ctx.globalCompositeOperation = 'source-over';
}

function drawFireflies(ctx, state, t) {
  const { maze } = state;
  const { cs, x: ox, y: oy } = mazeOrigin(maze);
  for (const fly of state.fireflies) {
    const fx = ox + (fly.x + Math.sin(t * fly.speed + fly.phase) * 0.35) * cs;
    const fy = oy + (fly.y + Math.cos(t * fly.speed * 0.8 + fly.phase * 1.7) * 0.3) * cs;
    const charted = state.explored.has(Math.floor(fly.y) * maze.cols + Math.floor(fly.x));
    const glow = (0.35 + 0.65 * Math.abs(Math.sin(t * 1.6 + fly.phase * 3))) * (charted ? 1 : 0.35);
    ctx.globalAlpha = glow;
    ctx.fillStyle = '#ffe98a';
    ctx.beginPath(); ctx.arc(fx, fy, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = glow * 0.3;
    ctx.beginPath(); ctx.arc(fx, fy, 7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawWorld(ctx, state, t) {
  drawSky(ctx, state.level.palette, t);
  drawFloor(ctx, state);
  drawShards(ctx, state, t);
  drawHedges(ctx, state);
  drawFogAndLight(ctx, state, t);
  drawExitGate(ctx, state, t); // beacon shines through fog
  drawFireflies(ctx, state, t);
  drawKeeper(ctx, state, t);
  // Particles (shard sparkles, footstep dust, win confetti).
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Soft vignette to seat the scene.
  const vig = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.42, VIEW.w / 2, VIEW.h / 2, VIEW.w * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(3,4,16,0.5)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

// ---- HUD and the parchment map -------------------------------------------

function pill(ctx, x, y, label, value, accent) {
  ctx.font = '700 13px system-ui, sans-serif';
  const labelW = ctx.measureText(label).width;
  ctx.font = '800 21px system-ui, sans-serif';
  const valueW = ctx.measureText(value).width;
  const w = labelW + valueW + 44;
  ctx.fillStyle = 'rgba(10,14,36,0.72)';
  roundRect(ctx, x, y, w, 42, 21); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,122,0.35)';
  ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = accent;
  ctx.beginPath(); ctx.arc(x + 17, y + 21, 5, 0, Math.PI * 2); ctx.fill();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#aebadd';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(label, x + 29, y + 22);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText(value, x + 35 + labelW, y + 22);
  return w;
}

export function drawHud(ctx, state) {
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fdf3cf';
  ctx.font = '800 30px Georgia, serif';
  ctx.fillText('LANTERNFALL', 34, 38);
  ctx.fillStyle = '#aebadd';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText(`Level ${state.levelIndex + 1} · ${state.level.name}`, 36, 68);
  let x = 430;
  x += pill(ctx, x, 18, 'TIME', formatTime(state.elapsed), '#ffd97a') + 12;
  x += pill(ctx, x, 18, 'STEPS', String(state.steps), '#8fd8ff') + 12;
  pill(ctx, x, 18, 'MOON SHARDS', `${state.shardsTaken}/${state.shards.length}`, '#c9b8ff');
}

export function drawMapPanel(ctx, state, t) {
  const { maze } = state;
  // Parchment card.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, PANEL.x + 4, PANEL.y + 6, PANEL.w, PANEL.h, 18); ctx.fill();
  const paper = ctx.createLinearGradient(PANEL.x, PANEL.y, PANEL.x, PANEL.y + PANEL.h);
  paper.addColorStop(0, '#f7ead0');
  paper.addColorStop(1, '#ecd9ae');
  ctx.fillStyle = paper;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 18); ctx.fill();
  ctx.strokeStyle = '#b98d4f';
  ctx.lineWidth = 2.5; ctx.stroke();

  ctx.fillStyle = '#4a3418';
  ctx.font = '800 21px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('~ Keeper’s Map ~', PANEL.x + PANEL.w / 2, PANEL.y + 30);
  ctx.fillStyle = '#8a6a35';
  ctx.font = 'italic 600 13px Georgia, serif';
  const pct = Math.round((state.explored.size / (maze.cols * maze.rows)) * 100);
  ctx.fillText(`the map fills in as you walk — ${pct}% charted`, PANEL.x + PANEL.w / 2, PANEL.y + 54);

  // Map grid: only explored cells are inked; the rest is blank parchment.
  const mapX = PANEL.x + 22, mapY = PANEL.y + 72;
  const mapW = PANEL.w - 44, mapH = Math.min(318, (mapW * maze.rows) / maze.cols);
  const mcs = Math.min(mapW / maze.cols, mapH / maze.rows);
  const mx0 = mapX + (mapW - mcs * maze.cols) / 2;
  const my0 = mapY + (mapH - mcs * maze.rows) / 2;
  ctx.fillStyle = 'rgba(185,141,79,0.16)';
  roundRect(ctx, mx0 - 8, my0 - 8, mcs * maze.cols + 16, mcs * maze.rows + 16, 10); ctx.fill();
  for (const cell of maze.cells) {
    if (!state.explored.has(cell.y * maze.cols + cell.x)) continue;
    const px = mx0 + cell.x * mcs, py = my0 + cell.y * mcs;
    ctx.fillStyle = '#fff7e0';
    ctx.fillRect(px, py, mcs, mcs);
    ctx.strokeStyle = '#5d4420';
    ctx.lineWidth = Math.max(1.6, mcs * 0.16);
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (cell.walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + mcs, py); }
    if (cell.walls.s) { ctx.moveTo(px, py + mcs); ctx.lineTo(px + mcs, py + mcs); }
    if (cell.walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + mcs); }
    if (cell.walls.e) { ctx.moveTo(px + mcs, py); ctx.lineTo(px + mcs, py + mcs); }
    ctx.stroke();
  }
  // Shards already found, exit star (always marked), keeper dot.
  for (const shard of state.shards) {
    if (shard.taken || !state.explored.has(shard.y * maze.cols + shard.x)) continue;
    ctx.fillStyle = '#7a5fd0';
    ctx.beginPath();
    ctx.arc(mx0 + (shard.x + 0.5) * mcs, my0 + (shard.y + 0.5) * mcs, Math.max(2.5, mcs * 0.18), 0, Math.PI * 2);
    ctx.fill();
  }
  const ex = mx0 + (maze.exit.x + 0.5) * mcs, ey = my0 + (maze.exit.y + 0.5) * mcs;
  ctx.fillStyle = '#e8a020';
  ctx.strokeStyle = '#8a5a00';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? mcs * 0.2 : mcs * 0.44;
    const sx = ex + Math.cos(a) * r, sy = ey + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  const pxp = mx0 + state.player.x * mcs, pyp = my0 + state.player.y * mcs;
  ctx.fillStyle = `rgba(255,140,60,${0.35 + 0.25 * Math.sin(t * 4)})`;
  ctx.beginPath(); ctx.arc(pxp, pyp, Math.max(7, mcs * 0.55), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d94f1e';
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(pxp, pyp, Math.max(4, mcs * 0.3), 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // Legend + run stats under the map.
  const ly = my0 + mcs * maze.rows + 38;
  ctx.textAlign = 'left';
  ctx.font = '700 14px system-ui, sans-serif';
  const legend = [
    ['#d94f1e', 'you, the lantern keeper'],
    ['#e8a020', 'the glowing exit gate'],
    ['#7a5fd0', 'moon shard (optional, for stars)'],
  ];
  legend.forEach(([color, text], i) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(PANEL.x + 34, ly + i * 24, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4a3418';
    ctx.fillText(text, PANEL.x + 50, ly + i * 24);
  });
  ctx.strokeStyle = 'rgba(138,106,53,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(PANEL.x + 24, ly + 60); ctx.lineTo(PANEL.x + PANEL.w - 24, ly + 60);
  ctx.stroke();
  ctx.fillStyle = '#4a3418';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(`Par time  ${formatTime(state.parTime)}`, PANEL.x + 34, ly + 82);
  ctx.fillText(state.bestTime ? `Your best  ${formatTime(state.bestTime)}` : 'Your best  —  not set yet', PANEL.x + 34, ly + 104);
  ctx.fillStyle = '#8a6a35';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('WASD / arrows, or click a path to walk', PANEL.x + 34, ly + 124);
  ctx.fillText('Shift hurry · R restart · M mute · Esc menu', PANEL.x + 34, ly + 142);
  // Garden progress: every garden, its stars, and where you are now.
  const gy = ly + 168;
  ctx.fillStyle = '#4a3418';
  ctx.font = '800 15px Georgia, serif';
  ctx.fillText('The five gardens', PANEL.x + 34, gy);
  LEVELS.forEach((level, i) => {
    const ry = gy + 22 + i * 19;
    ctx.fillStyle = i === state.levelIndex ? '#d94f1e' : '#8a6a35';
    ctx.beginPath(); ctx.arc(PANEL.x + 40, ry, i === state.levelIndex ? 5 : 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = i <= state.unlocked ? '#4a3418' : '#a08a5f';
    ctx.font = `${i === state.levelIndex ? '800' : '600'} 13.5px system-ui, sans-serif`;
    ctx.fillText(`${i + 1}. ${level.name}`, PANEL.x + 54, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#e8a020';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(i <= state.unlocked ? '★'.repeat(state.stars[i] || 0) + '☆'.repeat(3 - (state.stars[i] || 0)) : 'locked', PANEL.x + PANEL.w - 34, ry);
    ctx.textAlign = 'left';
  });
}

// ---- Screens --------------------------------------------------------------

export function button(ctx, state, id, x, y, w, h, label, primary = false, onLight = false) {
  const hover = state.mouse.x >= x && state.mouse.x <= x + w && state.mouse.y >= y && state.mouse.y <= y + h;
  ctx.fillStyle = primary ? (hover ? '#ffb35c' : '#f59a3c') : onLight ? (hover ? 'rgba(138,106,53,0.30)' : 'rgba(138,106,53,0.16)') : (hover ? 'rgba(255,243,207,0.28)' : 'rgba(255,243,207,0.14)');
  roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  ctx.strokeStyle = primary ? '#ffd97a' : onLight ? '#8a6a35' : 'rgba(255,243,207,0.55)';
  ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = primary ? '#3a2205' : onLight ? '#4a3418' : '#fdf3cf';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  state.buttons.push({ id, x, y, w, h });
}

export function drawTitle(ctx, state, t) {
  drawWorld(ctx, state, t);
  ctx.fillStyle = 'rgba(6,8,28,0.66)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Title block.
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd97a';
  ctx.font = '600 17px Georgia, serif';
  ctx.fillText('·  T H E   D U S K   H E D G E   M A Z E  ·', VIEW.w / 2, 92);
  ctx.shadowColor = 'rgba(255,170,60,0.65)';
  ctx.shadowBlur = 34;
  ctx.fillStyle = '#fdf3cf';
  ctx.font = '800 92px Georgia, serif';
  ctx.fillText('LANTERNFALL', VIEW.w / 2, 162);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#d7def5';
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText('Guide the lantern keeper through the night garden to the glowing gate.', VIEW.w / 2, 222);
  ctx.fillText('Your map fills in as you walk. Gather moon shards, beat the par time, earn three stars.', VIEW.w / 2, 250);

  // Level cards.
  const cardW = 208, cardH = 148, gap = 18;
  const totalW = LEVELS.length * cardW + (LEVELS.length - 1) * gap;
  const startX = (VIEW.w - totalW) / 2, cardY = 292;
  LEVELS.forEach((level, i) => {
    const x = startX + i * (cardW + gap);
    const unlocked = i <= state.unlocked;
    const selected = i === state.levelIndex;
    const hover = state.mouse.x >= x && state.mouse.x <= x + cardW && state.mouse.y >= cardY && state.mouse.y <= cardY + cardH;
    ctx.fillStyle = selected ? 'rgba(58,38,92,0.92)' : 'rgba(16,20,48,0.85)';
    roundRect(ctx, x, cardY, cardW, cardH, 16); ctx.fill();
    ctx.strokeStyle = selected ? '#ffd97a' : (hover && unlocked ? '#aebadd' : 'rgba(174,186,221,0.4)');
    ctx.lineWidth = selected ? 3 : 1.5; ctx.stroke();
    // Mini hedge swatch in the level's palette.
    const sw = ctx.createLinearGradient(x, cardY + 14, x, cardY + 66);
    sw.addColorStop(0, level.palette.skyTop);
    sw.addColorStop(1, level.palette.floorA);
    ctx.fillStyle = sw;
    roundRect(ctx, x + 14, cardY + 14, cardW - 28, 52, 10); ctx.fill();
    ctx.strokeStyle = level.palette.hedgeLeaf;
    ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 34, cardY + 56); ctx.lineTo(x + 34, cardY + 28); ctx.lineTo(x + 86, cardY + 28);
    ctx.moveTo(x + 86, cardY + 56); ctx.lineTo(x + 138, cardY + 56); ctx.lineTo(x + 138, cardY + 28);
    ctx.stroke();
    ctx.fillStyle = level.palette.glow;
    ctx.beginPath(); ctx.arc(x + cardW - 42, cardY + 40, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = unlocked ? '#fdf3cf' : '#77809f';
    ctx.font = '800 17px Georgia, serif';
    ctx.fillText(`${i + 1}. ${level.name}`, x + cardW / 2, cardY + 90);
    ctx.fillStyle = '#aebadd';
    ctx.font = '600 13.5px system-ui, sans-serif';
    ctx.fillText(unlocked ? `${level.cols} × ${level.rows} maze · ${level.shards} shards` : 'locked', x + cardW / 2, cardY + 114);
    const stars = state.stars[i] || 0;
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#ffd97a';
    ctx.fillText('★'.repeat(stars) + '☆'.repeat(3 - stars), x + cardW / 2, cardY + 136);
    if (unlocked) state.buttons.push({ id: `level:${i}`, x, y: cardY, w: cardW, h: cardH });
  });

  button(ctx, state, 'start', VIEW.w / 2 - 150, 478, 300, 58, `▶  Enter ${LEVELS[state.levelIndex].name}`, true);
  ctx.fillStyle = '#aebadd';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('Move: WASD / arrow keys, or click anywhere to walk there   ·   Shift: hurry   ·   R: restart   ·   M: mute', VIEW.w / 2, 578);
  ctx.fillText('Every run is timed and every step counted. The exit beacon always glows — the way there is up to you.', VIEW.w / 2, 604);
}

export function drawWin(ctx, state, t) {
  drawWorld(ctx, state, t);
  drawHud(ctx, state);
  drawMapPanel(ctx, state, t);
  ctx.fillStyle = 'rgba(6,8,28,0.45)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 560, h = 452, x = (VIEW.w - w) / 2 - 90, y = (VIEW.h - h) / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  roundRect(ctx, x + 5, y + 8, w, h, 24); ctx.fill();
  const paper = ctx.createLinearGradient(x, y, x, y + h);
  paper.addColorStop(0, '#f9efD6');
  paper.addColorStop(1, '#eedcae');
  ctx.fillStyle = paper;
  roundRect(ctx, x, y, w, h, 24); ctx.fill();
  ctx.strokeStyle = '#b98d4f'; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#8a6a35';
  ctx.font = '600 16px Georgia, serif';
  ctx.fillText(`·  ${state.level.name.toUpperCase()}  ·`, x + w / 2, y + 42);
  ctx.fillStyle = '#4a3418';
  ctx.font = '800 46px Georgia, serif';
  ctx.fillText('You found the gate!', x + w / 2, y + 88);
  // Stars pop in one by one.
  for (let i = 0; i < 3; i++) {
    const sx = x + w / 2 + (i - 1) * 92, sy = y + 158;
    const earned = i < state.winStars;
    const pop = earned ? Math.min(1, Math.max(0, (state.winAge - 0.25 - i * 0.3) * 3)) : 1;
    const r = 34 * (0.4 + 0.6 * pop);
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
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('★ finish   ★ all moon shards   ★ beat par time', x + w / 2, y + 208);
  // Run summary: the timed, counted run.
  const rows = [
    ['Time', `${formatTime(state.elapsed)}   (par ${formatTime(state.parTime)})`],
    ['Steps counted', String(state.steps)],
    ['Moon shards', `${state.shardsTaken} of ${state.shards.length}`],
    ['Map charted', `${Math.round((state.explored.size / (state.maze.cols * state.maze.rows)) * 100)}%`],
  ];
  rows.forEach(([label, value], i) => {
    const ry = y + 244 + i * 34;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8a6a35';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText(label, x + 90, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#4a3418';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText(value, x + w - 90, ry);
  });
  const hasNext = state.levelIndex < LEVELS.length - 1;
  if (hasNext) button(ctx, state, 'next', x + w / 2 - 240, y + h - 72, 228, 50, `Next: ${LEVELS[state.levelIndex + 1].name} ▶`, true);
  button(ctx, state, 'replay', x + w / 2 + (hasNext ? 12 : -240), y + h - 72, hasNext ? 150 : 228, 50, '↻ Replay', false, true);
  button(ctx, state, 'menu', x + w / 2 + (hasNext ? 174 : 0), y + h - 72, hasNext ? 108 : 228, 50, 'Menu', false, true);
}
