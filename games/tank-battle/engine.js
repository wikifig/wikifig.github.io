// Positions are measured in tiles. Tanks reserve a neighboring tile while moving.
export const SIZE = 15;
export const STAGES = 35;
export const BASE = { x: 7, y: 13 };
const HOME = { x: 5, y: 13 };
export const VECTORS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
const GATES = [1, 7, 13];
const regions = ['砖厂', '运河', '温室', '铸造场', '石林', '船坞', '中枢'];
const missions = ['前哨', '交错街区', '双桥', '环线', '封锁线'];
const stamps = [
  ['bb.', '.b.', '...'],
  ['..b', 'b.b', '...'],
  ['.ss', '...', 'b..'],
  ['b.b', '...', '.b.'],
  ['gg.', 'gg.', '..b'],
  ['bb.', '...', '.ss'],
  ['ww.', '...', 'b.b'],
  ['.b.', '.b.', '..s'],
  ['g..', '..b', 's.b'],
  ['..s', '...', 'bb.'],
  ['.gg', 'b.g', 'b..'],
  ['.ww', '...', 'bb.'],
];
export function stageInfo(level) {
  const index = (level - 1) % STAGES;
  const cycle = Math.floor((level - 1) / STAGES) + 1;
  return {
    number: index + 1,
    cycle,
    region: Math.floor(index / 5),
    name: regions[Math.floor(index / 5)] + ' · ' + missions[index % 5],
    total: 6 + Math.floor(index / 4) + Math.min(6, (cycle - 1) * 2),
    speed: 1.55 + index * 0.026 + Math.min(1.5, (cycle - 1) * 0.35),
    interval: Math.max(1.4, 3.8 - index * 0.035 - (cycle - 1) * 0.38),
    limit: Math.min(5, 2 + Math.floor(index / 13) + cycle - 1),
  };
}
function generator(seed) {
  let n = seed >>> 0;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}
// A distinct central landmark anchors each five-map district. The variation
// moves between the upper, middle and lower blocks while keeping the cross streets.
const landmarks = [
  ['bb...bb', '.b...b.', 'gg...gg'],
  ['www.www', 'ww...ww', 'g.....g'],
  ['ggg.ggg', 'g.....g', 'g.b.b.g'],
  ['ss...ss', '..b.b..', 'bb...bb'],
  ['s.g.g.s', '.s...s.', '..s.s..'],
  ['ww...ww', 'w.b.b.w', 's.....s'],
  ['sb...bs', 'g.s.s.g', 'sb...bs'],
];
export function terrain(level) {
  const { number, region } = stageInfo(level);
  const roll = generator(number * 7039);
  const map = Array.from({ length: SIZE }, () => Array(SIZE).fill('.'));
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 4; col++) {
      const pool = [0, 1, 3, 5, (region + row + col) % stamps.length, [2, 6, 4, 9, 7, 11, 10][region]];
      const pattern = stamps[pool[Math.floor(roll() * pool.length)]];
      const flip = roll() > 0.5;
      for (let dy = 0; dy < 3; dy++)
        for (let dx = 0; dx < 3; dx++) {
          const x = col * 4 + dx;
          map[2 + row * 4 + dy][x] = pattern[dy][flip ? 2 - dx : dx];
        }
    }
  const centerY = [2, 6, 8, 3, 7][(number - 1) % 5];
  const centerX = [4, 2, 6, 4, 4][(number - 1) % 5];
  landmarks[region].forEach((row, dy) =>
    [...row].forEach((tile, dx) => {
      map[centerY + dy][centerX + dx] = tile;
    }),
  );
  // Open cross streets connect every entrance with the defence line.
  for (const x of [6, 7, 8]) map[12][x] = 'b';
  map[13][6] = map[13][8] = 'b';
  map[BASE.y][BASE.x] = 'H';
  return map;
}
const point = (x, y) => y * SIZE + x;
const inBounds = (x, y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE;
const walkable = (t) => t === '.' || t === 'g';
const kinds = {
  scout: { hp: 1, speed: 1.28, points: 100 },
  regular: { hp: 1, speed: 1, points: 150 },
  heavy: { hp: 2, speed: 0.79, points: 300 },
};
function tank(x, y, dir, kind) {
  return {
    x,
    y,
    fromX: x,
    fromY: y,
    toX: x,
    toY: y,
    progress: 1,
    dir,
    kind,
    hp: kinds[kind]?.hp ?? 1,
    cooldown: 0.6,
    think: 0,
    shield: 0,
    rapid: 0,
  };
}
export function createGame(level = 1, score = 0) {
  const info = stageInfo(level);
  const player = tank(HOME.x, HOME.y, 0, 'player');
  player.shield = 2.5;
  player.cooldown = 0;
  return {
    level,
    info,
    map: terrain(level),
    player,
    enemies: [],
    shots: [],
    effects: [],
    drops: [],
    baseHp: 3,
    lives: 3,
    score,
    kills: 0,
    spawned: 0,
    spawnTime: 0.45,
    incoming: null,
    time: 0,
    status: 'playing',
    reason: '',
    events: [],
    roll: generator(level * 5731 + 9),
    nextId: 1,
  };
}
function occupied(game, actor, x, y) {
  return [game.player, ...game.enemies].some(
    (a) =>
      a !== actor &&
      a.hp > 0 &&
      ((a.toX === x && a.toY === y) || (a.progress < 1 && a.fromX === x && a.fromY === y)),
  );
}
function advance(actor, dt, speed) {
  actor.progress = Math.min(1, actor.progress + dt * speed);
  actor.x = actor.fromX + (actor.toX - actor.fromX) * actor.progress;
  actor.y = actor.fromY + (actor.toY - actor.fromY) * actor.progress;
}
function startMove(game, a, dir) {
  a.dir = dir;
  const [dx, dy] = VECTORS[dir],
    x = a.toX + dx,
    y = a.toY + dy;
  if (!inBounds(x, y) || !walkable(game.map[y][x]) || occupied(game, a, x, y)) return false;
  a.fromX = a.toX;
  a.fromY = a.toY;
  a.toX = x;
  a.toY = y;
  a.progress = 0;
  return true;
}
function fire(g, a) {
  if (a.cooldown > 0 || a.hp <= 0) return;
  const player = a === g.player;
  const [dx, dy] = VECTORS[a.dir];
  g.shots.push({ x: a.x + 0.5 + dx * 0.37, y: a.y + 0.5 + dy * 0.37, dir: a.dir, player, dead: false });
  a.cooldown = player
    ? a.rapid > 0
      ? 0.15
      : 0.33
    : Math.max(0.8, 2.3 - g.info.number * 0.015 - (g.info.cycle - 1) * 0.14) + g.roll() * 0.85;
  if (player) g.events.push('fire');
}
function burst(g, x, y, type) {
  g.effects.push({ x, y, type, age: 0 });
}
function respawn(g) {
  const cells = [HOME, { x: 9, y: 13 }, { x: 5, y: 14 }, { x: 9, y: 14 }];
  for (let y = SIZE - 1; y >= 0; y--) for (let x = 0; x < SIZE; x++) cells.push({ x, y });
  const pos = cells.find((p) => walkable(g.map[p.y][p.x]) && !occupied(g, g.player, p.x, p.y));
  g.player = tank(pos.x, pos.y, 0, 'player');
  g.player.shield = 3;
  g.player.cooldown = 0.18;
}
function lose(g, reason) {
  g.status = 'lost';
  g.reason = reason;
  g.events.push('lose');
}
function hitEnemy(g, a) {
  if (--a.hp > 0) {
    g.events.push('hit');
    return;
  }
  burst(g, a.x + 0.5, a.y + 0.5, 'enemy');
  g.events.push('blast');
  g.kills++;
  g.score += kinds[a.kind].points;
  if (g.kills % 3 === 0) {
    const x = a.toX,
      y = a.toY;
    const kind = ['shield', 'rapid', 'repair'][(Math.floor(g.kills / 3) - 1 + g.info.number - 1) % 3];
    g.drops = g.drops.filter((d) => d.x !== x || d.y !== y);
    g.drops.push({ x, y, kind });
  }
}
function projectiles(g, dt) {
  for (const s of g.shots) {
    if (s.dead) continue;
    const [dx, dy] = VECTORS[s.dir];
    const speed = s.player ? 12 : 7;
    s.x += dx * speed * dt;
    s.y += dy * speed * dt;
    const x = Math.floor(s.x),
      y = Math.floor(s.y);
    if (!inBounds(x, y)) {
      s.dead = true;
      continue;
    }
    const tile = g.map[y][x];
    if (tile === 'b' || tile === 's' || tile === 'H') {
      if (tile === 'b') g.map[y][x] = '.';
      if (tile === 'H' && !s.player) {
        g.baseHp--;
        g.events.push('alarm');
        if (g.baseHp === 0) lose(g, '基地失守');
      }
      if (s.player && tile !== 'H') g.events.push('impact');
      burst(g, s.x, s.y, 'spark');
      s.dead = true;
      if (g.status === 'lost') break;
      continue;
    }
    const opposite = g.shots.find(
      (o) => o !== s && !o.dead && o.player !== s.player && Math.hypot(o.x - s.x, o.y - s.y) < 0.25,
    );
    if (opposite) {
      opposite.dead = s.dead = true;
      burst(g, s.x, s.y, 'spark');
      continue;
    }
    const target = (s.player ? g.enemies : [g.player]).find(
      (a) => a.hp > 0 && Math.abs(s.x - a.x - 0.5) < 0.39 && Math.abs(s.y - a.y - 0.5) < 0.39,
    );
    if (!target) continue;
    s.dead = true;
    if (target === g.player) {
      if (target.shield > 0) {
        burst(g, s.x, s.y, 'spark');
        continue;
      }
      burst(g, target.x + 0.5, target.y + 0.5, 'player');
      g.events.push('hurt');
      if (--g.lives === 0) {
        lose(g, '战车耗尽');
        break;
      }
      respawn(g);
    } else hitEnemy(g, target);
  }
  g.shots = g.shots.filter((s) => !s.dead);
  g.enemies = g.enemies.filter((a) => a.hp > 0);
}
// Distance from the beacon, treating a brick as a slower but openable route.
function routeCosts(g) {
  const costs = Array(SIZE * SIZE).fill(Infinity);
  const start = point(BASE.x, BASE.y);
  costs[start] = 0;
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const at = queue[i],
      x = at % SIZE,
      y = Math.floor(at / SIZE);
    for (const [dx, dy] of VECTORS) {
      const nx = x + dx,
        ny = y + dy;
      if (!inBounds(nx, ny)) continue;
      const t = g.map[ny][nx];
      if (!walkable(t) && t !== 'b') continue;
      const next = point(nx, ny),
        cost = costs[at] + (t === 'b' ? 4 : 1);
      if (cost >= costs[next]) continue;
      costs[next] = cost;
      queue.push(next);
    }
  }
  return costs;
}
function driveEnemy(g, a, costs) {
  // Clear horizontal/vertical sight lines can interrupt the approach to the beacon.
  for (const target of [BASE, g.player]) {
    const tx = Math.round(target.x),
      ty = Math.round(target.y);
    if (tx !== a.toX && ty !== a.toY) continue;
    if (tx === a.toX && ty === a.toY) continue;
    const dir = tx > a.toX ? 1 : tx < a.toX ? 3 : ty > a.toY ? 2 : 0;
    const [dx, dy] = VECTORS[dir];
    let x = a.toX + dx,
      y = a.toY + dy;
    while ((x !== tx || y !== ty) && !['s', 'b', 'H'].includes(g.map[y][x])) {
      x += dx;
      y += dy;
    }
    if (x === tx && y === ty) {
      a.dir = dir;
      fire(g, a);
      a.think = 0.24;
      return;
    }
  }
  const options = VECTORS.map(([dx, dy], dir) => {
    const x = a.toX + dx,
      y = a.toY + dy;
    if (!inBounds(x, y) || occupied(g, a, x, y)) return null;
    const tile = g.map[y][x];
    if (!walkable(tile) && tile !== 'b') return null;
    return { dir, tile, cost: costs[point(x, y)] + g.roll() * 2.1 + (dir === (a.dir + 2) % 4 ? 1 : 0) };
  })
    .filter(Boolean)
    .sort((a, b) => a.cost - b.cost);
  if (!options.length) {
    a.think = 0.25;
    return;
  }
  const { dir, tile } = options[0];
  a.dir = dir;
  if (tile === 'b') {
    fire(g, a);
    a.think = 0.32;
  } else startMove(g, a, dir);
}
function spawn(g, dt) {
  if (g.spawned >= g.info.total || g.enemies.length >= g.info.limit) return;
  g.spawnTime -= dt;
  if (!g.incoming && g.spawnTime <= 0) {
    for (let n = 0; n < GATES.length; n++) {
      const x = GATES[(g.spawned + g.info.number - 1 + n) % 3];
      if (!occupied(g, null, x, 0)) {
        g.incoming = { x, y: 0 };
        g.spawnTime = 1;
        break;
      }
    }
  } else if (g.incoming && g.spawnTime <= 0) {
    const { x, y } = g.incoming;
    g.incoming = null;
    if (occupied(g, null, x, y)) {
      g.spawnTime = 0.25;
      return;
    }
    const idx = g.spawned + g.info.number;
    const kind = idx % 5 === 0 ? 'heavy' : idx % 3 === 0 ? 'scout' : 'regular';
    const a = tank(x, y, 2, kind);
    a.id = g.nextId++;
    g.enemies.push(a);
    g.spawned++;
    g.spawnTime = g.info.interval;
  }
}
export function tick(g, dt, input = {}) {
  if (g.status !== 'playing') return;
  g.time += dt;
  for (const fx of g.effects) fx.age += dt;
  g.effects = g.effects.filter((fx) => fx.age < 0.32);
  spawn(g, dt);
  let a = g.player;
  a.cooldown -= dt;
  a.shield -= dt;
  a.rapid -= dt;
  advance(a, dt, 5.6);
  if (a.progress === 1 && Number.isInteger(input.dir) && VECTORS[input.dir]) startMove(g, a, input.dir);
  if (input.fire) fire(g, a);
  const drop = g.drops.find((d) => d.x === Math.round(a.x) && d.y === Math.round(a.y));
  if (drop) {
    if (drop.kind === 'shield') a.shield = 7;
    if (drop.kind === 'rapid') a.rapid = 8;
    if (drop.kind === 'repair') g.baseHp = Math.min(3, g.baseHp + 1);
    g.score += 50;
    g.events.push(drop.kind);
    g.drops = g.drops.filter((d) => d !== drop);
  }
  let costs;
  for (const enemy of g.enemies) {
    enemy.cooldown -= dt;
    enemy.think -= dt;
    advance(enemy, dt, g.info.speed * kinds[enemy.kind].speed);
    if (enemy.progress === 1 && enemy.think <= 0) driveEnemy(g, enemy, (costs ??= routeCosts(g)));
  }
  projectiles(g, dt);
  if (g.status === 'playing' && g.kills === g.info.total) {
    g.status = 'cleared';
    g.score += g.baseHp * 100;
    g.events.push('clear');
  }
}
