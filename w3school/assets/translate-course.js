export async function offerTranslation(panel, language) {
  const button = panel.querySelector('button');
  const options = {sourceLanguage: 'en', targetLanguage: language};
  let translator;

  async function translate() {
    button.disabled = true;
    try {
      translator = await Translator.create(options);
      const elements = document.querySelectorAll('.course-layout [lang="en"]');
      const jobs = new Map();
      for (const element of elements) {
        if (panel.contains(element)) continue;
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const node = walker.currentNode;
          const original = node.textContent.trim();
          if (!original) continue;
          if (!jobs.has(original)) jobs.set(original, []);
          jobs.get(original).push(node);
        }
      }
      const translated = new Map();
      for (const english of jobs.keys()) translated.set(english, await translator.translate(english));
      for (const [english, nodes] of jobs) {
        for (const node of nodes) node.textContent = node.textContent.replace(english, translated.get(english));
      }
      for (const element of elements) {
        if (!panel.contains(element)) element.lang = language;
      }
      panel.hidden = true;
    } catch {
      button.hidden = true;
    } finally {
      translator?.destroy();
      button.disabled = false;
    }
  }

  try {
    const status = await Translator.availability(options);
    if (status === 'available') await translate();
    if (status === 'downloadable' || status === 'downloading') {
      button.hidden = false;
      button.addEventListener('click', translate, {once: true});
    }
  } catch {
    button.hidden = true;
  }
}
