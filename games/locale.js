import {preferredLanguage} from '../shared/i18n/picker.js';

const language = document.querySelector('#language');
const labels = Array.from(document.querySelectorAll('[data-copy]'));
const english = Object.fromEntries(labels.map(label => [label.id, label.textContent]));
const copy = {
  en: {...english, description: document.querySelector('meta[name="description"]').content, language: 'Language'},
  'zh-Hans': {
    title: '游戏厅', intro: '歇一会儿，在浏览器里玩个小游戏。', collection: '游戏目录',
    tankName: '坦克大战', tankIntro: '驾驶战车守住基地，闯过 35 张地图，挑战更强的下一轮。', tankPlay: '进入游戏',
    towerName: '魔塔', towerIntro: '预判战损，分配钥匙，挑战 50 层高塔。', towerPlay: '进入游戏',
    onionName: '洋葱恶霸 · 特典集', onionIntro: '按版本翻看实机相册，观看手柄教学，收听游戏原声。', onionPlay: '浏览各版特典',
    description: '在线游玩《坦克大战》和《魔塔》，或浏览《洋葱恶霸》各版特典。', language: '选择语言'
  },
  'zh-Hant': {
    title: '遊戲廳', intro: '休息一下，在瀏覽器裡玩個小遊戲。', collection: '遊戲目錄',
    tankName: '坦克大戰', tankIntro: '駕駛戰車守護基地，挑戰 35 張地圖與進階循環。遊戲內文為簡體中文。', tankPlay: '進入遊戲',
    towerName: '魔塔', towerIntro: '預判戰損，分配鑰匙，挑戰 50 層高塔。遊戲內文為簡體中文。', towerPlay: '進入遊戲',
    onionName: '洋蔥惡霸 · 特典集', onionIntro: '依版本翻閱遊戲畫面、觀看手把教學，並聆聽遊戲原聲。', onionPlay: '瀏覽各版特典',
    description: '線上遊玩《坦克大戰》和《魔塔》，或瀏覽《洋蔥惡霸》各版特典。', language: '選擇語言'
  }
};

function display(tag) {
  const strings = copy[tag];
  document.documentElement.lang = tag;
  for (const label of labels) label.textContent = strings[label.id];
  document.title = strings.title + ' · WikiFig';
  document.querySelector('meta[name="description"]').content = strings.description;
  language.setAttribute('aria-label', strings.language);
  language.value = tag;
}

display(preferredLanguage(copy));
language.hidden = false;
language.addEventListener('change', () => {
  display(language.value);
  try { localStorage.setItem('wikifig.language', language.value); } catch { /* Storage is optional. */ }
});
