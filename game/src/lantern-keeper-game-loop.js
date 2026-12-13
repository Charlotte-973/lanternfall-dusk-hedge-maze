// Lanternfall v2 — the dusk hedge maze with patrolling wardens.
// Guide the lantern keeper from the start stone to the glowing EXIT gate.
// Every cell you see is inked onto the parchment map, which fills in as
// you walk. Every run is timed and every step counted; moon shards and a
// par time decide your stars. Five gardens, each a bigger braided maze
// patrolled by more wardens — and a warden who catches you costs +8
// seconds, a dropped shard, and a trip back to the start stone, so a
// wrong turn is never free and route choice always matters.
//
// Controls: WASD / arrow keys to walk, click any path to walk there,
// Shift to hurry past a warden, R restart, M mute, Esc menu.

import { VIEW, LEVELS } from './gardens-five-levels.js';
import { generateMaze, findPath, placeShards, mulberry32 } from './braided-maze-and-pathfinding.js';
import {
  spawnPatrollingWardens, advanceWardenPatrols, wardenCatchingKeeper,
  placeWardenAtCell, CATCH_TIME_PENALTY,
} from './warden-patrol-catch-penalty.js';
import {
  drawBrightHedgeMaze, drawHudTimerStepsShards, drawParchmentFogMapPanel,
  drawTitleFiveGardens, drawWinThreeStars, mazeOrigin, cellCenter,
} from './bright-hedge-maze-render.js';
import { NightAudio } from './night-audio-sfx-music.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const audio = new NightAudio();
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot'); // deterministic screenshot staging, see stageShot()
const SEED = Number(params.get('seed') || 20261212);

const state = {
  screen: 'title', // title | play | win
  levelIndex: 0,
  level: LEVELS[0],
  maze: null,
  shards: [],
  shardsTaken: 0,
  wardens: [],
  catches: 0,
  caughtTimer: 0,
  catchCooldown: 0,
  explored: new Set(),
  player: { x: 0.5, y: 0.5, face: 1, moving: false },
  elapsed: 0,
  steps: 0,
  parTime: 60,
  bestTime: null,
  winStars: 0,
  winAge: 0,
  fireflies: [],
  particles: [],
  buttons: [],
  mouse: { x: -99, y: -99 },
  keys: new Set(),
  walkPath: null,
  lastCell: { x: 0, y: 0 },
  stepAccum: 0,
  gardensReached: 0,
  stars: {},
  frozenTime: null,
};

// ---- persistence (best times, unlocks, stars) -----------------------------
function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem('lanternfall-progress') || '{}');
    state.gardensReached = Math.min(LEVELS.length - 1, saved.gardensReached || 0);
    state.stars = saved.stars || {};
    state.bestTimes = saved.bestTimes || {};
  } catch { state.bestTimes = {}; }
}
function saveProgress() {
  try {
    localStorage.setItem('lanternfall-progress', JSON.stringify({
      gardensReached: state.gardensReached, stars: state.stars, bestTimes: state.bestTimes,
    }));
  } catch { /* private mode: progress simply does not persist */ }
}

// ---- level setup ------------------------------------------------------------
function startLevel(index, seed = SEED + index * 7919) {
  state.levelIndex = index;
  state.level = LEVELS[index];
  state.maze = generateMaze(state.level.cols, state.level.rows, seed, state.level.braid);
  state.shards = placeShards(state.maze, state.level.shards, seed);
  state.shardsTaken = 0;
  state.wardens = spawnPatrollingWardens(state.maze, state.level.wardens, seed, index);
  state.catches = 0;
  state.caughtTimer = 0;
  state.catchCooldown = 0;
  state.explored = new Set();
  state.player = { x: 0.5, y: 0.5, face: 1, moving: false };
  state.lastCell = { x: 0, y: 0 };
  state.elapsed = 0;
  state.steps = 0;
  state.walkPath = null;
  state.particles = [];
  const solution = findPath(state.maze, state.maze.start, state.maze.exit);
  state.parTime = Math.max(20, Math.round((solution.length - 1) * 1.55));
  state.bestTime = state.bestTimes?.[index] || null;
  const rand = mulberry32(seed ^ 0x51ab);
  state.fireflies = Array.from({ length: 26 }, () => ({
    x: rand() * state.maze.cols, y: rand() * state.maze.rows,
    phase: rand() * Math.PI * 2, speed: 0.5 + rand() * 0.9,
  }));
  revealAround(state.player.x, state.player.y);
  announce(`Level ${index + 1}, ${state.level.name}. Find the glowing exit gate.`);
}

function revealAround(px, py, radius = 3.05) {
  const { cols, rows } = state.maze;
  const minX = Math.max(0, Math.floor(px - radius)), maxX = Math.min(cols - 1, Math.ceil(px + radius));
  const minY = Math.max(0, Math.floor(py - radius)), maxY = Math.min(rows - 1, Math.ceil(py + radius));
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (Math.hypot(x + 0.5 - px, y + 0.5 - py) <= radius) state.explored.add(y * cols + x);
    }
  }
}

function announce(text) { if (statusEl) statusEl.textContent = text; }

// ---- movement ---------------------------------------------------------------
// The keeper is a circle; hedges are the standing walls of the current and
// neighbouring cells. Axis-separated movement gives smooth wall sliding.
function collides(nx, ny) {
  const r = 0.30;
  const cx = Math.floor(nx), cy = Math.floor(ny);
  for (let y = cy - 1; y <= cy + 1; y++) {
    for (let x = cx - 1; x <= cx + 1; x++) {
      const cell = state.maze.at(x, y);
      if (!cell) continue;
      const walls = [];
      if (cell.walls.n) walls.push([x, y, x + 1, y]);
      if (cell.walls.s) walls.push([x, y + 1, x + 1, y + 1]);
      if (cell.walls.w) walls.push([x, y, x, y + 1]);
      if (cell.walls.e) walls.push([x + 1, y, x + 1, y + 1]);
      for (const [x1, y1, x2, y2] of walls) {
        const dx = x2 - x1, dy = y2 - y1;
        const len2 = dx * dx + dy * dy;
        let t = len2 ? ((nx - x1) * dx + (ny - y1) * dy) / len2 : 0;
        t = Math.max(0, Math.min(1, t));
        if (Math.hypot(nx - (x1 + t * dx), ny - (y1 + t * dy)) < r) return true;
      }
    }
  }
  return false;
}

function tryMove(dx, dy) {
  const p = state.player;
  let moved = false;
  if (dx && !collides(p.x + dx, p.y)) { p.x += dx; moved = true; }
  if (dy && !collides(p.x, p.y + dy)) { p.y += dy; moved = true; }
  if (dx) p.face = dx > 0 ? 1 : -1;
  return moved;
}

function spawnParticles(x, y, count, colors, speed = 60) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.3 + Math.random() * 0.7) * speed;
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 26,
      r: 2 + Math.random() * 3.2, life: 0.9, maxLife: 0.9,
      color: colors[i % colors.length],
    });
  }
}

function onEnterCell(cx, cy) {
  state.steps++;
  audio.footstep();
  const c = cellCenter(state.maze, cx, cy);
  spawnParticles(c.x, c.y + c.cs * 0.3, 3, ['rgba(220,230,200,0.7)'], 22);
  for (const shard of state.shards) {
    if (!shard.taken && shard.x === cx && shard.y === cy) {
      shard.taken = true;
      state.shardsTaken++;
      audio.shard();
      spawnParticles(c.x, c.y, 22, ['#cfe6ff', '#ffffff', '#9db8ff'], 95);
      announce(`Moon shard ${state.shardsTaken} of ${state.shards.length}.`);
    }
  }
  if (cx === state.maze.exit.x && cy === state.maze.exit.y) winLevel();
}

function winLevel() {
  state.screen = 'win';
  state.winAge = 0;
  state.winStars = 1
    + (state.shardsTaken >= state.shards.length ? 1 : 0)
    + (state.elapsed <= state.parTime ? 1 : 0);
  state.stars[state.levelIndex] = Math.max(state.stars[state.levelIndex] || 0, state.winStars);
  state.gardensReached = Math.max(state.gardensReached, Math.min(LEVELS.length - 1, state.levelIndex + 1));
  if (!state.bestTimes[state.levelIndex] || state.elapsed < state.bestTimes[state.levelIndex]) {
    state.bestTimes[state.levelIndex] = state.elapsed;
    state.bestTime = state.elapsed;
  }
  saveProgress();
  audio.win();
  const c = cellCenter(state.maze, state.maze.exit.x, state.maze.exit.y);
  spawnParticles(c.x, c.y, 70, ['#ffd97a', '#ffb35c', '#c9b8ff', '#8fd8ff', '#ffffff'], 170);
  announce(`You found the gate in ${state.elapsed.toFixed(1)} seconds, ${state.steps} steps. ${state.winStars} stars.`);
}

// A warden caught the keeper: the run pays in time, a shard, and position.
function wardenCaughtKeeper() {
  state.catches++;
  state.elapsed += CATCH_TIME_PENALTY;
  state.caughtTimer = 2.4;
  state.catchCooldown = 2.0; // grace while you recover at the start stone
  const dropped = [...state.shards].reverse().find((s) => s.taken);
  if (dropped) {
    dropped.taken = false; // the shard falls back where it was found
    state.shardsTaken--;
  }
  const c = cellCenter(state.maze, Math.floor(state.player.x), Math.floor(state.player.y));
  spawnParticles(c.x, c.y, 34, ['#ff5a3a', '#ffe14d', '#ffffff'], 140);
  state.player.x = state.maze.start.x + 0.5;
  state.player.y = state.maze.start.y + 0.5;
  state.lastCell = { x: state.maze.start.x, y: state.maze.start.y };
  state.walkPath = null;
  revealAround(state.player.x, state.player.y);
  announce(`A warden caught you! Plus ${CATCH_TIME_PENALTY} seconds, a shard dropped, back to the start stone.`);
}

function update(dt) {
  for (const p of state.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt; p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.screen === 'win') { state.winAge += dt; return; }
  if (state.screen !== 'play') return;

  state.elapsed += dt;
  state.caughtTimer = Math.max(0, state.caughtTimer - dt);
  state.catchCooldown = Math.max(0, state.catchCooldown - dt);
  advanceWardenPatrols(state.wardens, dt);
  if (state.catchCooldown <= 0 && wardenCatchingKeeper(state.wardens, state.player)) {
    wardenCaughtKeeper();
    return;
  }
  const hurry = state.keys.has('shift') ? 1.55 : 1;
  const speed = 3.4 * hurry; // cells per second
  let dx = 0, dy = 0;
  if (state.keys.has('left')) dx -= 1;
  if (state.keys.has('right')) dx += 1;
  if (state.keys.has('up')) dy -= 1;
  if (state.keys.has('down')) dy += 1;

  if (dx || dy) {
    state.walkPath = null; // keyboard overrides click-to-walk
    const len = Math.hypot(dx, dy);
    state.player.moving = tryMove((dx / len) * speed * dt, (dy / len) * speed * dt);
  } else if (state.walkPath && state.walkPath.length) {
    const target = state.walkPath[0];
    const tx = target.x + 0.5, ty = target.y + 0.5;
    const vx = tx - state.player.x, vy = ty - state.player.y;
    const dist = Math.hypot(vx, vy);
    if (dist < 0.06) {
      state.walkPath.shift();
      state.player.moving = state.walkPath.length > 0;
    } else {
      const step = Math.min(dist, speed * dt);
      state.player.moving = tryMove((vx / dist) * step, (vy / dist) * step);
      if (!state.player.moving) state.walkPath = null;
    }
  } else {
    state.player.moving = false;
  }

  revealAround(state.player.x, state.player.y);
  const cx = Math.floor(state.player.x), cy = Math.floor(state.player.y);
  if (cx !== state.lastCell.x || cy !== state.lastCell.y) {
    state.lastCell = { x: cx, y: cy };
    onEnterCell(cx, cy);
  }
}

// ---- input ------------------------------------------------------------------
const KEYMAP = {
  arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right',
  arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down', shift: 'shift',
};
window.addEventListener('keydown', (e) => {
  audio.ensureStarted();
  const key = e.key.toLowerCase();
  if (KEYMAP[key]) { state.keys.add(KEYMAP[key]); e.preventDefault(); }
  if (key === 'm') announce(audio.toggleMute() ? 'Sound off.' : 'Sound on.');
  if (key === 'r' && state.screen !== 'title') { startLevel(state.levelIndex); state.screen = 'play'; }
  if (key === 'escape') state.screen = 'title';
  if (key === 'enter' || key === ' ') {
    if (state.screen === 'title') { startLevel(state.levelIndex); state.screen = 'play'; }
    else if (state.screen === 'win' && state.levelIndex < LEVELS.length - 1) {
      startLevel(state.levelIndex + 1); state.screen = 'play';
    }
  }
  const digit = Number(key);
  if (state.screen === 'title' && digit >= 1 && digit <= LEVELS.length && digit - 1 <= state.gardensReached) {
    state.levelIndex = digit - 1;
    startLevel(state.levelIndex);
  }
});
window.addEventListener('keyup', (e) => {
  const key = e.key.toLowerCase();
  if (KEYMAP[key]) state.keys.delete(KEYMAP[key]);
});

function toViewCoords(e) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / VIEW.w, rect.height / VIEW.h);
  const ox = (rect.width - VIEW.w * scale) / 2;
  const oy = (rect.height - VIEW.h * scale) / 2;
  return { x: (e.clientX - rect.left - ox) / scale, y: (e.clientY - rect.top - oy) / scale };
}

canvas.addEventListener('pointermove', (e) => { state.mouse = toViewCoords(e); });
canvas.addEventListener('pointerdown', (e) => {
  audio.ensureStarted();
  const pos = toViewCoords(e);
  state.mouse = pos;
  for (const b of state.buttons) {
    if (pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h) {
      handleButton(b.id);
      return;
    }
  }
  if (state.screen !== 'play') return;
  // Click-to-walk: pathfind through the maze to the clicked cell.
  const { cs, x: ox, y: oy } = mazeOrigin(state.maze);
  const cx = Math.floor((pos.x - ox) / cs), cy = Math.floor((pos.y - oy) / cs);
  if (state.maze.at(cx, cy)) {
    const from = { x: Math.floor(state.player.x), y: Math.floor(state.player.y) };
    const path = findPath(state.maze, from, { x: cx, y: cy });
    if (path && path.length > 1) {
      state.walkPath = path.slice(1);
      audio.click();
    }
  }
});

function handleButton(id) {
  audio.click();
  if (id.startsWith('level:')) {
    state.levelIndex = Number(id.slice(6));
    startLevel(state.levelIndex);
  } else if (id === 'start') {
    startLevel(state.levelIndex);
    state.screen = 'play';
  } else if (id === 'next') {
    startLevel(Math.min(LEVELS.length - 1, state.levelIndex + 1));
    state.screen = 'play';
  } else if (id === 'replay') {
    startLevel(state.levelIndex);
    state.screen = 'play';
  } else if (id === 'menu') {
    state.screen = 'title';
  }
}

// ---- deterministic screenshot staging ---------------------------------------
// ?shot=cover|caught|win|deep renders a fixed, representative moment with a
// fixed clock, so screenshots are real renders of the game and reproducible.
// No title screen in the four slots: cover drama, the warden catch and its
// cost, the three-star finish, and the hardest garden with four wardens.
function stageShot() {
  state.frozenTime = 12.4;
  if (SHOT === 'caught') {
    state.gardensReached = 3; state.stars = { 0: 3, 1: 2, 2: 2 };
    startLevel(3);
    const { path, upto } = walkSolutionTo(0.62);
    state.elapsed = 84.4; // already includes the +8s catch penalty
    state.steps = 121;
    state.shards.slice(0, 3).forEach((sh) => { sh.taken = true; });
    state.shardsTaken = 3; // a fourth shard was dropped by the catch
    state.catches = 1;
    state.caughtTimer = 2.4;
    placeWardenAtCell(state.wardens[0], path[Math.min(upto + 2, path.length - 2)]);
    if (state.wardens[1]) placeWardenAtCell(state.wardens[1], path[Math.max(2, upto - 13)]);
    if (state.wardens[2]) placeWardenAtCell(state.wardens[2], path[Math.min(upto + 9, path.length - 2)]);
    state.bestTime = state.parTime + 14.2;
    state.screen = 'play';
  } else if (SHOT === 'win') {
    state.gardensReached = 2; state.stars = { 0: 3 };
    startLevel(1);
    const winPath = walkSolutionTo(1).path;
    placeWardenAtCell(state.wardens[0], winPath[Math.floor(winPath.length * 0.3)]);
    if (state.wardens[1]) placeWardenAtCell(state.wardens[1], winPath[Math.floor(winPath.length * 0.55)]);
    state.elapsed = state.parTime - 9.3;
    state.steps = 71;
    state.shards.forEach((sh) => { sh.taken = true; });
    state.shardsTaken = state.shards.length;
    state.catches = 0;
    state.bestTime = state.elapsed;
    winLevel();
    state.winAge = 2.2;
    const c = cellCenter(state.maze, state.maze.exit.x, state.maze.exit.y);
    spawnParticles(c.x, c.y, 46, ['#ffd97a', '#ffb35c', '#c9b8ff', '#ffffff'], 150);
    for (const pt of state.particles) { pt.x += pt.vx * 0.35; pt.y += pt.vy * 0.35; }
  } else if (SHOT === 'deep') {
    state.gardensReached = 4; state.stars = { 0: 3, 1: 3, 2: 2, 3: 2 };
    startLevel(4); // The Long Night: biggest maze, four wardens
    const { path, upto } = walkSolutionTo(0.8);
    state.elapsed = 118.6;
    state.steps = 203;
    state.shards.slice(0, 5).forEach((sh) => { sh.taken = true; });
    state.shardsTaken = 5;
    state.catches = 1;
    const spots = [upto + 4, upto - 9, Math.floor(path.length * 0.35), Math.floor(path.length * 0.62)];
    state.wardens.forEach((w, i) => placeWardenAtCell(w, path[Math.max(1, Math.min(spots[i], path.length - 2))]));
    state.bestTime = state.parTime + 22.5;
    state.screen = 'play';
  } else { // cover: mid-run, keeper between two wardens, EXIT gate glowing
    state.gardensReached = 1; state.stars = { 0: 3 };
    startLevel(1);
    const { path, upto } = walkSolutionTo(0.46);
    state.elapsed = 36.2;
    state.steps = 54;
    state.shards.slice(0, 3).forEach((sh) => { sh.taken = true; });
    state.shardsTaken = 3;
    placeWardenAtCell(state.wardens[0], path[Math.min(upto + 5, path.length - 2)]);
    if (state.wardens[1]) placeWardenAtCell(state.wardens[1], path[Math.max(2, upto - 8)]);
    state.bestTime = state.parTime + 11.8;
    state.screen = 'play';
  }
}

// Walk the solution path to a fraction of its length, revealing fog and
// inking the map exactly as real play would.
function walkSolutionTo(fraction) {
  const path = findPath(state.maze, state.maze.start, state.maze.exit);
  const upto = Math.max(1, Math.floor(path.length * fraction));
  for (let i = 0; i < upto; i++) {
    revealAround(path[i].x + 0.5, path[i].y + 0.5);
    // Peek down side branches the keeper would have glanced into.
    const cell = state.maze.at(path[i].x, path[i].y);
    for (const [dx, dy, wall] of [[0, -1, 'n'], [1, 0, 'e'], [0, 1, 's'], [-1, 0, 'w']]) {
      if (!cell.walls[wall]) revealAround(path[i].x + dx + 0.5, path[i].y + dy + 0.5, 1.9);
    }
  }
  const here = path[Math.min(upto, path.length - 1)];
  const next = path[Math.min(upto + 1, path.length - 1)];
  state.player.x = here.x + 0.5 + (next.x - here.x) * 0.35;
  state.player.y = here.y + 0.5 + (next.y - here.y) * 0.35;
  state.player.face = next.x >= here.x ? 1 : -1;
  state.player.moving = true;
  state.lastCell = { x: here.x, y: here.y };
  revealAround(state.player.x, state.player.y);
  return { path, upto };
}

// ---- main loop ----------------------------------------------------------------
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

loadProgress();
startLevel(0);
if (SHOT) stageShot();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = state.frozenTime ?? now / 1000;
  if (!SHOT) update(dt);
  const scale = Math.min(canvas.width / VIEW.w, canvas.height / VIEW.h);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#14224e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - VIEW.w * scale) / 2, (canvas.height - VIEW.h * scale) / 2);
  state.buttons = [];
  if (state.screen === 'title') {
    drawTitleFiveGardens(ctx, state, t);
  } else if (state.screen === 'win') {
    drawWinThreeStars(ctx, state, t);
  } else {
    drawBrightHedgeMaze(ctx, state, t);
    drawHudTimerStepsShards(ctx, state);
    drawParchmentFogMapPanel(ctx, state, t);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
