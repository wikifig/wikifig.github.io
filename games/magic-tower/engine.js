// Coordinates use (column, row). Only consumed tiles are stored in saves.
export const SIZE = 11;
export const FLOORS = 50;
const CELLS = SIZE * SIZE;
const steps = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const chapters = [
  ['苔石地牢', '苔石门厅 灯芯小径 守井人小屋 失落水渠 铸剑间 低语囚室 旧岗哨 药师回廊 碎钟楼 岩心封门'],
  ['赤铜矿井', '废矿栈道 沉砂坑 铜炉街 鼓风井 黑砧锻台 冷却水槽 灰车道 黄铁密库 矿脊桥 赤铜闸门'],
  ['霜镜书库', '霜墨阶梯 蓝灯长廊 抄书人阁 封存书架 镜面展室 寒星书斋 静默画廊 雪印密室 双镜回廊 冰镜封印'],
  ['暮火钟城', '风铃栈桥 余烬工坊 日晷钟庭 烟囱小径 发条铁库 钟摆密道 黑檐街区 守钟人室 长明灯塔 暮火大钟'],
  ['星蚀王庭', '陨石前庭 星盘廊厅 观星阶台 破晓回廊 星纹兵库 银焰密道 悬月中庭 夜幕露台 守望王座 星蚀之冠']
];
const rulers = ['苔岩守门人', '赤铜炉主', '霜镜典狱长', '暮火守钟人', '星蚀塔主'];
const colors = {yellow: '黄', blue: '蓝', red: '红'};
const names = {
  wall: '石墙', floor: '石板路', down: '下行楼梯', up: '上行楼梯',
  yellowDoor: '黄门', blueDoor: '蓝门', redDoor: '红门',
  yellowKey: '黄钥匙', blueKey: '蓝钥匙', redKey: '红钥匙',
  potion: '生命药水', attackGem: '红宝石', defenseGem: '蓝宝石',
  sword: '锻纹剑', shield: '刻纹盾', shop: '行商',
  slime: '苔团', bat: '夜蝠', skeleton: '骸骨兵', mage: '烛火术士', guard: '铠甲卫兵',
  golem: '铜甲傀儡', wraith: '镜中幽魂', sentinel: '发条哨兵', drake: '星火幼龙'
};

export function floorInfo(floor) {
  const chapter = Math.floor((floor - 1) / 10);
  const [zone, titles] = chapters[chapter];
  let hint = '先找钥匙和宝石，再决定哪些怪物值得交手。';
  if (floor === 1) hint = '门厅左侧有黄钥匙和红宝石。黄门通向东侧楼梯。';
  else if (floor === 50) hint = '取得红钥匙，穿过封门，击败星蚀塔主。';
  else if (floor % 10 === 0) hint = '红门后有封印守卫，获胜可同时提升攻击和防御。';
  else if (floor % 4 === 0) hint = '主路有一道蓝门，先探索门前的岔路。';
  else if (hasShop(floor)) hint = '本层有行商，靠近可用金币补充生命或强化攻防。';
  return {name: titles.split(' ')[(floor - 1) % 10], zone, hint};
}

function hasShop(floor) {
  return floor === 1 || [3, 7, 9].includes(floor % 10);
}

function firstFloor() {
  const symbols = {
    '#': 'wall', '.': 'floor', '@': 'floor', '>': 'up', b: 'defenseGem', a: 'attackGem',
    h: 'potion', t: 'shield', o: 'blueDoor', k: 'yellowKey', d: 'yellowDoor',
    v: 'blueKey', S: 'shop', '1': 'slime', '2': 'bat'
  };
  const rows = [
    '###########',
    '#..b#..t#>#',
    '#.h.#.2.#1#',
    '##o###.##.#',
    '#...#.....#',
    '#k..d...#.#',
    '#..a###.#h#',
    '#.#.#...#.#',
    '#@..#v..#.#',
    '#.h.#..S..#',
    '###########'
  ];
  return {tiles: [...rows.join('')].map(ch => symbols[ch]), entry: 89, exit: 20};
}

// Each room is an odd-coordinate cell of a 5 × 5 lattice. Chokepoints are
// chosen before opening loops so that a shortcut can never bypass a lock.
const roomX = room => 1 + 2 * (room % 5);
const roomY = room => 1 + 2 * Math.floor(room / 5);
const roomTile = room => roomY(room) * SIZE + roomX(room);
const passage = (a, b) => (roomTile(a) + roomTile(b)) / 2;
const roomNeighbors = Array.from({length: 25}, (_, room) => steps
  .map(([dx, dy]) => [room % 5 + dx, Math.floor(room / 5) + dy])
  .filter(([x, y]) => x >= 0 && y >= 0 && x < 5 && y < 5)
  .map(([x, y]) => y * 5 + x));

function makeRandom(floor) {
  let seed = Math.imul(floor + 131, 2654435761) >>> 0;
  return () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
}

function shuffled(values, random) {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makeTree(random) {
  const edges = Array.from({length: 25}, () => []);
  const open = [Math.floor(random() * 25)];
  const visited = new Set(open);
  while (open.length) {
    const at = random() < .54 ? open.length - 1 : Math.floor(random() * open.length);
    const room = open[at];
    const next = shuffled(roomNeighbors[room], random).find(n => !visited.has(n));
    if (next === undefined) {
      open.splice(at, 1);
      continue;
    }
    edges[room].push(next);
    edges[next].push(room);
    visited.add(next);
    open.push(next);
  }
  return edges;
}

function traverse(edges, start, locked = new Set()) {
  const parent = new Map([[start, null]]);
  const queue = [start];
  for (const room of queue) {
    for (const next of edges[room]) {
      if (parent.has(next) || locked.has(passage(room, next))) continue;
      parent.set(next, room);
      queue.push(next);
    }
  }
  return {parent, farthest: queue.at(-1)};
}

function makeFloor(floor) {
  if (floor === 1) return firstFloor();
  const random = makeRandom(floor);
  const edges = makeTree(random);
  const start = traverse(edges, 0).farthest;
  const {parent, farthest: end} = traverse(edges, start);
  const route = [];
  for (let room = end; room !== null; room = parent.get(room)) route.unshift(room);
  const lockAt = Math.max(2, Math.floor(route.length * .42));
  const guardAt = Math.min(route.length - 1, Math.floor(route.length * .82));
  const lock = passage(route[lockAt - 1], route[lockAt]);
  const guard = passage(route[guardAt - 1], route[guardAt]);
  const rooms = shuffled(Array.from({length: 25}, (_, i) => i), random);
  const vault = rooms.find(r => edges[r].length === 1 && r !== start && r !== end);
  const vaultDoor = passage(vault, edges[vault][0]);
  const barriers = new Set([lock, guard, vaultDoor]);
  const areas = Array(25);
  for (const [area, root] of [start, route[lockAt], end, vault].entries()) {
    for (const r of traverse(edges, root, barriers).parent.keys()) areas[r] = area;
  }
  const tiles = Array(CELLS).fill('wall');
  for (const room of rooms) {
    tiles[roomTile(room)] = 'floor';
    for (const next of edges[room]) tiles[passage(room, next)] = 'floor';
  }
  let loops = 2 + floor % 5;
  for (const room of rooms) {
    for (const next of roomNeighbors[room]) {
      const i = passage(room, next);
      if (loops > 0 && areas[room] === areas[next] && tiles[i] === 'wall') {
        tiles[i] = 'floor';
        loops--;
      }
    }
  }
  for (let y = 2; y < 9; y += 2) {
    for (let x = 2; x < 9; x += 2) {
      const corner = ((y - 2) / 2) * 5 + (x - 2) / 2;
      const square = [corner, corner + 1, corner + 5, corner + 6];
      const i = y * SIZE + x;
      if (square.every(r => areas[r] === areas[corner]) &&
          steps.filter(([dx, dy]) => tiles[i + dx + SIZE * dy] === 'floor').length >= 3) tiles[i] = 'floor';
    }
  }

  const entry = roomTile(start);
  const exit = roomTile(end);
  tiles[entry] = 'down';
  tiles[exit] = floor === FLOORS ? 'floor' : 'up';
  const key = floor % 10 === 0 ? 'red' : floor % 4 === 0 ? 'blue' : 'yellow';
  const sideKey = key === 'blue' ? 'yellow' : 'blue';
  tiles[lock] = key + 'Door';
  tiles[vaultDoor] = sideKey + 'Door';
  const nativeFoe = ['slime', 'golem', 'wraith', 'sentinel', 'drake'][Math.floor((floor - 1) / 10)];
  tiles[guard] = ['slime', 'skeleton', 'bat', 'guard', 'mage'][(floor - 1) % 5];
  if ([2, 6].includes(floor % 10)) tiles[guard] = nativeFoe;
  if (floor % 10 === 0) tiles[guard] = 'boss';
  tiles[roomTile(vault)] = floor % 2 === 0 ? 'shield' : 'sword';
  const available = rooms.filter(r => ![start, end, vault].includes(r));
  function place(id, canUse = () => true) {
    const at = available.findIndex(canUse);
    if (at < 0) return false;
    tiles[roomTile(available.splice(at, 1)[0])] = id;
    return true;
  }
  place(key + 'Key', r => areas[r] === 0);
  place('attackGem', r => areas[r] === 0) || place('attackGem');
  place('defenseGem', r => areas[r] < 2) || place('defenseGem');
  place('potion', r => areas[r] === 0) || place('potion');
  place('potion');
  if (floor % 3 !== 0) place(sideKey + 'Key');
  if (floor % 5 === 0) place(floor % 10 === 0 ? 'shield' : 'sword');
  if (hasShop(floor)) {
    // A merchant is a solid tile. Keep them in a terminal room so that an
    // interaction cannot seal the route to a key, stair or another pickup.
    const safe = available.find(r => edges[r].length === 1);
    if (safe !== undefined) place('shop', r => r === safe);
    else {
      const pocket = tiles.findIndex((id, i) => {
        const x = i % SIZE, y = Math.floor(i / SIZE);
        return id === 'wall' && x > 0 && x < 10 && y > 0 && y < 10 &&
          steps.some(([dx,dy]) => tiles[i + dx + dy * SIZE] === 'floor');
      });
      if (pocket >= 0) tiles[pocket] = 'shop';
    }
  }
  place(['slime', 'bat', 'skeleton'][floor % 3]);
  place(floor % 3 === 0 ? nativeFoe : ['mage', 'guard'][floor % 2], r => areas[r] !== 0);
  return {tiles, entry, exit};
}

const maps = Array.from({length: FLOORS}, (_, i) => makeFloor(i + 1));

export function newGame() {
  const i = maps[0].entry;
  return {version: 1, floor: 1, maxFloor: 1, x: i % SIZE, y: Math.floor(i / SIZE),
    hp: 360, atk: 14, def: 8, gold: 0, keys: {yellow: 0, blue: 0, red: 0},
    removed: {}, purchases: 0, battles: 0, moves: 0, won: false};
}

function tileAt(state, x, y) {
  if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return 'wall';
  const i = y * SIZE + x;
  if (state.removed[state.floor]?.includes(i)) return 'floor';
  return maps[state.floor - 1].tiles[i];
}

export function board(state) {
  return Array.from({length: SIZE}, (_, y) =>
    Array.from({length: SIZE}, (_, x) => tileAt(state, x, y)));
}

const foes = {
  slime:    {hp: 17, hpRate: 2, atk: 11, atkRate: 3.2,  def: 1,  defRate: 2.2,  gold: 4},
  bat:      {hp: 16, hpRate: 2, atk: 13, atkRate: 4.95, def: 2,  defRate: 2.8,  gold: 6},
  skeleton: {hp: 37, hpRate: 3, atk: 16, atkRate: 4.65, def: 4,  defRate: 3.35, gold: 8},
  mage:     {hp: 24, hpRate: 2, atk: 15, atkRate: 4.05, def: 3,  defRate: 2.9,  gold: 9},
  guard:    {hp: 37, hpRate: 2, atk: 18, atkRate: 4.8,  def: 8,  defRate: 3.65, gold: 12},
  golem:    {hp: 31, hpRate: 2, atk: 14, atkRate: 4.45, def: 6,  defRate: 3.65, gold: 13},
  wraith:   {hp: 17, hpRate: 2, atk: 13, atkRate: 4.55, def: 2,  defRate: 2.9,  gold: 15},
  sentinel: {hp: 34, hpRate: 2, atk: 16, atkRate: 4.7,  def: 6,  defRate: 3.55, gold: 17},
  drake:    {hp: 45, hpRate: 3, atk: 18, atkRate: 4.7,  def: 5,  defRate: 3.45, gold: 19},
  boss:     {hp: 115,hpRate: 8, atk: 25, atkRate: 5,    def: 10, defRate: 3.7,  gold: 40}
};

function foeStats(floor, id) {
  const foe = foes[id];
  const n = floor - 1;
  return {hp: foe.hp + n * foe.hpRate, atk: foe.atk + Math.floor(n * foe.atkRate),
    def: foe.def + Math.floor(n * foe.defRate), gold: foe.gold + Math.floor(n / 4)};
}

function combat(state, id, enemy) {
  const hit = state.atk - enemy.def;
  if (hit <= 0) return Infinity;
  const firstHit = id === 'golem' ? Math.max(0, hit - 8) : hit;
  const replies = Math.max(0, Math.ceil((enemy.hp - firstHit) / hit)) + (id === 'bat' ? 1 : 0);
  const armor = id === 'wraith' ? Math.max(0, state.def - 8) : state.def;
  const strike = Math.max(0, enemy.atk - armor);
  const extra = id === 'sentinel' ? Math.floor(replies / 2) : 0;
  let damage = (replies + extra) * strike;
  if (id === 'mage') damage += replies * (3 + Math.floor(state.floor / 10));
  if (id === 'boss') damage += replies * (5 + Math.floor(state.floor / 2));
  if (id === 'drake') damage += Math.floor(replies / 3) * 18;
  return damage;
}

function itemStat(id, floor) {
  if (id === 'potion') return {stat: 'hp', label: '生命', amount: 18 + Math.floor(floor * .85)};
  const stat = id === 'sword' || id === 'attackGem' ? 'atk' : 'def';
  return {stat, label: stat === 'atk' ? '攻击' : '防御',
    amount: id === 'sword' || id === 'shield' ? 4 : 2};
}
const items = new Set(['potion', 'attackGem', 'defenseGem', 'sword', 'shield']);
const removable = id => items.has(id) || Object.hasOwn(foes, id) || id.endsWith('Door') || id.endsWith('Key');

export function inspect(state, x, y) {
  const id = tileAt(state, x, y);
  const name = id === 'boss' ? rulers[Math.floor((state.floor - 1) / 10)] : names[id];
  if (Object.hasOwn(foes, id)) {
    const enemy = foeStats(state.floor, id);
    const damage = combat(state, id, enemy);
    let description = '勇者先攻，双方轮流出手。';
    if (id === 'bat') description = '先制：夜蝠先出手一次。';
    if (id === 'mage') description = '咒火：每次反击额外造成 ' + (3 + Math.floor(state.floor / 10)) + ' 点伤害。';
    if (id === 'golem') description = '铜壳：勇者的第一次攻击伤害减少 8，之后铜壳破裂。';
    if (id === 'wraith') description = '穿甲：每次反击忽略勇者的 8 点防御。';
    if (id === 'sentinel') description = '连击：每第二次反击连续攻击两次。';
    if (id === 'drake') description = '龙焰：每第三次反击额外造成 18 点伤害。';
    if (id === 'boss') description = '封印：每次反击额外造成 ' + (5 + Math.floor(state.floor / 2)) + ' 点伤害。' +
      (state.floor === 50 ? '击败塔主，解除顶层封印。' : '击败后攻击、防御各加 4。');
    return {id, name, description, enemy, damage, canFight: damage < state.hp};
  }
  let description = '';
  if (items.has(id)) {
    const {label, amount} = itemStat(id, state.floor);
    description = '拾取后' + label + ' +' + amount + '。';
  } else if (id.endsWith('Key')) description = '可打开一扇同色门。';
  else if (id.endsWith('Door')) description = '消耗一把' + colors[id.slice(0, -4)] + '钥匙。';
  else description = {
    up: '登上第 ' + (state.floor + 1) + ' 层。', down: '返回第 ' + (state.floor - 1) + ' 层。', shop: '走向行商，用金币换取生命与强化。',
    wall: '无法穿过。', floor: '可以通行。'
  }[id];
  return {id, name, description};
}

function report(type, message = '', changed = false) {
  return {type, message, changed};
}

export function move(state, dx, dy) {
  if (state.won) return report('blocked', '顶层封印已经解除。');
  if (!steps.some(([a, b]) => a === dx && b === dy)) return report('blocked');
  const x = state.x + dx;
  const y = state.y + dy;
  const tile = inspect(state, x, y);
  const id = tile.id;
  if (id === 'wall') return report('blocked', '前方是石墙。');
  if (id === 'shop') return report('shop', '行商向你打开了货箱。');

  let type = 'walk';
  let message = '';
  if (tile.enemy) {
    if (!tile.canFight) return report('blocked', Number.isFinite(tile.damage)
      ? '此战预计损失 ' + tile.damage + ' 生命，当前生命不足。'
      : '攻击不足以击穿' + tile.name + '的防御。');
    state.hp -= tile.damage;
    state.gold += tile.enemy.gold;
    state.battles++;
    type = 'battle';
    message = '击败' + tile.name + '，生命 −' + tile.damage + '，金币 +' + tile.enemy.gold + '。';
    if (id === 'boss' && state.floor === FLOORS) {
      state.won = true;
      type = 'win';
      message = '星蚀塔主倒下，五十层魔塔的封印全部解除。';
    } else if (id === 'boss') {
      state.atk += 4;
      state.def += 4;
      message += '封印解除，攻击与防御各 +4。';
    }
  } else if (id.endsWith('Door')) {
    const color = id.slice(0, -4);
    if (state.keys[color] === 0) return report('blocked', '需要一把' + colors[color] + '钥匙。');
    state.keys[color]--;
    type = 'door';
    message = '用一把' + colors[color] + '钥匙打开了' + tile.name + '。';
  } else if (id.endsWith('Key')) {
    state.keys[id.slice(0, -3)]++;
    type = 'item';
    message = '拾取' + tile.name + '。';
  } else if (items.has(id)) {
    const {stat, label, amount} = itemStat(id, state.floor);
    state[stat] += amount;
    type = 'item';
    message = '拾取' + tile.name + '，' + label + ' +' + amount + '。';
  }
  if (removable(id)) {
    (state.removed[state.floor] ??= []).push(y * SIZE + x);
  }
  state.moves++;
  if (id === 'up' || id === 'down') {
    state.floor += id === 'up' ? 1 : -1;
    state.maxFloor = Math.max(state.maxFloor, state.floor);
    const map = maps[state.floor - 1];
    const i = id === 'up' ? map.entry : map.exit;
    state.x = i % SIZE;
    state.y = Math.floor(i / SIZE);
    return report('stairs', '抵达第 ' + state.floor + ' 层 · ' + floorInfo(state.floor).name, true);
  }
  state.x = x;
  state.y = y;
  return report(type, message, true);
}

export function canTravel(state) {
  const tile = state.y * SIZE + state.x;
  const map = maps[state.floor - 1];
  return !state.won && (tile === map.entry || (tile === map.exit && state.floor < FLOORS));
}

export function travel(state, targetFloor) {
  if (state.won) return report('blocked', '顶层封印已经解除。');
  if (!Number.isInteger(targetFloor) || targetFloor < 1 || targetFloor > state.maxFloor)
    return report('blocked', '只能前往已抵达的楼层。');
  if (targetFloor === state.floor) return report('blocked', '已在这一层。');
  if (!canTravel(state)) return report('blocked', '请先走到楼梯上。');
  const arrival = maps[targetFloor - 1].entry;
  state.floor = targetFloor;
  state.x = arrival % SIZE;
  state.y = Math.floor(arrival / SIZE);
  state.moves++;
  return report('stairs', '抵达第 ' + targetFloor + ' 层 · ' + floorInfo(targetFloor).name, true);
}

export function shopOffers(state) {
  const cost = 15 + 3 * state.purchases;
  return [
    {id: 'atk', name: '磨砺剑刃', cost, amount: 3, description: '攻击 +3'},
    {id: 'def', name: '加固护甲', cost, amount: 3, description: '防御 +3'},
    {id: 'hp', name: '饮用甘露', cost, amount: 100 + state.floor * 3, description: '生命 +' + (100 + state.floor * 3)}
  ];
}

export function buy(state, id) {
  if (state.won || !steps.some(([dx, dy]) => tileAt(state, state.x + dx, state.y + dy) === 'shop'))
    return report('blocked', '请先走到行商身边。');
  const offer = shopOffers(state).find(option => option.id === id);
  if (!offer || state.gold < offer.cost) return report('blocked', '金币不足。');
  state.gold -= offer.cost;
  state[id] += offer.amount;
  state.purchases++;
  return report('purchase', offer.name + '，' + offer.description + '。', true);
}

export function restore(value) {
  const between = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;
  if (!value || value.version !== 1 || !between(value.floor, 1, FLOORS) ||
      !between(value.maxFloor, value.floor, FLOORS) || typeof value.won !== 'boolean' ||
      !between(value.x, 0, SIZE - 1) || !between(value.y, 0, SIZE - 1) ||
      !value.keys || !value.removed || typeof value.removed !== 'object' || Array.isArray(value.removed)) return null;
  if (!['hp', 'atk', 'def', 'gold', 'moves', 'battles', 'purchases'].every(k =>
    between(value[k], ['hp', 'atk'].includes(k) ? 1 : 0, Number.MAX_SAFE_INTEGER))) return null;
  if (!Object.keys(colors).every(color => between(value.keys[color], 0, CELLS * FLOORS))) return null;
  const removed = {};
  for (const [key, list] of Object.entries(value.removed)) {
    const floor = Number(key);
    if (String(floor) !== key || !between(floor, 1, value.maxFloor) ||
        !Array.isArray(list) || list.length > CELLS || new Set(list).size !== list.length) return null;
    if (!list.every(i => between(i, 0, CELLS - 1) && removable(maps[floor - 1].tiles[i]))) return null;
    removed[key] = [...list];
  }
  const clean = {...Object.fromEntries(Object.keys(newGame()).map(k => [k, value[k]])),
    keys: Object.fromEntries(Object.keys(colors).map(k => [k, value.keys[k]])), removed};
  if (!['floor', 'up', 'down'].includes(tileAt(clean, clean.x, clean.y))) return null;
  const finalBoss = maps[FLOORS - 1].tiles.indexOf('boss');
  if (clean.won !== Boolean(removed[FLOORS]?.includes(finalBoss))) return null;
  return clean;
}
