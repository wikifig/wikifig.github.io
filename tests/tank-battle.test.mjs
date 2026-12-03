import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createGame,
  tick,
  VECTORS,
  SIZE,
  STAGES,
  terrain,
  stageInfo,
  BASE,
} from '../games/tank-battle/engine.js';
function controls(g) {
  const p = g.player;
  if (p.progress < 1) return { fire: true };
  const enemies = [...g.enemies].sort((a, b) => b.y - a.y);
  if (!enemies.length) return { fire: false };
  const q = [{ x: p.toX, y: p.toY, dist: 0, first: null }],
    seen = new Set([p.toY * SIZE + p.toX]);
  let best = null;
  for (const pos of q) {
    for (const e of enemies) {
      const x = Math.round(e.x),
        y = Math.round(e.y);
      if ((pos.x === x) === (pos.y === y)) continue;
      const d = x > pos.x ? 1 : x < pos.x ? 3 : y > pos.y ? 2 : 0;
      const [dx, dy] = VECTORS[d];
      let x0 = pos.x + dx,
        y0 = pos.y + dy,
        blocks = 0;
      while (x0 !== x || y0 !== y) {
        const tile = g.map[y0][x0];
        if (tile === 's' || tile === 'H') {
          blocks = 99;
          break;
        }
        if (tile === 'b') blocks++;
        x0 += dx;
        y0 += dy;
      }
      if (blocks > 1) continue;
      const cost =
        pos.dist * 1.7 +
        blocks * 4 +
        Math.hypot(pos.x - x, pos.y - y) * 0.24 -
        e.y * 0.12 +
        (pos.dist === 0 && p.dir === d ? -1.5 : 0);
      if (!best || cost < best.cost)
        best = { cost, input: { dir: pos.first ?? (p.dir === d ? undefined : d), fire: true } };
    }
    for (let d = 0; d < 4; d++) {
      const [dx, dy] = VECTORS[d],
        nx = pos.x + dx,
        ny = pos.y + dy;
      if (
        !['.', 'g'].includes(g.map[ny]?.[nx]) ||
        seen.has(ny * SIZE + nx) ||
        enemies.some((e) => e.toX === nx && e.toY === ny)
      )
        continue;
      seen.add(ny * SIZE + nx);
      q.push({ x: nx, y: ny, dist: pos.dist + 1, first: pos.first ?? d });
    }
  }
  return best?.input || { fire: true };
}
function play(level, opening = 0) {
  const g = createGame(level);
  for (let f = 0; f < 60 * 240 && g.status === 'playing'; f++) {
    const input = f < opening ? { dir: 1, fire: true } : controls(g);
    tick(g, 1 / 60, input);
    g.events.length = 0;
  }
  return g;
}

test('35 distinct arenas can be cleared by driving and firing; the next circuit is harder', () => {
  assert.equal(
    new Set(Array.from({ length: STAGES }, (_, i) => JSON.stringify(terrain(i + 1)))).size,
    STAGES,
  );
  for (let level = 1; level <= STAGES + 1; level++) {
    const win = [0, 10, 120].some((opening) => {
      const g = play(level, opening);
      return g.status === 'cleared' && g.kills === g.info.total && g.baseHp > 0 && g.lives > 0;
    });
    assert.ok(win, 'no clear on level ' + level);
  }
  assert.deepEqual(terrain(36), terrain(1));
  assert.equal(stageInfo(36).cycle, 2);
  assert.ok(stageInfo(36).speed > stageInfo(1).speed && stageInfo(36).total > stageInfo(1).total);
  assert.ok(stageInfo(36).interval < stageInfo(1).interval);
});
test('only enemy fire damages the base; a stopped game cannot advance', () => {
  const g = createGame();
  const shoot = (player) => {
    g.shots.push({ x: BASE.x + 0.5, y: BASE.y + 0.95, dir: 0, player });
    tick(g, 1 / 60);
  };
  shoot(true);
  assert.equal(g.baseHp, 3);
  shoot(false);
  shoot(false);
  assert.equal(g.baseHp, 1);
  shoot(false);
  assert.equal(g.status, 'lost');
  const time = g.time;
  tick(g, 1 / 60, { fire: true });
  assert.equal(g.time, time);
});
test('bricks open, steel holds, and the three supply types take effect', () => {
  const g = createGame();
  for (const [tile, after] of [
    ['b', '.'],
    ['s', 's'],
  ]) {
    g.map[3][3] = tile;
    g.shots.push({ x: 3.5, y: 4.05, dir: 0, player: true });
    tick(g, 1 / 60);
    assert.equal(g.map[3][3], after);
    assert.equal(g.shots.length, 0);
  }
  g.baseHp = 2;
  g.player.shield = 0;
  for (const kind of ['rapid', 'repair', 'shield']) {
    g.drops.push({ kind, x: g.player.x, y: g.player.y });
    tick(g, 1 / 60);
    assert.equal(g.drops.length, 0);
  }
  assert.equal(g.baseHp, 3);
  assert.ok(g.player.shield > 6 && g.player.rapid > 7);
});
