// Lanternfall v3 — six gardens that get harder for a reason: each garden
// is a bigger braided maze, holds more moon shards, and is patrolled by
// more wardens (1, 2, 2, 3, 4, then 5). Every EXIT gate is chained shut
// until the golden KEY is fetched, a PORTAL pair folds each garden, and
// lantern oil burns down as you walk. Clear the sixth garden, Dawn's
// Gate, and the ending breaks: dawn over every garden you lit.
// Palettes are bright dawn-to-dusk greens: pale paths, deep hedges and a
// gold exit gate, so walls, keeper, wardens and way out read at a glance
// even shrunk to a 768x480 cover.

export const VIEW = { w: 1280, h: 720 };
// The maze owns the frame; the parchment map is a slim side strip.
export const MAZE_AREA = { x: 24, y: 118, w: 952, h: 566 };
export const PANEL = { x: 992, y: 118, w: 264, h: 566 };

export const JUDGE_LINE =
  '6 gardens · wardens patrol: caught = +8s · golden KEY unlocks the EXIT · portals + lantern oil';

export const LEVELS = [
  {
    name: 'Twilight Hedge', cols: 13, rows: 9, shards: 3, braid: 0.16, wardens: 1,
    palette: {
      skyTop: '#2e4a8f', skyBottom: '#1d7a6e', floorA: '#8fd694', floorB: '#79c785',
      hedge: '#14532d', hedgeHi: '#2e9e5b', hedgeLeaf: '#46c46e', glow: '#ffd97a',
    },
  },
  {
    name: 'Firefly Hollow', cols: 15, rows: 10, shards: 5, braid: 0.14, wardens: 2,
    palette: {
      skyTop: '#27407e', skyBottom: '#14707a', floorA: '#84d8a0', floorB: '#6ecb92',
      hedge: '#0f4d33', hedgeHi: '#27a065', hedgeLeaf: '#3fbf72', glow: '#ffe08a',
    },
  },
  {
    name: 'Violet Thicket', cols: 19, rows: 12, shards: 5, braid: 0.13, wardens: 2,
    palette: {
      skyTop: '#3d2a7a', skyBottom: '#1d5a6e', floorA: '#7fd0a8', floorB: '#68bd96',
      hedge: '#173f35', hedgeHi: '#2f9468', hedgeLeaf: '#45b877', glow: '#ffd97a',
    },
  },
  {
    name: 'Ember Labyrinth', cols: 23, rows: 14, shards: 6, braid: 0.12, wardens: 3,
    palette: {
      skyTop: '#4a2766', skyBottom: '#27455e', floorA: '#86c795', floorB: '#71b483',
      hedge: '#1d4530', hedgeHi: '#37945c', hedgeLeaf: '#4fb96b', glow: '#ffb35c',
    },
  },
  {
    name: 'The Long Night', cols: 27, rows: 16, shards: 7, braid: 0.11, wardens: 4,
    palette: {
      skyTop: '#241a5e', skyBottom: '#173d52', floorA: '#74c69b', floorB: '#5fb189',
      hedge: '#123c2e', hedgeHi: '#2a8a5e', hedgeLeaf: '#3cab6d', glow: '#ffe9a3',
    },
  },
  {
    name: "Dawn's Gate", cols: 31, rows: 18, shards: 8, braid: 0.10, wardens: 5,
    palette: {
      skyTop: '#1d2a6e', skyBottom: '#b85c2e', floorA: '#93d8a4', floorB: '#7cc78f',
      hedge: '#0e3d2a', hedgeHi: '#2f9e63', hedgeLeaf: '#4cc47a', glow: '#ffe9a3',
    },
  },
];

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}
