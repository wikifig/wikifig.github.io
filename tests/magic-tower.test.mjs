import assert from 'node:assert/strict';
import test from 'node:test';
import {FLOORS, SIZE, board, buy, canTravel, floorInfo, inspect, move, newGame, restore, shopOffers, travel} from '../games/magic-tower/engine.js';

const directions = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const code = (x, y) => y * SIZE + x;

function flood(map, start, canCross) {
  const queue = [start];
  const seen = new Set(queue);
  for (const i of queue) {
    const x = i % SIZE, y = Math.floor(i / SIZE);
    for (const [dx, dy] of directions) {
      const tile = map[y + dy]?.[x + dx];
      const at = code(x + dx, y + dy);
      if (tile && !seen.has(at) && canCross(tile)) {
        seen.add(at);
        queue.push(at);
      }
    }
  }
  return seen;
}

test('all 50 maps have a reachable main key and mandatory gate and guardian', () => {
  const layouts = new Set();
  const names = new Set();
  const specials = new Map();
  for (let floor = 1; floor <= FLOORS; floor++) {
    const state = {...newGame(), floor};
    const map = board(state);
    const flat = map.flat();
    const entries = flat.indexOf('down');
    const start = floor === 1 ? code(state.x, state.y) : entries;
    const goal = flat.indexOf(floor === FLOORS ? 'boss' : 'up');
    assert.equal(map.length, SIZE);
    assert.ok(map.every(row => row.length === SIZE));
    assert.ok(start >= 0 && goal >= 0);
    layouts.add(map.map(row => row.map(t => t === 'wall' ? '#' : '.').join('')).join('\n'));
    names.add(floorInfo(floor).name);
    const keyColor = floor % 10 === 0 ? 'red' : floor % 4 === 0 ? 'blue' : 'yellow';
    const reachable = flood(map, start, t => t !== 'wall' && t !== 'shop' && !t.endsWith('Door'));
    assert.ok(flat.some((t, i) => t === keyColor + 'Key' && reachable.has(i)), 'missing key on ' + floor);
    const canWalk = t => t !== 'wall' && t !== 'shop';
    assert.equal(flood(map, start, t => canWalk(t) && t !== keyColor + 'Door').has(goal), false);
    if (floor % 10 === 0) assert.equal(flood(map, start, t => canWalk(t) && t !== 'boss').has(goal), false);
    const open = flood(map, start, canWalk);
    for (const [i, t] of flat.entries()) {
      if (canWalk(t)) assert.ok(open.has(i), 'unreachable tile on ' + floor);
      if (['golem', 'wraith', 'sentinel', 'drake'].includes(t)) specials.set(t, (specials.get(t) || 0) + 1);
    }
  }
  assert.equal(layouts.size, FLOORS);
  assert.equal(names.size, FLOORS);
  assert.equal(specials.size, 4);
  assert.ok([...specials.values()].every(n => n >= 2));
});

// An independent round-by-round simulation checks the closed-form forecast.
function damageByRounds(hero, id, foe) {
  const hit = hero.atk - foe.def;
  if (hit <= 0) return Infinity;
  const armor = id === 'wraith' ? Math.max(0, hero.def - 8) : hero.def;
  const strike = Math.max(0, foe.atk - armor);
  let hp = foe.hp;
  let damage = id === 'bat' ? strike : 0;
  for (let round = 1; hp > 0; round++) {
    hp -= id === 'golem' && round === 1 ? Math.max(0, hit - 8) : hit;
    if (hp <= 0) break;
    damage += strike;
    if (id === 'mage') damage += 3 + Math.floor(hero.floor / 10);
    if (id === 'sentinel' && round % 2 === 0) damage += strike;
    if (id === 'drake' && round % 3 === 0) damage += 18;
    if (id === 'boss') damage += 5 + Math.floor(hero.floor / 2);
  }
  return damage;
}

test('damage preview and actual combat agree with turn-based rules', () => {
  const found = new Set();
  for (let floor = 1; floor <= FLOORS; floor++) {
    const state = {...newGame(), floor, maxFloor: floor};
    const map = board(state);
    for (const [i, id] of map.flat().entries()) {
      const x = i % SIZE, y = Math.floor(i / SIZE);
      const foe = inspect(state, x, y).enemy;
      if (!foe) continue;
      found.add(id);
      const [dx, dy] = directions.find(([dx,dy]) => map[y - dy]?.[x - dx] && map[y - dy][x - dx] !== 'wall');
      for (const hit of [-1, 1, 8, 13, foe.hp, foe.hp + 9]) {
        const hero = {...state, x: x - dx, y: y - dy, hp: 500000, atk: foe.def + hit, def: Math.max(0, foe.atk - 4), removed: {}};
        const expected = damageByRounds(hero, id, foe);
        assert.equal(inspect(hero, x, y).damage, expected);
        const before = structuredClone(hero);
        const outcome = move(hero, dx, dy);
        if (!Number.isFinite(expected)) {
          assert.equal(outcome.changed, false);
          assert.deepEqual(hero, before);
        } else {
          assert.equal(before.hp - hero.hp, expected);
          assert.equal(hero.gold - before.gold, foe.gold);
          assert.equal(board(hero)[y][x], 'floor');
          if (expected > 0) {
            const fragile = {...before, hp: expected};
            assert.equal(move(fragile, dx, dy).changed, false);
            assert.equal(fragile.hp, expected);
          }
        }
      }
    }
  }
  assert.equal(found.size, 10);
});

test('invalid saves, long-distance travel and purchases cannot bypass progress', () => {
  const initial = newGame();
  assert.deepEqual(restore(JSON.parse(JSON.stringify(initial))), initial);
  assert.equal(canTravel(initial), true);
  assert.equal(travel(initial, 2).changed, false);
  assert.equal(buy({...initial, gold: 100}, 'atk').changed, false);
  for (const invalid of [
    null, {}, {...initial, version: 99}, {...initial, floor: 51}, {...initial, hp: 0},
    {...initial, keys: {}}, {...initial, x: 0}, {...initial, removed: {1: [0]}},
    {...initial, removed: {1: [56, 56]}}, {...initial, won: true}
  ]) assert.equal(restore(invalid), null);
  const state = {...newGame(), floor: 2, maxFloor: 4};
  const entrance = board(state).flat().indexOf('down');
  state.x = entrance % SIZE;
  state.y = Math.floor(entrance / SIZE);
  assert.equal(travel(state, 5).changed, false);
  assert.equal(travel(state, 1).changed, true);
  assert.deepEqual([state.x, state.y], [initial.x, initial.y]);
  const retained = structuredClone(state);
  assert.equal(move(state, 0, -1).changed, true);
  assert.equal(travel(state, 4).changed, false);
  assert.equal(travel(retained, 4).changed, true);
  assert.equal(board(retained)[retained.y][retained.x], 'down');
  const trader = {...newGame(), x: 6, y: 9, gold: 15};
  assert.equal(move(trader, 1, 0).type, 'shop');
  const offer = shopOffers(trader)[0];
  const oldAtk = trader.atk;
  assert.equal(buy(trader, offer.id).changed, true);
  assert.equal(trader.atk, oldAtk + offer.amount);
  assert.equal(trader.gold, 0);
  assert.equal(buy(trader, offer.id).changed, false);
});

// Walk the reachable empty cells, looking for the next resource, encounter or
// stair. The route only uses public player actions, including the trade menu.
function nextAction(state, skipVaults) {
  const map = board(state);
  const queue = [{x: state.x, y: state.y, path: []}];
  const seen = new Set([code(state.x, state.y)]);
  const candidates = [];
  const mainDoor = state.floor % 10 === 0 ? 'redDoor' : state.floor % 4 === 0 ? 'blueDoor' : 'yellowDoor';
  for (const {x, y, path} of queue) {
    for (const [dx, dy] of directions) {
      const nx = x + dx, ny = y + dy;
      const i = code(nx, ny), id = map[ny]?.[nx];
      if (seen.has(i) || !id || id === 'wall' || id === 'down') continue;
      seen.add(i);
      const approach = [...path, [dx, dy]];
      if (id === 'floor') {
        queue.push({x: nx, y: ny, path: approach});
        continue;
      }
      let priority = 2;
      if (id === 'shop') {
        if (shopOffers(state)[0].cost > state.gold) continue;
        priority = 0;
      } else if (id === 'up') priority = 100000;
      else if (id.endsWith('Door')) {
        if (!state.keys[id.slice(0, -4)] || (skipVaults && state.floor % 2 === 0 && id !== mainDoor)) continue;
        priority = 4;
      } else {
        const peek = inspect(state, nx, ny);
        if (peek.enemy) {
          if (!peek.canFight) continue;
          priority = 7 + peek.damage;
        }
      }
      candidates.push({path: approach, priority, id});
    }
  }
  return candidates.sort((a, b) => a.priority - b.priority || a.path.length - b.path.length)[0];
}

for (const skipVaults of [false, true]) {
  test('complete game through player actions, skipping even-floor treasure rooms = ' + skipVaults, () => {
    let state = newGame();
    const visited = new Set([1]);
    const defeated = [];
    while (!state.won && state.moves < 15000) {
      const action = nextAction(state, skipVaults);
      assert.ok(action, 'stuck on floor ' + state.floor);
      let event;
      for (const [dx, dy] of action.path) {
        const previous = state.floor;
        event = move(state, dx, dy);
        if (event.type === 'stairs') {
          assert.equal(state.floor, previous + 1);
          visited.add(state.floor);
          state = restore(JSON.parse(JSON.stringify(state)));
          assert.ok(state);
        }
      }
      if (action.id === 'boss') defeated.push(state.floor);
      if (event.type === 'shop') {
        assert.ok(buy(state, state.atk < state.def * 1.25 ? 'atk' : 'def').changed);
      } else assert.ok(event.changed);
    }
    assert.equal(state.won, true);
    assert.equal(visited.size, FLOORS);
    assert.deepEqual(defeated, [10, 20, 30, 40, 50]);
    assert.equal(restore(JSON.parse(JSON.stringify(state))).won, true);
  });
}
