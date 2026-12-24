// Pixel icons use integer coordinates so they can be drawn at any UI scale.
const paths = {
  play: 'M4 2h3v2h3v2h3v2h3v4h-3v2h-3v2H7v2H4z',
  question:
    'M6 1h8v2h3v2h2v10h-2v2h-3v2H6v-2H3v-2H1V5h2V3h3zM7 5v2H6v2h3V7h3v2h-2v1H9v3h2v-2h2v-1h1V6h-1V5zM9 14v2h2v-2z',
  mute: 'M1 7h4V5h2V3h3v14H7v-2H5v-2H1zM12 7h2v2h2V7h2v2h-2v2h2v2h-2v-2h-2v2h-2v-2h2V9h-2z',
  sound:
    'M1 7h4V5h2V3h3v14H7v-2H5v-2H1zM12 6h2v2h1v4h-1v2h-2v-3h1V9h-1zM15 3h2v2h1v2h1v6h-1v2h-1v2h-2v-2h1v-2h1V7h-1V5h-1z',
  gear: 'M8 1h4v2h3V2h2v2h1v2h-1v2h2v4h-2v2h1v2h-1v2h-2v-1h-3v2H8v-2H5v1H3v-2H2v-2h1v-2H1V8h2V6H2V4h1V2h2v1h3zM8 6v1H7v1H6v4h1v1h1v1h4v-1h1v-1h1V8h-1V7h-1V6z',
  close: 'M3 3h3v2h2v2h4V5h2V3h3v3h-2v2h-2v4h2v2h2v3h-3v-2h-2v-2H8v2H6v2H3v-3h2v-2h2V8H5V6H3z',
  pause: 'M4 3h4v14H4zM12 3h4v14h-4z',
  stop: 'M3 3h14v14H3z',
  camera: 'M1 4h12v3h2V6h2V5h2v10h-2v-1h-2v-1h-2v3H1zM3 6v8h8V6z',
  nocam:
    'M1 2h2v2h2v2h2v2h2v2h2v2h2v2h2v2h2v2h-3v-2H1V7h2v7h8v-2H9v-2H7V8H5V6H3V4H1zM7 4h6v3h2V6h2V5h2v10h-2v-2h-2v-2h-2V9h-2V6H7z',
  hand: 'M7 1h4v6h2v1h3v1h2v6h-2v3H7v-2H5v-2H3v-2H2V9h3v1h2zM9 3v9H6v-1H4v1h2v2h2v2h6v-2h2v-3h-2v-1h-3V9h-1V3z',
  key: 'M0 4h20v12H0zM2 6v8h16V6zM3 7h2v2H3zm4 0h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2zM5 11h10v2H5z',
  check: 'M1 10h3v2h2v2h2v-2h2v-2h2V8h2V6h2V4h3v4h-2v2h-2v2h-2v2h-2v2H9v2H6v-2H4v-2H2v-2H1z',
  home: 'M1 9h2V7h2V5h2V3h2V1h2v2h2v2h2v2h2v2h2v3h-3v6h-5v-5H9v5H4v-6H1z',
  star: 'M9 0h2v5h2v2h2v2h5v2h-5v2h-2v2h-2v5H9v-5H7v-2H5v-2H0V9h5V7h2V5h2z',
  back: 'M2 9h2V7h2V5h2V3h3v3H9v2H7v1h11v3H7v1h2v2h2v3H8v-2H6v-2H4v-2H2z',
  lock: 'M6 1h8v2h2v5h2v10H2V8h2V3h2zM7 4v4h6V4zm2 7v4h2v-4z',
};
const book =
  '<path fill="#3d2a3f" d="M4 1h13v2h1v15H4v-1H2V3h2z"/><path fill="#b16041" d="M4 3h12v10H4z"/><path fill="#88403b" d="M4 3h2v10H4z"/><path fill="#e99c59" d="M7 3h9v1H7z"/><path fill="#fff1be" d="M4 14h12v2H4zM10 6h3v1h1v2h-1v1h-3V9H9V7h1zM14 7h1v2h-1z"/><path fill="#d84540" d="M7 14h3v5H7z"/>';
export function icon(name) {
  return (
    '<svg class="icon" aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" shape-rendering="crispEdges">' +
    (name === 'book' ? book : '<path fill-rule="evenodd" d="' + paths[name] + '"/>') +
    '</svg>'
  );
}

export const fish = [
  [
    'Peachfin',
    'Common',
    'A tiny flash of sunset, right under the dock.',
    9,
    18,
    'ff9550',
    'cd4a39',
    'ffdc75',
    'fff4cf',
    0,
  ],
  [
    'Moss Perch',
    'Common',
    'Its green stripes blend into the reeds.',
    18,
    35,
    '8ac579',
    '347074',
    'ffd36a',
    'fff7bd',
    1,
  ],
  [
    'Blue Darter',
    'Common',
    'It skips between the shadows of lily pads.',
    11,
    24,
    '61c9e0',
    '4567ac',
    '84eff3',
    'ffe5c5',
    2,
  ],
  [
    'Rose Koi',
    'Uncommon',
    'No two have the same patchwork of pink scales.',
    24,
    50,
    'fff2da',
    'e25960',
    'ff9459',
    'fff8dc',
    3,
  ],
  [
    'Lemon Sunfish',
    'Uncommon',
    'It follows the last sunbeam across the lake.',
    15,
    29,
    'ffd95c',
    'db762e',
    'ffa342',
    'fff5ac',
    1,
  ],
  [
    'Amethyst Bass',
    'Uncommon',
    'In the deep water, its fins shimmer like glass.',
    28,
    55,
    'b796ea',
    '7051ac',
    'fcaaea',
    'fcdfef',
    0,
  ],
  [
    'Star Trout',
    'Rare',
    'Its pale spots look like the first stars at dusk.',
    25,
    48,
    '5475ac',
    '413e86',
    '89dadf',
    'f9f2cd',
    2,
  ],
  [
    'Ember Carp',
    'Rare',
    'A glowing tail gives it away in the twilight.',
    31,
    61,
    'f55e43',
    'a33253',
    'ffb143',
    'fff0b6',
    3,
  ],
  [
    'Moonveil',
    'Legendary',
    'A silver visitor from the deepest part of the lake.',
    41,
    80,
    'a3e8f1',
    '6381db',
    'f7d6ff',
    'fffcf2',
    4,
  ],
].map(([name, rarity, description, min, max, body, shade, fin, belly, shape], id) => ({
  id,
  name,
  rarity,
  description,
  min,
  max,
  body,
  shade,
  fin,
  belly,
  shape,
}));
const body = [
  '..........kkkk...........',
  '.........kffffkk.........',
  '.......kkkssssskk........',
  '.....kkbbbsssssskkk....kk',
  '...kkbbbhbbbbbbbbskk.kkfk',
  '..kbbhhbbbbbbbbbbbbsksffk',
  '.kbbbbbbbbbbbbbbbbbbbsfk.',
  'kbbbwkkbbbbbbssbbbbbbssk.',
  'kbbbkkkbbbbssfffbbbbbsfk.',
  '.kbbbbbbbbkffffbbbbbksffk',
  'kbbbsbbbbbbksfbbbbkk.kkfk',
  '.kkbeeeeeeeeekeeek.....kk',
  '...kkkeeeeeeeeekk........',
  '......kkkkkkkkk..........',
  '..........kkk............',
];
export function sprite(id, locked = false) {
  const f = fish[id],
    colors = {
      k: '#342441',
      s: '#' + f.shade,
      b: '#' + f.body,
      f: '#' + f.fin,
      e: '#' + f.belly,
      h: '#fff8bb',
      w: '#ffffff',
    };
  const grid = body.map((row) => [...row]);
  const dab = (x, y, c) => {
    if (grid[y]?.[x] === 'b') grid[y][x] = c;
  };
  if (f.shape === 1)
    for (const x of [9, 13, 17])
      for (let y = 4; y < 9; y++) {
        dab(x, y, 's');
        if (y < 7) dab(x + 1, y, 's');
      }
  if (f.shape === 2 || id === 8)
    for (const [x, y] of [
      [9, 5],
      [12, 4],
      [16, 5],
      [8, 8],
      [11, 7],
      [14, 6],
      [17, 8],
      [19, 6],
      [11, 10],
      [16, 10],
    ])
      dab(x, y, 'h');
  if (f.shape === 3)
    for (const [x, y] of [
      [7, 5],
      [14, 4],
      [18, 7],
      [9, 9],
    ])
      for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) dab(x + i, y + j, 's');
  if (f.shape === 4) {
    grid[0] = [...'........kkkkkkk......kkk.'];
    grid[1] = [...'.........kfffffkk...kffk.'];
    grid[2] = [...'.......kkksssssskk..kfk..'];
  }
  const paths = {};
  grid.forEach((row, y) =>
    row.forEach((c, x) => {
      if (c !== '.') {
        let key = locked ? '#a68b80' : colors[c];
        paths[key] = (paths[key] || '') + 'M' + x + ' ' + y + 'h1v1h-1z';
      }
    })
  );
  return (
    '<svg class="fish" aria-hidden="true" viewBox="0 0 25 15" shape-rendering="crispEdges">' +
    Object.entries(paths)
      .map(([c, d]) => '<path fill="' + c + '" d="' + d + '"/>')
      .join('') +
    '</svg>'
  );
}
