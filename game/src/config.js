// Lanternfall level definitions and screen layout.
// Five gardens, each larger and later into the night than the last; the
// palette deepens from teal dusk to ember violet as you descend.

export const VIEW = { w: 1280, h: 720 };
export const MAZE_AREA = { x: 34, y: 96, w: 852, h: 588 };
export const PANEL = { x: 910, y: 96, w: 336, h: 588 };

export const LEVELS = [
  {
    name: 'Twilight Hedge', cols: 13, rows: 9, shards: 3, braid: 0.16,
    palette: {
      skyTop: '#1b2a52', skyBottom: '#0d3b3a', floorA: '#3a8563', floorB: '#327557',
      hedge: '#1d5a3a', hedgeHi: '#3d9c60', hedgeLeaf: '#3f9d63', glow: '#ffd97a',
    },
  },
  {
    name: 'Firefly Hollow', cols: 17, rows: 11, shards: 5, braid: 0.14,
    palette: {
      skyTop: '#16224a', skyBottom: '#0a3340', floorA: '#33806b', floorB: '#2a6f5c',
      hedge: '#1a5238', hedgeHi: '#37915f', hedgeLeaf: '#37a06b', glow: '#ffe08a',
    },
  },
  {
    name: 'Violet Thicket', cols: 21, rows: 13, shards: 5, braid: 0.13,
    palette: {
      skyTop: '#241a4e', skyBottom: '#12303e', floorA: '#38776b', floorB: '#30665c',
      hedge: '#245044', hedgeHi: '#438a6b', hedgeLeaf: '#4aa377', glow: '#ffd97a',
    },
  },
  {
    name: 'Ember Labyrinth', cols: 25, rows: 15, shards: 6, braid: 0.12,
    palette: {
      skyTop: '#2c183f', skyBottom: '#1d2438', floorA: '#406f5e', floorB: '#375f50',
      hedge: '#2c4f3a', hedgeHi: '#4d8a5c', hedgeLeaf: '#57a86b', glow: '#ffb35c',
    },
  },
  {
    name: 'The Long Night', cols: 29, rows: 17, shards: 7, braid: 0.11,
    palette: {
      skyTop: '#120f33', skyBottom: '#0c1d30', floorA: '#33665f', floorB: '#2b5751',
      hedge: '#1f453c', hedgeHi: '#3a7a5e', hedgeLeaf: '#3f9168', glow: '#ffe9a3',
    },
  },
];

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}
