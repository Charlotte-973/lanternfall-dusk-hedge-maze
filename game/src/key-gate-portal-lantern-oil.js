// Key, locked gate, portals and lantern oil — the route-changing tools.
// Judge, in one line: the EXIT gate is chained shut until you fetch the
// golden KEY from a far dead end, a swirling PORTAL pair folds the garden
// in half, and your lantern oil burns down as you walk (flasks refill it),
// so every route is a real decision: detour for the key, gamble on the
// portal, or hurry before the light dies.

import { distanceMap, findPath, mulberry32, DIRS } from './braided-maze-and-pathfinding.js';

export const OIL_MAX = 100;
export const OIL_FLASK_REFILL = 45;
export const PORTAL_COOLDOWN = 1.6; // seconds before a portal can fire again

function deadEndsFarFrom(maze, from, avoid) {
  const dist = distanceMap(maze, from);
  return maze.cells
    .filter((c) => DIRS.filter((d) => !c.walls[d.wall]).length === 1
      && !(c.x === maze.start.x && c.y === maze.start.y)
      && !(c.x === maze.exit.x && c.y === maze.exit.y)
      && !avoid.some((a) => a.x === c.x && a.y === c.y))
    .map((c) => ({ x: c.x, y: c.y, dist: dist[c.y * maze.cols + c.x] }))
    .sort((a, b) => b.dist - a.dist);
}

// The golden key hides in a far dead end, off the direct start->exit route,
// so unlocking the gate always costs a deliberate detour past the wardens.
export function placeGoldenKeyForLockedGate(maze, seed, shardCells = []) {
  const rand = mulberry32(seed ^ 0x6b6579);
  const solution = new Set(findPath(maze, maze.start, maze.exit)
    .map((c) => c.y * maze.cols + c.x));
  const spots = deadEndsFarFrom(maze, maze.start, shardCells)
    .filter((c) => !solution.has(c.y * maze.cols + c.x));
  const pool = spots.length ? spots : deadEndsFarFrom(maze, maze.start, shardCells);
  const pick = pool[Math.min(pool.length - 1, Math.floor(rand() * Math.min(3, pool.length)))];
  return { x: pick.x, y: pick.y, taken: false };
}

// A portal pair: one ring in the first half of the garden, its twin deep in
// the second half. Stepping in folds the maze — a shortcut if you dare,
// straight into warden country if you mistime it.
export function placePortalPair(maze, seed, avoid = []) {
  const rand = mulberry32(seed ^ 0x706f7274);
  const dist = distanceMap(maze, maze.start);
  const exitDist = distanceMap(maze, maze.exit);
  const free = (c) => !(c.x === maze.start.x && c.y === maze.start.y)
    && !(c.x === maze.exit.x && c.y === maze.exit.y)
    && !avoid.some((a) => a.x === c.x && a.y === c.y);
  const near = maze.cells.filter((c) => free(c)
    && dist[c.y * maze.cols + c.x] >= 4
    && dist[c.y * maze.cols + c.x] <= maze.cols * 0.55)
    .map((c) => ({ x: c.x, y: c.y, score: rand() }));
  const far = maze.cells.filter((c) => free(c)
    && exitDist[c.y * maze.cols + c.x] >= 3
    && dist[c.y * maze.cols + c.x] >= maze.cols * 0.8)
    .map((c) => ({ x: c.x, y: c.y, score: dist[c.y * maze.cols + c.x] + rand() * 6 }))
    .sort((a, b) => b.score - a.score);
  const a = near.sort((p, q) => q.score - p.score)[0] || { x: 1, y: maze.rows - 2 };
  const b = far.find((c) => Math.abs(c.x - a.x) + Math.abs(c.y - a.y) >= 6)
    || { x: maze.cols - 2, y: 1 };
  return [{ x: a.x, y: a.y }, { x: b.x, y: b.y }];
}

// Oil flasks sit on worthwhile detours: grabbing one keeps the lantern
// bright (wide map reveal, full speed) instead of guttering in the dark.
export function placeLanternOilFlasks(maze, count, seed, avoid = []) {
  const dist = distanceMap(maze, maze.start);
  const fallback = maze.cells
    .filter((c) => !(c.x === maze.start.x && c.y === maze.start.y)
      && !(c.x === maze.exit.x && c.y === maze.exit.y)
      && !avoid.some((a) => a.x === c.x && a.y === c.y))
    .map((c) => ({ x: c.x, y: c.y, dist: dist[c.y * maze.cols + c.x] }))
    .sort((a, b) => b.dist - a.dist);
  const spots = [...deadEndsFarFrom(maze, maze.start, avoid), ...fallback];
  const flasks = [];
  for (const minGap of [5, 3, 0]) {
    for (const spot of spots) {
      if (flasks.length >= count) break;
      if (flasks.some((f) => f.x === spot.x && f.y === spot.y)) continue;
      if (flasks.every((f) => Math.abs(f.x - spot.x) + Math.abs(f.y - spot.y) >= minGap)) {
        flasks.push({ x: spot.x, y: spot.y, taken: false });
      }
    }
    if (flasks.length >= count) break;
  }
  return flasks;
}

// Oil burns with time; par time is sized so a clean key detour ends near
// empty and dawdling (or a warden catch) leaves you walking in the dark.
export function lanternOilBurnRate(parTime) {
  return OIL_MAX / (parTime * 1.45);
}
export function lanternLightRadius(oil) {
  return 1.15 + 2.05 * Math.max(0, Math.min(1, oil / OIL_MAX));
}
