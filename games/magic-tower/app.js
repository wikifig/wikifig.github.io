import {SIZE, FLOORS, newGame, restore, board, inspect, floorInfo, move, shopOffers, buy, canTravel, travel} from './engine.js';

const $ = id => document.getElementById(id);
const saveKey = 'wikifig.magic-tower.v1';
const directions = {up: [0, -1], left: [-1, 0], down: [0, 1], right: [1, 0]};
const arrows = {ArrowUp: 'up', w: 'up', ArrowLeft: 'left', a: 'left', ArrowDown: 'down', s: 'down', ArrowRight: 'right', d: 'right'};
const compass = {up: '上', left: '左', down: '下', right: '右'};
const map = $('map');
const sheet = $('sheet');
const history = [];
const cells = [];
let state = newGame();
let initialMessage = '沿通道探索。点怪物可预判战斗损伤。';
let pathTimer;
let tiles = [];

function parseSave(text) {
  try { return restore(JSON.parse(text)); } catch { return null; }
}

function storageUnavailable() {
  $('save-state').textContent = '仅本次有效';
  $('save-state').title = '浏览器无法写入本机存档。';
  $('save-state').classList.add('unavailable');
}

try {
  const saved = localStorage.getItem(saveKey);
  if (saved) {
    const previous = parseSave(saved);
    if (previous) {
      state = previous;
      initialMessage = state.won ? '星蚀塔主已被击败。' : '已从本机存档继续探索。';
    } else {
      initialMessage = '这份存档无法读取，已回到起点。';
    }
  }
} catch { storageUnavailable(); }

function save() {
  try {
    localStorage.setItem(saveKey, JSON.stringify(state));
    $('save-state').classList.remove('unavailable');
    $('save-state').textContent = '进度已保存';
    $('save-state').title = '下次用此浏览器打开时，将从这里继续。';
  } catch { storageUnavailable(); }
}

function sprite(id) {
  const span = document.createElement('span');
  span.className = 'sprite';
  span.dataset.sprite = id;
  span.setAttribute('aria-hidden', 'true');
  return span;
}

function announce(text, type = '') {
  $('message').dataset.type = type;
  $('message').textContent = text;
}

function stopPath() {
  clearTimeout(pathTimer);
}

function draw() {
  tiles = board(state);
  const chapter = Math.ceil(state.floor / 10);
  map.dataset.chapter = chapter;
  if (!cells.length) {
    const fragment = document.createDocumentFragment();
    for (const [y, row] of tiles.entries()) {
      cells[y] = row.map((_, x) => {
        const cell = document.createElement('div');
        cell.className = 'tile';
        cell.setAttribute('aria-hidden', 'true');
        cell.dataset.x = x;
        cell.dataset.y = y;
        cell.append(sprite('floor'));
        fragment.append(cell);
        return cell;
      });
    }
    map.replaceChildren(fragment);
  }
  tiles.forEach((row, y) => row.forEach((id, x) => {
    const cell = cells[y][x];
    const player = x === state.x && y === state.y;
    const glyph = id === 'boss' ? 'boss' + chapter : id;
    const face = player ? 'hero' : glyph;
    if (cell.dataset.face === face && cell.dataset.tile === id) return;
    cell.dataset.face = face;
    cell.dataset.tile = id;
    cell.classList.toggle('current', player);
    cell.dataset.active = id !== 'wall' && !player;
    const layers = [sprite(id === 'wall' ? 'wall' : 'floor')];
    if (id !== 'floor' && id !== 'wall') layers.push(sprite(glyph));
    if (player) layers.push(sprite('hero'));
    cell.replaceChildren(...layers);
  }));
  const floor = floorInfo(state.floor);
  $('floor-num').textContent = String(state.floor).padStart(2, '0');
  $('zone').textContent = floor.zone;
  $('floor-title').textContent = floor.name;
  $('progress').max = FLOORS;
  $('progress').value = state.maxFloor;
  $('summit').textContent = '最高 ' + state.maxFloor + ' / ' + FLOORS + ' 层';
  $('travel-open').hidden = state.maxFloor < 2 || state.won;
  $('hint').textContent = state.won ? '你已登上第 50 层并击败星蚀塔主。' : floor.hint;
  for (const id of ['hp', 'atk', 'def', 'gold']) $(id).textContent = state[id];
  for (const id of ['yellow', 'blue', 'red']) $(id).textContent = state.keys[id];
  $('undo').disabled = !history.length;
  const nearby = Object.entries(directions).map(([dir, [dx, dy]]) => {
    const x = state.x + dx;
    const y = state.y + dy;
    return compass[dir] + (tiles[y]?.[x] ? inspect(state, x, y).name : '边界');
  });
  $('nearby').textContent = '第 ' + state.floor + ' 层，第 ' + (state.y + 1) + ' 行第 ' + (state.x + 1) + ' 列。' + nearby.join('，') + '。';
}

function remember(snapshot) {
  history.push(snapshot);
  if (history.length > 48) history.shift();
}

function undo() {
  stopPath();
  if (!history.length) return;
  state = JSON.parse(history.pop());
  draw();
  save();
  announce('已撤销上一步。');
}

function flashTile(type) {
  const colors = {item: '#f6d274', door: '#a4c7fc', battle: '#f29483', win: '#ffd685'};
  if (!colors[type] || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const flash = document.createElement('span');
  flash.className = 'tile-flash';
  flash.style.color = colors[type];
  cells[state.y][state.x].append(flash);
  flash.addEventListener('animationend', () => flash.remove(), {once: true});
}

function commit(result, previous) {
  if (result.changed) {
    remember(previous);
    draw();
    flashTile(result.type);
    save();
  }
  if (result.message) announce(result.message, result.type);
  else if (result.type === 'walk' && $('message').dataset.type === 'blocked') announce('已继续探索。');
}

function step(dx, dy) {
  if (sheet.open || state.won) return;
  const previous = JSON.stringify(state);
  const result = move(state, dx, dy);
  commit(result, previous);
  if (result.type === 'shop') showShop();
  if (result.type === 'win') showVictory();
  return result;
}

function modal(title) {
  stopPath();
  $('sheet-title').textContent = title;
  $('sheet-body').replaceChildren();
  $('sheet-actions').replaceChildren();
  if (!sheet.open) sheet.showModal();
  $('close').focus({preventScroll: true});
}

function paragraph(text) {
  const p = document.createElement('p');
  p.textContent = text;
  $('sheet-body').append(p);
}

function action(text, onClick, primary = false) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  if (primary) button.className = 'primary';
  button.addEventListener('click', onClick);
  $('sheet-actions').append(button);
}

function closeSheet() {
  sheet.close();
}

function showHelp() {
  modal('探索指南');
  const list = document.createElement('ul');
  list.className = 'help-list';
  for (const text of [
    '目标是登上第 50 层，击败星蚀塔主。楼层之间可以往返，已经拿走的物品和消灭的怪物会保持原状。',
    '用方向键、WASD 或屏幕方向盘上下左右移动。点相邻格走一步，点远处的空地会沿畅通的路径自动行走。',
    '用方向键或方向盘走向怪物会立即战斗。点怪物可先查看预计损伤，靠近后可以选择攻击。怪物手册列出本层所有怪物。生命不足时会留在原地。',
    '同色钥匙打开同色门。宝石永久提升能力，药水回复生命，金币可在商店购买补给。',
    '到过第 2 层后，抵达楼梯时可用「楼层传送」返回已探索的楼层。',
    '按 Z 或点「撤销一步」可撤销本次打开游戏后的最近 48 步。每次行动自动保存在当前浏览器。'
  ]) {
    const li = document.createElement('li');
    li.textContent = text;
    list.append(li);
  }
  $('sheet-body').append(list);
  action('返回探索', closeSheet, true);
}

function monsterRow(info) {
  const row = document.createElement('div');
  row.className = 'monster-row';
  const details = document.createElement('div');
  const name = document.createElement('strong');
  name.textContent = info.name;
  const stats = document.createElement('small');
  const e = info.enemy;
  stats.textContent = '生命 ' + e.hp + ' · 攻 ' + e.atk + ' · 防 ' + e.def + ' · 金 ' + e.gold;
  details.append(name, stats);
  const damage = document.createElement('b');
  damage.textContent = Number.isFinite(info.damage) ? '损伤 ' + info.damage : '无法破防';
  if (!info.canFight) {
    damage.className = 'danger';
    if (Number.isFinite(info.damage)) damage.textContent += '（致命）';
  }
  const glyph = info.id === 'boss' ? 'boss' + Math.ceil(state.floor / 10) : info.id;
  row.append(sprite(glyph), details, damage);
  $('sheet-body').append(row);
}

function showBestiary() {
  modal('本层怪物手册');
  const seen = new Set();
  tiles.forEach((row, y) => row.forEach((id, x) => {
    if (seen.has(id)) return;
    seen.add(id);
    const info = inspect(state, x, y);
    if (info.enemy) monsterRow(info);
  }));
  if (!$('sheet-body').childElementCount) paragraph('本层的怪物已清空。');
  else paragraph('损伤按勇者当前的攻击和防御计算。');
  action('返回探索', closeSheet, true);
}

function showShop(note = '') {
  modal('塔内商店');
  paragraph('持有 ' + state.gold + ' 金币。' + note);
  for (const offer of shopOffers(state)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'offer';
    button.disabled = state.gold < offer.cost;
    const title = document.createElement('strong');
    title.append(offer.name);
    const price = document.createElement('span');
    price.textContent = offer.cost + ' 金币';
    title.append(price);
    const description = document.createElement('small');
    description.textContent = offer.description;
    button.append(title, description);
    button.addEventListener('click', () => {
      const previous = JSON.stringify(state);
      const result = buy(state, offer.id);
      commit(result, previous);
      showShop(result.message);
    });
    $('sheet-body').append(button);
  }
  action('返回探索', closeSheet, true);
}

function showTravel() {
  modal('楼层传送');
  if (!canTravel(state)) {
    paragraph('走到楼梯上后，可以传送到已抵达的楼层。第 1 层的起点也能传送。');
  } else {
    const label = document.createElement('label');
    label.htmlFor = 'destination';
    label.textContent = '目的楼层';
    const select = document.createElement('select');
    select.id = 'destination';
    for (let floor = state.maxFloor; floor >= 1; floor--) {
      if (floor === state.floor) continue;
      const option = document.createElement('option');
      option.value = floor;
      option.textContent = '第 ' + floor + ' 层 · ' + floorInfo(floor).name;
      select.append(option);
    }
    $('sheet-body').append(label, select);
    action('前往', () => {
      const previous = JSON.stringify(state);
      const result = travel(state, Number(select.value));
      closeSheet();
      commit(result, previous);
    }, true);
  }
  action('返回探索', closeSheet);
}

function showVictory() {
  modal('魔塔已通关');
  paragraph('第 50 层的守卫倒下了。通往塔顶的道路终于向你敞开。');
  paragraph('共走了 ' + state.moves + ' 步，赢得 ' + state.battles + ' 场战斗。');
  paragraph('最终生命 ' + state.hp + ' · 攻击 ' + state.atk + ' · 防御 ' + state.def + ' · 金币 ' + state.gold);
  action('重新挑战', showRestart);
  action('查看棋盘', closeSheet, true);
}

function showRestart() {
  modal('从第 1 层重新开始？');
  paragraph('重新开始会替换当前存档，之前的楼层进度和道具将会清空。');
  action('继续当前游戏', closeSheet, true);
  action('重新开始', () => {
    state = newGame();
    history.length = 0;
    closeSheet();
    draw();
    save();
    announce('新冒险开始。沿通道探索第 1 层。');
  });
}

function openPath(x, y) {
  const start = state.y * SIZE + state.x;
  const goal = y * SIZE + x;
  const previous = new Map([[start, null]]);
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const from = queue[i];
    if (from === goal) break;
    for (const [dx, dy] of Object.values(directions)) {
      const nx = from % SIZE + dx;
      const ny = Math.floor(from / SIZE) + dy;
      const to = ny * SIZE + nx;
      if (tiles[ny]?.[nx] !== 'floor' || previous.has(to)) continue;
      previous.set(to, {from, dx, dy});
      queue.push(to);
    }
  }
  if (!previous.has(goal)) return null;
  const path = [];
  for (let to = goal; to !== start;) {
    const edge = previous.get(to);
    path.push(edge);
    to = edge.from;
  }
  return path.reverse();
}

function walkPath(path) {
  let i = 0;
  function next() {
    const {dx, dy} = path[i++];
    const outcome = step(dx, dy);
    if (outcome?.type === 'walk' && i < path.length) pathTimer = setTimeout(next, 85);
  }
  next();
}

map.addEventListener('click', event => {
  const cell = event.target.closest('.tile');
  if (!cell || state.won) return;
  stopPath();
  const x = Number(cell.dataset.x);
  const y = Number(cell.dataset.y);
  const dx = x - state.x;
  const dy = y - state.y;
  if (!dx && !dy) return;
  map.focus({preventScroll: true});
  const adjacent = Math.abs(dx) + Math.abs(dy) === 1;
  const info = inspect(state, x, y);
  if (info.enemy) {
    modal('战斗预判');
    monsterRow(info);
    paragraph(info.description);
    if (adjacent && info.canFight) {
      action('攻击', () => { closeSheet(); step(dx, dy); }, true);
    } else if (!adjacent) {
      paragraph('走到相邻格后可以攻击。');
    }
    action('返回探索', closeSheet);
  } else if (adjacent) {
    step(dx, dy);
  } else if (tiles[y][x] === 'floor') {
    const path = openPath(x, y);
    if (path) walkPath(path);
    else announce('途中有障碍，需要先走近并处理。', 'blocked');
  } else {
    if (info.id === 'wall') return;
    modal(info.name);
    paragraph(info.description);
    action('返回探索', closeSheet, true);
  }
});

for (const button of document.querySelectorAll('.dpad button')) {
  button.addEventListener('click', () => {
    stopPath();
    step(...directions[button.dataset.dir]);
  });
}
document.addEventListener('keydown', event => {
  if (event.defaultPrevented || sheet.open || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  const direction = arrows[key];
  if (direction) {
    event.preventDefault();
    stopPath();
    step(...directions[direction]);
  } else if (key === 'z' && !event.repeat) undo();
});
$('travel-open').addEventListener('click', showTravel);
$('help').addEventListener('click', showHelp);
$('restart').addEventListener('click', showRestart);
$('bestiary').addEventListener('click', showBestiary);
$('undo').addEventListener('click', undo);
$('close').addEventListener('click', closeSheet);
window.addEventListener('pagehide', stopPath);
document.addEventListener('visibilitychange', () => { if (document.hidden) stopPath(); });
window.addEventListener('storage', event => {
  if (event.key !== saveKey || !event.newValue) return;
  const updated = parseSave(event.newValue);
  if (!updated) return;
  stopPath();
  if (sheet.open) closeSheet();
  state = updated;
  history.length = 0;
  draw();
  announce('已同步另一标签页的游戏进度。');
});

draw();
announce(initialMessage);
if (state.won) showVictory();
