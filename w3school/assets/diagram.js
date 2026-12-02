const stages = [...document.querySelectorAll('.diagram-stage')];
const steps = [...document.querySelectorAll('.diagram-steps a')];
function showStage() {
  const selected = stages.find(stage => '#' + stage.id === location.hash) || stages[0];
  for (const stage of stages) stage.hidden = stage !== selected;
  for (const step of steps) {
    if (step.hash === '#' + selected.id) step.setAttribute('aria-current', 'step');
    else step.removeAttribute('aria-current');
  }
}
document.querySelector('.diagram-steps').addEventListener('click', event => {
  const step = event.target.closest('a');
  if (!step || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (step.hash !== location.hash) location.hash = step.hash;
});
window.addEventListener('hashchange', showStage);
showStage();

for (const demo of document.querySelectorAll('.replica-demo')) {
  const target = demo.querySelector('select');
  const step = demo.querySelector('button');
  const output = demo.querySelector('output');
  const pods = ['A'];
  let nextPod = 3;
  function draw() {
    output.replaceChildren(document.createTextNode('status.replicas = ' + pods.length));
    for (const name of pods) {
      const pod = document.createElement('b');
      pod.textContent = 'Pod ' + name;
      output.append(pod);
    }
    step.disabled = pods.length === Number(target.value);
  }
  target.addEventListener('change', draw);
  step.addEventListener('click', () => {
    if (pods.length < Number(target.value)) {
      pods.push(nextPod <= 26 ? String.fromCharCode(64 + nextPod) : String(nextPod));
      nextPod++;
    } else {
      pods.pop();
    }
    draw();
  });
  draw();
  demo.hidden = false;
}
