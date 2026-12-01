import {initializeLanguages, preferredLanguage} from '../../shared/i18n/picker.js';

const sidebar = document.querySelector('.course-sidebar');
if (sidebar) {
  const desktop = matchMedia('(min-width: 901px)');
  const preferenceKey = 'wikifig.courseSidebar';
  function restoreSidebar() {
    let expanded = true;
    try { expanded = localStorage.getItem(preferenceKey) !== 'closed'; } catch {}
    sidebar.open = desktop.matches && expanded;
  }
  restoreSidebar();
  desktop.addEventListener('change', restoreSidebar);
  window.addEventListener('pageshow', event => {
    if (event.persisted) restoreSidebar();
  });
  sidebar.querySelector('summary').addEventListener('click', () => {
    if (desktop.matches) {
      try { localStorage.setItem(preferenceKey, sidebar.open ? 'closed' : 'open'); } catch {}
    }
  });
}

const language = document.documentElement.lang;
if (document.body.dataset.entry !== undefined) {
  const response = await fetch(new URL('../../shared/i18n/languages.json', import.meta.url));
  const tag = preferredLanguage(await response.json());
  location.replace('/w3school/' + tag + '/' + document.body.dataset.entry + location.search + location.hash);
} else {
  await initializeLanguages(tag => {
    if (tag !== language) {
      const url = new URL(location.href);
      const segments = url.pathname.split('/');
      segments[2] = tag;
      url.pathname = segments.join('/');
      location.assign(url);
    }
  }, language);
}
