for (const board of document.querySelectorAll('.trace-board')) {
  const steps = board.querySelector('.trace-steps');
  const buttons = [...steps.querySelectorAll('button')];
  const frames = [...board.querySelectorAll('.trace-frame')];
  const back = board.querySelector('[data-back]');
  const forward = board.querySelector('[data-forward]');
  let selected = 0;

  function select(index) {
    selected = index;
    buttons.forEach((button, position) => {
      button.setAttribute('aria-pressed', String(position === selected));
      frames[position].hidden = position !== selected;
    });
    back.disabled = index === 0;
    forward.disabled = index === buttons.length - 1;
  }

  buttons.forEach((button, index) => button.addEventListener('click', () => select(index)));
  back.addEventListener('click', () => select(selected - 1));
  forward.addEventListener('click', () => select(selected + 1));
  select(0);
  steps.hidden = false;
  board.querySelector('.trace-controls').hidden = false;
}
