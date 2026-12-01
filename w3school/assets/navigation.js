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
  let frame = 0;
  function fitSidebar() {
    frame = 0;
    if (desktop.matches) {
      const top = Math.max(16, sidebar.getBoundingClientRect().top);
      sidebar.style.setProperty('--sidebar-top', top + 'px');
    }
  }
  function scheduleFit() {
    if (!frame) frame = requestAnimationFrame(fitSidebar);
  }
  restoreSidebar();
  fitSidebar();
  window.addEventListener('scroll', scheduleFit, {passive:true});
  window.addEventListener('resize', scheduleFit);
  const current = sidebar.querySelector('[aria-current="page"]');
  if (desktop.matches && sidebar.open && current) {
    const offset = current.getBoundingClientRect().top - sidebar.getBoundingClientRect().top;
    if (offset > sidebar.clientHeight - current.offsetHeight) sidebar.scrollTop += offset - sidebar.clientHeight / 3;
  }
  const topicLinks = sidebar.querySelectorAll('.topic-links a');
  function markTopic() {
    for (const link of topicLinks) {
      if (link.hash === location.hash) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  markTopic();
  window.addEventListener('hashchange', markTopic);
  for (const link of topicLinks) {
    link.addEventListener('click', () => {
      if (!desktop.matches) sidebar.open = false;
    });
  }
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

const translationPanel = document.querySelector('.course-translation');
if (translationPanel) {
  const external = translationPanel.querySelector('a');
  function preserveTopic() {
    const target = new URL(external.href);
    const source = new URL(target.searchParams.get('u'));
    source.hash = location.hash;
    target.searchParams.set('u', source.href);
    external.href = target.href;
  }
  preserveTopic();
  window.addEventListener('hashchange', preserveTopic);
  if ('Translator' in window) {
    import('./translate-course.js').then(({offerTranslation}) => offerTranslation(translationPanel, language));
  }
}
