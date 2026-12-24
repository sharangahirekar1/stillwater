const canvas = document.querySelector('#scene');
const ctx = canvas.getContext('2d');
const portrait = matchMedia('(max-aspect-ratio: 9/10)');
let w, h, scale, small, rod, lantern, water;
const dots = Array.from({ length: 55 }, (_, i) => ({
  x: Math.random(),
  y: Math.random(),
  speed: 0.3 + Math.random() * 0.6,
  phase: i * 5.17,
}));
const TAU = 2 * Math.PI;
const round = Math.round;
function rect(x, y, width, height, color) {
  ctx.fillStyle = color;
  ctx.fillRect(round(x), round(y), round(width), round(height));
}
function resize() {
  const r = canvas.getBoundingClientRect();
  small = portrait.matches;
  // The line and glow origins are points on each hand-placed scene.
  w = canvas.width = small ? 455 : 836;
  h = canvas.height = small ? 863 : 470;
  scale = Math.max(1, Math.min(1.32, (small ? 520 : 1200) / r.width));
  rod = small ? [244, 440] : [339, 206];
  lantern = small ? [53, 517] : [98, 294];
  water = small ? 0.64 : 0.695;
}
new ResizeObserver(resize).observe(canvas);
resize();

function star(x, y, r, color) {
  rect(x, y - r, 1, 2 * r + 1, color);
  rect(x - r, y, 2 * r + 1, 1, color);
  if (r > 3) rect(x - 1, y - 1, 3, 3, color);
}
function atmosphere(t, quiet) {
  const [x, y] = lantern,
    glow = ctx.createRadialGradient(x, y, 2, x, y, 27);
  glow.addColorStop(0, '#ffed7ea1');
  glow.addColorStop(1, '#ffac3800');
  ctx.globalAlpha = 0.86 + Math.sin(t * 4) * 0.09 + Math.cos(t * 5.5) * 0.05;
  rect(x - 27, y - 27, 54, 54, glow);
  for (let i = 0; i < dots.length; i++) {
    const d = dots[i],
      f = t * d.speed + d.phase;
    if (i < 34) {
      // Points of reflected sunlight.
      const sx = w * (d.x * 0.57 + 0.35) + Math.sin(f * 0.4) * 8;
      const sy = h * ((small ? 0.604 : 0.64) + d.y * (small ? 0.094 : 0.19));
      ctx.globalAlpha = Math.pow(Math.max(0, Math.sin(f * 2)), 4) * 0.84;
      if (i % 5 === 0) star(sx, sy, 3, '#fff6ae');
      else rect(sx, sy, 2 + d.speed * 7, 1, '#ffed9e');
    } else {
      const dx = i % 2 === 0 ? d.x * 0.23 : 1 - d.x * 0.22;
      const sx = dx * w + Math.sin(f) * 11,
        sy = (0.76 + d.y * 0.24) * h + Math.cos(f * 0.85) * 8;
      ctx.globalAlpha = (1 + Math.cos(f * 1.6)) * 0.44;
      rect(sx - 1, sy - 1, 4, 4, '#ffad3d48');
      rect(sx, sy, 2, 2, '#ffed73');
    }
  }
  ctx.globalAlpha = 1;
}
function ripples(x, y, t, level) {
  for (let i = 0; i < 3; i++) {
    const p = (t * 0.37 + i / 3) % 1;
    const rx = (6 + 34 * p + level * 8) * scale;
    ctx.globalAlpha = (1 - p) * 0.9;
    for (let a = 0; a < TAU; a += 1 / rx) {
      if (Math.cos(3 * a + t + i) > 0.85) continue;
      rect(x + Math.cos(a) * rx, y + Math.sin(a) * rx * 0.18, 1.5, 1, '#fff2c9');
    }
  }
  ctx.globalAlpha = 1;
}
function buoy(x, y, z) {
  const palette = { k: '#38213e', w: '#fff7d5', r: '#ff5842', b: '#e3a079', s: '#be3144' };
  const rows = [
    '....k....',
    '....k....',
    '...kkk...',
    '..krrrk..',
    '.krwrrsk.',
    'krwrrrssk',
    'krrrrrssk',
    'kwwwwwbbk',
    '.kwwwbbk.',
    '..kkkkk..',
  ];
  const unit = z;
  rows.forEach((row, j) =>
    [...row].forEach((c, i) => {
      if (c !== '.')
        rect(x + (i - 4.5) * unit, y + (j - 9) * unit, Math.ceil(unit), Math.ceil(unit), palette[c]);
    })
  );
}
export function draw(t, { reduced, playing, level, count, bite }) {
  if (reduced) t = 0;
  ctx.clearRect(0, 0, w, h);
  atmosphere(t, reduced);
  const travel = playing ? Math.min(1, (count + level * 0.4) / 3) : 0;
  const x =
    ((small ? 0.688 : 0.572) - travel * (small ? 0.22 : 0.197)) * w +
    (reduced ? 0 : Math.sin(t * 1.1) * 2);
  const y = water * h + (playing ? 8 : 0) - level * (small ? 18 : 15) + Math.sin(t * 2.5) * 1.7;
  const z = scale * 1.43;
  const [rx, ry] = rod;
  ctx.beginPath();
  ctx.moveTo(rx, ry);
  ctx.quadraticCurveTo(x - (x - rx) * 0.13, ry + (y - ry) * 0.17, x, y - 8 * z);
  ctx.lineWidth = 1.05;
  ctx.strokeStyle = '#482741c4';
  ctx.stroke();
  ctx.translate(0, 1);
  ctx.strokeStyle = '#fff0c584';
  ctx.lineWidth = 0.58;
  ctx.stroke();
  ctx.translate(0, -1);
  ripples(x, y, t, level);
  if (playing) {
    const fx = round(x + (reduced ? 24 : Math.sin(t * 0.8) * 22)),
      fy = round(y + 12 + Math.cos(t) * 2);
    ctx.globalAlpha = 0.44;
    rect(fx - 10, fy - 2, 17, 4, '#3d2758');
    rect(fx - 7, fy - 3, 13, 6, '#3d2758');
    rect(fx + 7, fy - 3, 3, 6, '#3d2758');
    rect(fx + 10, fy - 4, 2, 8, '#3d2758');
    ctx.globalAlpha = 1;
  }
  buoy(x, y, z);
  if (bite > 0 && !reduced) {
    for (let i = -4; i <= 4; i++) {
      const p = 1 - bite;
      rect(x + i * 7 * p, y - 40 * p * (1 - p) * (2 + (i % 3) * 0.4), 2, 3, '#fff9c7');
    }
  }
}
