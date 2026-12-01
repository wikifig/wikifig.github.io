const picker = document.querySelector('.language-picker');
const trigger = picker.querySelector('.language-trigger');
const panel = picker.querySelector('#languages-panel');
const search = picker.querySelector('input');
const list = picker.querySelector('ul');
const count = picker.querySelector('output');
const preferenceKey = 'wikifig.language';
const catalogURL = new URL('./languages.json', document.currentScript.src);

// Match the requested script before falling back to the base language.
// For example, zh-HK and zh-MO normally use Traditional Chinese.
function matchLanguage(tags, catalog) {
  for (const tag of tags) {
    if (!tag) continue;
    try {
      const locale = new Intl.Locale(tag);
      const expanded = locale.maximize();
      const candidates = [locale.baseName, locale.language + '-' + expanded.script, locale.language];
      if (['nb', 'nn'].includes(locale.language)) candidates.push('no');
      for (const candidate of candidates) {
        if (Object.hasOwn(catalog, candidate)) return candidate;
      }
    } catch {
      // Ignore invalid or obsolete saved preferences.
    }
  }
  return 'en';
}

function nativeName(tag, fallback) {
  try {
    if (Intl.DisplayNames.supportedLocalesOf([tag]).length) {
      const names = new Intl.DisplayNames([tag], {type: 'language', fallback: 'none'});
      return names.of(tag) || fallback;
    }
  } catch { /* Browsers may lack names for this script. */ }
  return fallback;
}

function displayHeading(text) {
  const title = document.querySelector('h1');
  // Keep punctuation with its word and never break a script inside a word.
  const separator = text.match(/[,，،、]\s*/u);
  const split = separator ? separator.index + separator[0].length : text.lastIndexOf(' ') + 1;
  title.firstElementChild.textContent = text.slice(0, split);
  title.lastElementChild.textContent = text.slice(split);
  title.classList.toggle('long-heading', [...text].length > 17);
}

function applyLanguage(tag, strings) {
  const locale = new Intl.Locale(tag).maximize();
  const rtl = ['Arab', 'Hebr', 'Thaa', 'Nkoo', 'Adlm', 'Rohg', 'Syrc'].includes(locale.script);
  document.documentElement.lang = tag;
  document.documentElement.dir = rtl ? 'rtl' : 'ltr';
  const name = nativeName(tag, strings.name);
  trigger.querySelector('.current-language').textContent = name;
  trigger.setAttribute('aria-label', strings.choose + ' · ' + name);
  search.placeholder = strings.choose;
  search.setAttribute('aria-label', strings.choose);
  document.querySelector('.mast').textContent = strings.encyclopedia;
  displayHeading(strings.heading);
  document.querySelector('.intro p').textContent = strings.intro;
  document.title = strings.heading + ' · WikiFig';
  document.querySelector('meta[name="description"]').content = strings.intro;
  const canvas = document.querySelector('canvas');
  canvas.setAttribute('aria-label', strings.earth);
  const button = document.querySelector('.controls button');
  button.dataset.pause = strings.pause;
  button.dataset.play = strings.play;
  button.querySelector('.action').textContent = button.classList.contains('paused') ? strings.play : strings.pause;
}

async function initializeLanguages() {
  const response = await fetch(catalogURL);
  if (!response.ok) throw new Error('Language catalog could not be loaded');
  const catalog = await response.json();
  let saved;
  try { saved = localStorage.getItem(preferenceKey); } catch { /* Storage is optional. */ }
  const initial = matchLanguage([saved, ...(navigator.languages || [navigator.language])], catalog);
  applyLanguage(initial, catalog[initial]);
  const indexNames = ['en', 'zh-Hans', 'zh-Hant'].map(lang => new Intl.DisplayNames([lang], {type: 'language'}));
  const normalize = text => text.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '');
  const entries = Object.entries(catalog).map(([tag, strings]) => {
    const name = nativeName(tag, strings.name);
    const terms = [tag, name, strings.name, ...indexNames.map(names => names.of(tag))];
    return {tag, name, terms: normalize(terms.join(' '))};
  }).sort((a, b) => a.name.localeCompare(b.name));
  let matches = [];

  function showResults() {
    const tag = document.documentElement.lang;
    const localized = new Intl.DisplayNames([tag], {type: 'language'});
    const query = normalize(search.value.trim());
    const results = entries.filter(entry => entry.terms.includes(query) || normalize(localized.of(entry.tag)).includes(query));
    const current = results.findIndex(entry => entry.tag === tag);
    if (current > 0) results.unshift(results.splice(current, 1)[0]);
    const rows = results.map(entry => {
      const row = document.createElement('li');
      const choice = document.createElement('button');
      choice.type = 'button';
      choice.dataset.tag = entry.tag;
      choice.tabIndex = -1;
      const name = document.createElement('bdi');
      name.textContent = entry.name;
      name.lang = entry.tag;
      const hint = document.createElement('small');
      const localName = localized.of(entry.tag);
      hint.textContent = localName === entry.name ? entry.tag : localName;
      choice.append(name, hint);
      if (entry.tag === tag) choice.setAttribute('aria-current', 'true');
      row.append(choice);
      return row;
    });
    list.replaceChildren(...rows);
    matches = Array.from(list.querySelectorAll('button'));
    if (matches.length) matches[0].tabIndex = 0;
    count.textContent = query ? results.length + ' / ' + entries.length : '';
    list.scrollTop = 0;
  }

  function closePanel(restoreFocus) {
    panel.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus) trigger.focus();
  }

  picker.hidden = false;
  trigger.addEventListener('click', () => {
    if (!panel.hidden) return closePanel(false);
    search.value = '';
    showResults();
    panel.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    search.focus();
  });
  search.addEventListener('input', showResults);
  list.addEventListener('click', event => {
    const choice = event.target.closest('button[data-tag]');
    if (!choice) return;
    const tag = choice.dataset.tag;
    applyLanguage(tag, catalog[tag]);
    try { localStorage.setItem(preferenceKey, tag); } catch { /* Keep the session selection. */ }
    closePanel(true);
  });
  picker.addEventListener('keydown', event => {
    if (panel.hidden || event.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closePanel(true);
    } else if (event.target === search && event.key === 'Enter' && matches.length) {
      event.preventDefault();
      matches[0].click();
    } else if (matches.length && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      const i = matches.indexOf(document.activeElement);
      const next = event.key === 'ArrowDown' ? (i + 1) % matches.length : (i < 1 ? matches.length - 1 : i - 1);
      for (const choice of matches) choice.tabIndex = -1;
      matches[next].tabIndex = 0;
      matches[next].focus();
    }
  });
  document.addEventListener('pointerdown', event => {
    if (!panel.hidden && !picker.contains(event.target)) closePanel(false);
  });
  picker.addEventListener('focusout', event => {
    if (!panel.hidden && event.relatedTarget && !picker.contains(event.relatedTarget)) closePanel(false);
  });
}
initializeLanguages().catch(console.error);
