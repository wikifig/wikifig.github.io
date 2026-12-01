import {initializeLanguages} from '../../shared/i18n/picker.js';

function displayHeading(text) {
  const title = document.querySelector('h1');
  // Keep punctuation with its word and never break a script inside a word.
  const separator = text.match(/[,，،、]\s*/u);
  const split = separator ? separator.index + separator[0].length : text.lastIndexOf(' ') + 1;
  title.firstElementChild.textContent = text.slice(0, split);
  title.lastElementChild.textContent = text.slice(split);
  title.classList.toggle('long-heading', [...text].length > 17);
}

function applyHome(strings) {
  document.querySelector('.mast').textContent = strings.encyclopedia;
  displayHeading(strings.heading);
  document.querySelector('.intro p').textContent = strings.intro;
  document.title = 'WikiFig · ' + strings.encyclopedia;
  document.querySelector('meta[name="description"]').content = strings.encyclopedia + ' · ' + strings.earth;
  const canvas = document.querySelector('canvas');
  canvas.setAttribute('aria-label', strings.earth);
  const button = document.querySelector('.controls button');
  button.dataset.pause = strings.pause;
  button.dataset.play = strings.play;
  button.querySelector('.action').textContent = button.classList.contains('paused') ? strings.play : strings.pause;
}

const response = await fetch(new URL('./languages.json', import.meta.url));
const catalog = await response.json();
await initializeLanguages(tag => applyHome(catalog[tag]));
