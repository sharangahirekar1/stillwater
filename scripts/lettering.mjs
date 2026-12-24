// Hand-lettered pixel wordmark. Each horizontal run forms a row of the glyph.
import { writeFileSync } from 'node:fs';

const letters = {
  S: [
    '...#########..',
    '..###########.',
    '.#############',
    '.#####....####',
    '#####......###',
    '#####.........',
    '######........',
    '.########.....',
    '..##########..',
    '....#########.',
    '.......#######',
    '.........#####',
    '###.......####',
    '####.....#####',
    '#####....#####',
    '.############.',
    '..##########..',
    '...########...',
  ],
  t: [
    '...###....',
    '..####....',
    '..####....',
    '..####....',
    '##########',
    '##########',
    '##########',
    '..####....',
    '..####....',
    '..####....',
    '..####....',
    '..####..##',
    '..#####.##',
    '..########',
    '...######.',
    '....####..',
  ],
  i: [
    '#####.',
    '#####.',
    '.####.',
    '.####.',
    '.####.',
    '.####.',
    '.####.',
    '.####.',
    '.####.',
    '.####.',
    '######',
    '######',
  ],
  l: [
    '#####.',
    '#####.',
    '.####.',
    '.####.',
    '.####.',
    '.####.',
    '.####.',
    '.####.',
    '.####.',
    '.####.',
    '.####.',
    '.####.',
    '.####.',
    '.####.',
    '.####.',
    '.####.',
    '######',
    '######',
  ],
  w: [
    '####........####',
    '####........####',
    '####..####..####',
    '####..####..####',
    '####..####..####',
    '####..####..####',
    '####.######.####',
    '.#######.######.',
    '.##############.',
    '.######..######.',
    '..#####..#####..',
    '...###....###...',
  ],
  a: [
    '..########..',
    '.##########.',
    '.###...####.',
    '.......####.',
    '..#########.',
    '.##########.',
    '####...####.',
    '####...####.',
    '####..#####.',
    '###########.',
    '.######.####',
    '..####..####',
  ],
  e: [
    '...######...',
    '..########..',
    '.####..####.',
    '####....####',
    '############',
    '############',
    '####........',
    '####........',
    '#####....###',
    '.###########',
    '..#########.',
    '...#######..',
  ],
  r: [
    '#####..###',
    '##########',
    '.#########',
    '.#####.###',
    '.####.....',
    '.####.....',
    '.####.....',
    '.####.....',
    '.####.....',
    '.####.....',
    '######....',
    '######....',
  ],
};
let cursor = 3;
const mask = new Set();
const ink = (x, y) => x + y * 512;
let dot;
for (const letter of 'Stillwater') {
  const glyph = letters[letter];
  if (letter === 'i') dot = cursor;
  glyph.forEach((row, j) =>
    [...row].forEach((p, i) => {
      if (p === '#') mask.add(ink(cursor + i, 21 - glyph.length + j));
    })
  );
  cursor += glyph[0].length + 2;
}
const grid = Array.from({ length: 27 }, () => Array(cursor + 1).fill(''));
const paint = (x, y, c) => {
  if (grid[y]) grid[y][x] = c;
};
function layer(color, radius, offset, points = mask) {
  for (const pt of points)
    for (let dx = -radius; dx <= radius; dx++)
      for (let dy = -radius; dy <= radius; dy++) {
        if (radius > 1 && Math.abs(dx) + Math.abs(dy) === 2 * radius) continue;
        paint((pt % 512) + dx, Math.floor(pt / 512) + dy + offset, color);
      }
}
const dark = '#34213f';
layer(dark, 2, 3);
layer(dark, 2, 1);
layer(dark, 2, 0);
layer('#944254', 1, 2);
layer('#d3694d', 0, 2);
layer('#fa9960', 0, 1);
for (const pt of mask) {
  const x = pt % 512,
    y = Math.floor(pt / 512);
  const c = !mask.has(pt - 512)
    ? '#fffef2'
    : !mask.has(pt + 512)
      ? '#ffbb70'
      : y > 17
        ? '#ffdc91'
        : y > 14
          ? '#ffe9a6'
          : y > 11
            ? '#fff1bc'
            : '#fff7d0';
  paint(x, y, c);
}
// A red and ivory fishing float over the i.
const buoy = [
  '....k....',
  '...kck...',
  '..kkckk..',
  '.krrrrrk.',
  'krwwrrrdk',
  'krwrrrddk',
  'krrrrdddk',
  'kwwwwwbbk',
  '.kwwbbbk.',
  '..kkkkk..',
];
const colors = { k: dark, c: '#ffd699', w: '#fffeed', b: '#f5bc86', d: '#ca3c3d', r: '#ff6250' };
buoy.forEach((row, y) =>
  [...row].forEach((pt, x) => {
    if (pt !== '.') paint(dot + x - 1, y, colors[pt]);
  })
);
const paths = {};
grid.forEach((row, y) => {
  for (let x = 0; x < row.length; x++) {
    const color = row[x];
    if (!color) continue;
    let end = x + 1;
    while (row[end] === color) end++;
    paths[color] = (paths[color] || '') + 'M' + x + ' ' + y + 'h' + (end - x) + 'v1H' + x + 'z';
    x = end - 1;
  }
});
const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
  (cursor + 1) +
  ' 27" shape-rendering="crispEdges">' +
  Object.entries(paths)
    .map(([color, d]) => '<path fill="' + color + '" d="' + d + '"/>')
    .join('') +
  '</svg>\n';
writeFileSync(new URL('../public/art/stillwater.svg', import.meta.url), svg);
