for (const board of document.querySelectorAll('.trace-board')) {
  const buttons = [...board.querySelectorAll('.trace-steps button')];
  const frames = [...board.querySelectorAll('.trace-frame')];
  const back = board.querySelector('[data-back]');
  const forward = board.querySelector('[data-forward]');
  const lines = board.querySelector('.source-lines');
  const scroll = board.querySelector('.source-scroll');
  const source = lines.querySelector('code');
  window.Prism?.highlightElement(source);
  let selected = 0;

  function select(index) {
    selected = index;
    buttons.forEach((button, position) => {
      button.setAttribute('aria-pressed', String(position === index));
      frames[position].hidden = position !== index;
    });
    const line = Number(buttons[index].dataset.line);
    lines.dataset.active = '';
    lines.style.setProperty('--active-line', line);
    const rowHeight = parseFloat(getComputedStyle(source.parentElement).lineHeight);
    const top = parseFloat(getComputedStyle(lines).paddingTop) + (line - 1) * rowHeight;
    if (top < scroll.scrollTop || top + rowHeight > scroll.scrollTop + scroll.clientHeight) {
      scroll.scrollTop = top - (scroll.clientHeight - rowHeight) / 2;
    }
    back.disabled = index === 0;
    forward.disabled = index === buttons.length - 1;
  }

  buttons.forEach((button, index) => button.addEventListener('click', () => select(index)));
  back.addEventListener('click', () => select(selected - 1));
  forward.addEventListener('click', () => select(selected + 1));
  select(0);
  board.querySelector('.trace-controls').hidden = false;
}
