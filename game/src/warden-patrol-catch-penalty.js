// Warden patrol — the wrong turn that costs something.
// Each warden walks a real route through the maze (a shortest path between
// two far-apart garden cells, ping-ponged forever), slower than the keeper
// but impossible to ignore: touch one and the run pays +8 seconds, drops a
// moon shard back where it was found, and the keeper is whisked to the
// start stone while the warden keeps patrolling. Route choice, timing a
// crossing, and the Shift hurry all suddenly matter.

import { findPath, distanceMap, mulberry32 } from './braided-maze-and-pathfinding.js';

export const CATCH_TIME_PENALTY = 8; // seconds added to the timed run
export const CATCH_RADIUS = 0.52;    // cells; closer than this is caught

// Pick patrol anchors: far from the start, far from each other, never on
// the exit cell, so wardens guard the middle of the garden, not the gate.
export function spawnPatrollingWardens(maze, count, seed, levelIndex = 0) {
  const rand = mulberry32(seed ^ 0x77aa31);
  const dist = distanceMap(maze, maze.start);
  const far = maze.cells
    .filter((c) => dist[c.y * maze.cols + c.x] > maze.cols * 0.55
      && !(c.x === maze.exit.x && c.y === maze.exit.y))
    .map((c) => ({ x: c.x, y: c.y, score: dist[c.y * maze.cols + c.x] + rand() * 8 }))
    .sort((a, b) => b.score - a.score);
  const anchors = [];
  for (const cand of far) {
    if (anchors.length >= count * 2) break;
    if (anchors.every((a) => Math.abs(a.x - cand.x) + Math.abs(a.y - cand.y) >= 5)) {
      anchors.push(cand);
    }
  }
  const wardens = [];
  for (let i = 0; i < count; i++) {
    const a = anchors[i * 2] || { x: maze.cols - 2, y: 1 };
    const b = anchors[i * 2 + 1] || { x: 1, y: maze.rows - 2 };
    const route = findPath(maze, a, b) || [a, b];
    wardens.push({
      x: a.x + 0.5, y: a.y + 0.5,
      route, routeIndex: 1, routeDir: 1,
      speed: 1.55 + levelIndex * 0.18 + i * 0.12, // cells/s; keeper runs 3.4
      face: 1, phase: rand() * Math.PI * 2,
    });
  }
  return wardens;
}

// Advance every warden along its patrol route, ping-ponging at the ends.
export function advanceWardenPatrols(wardens, dt) {
  for (const w of wardens) {
    let budget = w.speed * dt;
    while (budget > 0 && w.route.length > 1) {
      const target = w.route[w.routeIndex];
      const tx = target.x + 0.5, ty = target.y + 0.5;
      const dx = tx - w.x, dy = ty - w.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.001) {
        stepRouteIndex(w);
        continue;
      }
      const step = Math.min(d, budget);
      w.x += (dx / d) * step;
      w.y += (dy / d) * step;
      if (Math.abs(dx) > 0.01) w.face = dx > 0 ? 1 : -1;
      budget -= step;
      if (step >= d - 0.001) stepRouteIndex(w);
    }
  }
}

function stepRouteIndex(w) {
  w.routeIndex += w.routeDir;
  if (w.routeIndex >= w.route.length) {
    w.routeDir = -1;
    w.routeIndex = Math.max(0, w.route.length - 2);
  } else if (w.routeIndex < 0) {
    w.routeDir = 1;
    w.routeIndex = Math.min(1, w.route.length - 1);
  }
}

// The warden touching the keeper right now, or null.
export function wardenCatchingKeeper(wardens, player) {
  for (const w of wardens) {
    if (Math.hypot(w.x - player.x, w.y - player.y) < CATCH_RADIUS) return w;
  }
  return null;
}

// Stage a warden at a chosen maze cell for a screenshot, keeping its real
// patrol route (the next frame of real play would walk it from there).
export function placeWardenAtCell(warden, cell) {
  warden.x = cell.x + 0.5;
  warden.y = cell.y + 0.5;
  let best = 0, bestD = Infinity;
  warden.route.forEach((c, i) => {
    const d = Math.abs(c.x - cell.x) + Math.abs(c.y - cell.y);
    if (d < bestD) { bestD = d; best = i; }
  });
  warden.routeIndex = Math.min(best + 1, warden.route.length - 1);
  warden.routeDir = 1;
}
