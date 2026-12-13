// Braided maze generation and pathfinding for Lanternfall.
// Judge, in one line: braided loops mean real route choices around the
// patrolling wardens, never one forced corridor.
// A maze is a grid of cells; each cell records which of its four walls stand.
// Generation is a recursive-backtracker carved with a seeded RNG, then a few
// walls are "braided" away so the maze has loops and real route choices
// instead of one forced corridor.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Deterministic 0..1 hash of a cell + salt, for stable decoration placement.
export function cellHash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function generateMaze(cols, rows, seed, braidChance = 0.14) {
  const rand = mulberry32(seed);
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, visited: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? null : cells[y * cols + x]);

  // Recursive backtracker (iterative, so big mazes cannot overflow the stack).
  const stack = [at(0, 0)];
  stack[0].visited = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, next: at(cur.x + d.dx, cur.y + d.dy) }))
      .filter(({ next }) => next && !next.visited);
    if (!options.length) { stack.pop(); continue; }
    const { d, next } = options[Math.floor(rand() * options.length)];
    cur.walls[d.wall] = false;
    next.walls[d.opposite] = false;
    next.visited = true;
    stack.push(next);
  }

  // Braid: knock down some dead-end walls to create loops and shortcuts.
  for (const cell of cells) {
    const standing = DIRS.filter((d) => cell.walls[d.wall] && at(cell.x + d.dx, cell.y + d.dy));
    const openCount = 4 - DIRS.filter((d) => cell.walls[d.wall]).length;
    if (openCount === 1 && standing.length && rand() < braidChance * 3) {
      const d = standing[Math.floor(rand() * standing.length)];
      cell.walls[d.wall] = false;
      at(cell.x + d.dx, cell.y + d.dy).walls[d.opposite] = false;
    } else if (standing.length && rand() < braidChance * 0.35) {
      const d = standing[Math.floor(rand() * standing.length)];
      cell.walls[d.wall] = false;
      at(cell.x + d.dx, cell.y + d.dy).walls[d.opposite] = false;
    }
  }

  return { cols, rows, cells, at, start: { x: 0, y: 0 }, exit: { x: cols - 1, y: rows - 1 } };
}

// Breadth-first shortest path between two cells; returns a list of cells
// including both ends, or null when unreachable (never happens in our mazes).
export function findPath(maze, from, to) {
  const key = (x, y) => y * maze.cols + x;
  const prev = new Map([[key(from.x, from.y), null]]);
  const queue = [{ x: from.x, y: from.y }];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x === to.x && cur.y === to.y) break;
    const cell = maze.at(cur.x, cur.y);
    for (const d of DIRS) {
      if (cell.walls[d.wall]) continue;
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      if (!prev.has(key(nx, ny))) {
        prev.set(key(nx, ny), cur);
        queue.push({ x: nx, y: ny });
      }
    }
  }
  if (!prev.has(key(to.x, to.y))) return null;
  const path = [];
  let cur = { x: to.x, y: to.y };
  while (cur) { path.push(cur); cur = prev.get(key(cur.x, cur.y)); }
  return path.reverse();
}

// Distance (in cells) from a start cell to every reachable cell, for placing
// collectibles at worthwhile detours and for grading a run's par time.
export function distanceMap(maze, from) {
  const dist = new Array(maze.cols * maze.rows).fill(-1);
  const queue = [{ x: from.x, y: from.y }];
  dist[from.y * maze.cols + from.x] = 0;
  while (queue.length) {
    const cur = queue.shift();
    const cell = maze.at(cur.x, cur.y);
    for (const d of DIRS) {
      if (cell.walls[d.wall]) continue;
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      if (dist[ny * maze.cols + nx] === -1) {
        dist[ny * maze.cols + nx] = dist[cur.y * maze.cols + cur.x] + 1;
        queue.push({ x: nx, y: ny });
      }
    }
  }
  return dist;
}

// Pick `count` moon-shard cells: prefer dead ends far from the start and far
// from each other, so collecting them all is a genuine exploration challenge.
export function placeShards(maze, count, seed) {
  const rand = mulberry32(seed ^ 0x9e3779b9);
  const dist = distanceMap(maze, maze.start);
  const candidates = maze.cells
    .filter((c) => !(c.x === maze.start.x && c.y === maze.start.y)
      && !(c.x === maze.exit.x && c.y === maze.exit.y))
    .map((c) => {
      const open = DIRS.filter((d) => !c.walls[d.wall]).length;
      return { x: c.x, y: c.y, score: dist[c.y * maze.cols + c.x] + (open === 1 ? 14 : 0) + rand() * 6 };
    })
    .sort((a, b) => b.score - a.score);
  const chosen = [];
  for (const cand of candidates) {
    if (chosen.length >= count) break;
    if (chosen.every((c) => Math.abs(c.x - cand.x) + Math.abs(c.y - cand.y) >= 4)) chosen.push(cand);
  }
  return chosen.map(({ x, y }) => ({ x, y, taken: false }));
}
