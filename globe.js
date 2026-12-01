const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const button = document.querySelector('button');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const radius = 168;
const tilt = -23.4 * Math.PI / 180;
const rad = Math.PI / 180;
let angle = -0.64;
let playing = !motion.matches;
let frame = 0;
let lastTime;

function project(lat, lon) {
  const x = Math.cos(lat) * Math.sin(lon + angle);
  const y = -Math.sin(lat);
  const z = Math.cos(lat) * Math.cos(lon + angle);
  return {
    x: 345 + radius * (x * Math.cos(tilt) - y * Math.sin(tilt)),
    y: 261 + radius * (x * Math.sin(tilt) + y * Math.cos(tilt)),
    z
  };
}

function strokeLine(x1, y1, x2, y2, color) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.stroke();
}

function chart() {
  ctx.clearRect(0, 0, 640, 540);
  // Fixed star positions keep the field still as the globe turns.
  for (let i = 1; i <= 74; i++) {
    const x = (i * 307 + i * i * 11) % 630;
    const y = (i * 143 + i * i * 17) % 528;
    ctx.fillStyle = i % 8 === 0 ? '#b9cbd5' : '#526578';
    ctx.fillRect(x, y, i % 8 === 0 ? 2 : 1, i % 8 === 0 ? 2 : 1);
  }
  ctx.save();
  ctx.translate(345, 261);
  ctx.rotate(tilt);
  ctx.strokeStyle = '#506378';
  ctx.setLineDash([2, 7]);
  ctx.beginPath();
  ctx.arc(0, 0, radius + 25, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.setLineDash([]);
  strokeLine(0, -229, 0, 215, '#a2b5c0');
  ctx.fillStyle = '#e2e4dc';
  ctx.font = '14px monospace';
  ctx.fillText('N', -4, -237);
  ctx.restore();

  const surface = ctx.createRadialGradient(236, 183, 5, 365, 270, 203);
  surface.addColorStop(0, '#597d83');
  surface.addColorStop(.58, '#33525e');
  surface.addColorStop(1, '#263d50');
  ctx.beginPath();
  ctx.arc(345, 261, radius, 0, Math.PI * 2);
  ctx.fillStyle = surface;
  ctx.fill();

  // With sunlight arriving from the left, the right hemisphere is in shadow.
  ctx.beginPath();
  ctx.arc(345, 261, radius, -Math.PI / 2, Math.PI / 2);
  ctx.closePath();
  ctx.fillStyle = '#132333';
  ctx.fill();

  for (let lat = -75; lat <= 75; lat += 15) {
    drawCurve(t => project(lat * rad, t * rad), -180, 180, lat === 0 ? '#ffce8a' : '#a9c9c59c');
  }
  for (let lon = 0; lon < 360; lon += 15) {
    drawCurve(t => project(t * rad, lon * rad), -90, 90, '#a9c9c58c');
  }

  ctx.beginPath();
  ctx.arc(345, 261, radius, 0, 2 * Math.PI);
  ctx.strokeStyle = '#c0d5ce';
  ctx.stroke();
  const spot = project(0, 0);
  if (spot.z >= 0) {
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, 6.5, 0, 2 * Math.PI);
    ctx.fillStyle = '#ffad5e';
    ctx.fill();
    ctx.strokeStyle = '#192633';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  ctx.fillStyle = '#ffce8a';
  ctx.font = '16px sans-serif';
  ctx.fillText('太阳光', 40, 246);
  for (const y of [258, 269, 280]) {
    strokeLine(40, y, 142, y, '#d2a571');
    strokeLine(137, y - 3, 142, y, '#d2a571');
    strokeLine(137, y + 3, 142, y, '#d2a571');
  }
}

function drawCurve(pointAt, start, end, color) {
  ctx.beginPath();
  let visible = false;
  for (let t = start; t <= end; t += 2) {
    const point = pointAt(t);
    if (point.z >= 0) {
      if (visible) ctx.lineTo(point.x, point.y);
      else ctx.moveTo(point.x, point.y);
    }
    visible = point.z >= 0;
  }
  ctx.strokeStyle = color;
  ctx.stroke();
}

function tick(time) {
  if (lastTime !== undefined) angle = (angle + Math.min(time - lastTime, 100) * 0.00034) % (2 * Math.PI);
  lastTime = time;
  chart();
  frame = requestAnimationFrame(tick);
}

function refresh() {
  cancelAnimationFrame(frame);
  lastTime = undefined;
  button.classList.toggle('paused', !playing);
  button.querySelector('.action').textContent = playing ? '暂停' : '播放';
  if (playing && !document.hidden) frame = requestAnimationFrame(tick);
}

function resize() {
  const width = Math.max(1, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)));
  canvas.width = width;
  canvas.height = Math.round(width * 540 / 640);
  ctx.setTransform(width / 640, 0, 0, canvas.height / 540, 0, 0);
  chart();
}

button.hidden = false;
button.addEventListener('click', () => { playing = !playing; refresh(); });
motion.addEventListener('change', () => { playing = !motion.matches; refresh(); });
document.addEventListener('visibilitychange', refresh);
window.addEventListener('resize', resize);
resize();
refresh();
