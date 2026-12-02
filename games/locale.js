import {preferredLanguage} from '../shared/i18n/picker.js';

const language = document.querySelector('#language');
const labels = Array.from(document.querySelectorAll('[data-copy]'));
const english = Object.fromEntries(labels.map(label => [label.id, label.textContent]));
const copy = {
  en: {...english, description: document.querySelector('meta[name="description"]').content, language: 'Language'},
  'zh-Hans': {
    title: '游戏厅', intro: '歇一会儿，在浏览器里玩个小游戏。', collection: '游戏目录',
    empty: '第一款小游戏上线后，就能在这里找到。', description: 'WikiFig 游戏厅收集可以直接在浏览器里玩的小游戏。', language: '选择语言'
  },
  'zh-Hant': {
    title: '遊戲廳', intro: '休息一下，在瀏覽器裡玩個小遊戲。', collection: '遊戲目錄',
    empty: '第一款小遊戲上線後，就能在這裡找到。', description: 'WikiFig 遊戲廳收集可以直接在瀏覽器裡玩的小遊戲。', language: '選擇語言'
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
