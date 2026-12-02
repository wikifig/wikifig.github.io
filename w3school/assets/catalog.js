const directory = document.querySelector('.directory');
const search = document.querySelector('.course-search input');
const groups = [...directory.querySelectorAll('[data-group]')];
const links = [...directory.querySelectorAll('.subject-nav a')];
const empty = directory.querySelector('.directory-empty');

function update() {
  const selected = links.find(link => link.hash === location.hash) || links[0];
  const words = search.value.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  const exact = words.length === 1 && [...directory.querySelectorAll('.course-entry')].some(entry => entry.dataset.course === words[0]);
  for (const link of links) {
    if (link === selected) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
  let total = 0;
  for (const group of groups) {
    const subject = group.querySelector('h2').textContent;
    let visible = 0;
    for (const entry of group.querySelectorAll('.course-entry')) {
      const text = (subject + ' ' + entry.textContent + ' ' + entry.dataset.search).toLocaleLowerCase();
      entry.hidden = exact ? entry.dataset.course !== words[0] : !words.every(word => text.includes(word));
      if (!entry.hidden) visible++;
    }
    group.hidden = !visible || (selected !== links[0] && selected.hash !== '#' + group.id);
    if (!group.hidden) total += visible;
  }
  empty.hidden = total > 0;
}

for (const link of links) {
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    update();
  });
}
empty.querySelector('button').addEventListener('click', () => {
  search.value = '';
  links[0].click();
  search.focus();
});
search.addEventListener('input', update);
window.addEventListener('hashchange', update);
window.addEventListener('pageshow', update);
search.parentElement.hidden = false;
update();
