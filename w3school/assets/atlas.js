for (const editor of document.querySelectorAll('.topic-editor')) {
  const card = editor.closest('.topic-card');
  const source = card.querySelector('pre');
  const frame = card.querySelector('iframe');
  const field = editor.querySelector('textarea');
  const edit = editor.querySelector('[data-edit-topic]');
  const reset = editor.querySelector('[data-reset-topic]');
  const original = source.textContent;
  field.value = original;
  editor.hidden = false;
  let shell;

  function showEditor(visible) {
    field.hidden = !visible;
    source.hidden = visible;
    edit.textContent = visible ? editor.dataset.run : editor.dataset.edit;
    if (visible) field.focus();
  }

  edit.addEventListener('click', async () => {
    if (field.hidden) {
      showEditor(true);
      return;
    }
    edit.disabled = true;
    reset.disabled = true;
    try {
      if (!shell) {
        const response = await fetch(frame.src);
        if (!response.ok) throw new Error('Demo unavailable');
        shell = await response.text();
      }
      const begin = shell.indexOf('<!-- wikifig-example -->');
      const end = shell.indexOf('<!-- /wikifig-example -->');
      if (begin < 0 || end < begin) throw new Error('Demo markup unavailable');
      frame.srcdoc = shell.slice(0, begin) + field.value + shell.slice(end);
      source.querySelector('code').textContent = field.value;
      showEditor(false);
    } catch {
      edit.textContent = editor.dataset.retry;
    } finally {
      edit.disabled = false;
      reset.disabled = false;
    }
  });
  reset.addEventListener('click', () => {
    field.value = original;
    source.querySelector('code').textContent = original;
    if (frame.hasAttribute('srcdoc')) frame.removeAttribute('srcdoc');
    else frame.src = frame.src;
    showEditor(false);
  });
}
