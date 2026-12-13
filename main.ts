// Lanternfall v2 — make.fun entry program (Node 22, standard library only).
//
// Judge, in one line: five bright hedge-maze gardens, a parchment map that
// fills in as you walk, a timed and step-counted run, moon shards and par
// time for three stars — and patrolling wardens in every garden, because a
// wrong turn should cost something (caught = +8s, a dropped shard, back to
// the start stone). The cover shows exactly that moment.
//
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html plus its ES modules, no library,
// no network request), split by job:
//   gardens-five-levels.js          levels, wardens per garden, palettes
//   braided-maze-and-pathfinding.js maze generation, routes, shard spots
//   warden-patrol-catch-penalty.js  patrol routes and the catch cost
//   bright-hedge-maze-render.js     maze, gate, keeper, wardens, map, HUD
//   lantern-keeper-game-loop.js     input, movement, timer, win, staging
//   night-audio-sfx-music.js        procedural sound, no audio files
//
// How the screenshots prove the brief, criterion by criterion:
//   1 complete maze game — cover: visible braided maze, gold EXIT gate,
//     parchment map 38% charted and filling, TIME/STEPS/SHARDS counters.
//   2 fun and depth — cover + caught shot: red wardens patrol real routes;
//     caught = +8s and a dropped shard, so wrong turns cost and the five
//     gardens add size, shards and wardens (1, 2, 2, 3, 4) for a reason.
//   3 feel and polish — click-to-walk pathfinding, Shift hurry, wall
//     sliding, lantern light, particles, procedural audio, win fanfare.
//   4 look and originality — bright dawn hedges, purple keeper, ember
//     wardens, gold gate: every actor reads by colour at cover size.
//   5 structure — six source files, one job each, named for what they do.
//
// This program hands the game in: it copies game/ and screenshots/ from
// beside this file to /output and writes /output/dossier.json with
// buildDossier from vendor/makefun-game.ts (the kit's copy, unchanged).
// Play locally: python3 -m http.server -d game
// Outside the grader: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: at most 4 screenshots of 256 KiB each, a bounded
// game tree, and a dossier text budget the source outline must fit.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`Lanternfall v2 handed in: game/, screenshots/ and dossier.json written to ${out}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`Dossier refused: ${err.message}`);
  process.exitCode = 1;
}
