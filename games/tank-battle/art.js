import { SIZE, BASE } from './engine.js';

const T = 16;
const ground = ['#263635', '#233641', '#24392f', '#343134', '#323b36', '#23363d', '#2f3243'];

export function drawTank(c, cx, cy, dir, kind, time, moving = false) {
  const player = kind === 'player',
    heavy = kind === 'heavy',
    scout = kind === 'scout';
  const base = player ? '#d9a84d' : heavy ? '#9c83b9' : scout ? '#e2b4a2' : '#cb7e6c';
  const hi = player ? '#ffe4a0' : heavy ? '#e2c6f3' : scout ? '#ffe4c2' : '#ffb395';
  const dark = player ? '#846039' : heavy ? '#625777' : '#825656';
  c.save();
  c.translate(Math.round(cx), Math.round(cy));
  c.rotate((dir * Math.PI) / 2);
  const r = (x, y, w, h, color) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  r(-7, -6, 14, 13, '#172326');
  for (const x of [-7, 4]) {
    r(x, -6, 3, 12, '#465151');
    for (let n = 0; n < 5; n++)
      r(x, -6 + n * 2 + (moving ? Math.floor(time * 12) % 2 : 0), 3, 1, '#83918b');
  }
  r(-4, -6, 8, 11, dark);
  r(-4, -6, 8, 8, base);
  r(-4, -6, 1, 7, hi);
  r(-3, 4, 6, 1, '#574d40');
  r(-4, -3, 8, 7, '#343c39');
  r(-3, -4, 6, 6, base);
  r(-3, -4, 6, 1, hi);
  r(-1, -8, 3, 7, dark);
  r(-1, -8, 2, 6, hi);
  r(1, 0, 2, 2, hi);
  r(-3, 1, 2, 1, dark);
  if (heavy) {
    r(-4, 3, 8, 2, hi);
    r(-4, 3, 8, 1, base);
  }
  if (scout) {
    r(-2, 2, 4, 1, '#fcddc5');
  }
  c.restore();
}
export function paint(canvas, g) {
  const c = canvas.getContext('2d');
  c.imageSmoothingEnabled = false;
  const r = (x, y, w, h, color) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  const t = g.time,
    region = g.info.region;
  r(0, 0, 240, 240, ground[region]);
  function foliage(x, y, front) {
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 4; i++) {
        const v = (i * 7 + j * 3 + x + y) % 5;
        const px = x + i * 4,
          py = y + j * 4;
        if (!front) r(px, py + 1, 4, 3, ['#324e3d', '#375742', '#365540', '#34513e', '#476446'][v]);
        if (front && v % 2 === 0) r(px + 1, py, 2, 1, '#759262');
      }
  }
  g.map.forEach((row, iy) =>
    row.forEach((id, ix) => {
      const x = ix * T,
        y = iy * T,
        v = (ix * 47 + iy * 11) % 15;
      r(x + (v % 10) + 1, y + (v % 9) + 2, 2, 1, '#ffffff0a');
      r(x + (v % 7) + 7, y + (v % 6) + 7, 1, 1, '#131e2470');
      if (id === 'b') {
        r(x, y, T, T, '#563e38');
        for (let j = 0; j < 3; j++)
          for (let k = -1; k < 2; k++) {
            const a = k * 10 + (j % 2) * 5,
              start = Math.max(0, a),
              end = Math.min(16, a + 9);
            if (start >= end) continue;
            r(x + start, y + j * 5, end - start, 4, j === 1 ? '#aa7457' : '#ae795b');
            r(x + start, y + j * 5, end - start, 1, '#ca9067');
            if (end - start > 3) r(x + start, y + j * 5 + 3, end - start - 2, 1, '#95634f');
          }
      }
      if (id === 's') {
        r(x, y, T, T, '#405354');
        r(x + 1, y + 1, 14, 13, '#798b85');
        r(x + 1, y + 1, 14, 2, '#a0aaa0');
        r(x + 3, y + 4, 10, 7, '#6b807d');
        r(x + 2, y + 12, 12, 1, '#566d6b');
        r(x + 2, y + 2, 1, 1, '#475a5b');
        r(x + 13, y + 11, 1, 1, '#485b5d');
      }
      if (id === 'w') {
        r(x, y, T, T, '#335d67');
        for (let k = 0; k < 3; k++) {
          const p = (Math.floor(t * 2) + ix * 3 + k * 4 + iy) % 11;
          r(x + p, y + 2 + k * 5, 3, 1, '#558991');
          r(x + p + 3, y + 1 + k * 5, 1, 1, '#70a5a5');
        }
      }
      if (id === 'g') foliage(x, y, false);
      if (id === 'H') {
        r(x + 1, y + 3, 14, 12, '#172e31');
        r(x + 2, y + 3, 12, 10, '#71988a');
        r(x + 3, y + 4, 10, 8, '#2f4b49');
        r(x + 4, y + 11, 8, 2, '#b3ac7a');
        r(x + 7, y, 2, 11, '#e6ca82');
        r(x + 9, y, 5, 3, '#ffd178');
        r(x + 9, y + 3, 3, 1, '#bb985e');
      }
    }),
  );
  // Distinguish the three entry lanes and the home zone from ordinary paving.
  for (const x of [1, 7, 13]) {
    const px = x * T + 5;
    for (let k = 0; k < 3; k++) {
      r(px + k, k + 2, 1, 2, '#ac8167');
      r(px + 5 - k, k + 2, 1, 2, '#ac8167');
    }
  }
  for (const sign of [-1, 1]) {
    const x = BASE.x * T + 8 + sign * 23,
      y = BASE.y * T + 8;
    r(x, y - 1, 3, 1, '#8c9675');
    r(x, y + 15, 3, 1, '#8c9675');
    r(x + (sign > 0 ? 2 : 0), y + 12, 1, 3, '#8c9675');
  }
  for (const d of g.drops) {
    const x = d.x * T + 2,
      y = d.y * T + 2;
    r(x, y, 12, 12, '#18383a');
    r(x + 1, y + 1, 10, 10, '#8ad0b2');
    r(x + 2, y + 2, 8, 8, '#2d6159');
    if (d.kind === 'repair') {
      r(x + 5, y + 3, 2, 6, '#c3eed5');
      r(x + 3, y + 5, 6, 2, '#c3eed5');
    } else if (d.kind === 'rapid') {
      r(x + 4, y + 4, 2, 5, '#f8db87');
      r(x + 7, y + 3, 2, 5, '#f8db87');
    } else {
      r(x + 3, y + 3, 6, 4, '#c9e7e0');
      r(x + 4, y + 7, 4, 1, '#c9e7e0');
      r(x + 5, y + 8, 2, 1, '#c9e7e0');
    }
  }
  if (g.incoming) {
    const { x, y } = g.incoming;
    c.strokeStyle = Math.floor(t * 6) % 2 ? '#ffbaa0' : '#b98176';
    c.strokeRect(x * T + 2.5, y * T + 2.5, 11, 11);
    r(x * T + 7, y * T + 5, 2, 6, '#ffe1b0');
  }
  for (const a of [...g.enemies, g.player]) {
    const cx = (a.x + 0.5) * T,
      cy = (a.y + 0.5) * T;
    drawTank(c, cx, cy, a.dir, a.kind, t, a.progress < 1);
    if (a.shield > 0) {
      c.strokeStyle = Math.floor(t * 6) % 2 ? '#abdfc6' : '#77ad9b';
      c.strokeRect(Math.round(cx) - 8.5, Math.round(cy) - 8.5, 17, 17);
    }
    if (a.kind === 'heavy' && a.hp === 1) r(Math.round(cx) - 3, Math.round(cy) + 4, 3, 2, '#533d4b');
  }
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) if (g.map[y][x] === 'g') foliage(x * T, y * T, true);
  for (const s of g.shots) {
    const x = Math.round(s.x * T),
      y = Math.round(s.y * T);
    r(x - 2, y - 2, 4, 4, s.player ? '#a17e48' : '#ae6558');
    r(x - 1, y - 1, 2, 2, s.player ? '#ffebae' : '#ffc1a1');
  }
  for (const fx of g.effects) {
    const radius = fx.age * (fx.type === 'spark' ? 18 : 33),
      cx = fx.x * T,
      cy = fx.y * T;
    for (let i = 0; i < 8; i++)
      r(
        Math.round(cx + Math.cos((i * Math.PI) / 4) * radius) - 1,
        Math.round(cy + Math.sin((i * Math.PI) / 4) * radius) - 1,
        2,
        2,
        fx.age < 0.12 ? '#ffdf95' : '#cf936b',
      );
  }
  if (g.baseHp === 1) r(BASE.x * T + 3, BASE.y * T + 14, 10, 1, '#ff996d');
}
