const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const button = document.querySelector('.controls button');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const radius = 168;
const tilt = -23.4 * Math.PI / 180;
const tau = 2 * Math.PI;
let texture;
let earth;
let lastPaint;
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

// For an orthographic view, each screen pixel always has the same visible
// latitude and lighting. Only the longitude offset changes during rotation.
function prepareEarth(size) {
  const surface = document.createElement('canvas');
  surface.width = surface.height = size;
  const surfaceCtx = surface.getContext('2d');
  const pixels = surfaceCtx.createImageData(size, size);
  const texels = new Uint32Array(texture.data.buffer);
  const output = new Uint32Array(pixels.data.buffer);
  const columns = new Uint16Array(size * size);
  const rows = new Uint32Array(size * size);
  const spans = [];
  const shade = document.createElement('canvas');
  shade.width = shade.height = size;
  const shadeCtx = shade.getContext('2d');
  const lighting = shadeCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const ny = (2 * y + 1) / size - 1;
    const halfWidth = Math.sqrt(1 - ny * ny) * size / 2;
    const left = Math.ceil(size / 2 - halfWidth - .5);
    const right = Math.floor(size / 2 + halfWidth - .5);
    spans.push([y * size + left, y * size + right]);
    for (let x = left; x <= right; x++) {
      const i = y * size + x;
      const nx = (2 * x + 1) / size - 1;
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const east = nx * Math.cos(tilt) + ny * Math.sin(tilt);
      const north = nx * Math.sin(tilt) - ny * Math.cos(tilt);
      const u = .5 + Math.atan2(east, nz) / tau;
      const v = .5 - Math.asin(Math.max(-1, Math.min(1, north))) / Math.PI;
      columns[i] = Math.floor(u * texture.width) % texture.width;
      rows[i] = Math.min(texture.height - 1, Math.floor(v * texture.height)) * texture.width;

      // Sunlight comes from the left and slightly toward the observer.
      const sun = -.86 * nx - .12 * ny + .49 * nz;
      const daylight = Math.sqrt(Math.max(0, sun + .045));
      const shadow = Math.max(0, .96 - daylight);
      const haze = Math.pow(1 - nz, 3.5) * (.17 + .65 * daylight);
      const opacity = haze + (1 - haze) * shadow;
      const blue = opacity ? haze / opacity : 0;
      lighting.data[4 * i] = 5 + 106 * blue;
      lighting.data[4 * i + 1] = 12 + 172 * blue;
      lighting.data[4 * i + 2] = 28 + 219 * blue;
      lighting.data[4 * i + 3] = opacity * 255;
    }
  }
  shadeCtx.putImageData(lighting, 0, 0);
  shade.addEventListener('contextrestored', () => {
    shadeCtx.putImageData(lighting, 0, 0);
    chart();
  });
  surface.addEventListener('contextrestored', chart);
  return function drawEarth(rotation) {
    const width = texture.width;
    const offset = (width - Math.round(rotation / tau * width) % width) % width;
    for (const [start, end] of spans) {
      for (let i = start; i <= end; i++) {
        let column = columns[i] + offset;
        if (column >= width) column -= width;
        output[i] = texels[rows[i] + column];
      }
    }
    surfaceCtx.putImageData(pixels, 0, 0);
    surfaceCtx.drawImage(shade, 0, 0);
    ctx.drawImage(surface, 345 - radius, 261 - radius, radius * 2, radius * 2);
  };
}

function chart() {
  // Context restoration resets the transform even if the canvas size stays the same.
  ctx.setTransform(canvas.width / 640, 0, 0, canvas.height / 540, 0, 0);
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

  const halo = ctx.createRadialGradient(345, 261, radius - 2, 345, 261, radius + 12);
  halo.addColorStop(0, '#7ebcf5b0');
  halo.addColorStop(.32, '#4996d632');
  halo.addColorStop(1, '#428bcc00');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(345, 261, radius + 12, 0, tau);
  ctx.fill();
  if (earth) {
    earth(angle);
  } else {
    ctx.beginPath();
    ctx.arc(345, 261, radius, 0, tau);
    ctx.fillStyle = '#213c51';
    ctx.fill();
  }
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

}

function tick(time) {
  if (lastTime !== undefined) angle = (angle + Math.min(time - lastTime, 100) * 0.00034) % (2 * Math.PI);
  lastTime = time;
  if (lastPaint === undefined || time - lastPaint >= 32) {
    chart();
    lastPaint = time;
  }
  frame = requestAnimationFrame(tick);
}

function refresh() {
  cancelAnimationFrame(frame);
  lastTime = undefined;
  lastPaint = undefined;
  button.classList.toggle('paused', !playing);
  button.querySelector('.action').textContent = playing ? button.dataset.pause : button.dataset.play;
  if (playing && !document.hidden) frame = requestAnimationFrame(tick);
}

function resize() {
  const width = Math.max(1, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)));
  canvas.width = width;
  canvas.height = Math.round(width * 540 / 640);
  if (texture) earth = prepareEarth(Math.min(720, Math.ceil(width * radius * 2 / 640)));
  chart();
}

const map = new Image();
map.onload = () => {
  const source = document.createElement('canvas');
  source.width = map.naturalWidth;
  source.height = map.naturalHeight;
  const sourceCtx = source.getContext('2d');
  sourceCtx.drawImage(map, 0, 0);
  texture = sourceCtx.getImageData(0, 0, source.width, source.height);
  resize();
  refresh();
};
map.src = new URL('./blue-marble.webp', document.currentScript.src).href;

button.hidden = false;
button.addEventListener('click', () => { playing = !playing; refresh(); });
motion.addEventListener('change', () => { playing = !motion.matches; refresh(); });
document.addEventListener('visibilitychange', refresh);
canvas.addEventListener('contextrestored', chart);
window.addEventListener('resize', resize);
resize();
refresh();
