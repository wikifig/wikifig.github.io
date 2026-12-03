import { createGame, stageInfo, tick, STAGES } from './engine.js';
import { paint } from './art.js';
import { ArcadeAudio } from './audio.js';

const $ = (id) => document.getElementById(id);
const prefix = 'wikifig.tank-battle.';
let persistent = true;
function read(key) {
  try {
    return localStorage.getItem(prefix + key);
  } catch {
    persistent = false;
    return null;
  }
}
function write(key, value) {
  try {
    localStorage.setItem(prefix + key, value);
  } catch {
    persistent = false;
  }
}
function restoreCheckpoint() {
  try {
    const v = JSON.parse(read('checkpoint'));
    if (
      v?.v === 1 &&
      Number.isSafeInteger(v.level) &&
      v.level >= 1 &&
      Number.isSafeInteger(v.score) &&
      v.score >= 0
    )
      return v;
  } catch {
    /* Restart an invalid checkpoint at the first stage. */
  }
  return { v: 1, level: 1, score: 0 };
}
let checkpoint = restoreCheckpoint();
const savedBest = Number(read('best'));
let best = Number.isSafeInteger(savedBest) && savedBest > 0 ? savedBest : 0;
const audio = new ArcadeAudio(read('sound') !== 'off');
const canvas = $('battle'),
  dialog = $('dialog');
let game = createGame(checkpoint.level, checkpoint.score);
let screen = 'ready',
  resumeAfterDialog = false;
const pressed = new Map();
let noticeUntil = 0;
const messages = {
  shield: '获得护盾',
  rapid: '获得速射',
  repair: '已维修基地',
  alarm: '基地受击！',
  hurt: '战车被击中！',
};
const scoreLabel = (n) => String(n).padStart(6, '0');

function setSound() {
  $('sound').textContent = audio.enabled ? '音效开启' : '音效关闭';
  $('sound').setAttribute('aria-pressed', String(audio.enabled));
}
function clearInput() {
  pressed.clear();
  document.querySelectorAll('.held').forEach((el) => el.classList.remove('held'));
}
function updateHud() {
  const labels = {
    level: String(game.info.number).padStart(2, '0'),
    'map-name': game.info.name,
    cycle: '第 ' + game.info.cycle + ' 轮',
    defeated: game.kills + ' / ' + game.info.total,
    score: scoreLabel(game.score),
    best: scoreLabel(Math.max(best, game.score)),
    lives: '× ' + game.lives,
    health: game.baseHp + ' / 3',
  };
  for (const [id, value] of Object.entries(labels))
    if ($(id).textContent !== value) $(id).textContent = value;
  $('wave').max = game.info.total;
  $('wave').value = game.kills;
  const boost =
    game.player.rapid > 0
      ? '速射 ' + Math.ceil(game.player.rapid) + ' 秒'
      : game.player.shield > 0
        ? '护盾 ' + Math.ceil(game.player.shield) + ' 秒'
        : '';
  $('boost').hidden = !boost || screen !== 'playing';
  if ($('boost').textContent !== boost) $('boost').textContent = boost;
  const info = stageInfo(checkpoint.level);
  $('notice').hidden = game.time >= noticeUntil || screen !== 'playing';
  const record = persistent
    ? '续玩起点 · 第 ' + info.cycle + ' 轮，第 ' + info.number + ' 关'
    : '本次可玩，浏览器未能保存记录。';
  if ($('checkpoint').textContent !== record) $('checkpoint').textContent = record;
}
function overlay(mode) {
  screen = mode;
  clearInput();
  const show = mode !== 'playing';
  $('overlay').hidden = !show;
  $('pause').disabled = mode !== 'playing' && mode !== 'paused';
  $('pause').textContent = mode === 'paused' ? '继续 (P)' : '暂停 (P)';
  if (show) {
    const looping = game.info.number === STAGES;
    const data = {
      ready: [
        checkpoint.level === 1 ? '守卫基地' : '继续挑战',
        '金色战车是你。保护下方旗帜，击破所有来敌。',
        checkpoint.level === 1 ? '开始游戏' : '从存档开始',
      ],
      paused: ['战场已暂停', '继续后将从当前位置恢复。', '继续游戏'],
      lost: [game.reason, '可以从本关起点重试，基地和战车会补满。', '重试本关'],
      cleared: [
        looping ? '本轮通关' : '区域肃清',
        looping ? '35 关已完成。下一轮敌军更快、增援更密。' : '基地守住了。下一关起点已解锁。',
        looping ? '进入下一轮' : '进入下一关',
      ],
    }[mode];
    $('overline').textContent = '第 ' + game.info.cycle + ' 轮 · 第 ' + game.info.number + ' 关';
    $('overlay-title').textContent = data[0];
    $('overlay-note').textContent = data[1];
    $('action').textContent = data[2];
    if (mode !== 'ready') $('action').focus({ preventScroll: true });
  } else canvas.focus({ preventScroll: true });
  paint(canvas, game);
  updateHud();
}
function action() {
  const unlocked = audio.unlock();
  if (screen === 'paused') {
    overlay('playing');
    return;
  }
  if (screen === 'lost' || screen === 'cleared' || screen === 'ready') {
    noticeUntil = 0;
    game = createGame(checkpoint.level, checkpoint.score);
    overlay('playing');
    unlocked.then(() => audio.play('start'));
  }
}
function pause() {
  if (dialog.open) return;
  if (screen === 'playing') overlay('paused');
  else if (screen === 'paused') action();
}
function finish() {
  if (game.score > best) {
    best = game.score;
    write('best', String(best));
  }
  if (game.status === 'cleared') {
    checkpoint = { v: 1, level: game.level + 1, score: game.score };
    write('checkpoint', JSON.stringify(checkpoint));
  }
  overlay(game.status);
}
function help(restart) {
  resumeAfterDialog = screen === 'playing';
  if (resumeAfterDialog) overlay('paused');
  clearInput();
  $('dialog-title').textContent = restart ? '从第一关重新开始？' : '操控与补给';
  const lines = restart
    ? ['当前关卡记录会被替换，最高分保留。']
    : [
        '方向键或 WASD 移动并转向，按住空格或 J 连发。手机可以一指按方向、另一指按开火。',
        '敌军从上方闪烁的入口出现。基地能承受三次命中，我方子弹不会损伤基地。全灭来敌即可过关。',
        '砖墙可以打碎。钢墙挡住子弹，水域只能让子弹通过，草地可以通行。紫色重型敌车需要命中两次。',
        '每击破三辆敌车会掉落一次补给。拾取圆盾可获得护盾，双线可短时速射，十字可修复一点基地耐久。',
        '每关结束会保存下一关的起点。打完 35 关后，回到第一张地图，进入更难的一轮。',
      ];
  $('dialog-body').replaceChildren(
    ...lines.map((text) => {
      const p = document.createElement('p');
      p.textContent = text;
      return p;
    }),
  );
  $('confirm').hidden = !restart;
  dialog.showModal();
  $('close').focus();
}
$('help').onclick = () => help(false);
$('restart').onclick = () => help(true);
$('close').onclick = () => dialog.close();
dialog.addEventListener('close', () => {
  if (resumeAfterDialog && !document.hidden && screen === 'paused') action();
  resumeAfterDialog = false;
});
$('confirm').onclick = () => {
  resumeAfterDialog = false;
  dialog.close();
  if (game.score > best) {
    best = game.score;
    write('best', String(best));
  }
  checkpoint = { v: 1, level: 1, score: 0 };
  write('checkpoint', JSON.stringify(checkpoint));
  game = createGame();
  overlay('ready');
};
$('action').onclick = action;
$('pause').onclick = pause;
$('sound').onclick = () => {
  audio.setEnabled(!audio.enabled);
  write('sound', audio.enabled ? 'on' : 'off');
  setSound();
  if (audio.enabled) audio.unlock().then(() => audio.play('start'));
  if (screen === 'playing') canvas.focus({ preventScroll: true });
};
const keys = {
  ArrowUp: 0,
  KeyW: 0,
  ArrowRight: 1,
  KeyD: 1,
  ArrowDown: 2,
  KeyS: 2,
  ArrowLeft: 3,
  KeyA: 3,
  KeyJ: 'fire',
  Space: 'fire',
};
window.addEventListener('keydown', (e) => {
  if (dialog.open || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (!e.repeat) pause();
    e.preventDefault();
    return;
  }
  if (screen !== 'playing') return;
  if (e.code === 'Space' && e.target instanceof HTMLButtonElement) return;
  if (Object.hasOwn(keys, e.code)) {
    e.preventDefault();
    if (!e.repeat) {
      pressed.set(e.code, keys[e.code]);
      audio.unlock();
    }
  }
});
window.addEventListener('keyup', (e) => pressed.delete(e.code));
for (const el of document.querySelectorAll('.pad button,#fire')) {
  const value = el.id === 'fire' ? 'fire' : Number(el.dataset.dir);
  el.addEventListener('pointerdown', (e) => {
    if (screen !== 'playing') return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    pressed.set(e.pointerId, value);
    el.classList.add('held');
    audio.unlock();
  });
  const release = (e) => {
    pressed.delete(e.pointerId);
    el.classList.remove('held');
  };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  el.addEventListener('lostpointercapture', release);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  // Native button activation also works for keyboard/switch devices.
  el.addEventListener('click', (e) => {
    if (e.detail !== 0 || screen !== 'playing') return;
    pressed.set(el, value);
    setTimeout(() => pressed.delete(el), 100);
  });
}
function leave() {
  clearInput();
  resumeAfterDialog = false;
  if (screen === 'playing') overlay('paused');
}
window.addEventListener('blur', leave);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) leave();
});
window.addEventListener('pagehide', () => {
  if (game.score > best) write('best', String(game.score));
});
let last = 0,
  balance = 0,
  lastHud = 0;
function frame(now) {
  const elapsed = Math.min(0.08, (now - (last || now)) / 1000);
  last = now;
  if (screen === 'playing') {
    balance += elapsed;
    const active = [...pressed.values()],
      input = { dir: active.filter(Number.isInteger).at(-1), fire: active.includes('fire') };
    while (balance >= 1 / 60 && game.status === 'playing') {
      tick(game, 1 / 60, input);
      balance -= 1 / 60;
    }
    for (const cue of game.events.splice(0)) {
      audio.play(cue);
      if (messages[cue]) {
        noticeUntil = game.time + 1.3;
        $('notice').textContent = messages[cue];
        $('announce').textContent = messages[cue];
      }
    }
    if (game.status !== 'playing') finish();
    else {
      paint(canvas, game);
      if (now - lastHud > 80) {
        updateHud();
        lastHud = now;
      }
    }
  } else balance = 0;
  requestAnimationFrame(frame);
}
setSound();
overlay('ready');
requestAnimationFrame(frame);
