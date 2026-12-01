const languageSelect = document.querySelector('#language');
const preferenceKey = 'wikifig.language';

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
  languageSelect.value = tag;
  document.querySelector('.sr-only').textContent = strings.choose;
  document.querySelector('.mast').textContent = strings.encyclopedia;
  displayHeading(strings.heading);
  document.querySelector('.intro p').textContent = strings.intro;
  document.title = strings.heading + ' · WikiFig';
  document.querySelector('meta[name="description"]').content = strings.intro;
  const canvas = document.querySelector('canvas');
  canvas.setAttribute('aria-label', strings.earth);
  canvas.dataset.sun = strings.sun;
  const button = document.querySelector('.controls button');
  button.dataset.pause = strings.pause;
  button.dataset.play = strings.play;
  button.querySelector('.action').textContent = button.classList.contains('paused') ? strings.play : strings.pause;
  document.dispatchEvent(new Event('wikifig-language'));
}

async function initializeLanguages() {
  const response = await fetch('./assets/languages.json');
  if (!response.ok) throw new Error('Language catalog could not be loaded');
  const catalog = await response.json();
  const options = Object.entries(catalog).map(([tag, strings]) => {
    const name = nativeName(tag, strings.name);
    const option = new Option(name, tag);
    option.lang = tag;
    option.dir = 'auto';
    return option;
  });
  options.sort((a, b) => a.text.localeCompare(b.text));
  languageSelect.replaceChildren(...options);
  let saved;
  try { saved = localStorage.getItem(preferenceKey); } catch { /* Storage is optional. */ }
  const initial = matchLanguage([saved, ...(navigator.languages || [navigator.language])], catalog);
  applyLanguage(initial, catalog[initial]);
  languageSelect.closest('label').hidden = false;
  languageSelect.addEventListener('change', () => {
    const tag = languageSelect.value;
    applyLanguage(tag, catalog[tag]);
    try { localStorage.setItem(preferenceKey, tag); } catch { /* Keep the session selection. */ }
  });
}
initializeLanguages().catch(console.error);
