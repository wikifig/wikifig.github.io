const lab = JSON.parse(document.querySelector('#lesson-model').textContent);
const frame = document.querySelector('.browser-frame');
const source = document.querySelector('.source-code');
const editor = document.querySelector('.source-editor');
const tree = document.querySelector('.node-tree');
const tabTitle = document.querySelector('.tab-title');
const edit = document.querySelector('[data-edit]');
const drafts = [...lab.examples];
let step = 0;
let editing = false;
let highlighted;

const previewStyle = `
  :root {color-scheme:light}
  body {margin:0;padding:20px;color:#243438;background:#fffef9;font:16px/1.5 system-ui,sans-serif;overflow-wrap:anywhere}
  h1,h2 {font-family:Georgia,serif;line-height:1.15;margin:.4em 0} p {margin:.6em 0}
  figure {margin:0} img {max-width:100%;height:auto} figcaption {font-size:.85em}
  table {border-collapse:collapse} td,th {border:1px solid #a8bcb8;padding:.4em .65em} th {background:#d5e9df}
  header,main,footer {display:block;padding:8px;border-inline-start:3px solid #2b877c;background:#eaf4ee;margin-bottom:5px}
  main {background:#f9efdf;border-color:#c98341} footer {background:#e6edf6;border-color:#6887a4}
  input,button,summary {font:inherit} input {max-width:95%} :target {background:#ffdb96}
  [data-wikifig-selected] {outline:2px solid #188473;outline-offset:2px}
`;

function showSource(code) {
  source.replaceChildren();
  // Source text stays inert in the editor. Only trusted UI nodes are inserted here.
  for (const part of code.split(/(<!--[\s\S]*?-->|<[^>]*>)/g)) {
    if (!part) continue;
    if (part.startsWith('<')) {
      const token = document.createElement('span');
      token.textContent = part;
      const tag = part.match(/^<([\w-]+)/);
      if (tag) token.dataset.tag = tag[1].toLowerCase();
      source.append(token);
    } else {
      source.append(document.createTextNode(part));
    }
  }
}

function renderPreview() {
  const code = drafts[step];
  showSource(code);
  editor.value = code;
  highlighted = null;
  // The preview is isolated from the course. Scripts, form navigation and
  // external resources are disabled; the local Earth texture is allowed.
  const policy = "default-src 'none'; img-src " + location.origin + " data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-src 'none'";
  frame.srcdoc = '<!doctype html><meta charset="utf-8" data-ui><meta http-equiv="Content-Security-Policy" data-ui content="' + policy + '"><style data-ui>' + previewStyle + '</style>' + code;
}

function buildTree() {
  const doc = frame.contentDocument;
  if (!doc || !doc.body) return;
  tabTitle.textContent = doc.title || 'index.html';
  tree.replaceChildren();
  const occurrences = new Map();
  const nodeButtons = new Map();
  const tokenGroups = new Map();
  for (const token of source.querySelectorAll('[data-tag]')) {
    const group = tokenGroups.get(token.dataset.tag) || [];
    group.push(token);
    tokenGroups.set(token.dataset.tag, group);
  }
  function branch(element) {
    const tag = element.localName;
    const index = occurrences.get(tag) || 0;
    occurrences.set(tag, index + 1);
    const token = tokenGroups.get(tag)?.[index];
    const row = document.createElement('li');
    const pick = document.createElement('button');
    pick.type = 'button';
    pick.textContent = '<' + tag + '>';
    pick.dir = 'ltr';
    pick.addEventListener('click', () => {
      highlighted?.removeAttribute('data-wikifig-selected');
      tree.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed','false');
      source.querySelector('.selected')?.classList.remove('selected');
      tabTitle.classList.remove('selected');
      highlighted = element;
      if (element === doc.head || tag === 'title') tabTitle.classList.add('selected');
      else element.setAttribute('data-wikifig-selected','');
      pick.setAttribute('aria-pressed','true');
      token?.classList.add('selected');
    });
    pick.setAttribute('aria-pressed','false');
    nodeButtons.set(element, pick);
    row.append(pick);
    const children = [...element.children].filter(child => !child.hasAttribute('data-ui'));
    if (children.length) {
      const group = document.createElement('ul');
      for (const child of children) group.append(branch(child));
      row.append(group);
    }
    return row;
  }
  tabTitle.classList.remove('selected');
  tree.append(branch(doc.documentElement));
  const initial = doc.querySelector(lab.focus[step]);
  nodeButtons.get(initial)?.click();
  doc.addEventListener('click', e => {
    nodeButtons.get(e.target)?.click();
    const link = e.target.closest('a[href]');
    if (!link) return;
    e.preventDefault();
    const href = link.getAttribute('href');
    if (href.startsWith('#')) {
      const target = doc.getElementById(href.slice(1));
      if (target) {
        highlighted?.removeAttribute('data-wikifig-selected');
        target.setAttribute('data-wikifig-selected','');
        highlighted = target;
        target.scrollIntoView({block:'nearest'});
      }
    }
  });
  doc.addEventListener('submit', e => {
    e.preventDefault();
    const form = e.target;
    let result = form.querySelector('output');
    if (!result) { result = doc.createElement('output'); form.append(result); }
    result.textContent = ' ✓ ' + new URLSearchParams(new FormData(form)).toString();
  });
}

function setEditing(value) {
  editing = value;
  source.parentElement.hidden = value;
  editor.hidden = !value;
  edit.textContent = value ? lab.run : lab.edit;
}

function showStep(index) {
  if (editing) drafts[step] = editor.value;
  step = index;
  setEditing(false);
  document.querySelectorAll('[data-step]').forEach((button, i) => {
    button.setAttribute('aria-pressed', String(i === index));
  });
  document.querySelector('.step-note').textContent = lab.notes[index];
  renderPreview();
}

frame.addEventListener('load', buildTree);
document.querySelectorAll('[data-step]').forEach((button, i) => button.addEventListener('click', () => showStep(i)));
edit.addEventListener('click', () => {
  if (editing) { drafts[step] = editor.value; setEditing(false); renderPreview(); }
  else { setEditing(true); editor.focus(); }
});
document.querySelector('[data-reset]').addEventListener('click', () => {
  drafts[step] = lab.examples[step];
  setEditing(false);
  renderPreview();
});
document.querySelectorAll('[data-answer]').forEach((choice, index) => {
  choice.addEventListener('click', () => {
    const correct = index === lab.answer;
    const output = document.querySelector('.quiz-result');
    output.textContent = correct ? lab.correct : lab.retry;
    output.dataset.correct = String(correct);
    for (const button of document.querySelectorAll('[data-answer]')) button.setAttribute('aria-pressed',String(button === choice));
  });
});
document.querySelector('[data-download]')?.addEventListener('click', () => {
  const code = editing ? editor.value : drafts[step];
  const page = '<!doctype html>\n<html lang="en">\n<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Night Atlas</title></head>\n<body>\n' + code + '\n</body></html>';
  const url = URL.createObjectURL(new Blob([page], {type:'text/html;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'night-atlas.html';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
});
showStep(0);
