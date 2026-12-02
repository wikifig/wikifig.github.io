import assert from 'node:assert/strict';
import test from 'node:test';
import {SIZE, board, buy, inspect, move, newGame, restore, shopOffers} from '../games/magic-tower/engine.js';

const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]];

// Search through clear tiles only. Items, doors and battles are separate decisions.
function reachableActions(state) {
  const map = board(state);
  const queue = [{x: state.x, y: state.y, path: []}];
  const seen = new Set([state.y * SIZE + state.x]);
  const actions = [];
  for (let i = 0; i < queue.length; i++) {
    const from = queue[i];
    for (const [dx, dy] of directions) {
      const x = from.x + dx;
      const y = from.y + dy;
      const pos = y * SIZE + x;
      const id = map[y]?.[x];
      if (!id || id === 'wall' || id === 'down' || seen.has(pos)) continue;
      seen.add(pos);
      const path = [...from.path, [dx, dy]];
      if (id === 'floor') queue.push({x, y, path});
      else actions.push({path, tile: inspect(state, x, y)});
    }
  }
  return actions;
}

function preferredUpgrade(state) {
  const stat = state.def < state.atk * 0.8 ? 'def' : 'atk';
  return shopOffers(state).find(offer => offer.id === stat && state.gold >= offer.cost);
}

// The explorer uses the same damage estimate, keyring and shop prices a player can see.
function priority(state, tile) {
  if (tile.id === 'shop') return preferredUpgrade(state) ? 8 : 0;
  if (tile.id.endsWith('Key')) return 7;
  if (tile.id.endsWith('Door')) return state.keys[tile.id.slice(0, -4)] ? 5 : 0;
  if (tile.id === 'up') return 3;
  if (!tile.enemy) return 7;
  if (!tile.canFight) return 0;
  if (tile.damage === 0) return 6;
  const shareOfLife = tile.damage / state.hp;
  return (shareOfLife < 0.17 ? 4 : 2) - shareOfLife;
}

test('a new hero can climb all fifty floors, reload, and defeat the final guardian', t => {
  let state = newGame();
  const reached = [state.floor];
  const bosses = [];
  const doors = new Set();
  let purchases = 0;
  let decisions = 0;
  while (!state.won) {
    assert.ok(++decisions <= 5000, 'exploration stopped making progress');
    const actions = reachableActions(state)
      .map(action => ({...action, score: priority(state, action.tile)}))
      .filter(action => action.score > 0)
      .sort((a, b) => b.score - a.score || a.path.length - b.path.length);
    assert.ok(actions.length, 'no playable route on floor ' + state.floor);
    const {path, tile} = actions[0];
    const before = state.floor;
    const hp = state.hp;
    let result;
    for (const [dx, dy] of path) {
      result = move(state, dx, dy);
      assert.ok(result.changed || result.type === 'shop', result.message);
    }
    if (result.type === 'shop') {
      assert.ok(buy(state, preferredUpgrade(state).id).changed);
      purchases++;
    } else if (tile.enemy) {
      assert.equal(hp - state.hp, tile.damage, tile.name + ' battle preview');
      if (tile.id === 'boss') bosses.push(before);
    } else if (result.type === 'door') {
      doors.add(tile.id);
    }
    if (state.floor !== before) {
      assert.equal(state.floor, before + 1);
      reached.push(state.floor);
      const resumed = restore(JSON.parse(JSON.stringify(state)));
      assert.deepEqual(resumed, state);
      state = resumed;
    }
  }
  assert.equal(reached.length, 50);
  assert.deepEqual(bosses, [10, 20, 30, 40, 50]);
  assert.deepEqual([...doors].sort(), ['blueDoor', 'redDoor', 'yellowDoor']);
  assert.ok(purchases > 0);
  assert.ok(state.hp > 0);
  assert.deepEqual(restore(JSON.parse(JSON.stringify(state))), state);
  t.diagnostic(state.moves + ' moves, ' + state.battles + ' battles, ' + purchases + ' purchases');
});
