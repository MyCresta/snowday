// Everything that is drawn: characters, trees, ornaments. No image files.
export const HAT = [['#e4572e', '#fff3b0'], ['#17a398', '#e8fff6'], ['#ffb627', '#7a3b00'], ['#8e5bd0', '#f3e2ff'], ['#ff7aa8', '#fff0f6'], ['#5aa02c', '#f2ffd9'],
  ['#2d9cdb', '#eaf7ff'], ['#7a4a2b', '#7fe0d0'], ['#4a4e69', '#ffdf6b'], ['#f2f2f2', '#d7263d'], ['#00838f', '#ffcf56'], ['#c2185b', '#b9f6ca']];
export const TEAM = [{ main: '#d8293a', dark: '#961727', soft: '#ffd0cf' }, { main: '#2b6be0', dark: '#1b4596', soft: '#cfe2ff' }];
const TAU = Math.PI * 2;
// Phones from before 2022 cannot draw rounded rectangles by themselves.
CanvasRenderingContext2D.prototype.roundRect ||= function (x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); };
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function ell(g, x, y, rx, ry, c) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); }
export function drawHat(g, x, y, s, hat) {
  const [a, b] = HAT[hat % HAT.length];
  g.fillStyle = a; g.beginPath(); g.moveTo(x - 12 * s, y); g.bezierCurveTo(x - 13 * s, y - 15 * s, x + 13 * s, y - 15 * s, x + 12 * s, y); g.fill();
  g.fillStyle = b; g.beginPath(); g.roundRect(x - 13.5 * s, y - 3.5 * s, 27 * s, 6.5 * s, 3 * s); g.fill();
  g.strokeStyle = b; g.lineWidth = 1.8 * s; g.beginPath(); for (let i = -2; i <= 2; i++) { g.lineTo(x + i * 4.6 * s, y - (i % 2 ? 9 : 6.2) * s); } g.stroke();
  ell(g, x, y - 13 * s, 4.6 * s, 4.6 * s, b);
}
/** A child in a coat. (x, y) is on the ground between the feet; dir is where they look. */
export function drawKid(g, x, y, s, { team = 0, hat = 0, dir = Math.PI / 2, walk = 0, t = 0, load = true, coat, smile = true }) {
  const T = coat || TEAM[team], bob = walk ? Math.abs(Math.sin(t * 11)) * 2.4 * s : 0, step = walk ? Math.sin(t * 11) * 3 * s : 0, dx = Math.cos(dir), dy = Math.sin(dir);
  ell(g, x, y + 1 * s, 14 * s, 5 * s, 'rgba(40,60,110,.22)');
  ell(g, x - 5 * s, y - 1 * s - Math.max(0, step), 4.6 * s, 3.6 * s, '#3a2f3f'); ell(g, x + 5 * s, y - 1 * s - Math.max(0, -step), 4.6 * s, 3.6 * s, '#3a2f3f');
  y -= bob;
  const hand = () => { const hx = x + dx * 13 * s, hy = y - 13 * s + dy * 6 * s; ell(g, hx, hy, 4.6 * s, 4.6 * s, T.dark); if (load) { ell(g, hx + dx * 3 * s, hy - 3 * s, 4.8 * s, 4.8 * s, '#fff'); g.strokeStyle = '#b7cdee'; g.lineWidth = 1 * s; g.stroke(); } };
  if (dy < -.2) hand();
  g.fillStyle = T.main; g.beginPath(); g.moveTo(x - 8 * s, y - 20 * s); g.quadraticCurveTo(x - 14 * s, y - 8 * s, x - 12 * s, y - 3 * s); g.quadraticCurveTo(x, y + 1 * s, x + 12 * s, y - 3 * s); g.quadraticCurveTo(x + 14 * s, y - 8 * s, x + 8 * s, y - 20 * s); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 2.6 * s; g.beginPath(); g.moveTo(x - 11.6 * s, y - 4 * s); g.quadraticCurveTo(x, y, x + 11.6 * s, y - 4 * s); g.stroke();
  const fx = x + dx * 1.5 * s, fy = y - 25 * s;
  ell(g, fx, fy, 11.5 * s, 10.5 * s, '#ffd9b8');
  if (dy > -.75) {
    const ex = fx + dx * 4.6 * s, ey = fy + dy * 2 * s + 1 * s;
    ell(g, ex - 3.6 * s, ey, 1.5 * s, 2 * s, '#33253a'); ell(g, ex + 3.6 * s, ey, 1.5 * s, 2 * s, '#33253a');
    ell(g, ex - 6.4 * s, ey + 3.4 * s, 2 * s, 1.3 * s, 'rgba(255,110,100,.55)'); ell(g, ex + 6.4 * s, ey + 3.4 * s, 2 * s, 1.3 * s, 'rgba(255,110,100,.55)');
    if (smile) { g.strokeStyle = '#7a3b3b'; g.lineWidth = 1.2 * s; g.beginPath(); g.arc(ex, ey + 2.4 * s, 2.4 * s, .3, Math.PI - .3); g.stroke(); }
  }
  g.fillStyle = T.dark; g.beginPath(); g.roundRect(x - 8.5 * s, y - 18 * s, 17 * s, 4.6 * s, 2.3 * s); g.fill();
  drawHat(g, fx, fy - 5 * s, s, hat);
  if (dy >= -.2) hand();
}
export function drawSnowman(g, x, y, s, { team = 0, hat = 0, shake = 0 }) {
  x += shake; ell(g, x, y + 1 * s, 17 * s, 6 * s, 'rgba(40,60,110,.22)');
  ell(g, x, y - 9 * s, 15 * s, 12.5 * s, '#dbe8fb'); ell(g, x - 1.5 * s, y - 10 * s, 13 * s, 11 * s, '#fff');
  ell(g, x, y - 27 * s, 10.5 * s, 10 * s, '#dbe8fb'); ell(g, x - 1 * s, y - 27.6 * s, 9.2 * s, 9 * s, '#fff');
  g.fillStyle = TEAM[team].main; g.beginPath(); g.roundRect(x - 10 * s, y - 20.5 * s, 20 * s, 5 * s, 2.5 * s); g.fill(); g.beginPath(); g.roundRect(x + 3 * s, y - 18 * s, 5 * s, 11 * s, 2 * s); g.fill();
  for (const dx of [-3.6, 3.6]) ell(g, x + dx * s, y - 29 * s, 1.5 * s, 1.7 * s, '#33253a');
  g.fillStyle = '#ff8a1f'; g.beginPath(); g.moveTo(x - 1.5 * s, y - 28 * s); g.lineTo(x + 8 * s, y - 25 * s); g.lineTo(x - 1 * s, y - 24.4 * s); g.fill();
  drawHat(g, x, y - 33 * s, s * .85, hat);
}
export function drawPine(g, x, y, r) {
  const s = r / 30; ell(g, x + 4 * s, y + 6 * s, 34 * s, 22 * s, 'rgba(40,60,110,.2)');
  g.fillStyle = '#6b4630'; g.fillRect(x - 5 * s, y - 4 * s, 10 * s, 16 * s);
  [[34, 4, 40], [28, -16, 36], [20, -36, 32]].forEach(([w, by, h], i) => {
    g.fillStyle = ['#1d5b4c', '#24705a', '#2d8468'][i]; g.beginPath(); g.moveTo(x, y + (by - h) * s); g.quadraticCurveTo(x + w * .5 * s, y + (by - 6) * s, x + w * s, y + by * s); g.quadraticCurveTo(x, y + (by + 12) * s, x - w * s, y + by * s); g.quadraticCurveTo(x - w * .5 * s, y + (by - 6) * s, x, y + (by - h) * s); g.fill();
    g.fillStyle = '#f7fbff'; g.beginPath(); g.moveTo(x, y + (by - h - 1) * s); g.quadraticCurveTo(x + w * .36 * s, y + (by - h * .5) * s, x + w * .5 * s, y + (by - h * .42) * s); g.quadraticCurveTo(x + 4 * s, y + (by - h * .3) * s, x - w * .42 * s, y + (by - h * .46) * s); g.fill();
  });
}
export function drawWall(g, o) {
  g.fillStyle = 'rgba(40,60,110,.2)'; g.beginPath(); g.roundRect(o.x + 3, o.y + 8, o.w, o.h, 16); g.fill();
  g.fillStyle = '#a9c3ea'; g.beginPath(); g.roundRect(o.x, o.y - 4, o.w, o.h + 4, 14); g.fill();
  g.strokeStyle = '#8fafdf'; g.lineWidth = 2; const y2 = o.y + o.h - 12; g.beginPath(); for (let i = 0, x = o.x + 26; x < o.x + o.w - 8; x += 34, i++) { g.moveTo(x, y2); g.lineTo(x, o.y + o.h - 3); } g.stroke();
  g.fillStyle = '#fbfdff'; g.beginPath(); g.roundRect(o.x, o.y - 14, o.w, o.h - 2, 14); g.fill();
  g.fillStyle = '#e4eefc'; for (let x = o.x + 18; x < o.x + o.w - 10; x += 41) { g.beginPath(); g.ellipse(x, o.y + 4, 9, 4, 0, 0, TAU); g.fill(); }
}
const cache = {};
/** A head as an image address, for lobby lists and results. */
export function face(hat, mood = 'happy') {
  const k = hat + mood; if (cache[k]) return cache[k];
  const c = document.createElement('canvas'); c.width = c.height = 144; const g = c.getContext('2d'); g.scale(2, 2);
  if (mood === 'grinch') {
    ell(g, 36, 44, 23, 21, '#7cb342'); ell(g, 17, 46, 5, 7, '#6a9d35'); ell(g, 55, 46, 5, 7, '#6a9d35');
    ell(g, 28, 42, 6, 5, '#fff36b'); ell(g, 44, 42, 6, 5, '#fff36b'); ell(g, 29.5, 42.5, 2, 2.6, '#a3122a'); ell(g, 42.5, 42.5, 2, 2.6, '#a3122a');
    g.strokeStyle = '#2d4a12'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(20, 34); g.lineTo(33, 38); g.moveTo(52, 34); g.lineTo(39, 38); g.stroke();
    g.lineWidth = 2.4; g.beginPath(); g.moveTo(24, 53); g.quadraticCurveTo(38, 62, 49, 49); g.stroke();
    drawHat(g, 36, 31, 1.75, 9);
  } else {
    ell(g, 36, 45, 22, 20, '#ffd9b8'); ell(g, 28, 45, 2.7, 3.6, '#33253a'); ell(g, 44, 45, 2.7, 3.6, '#33253a'); ell(g, 22.5, 51, 4, 2.6, 'rgba(255,110,100,.5)'); ell(g, 49.5, 51, 4, 2.6, 'rgba(255,110,100,.5)');
    g.strokeStyle = '#7a3b3b'; g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); g.arc(36, 49, 6, .3, Math.PI - .3); g.stroke(); drawHat(g, 36, 34, 1.75, hat);
  }
  return cache[k] = c.toDataURL();
}
export const faceImg = (hat, cls = '', mood) => `<img class="face ${cls}" alt="" src="${face(hat, mood)}">`;

// Ornaments for the Grinch tree, drawn around (0, 0).
export const ORN = [
  '<path d="M0-9V-6" stroke="#caa24a" stroke-width="2"/><circle r="8" cy="1" fill="#e2364a"/><path d="M-7.6 0Q0 5 7.6 0" stroke="#fff" stroke-width="2" fill="none"/>',
  '<path d="M0-10 2.9-3.6 9.8-3 4.6 1.6 6.2 8.4 0 4.8-6.2 8.4-4.6 1.6-9.8-3-2.9-3.6Z" fill="#ffc93c" stroke="#e29a10" stroke-width="1"/>',
  '<path d="M3 9V-3A4 4 0 0 0-5-3" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M3 9V-3A4 4 0 0 0-5-3" stroke="#e2364a" stroke-width="5" fill="none" stroke-dasharray="3 3.4"/>',
  '<path d="M0-9V-6" stroke="#caa24a" stroke-width="2"/><circle r="8" cy="1" fill="#3c8df0"/><circle r="2.4" cx="-3" cy="-2" fill="#cfe6ff"/>',
  '<path d="M-7 6Q-5 3-5-1A5 6 0 0 1 5-1Q5 3 7 6Z" fill="#ffb627" stroke="#c97b08" stroke-width="1"/><circle cy="7.5" r="2.3" fill="#a35a00"/>',
  '<circle cy="-4.5" r="4.6" fill="#c98046"/><path d="M-8-1H8V3H4V9H-4V3H-8Z" fill="#c98046" stroke="#c98046" stroke-width="2" stroke-linejoin="round"/><circle cx="-1.6" cy="-5" r=".9" fill="#fff"/><circle cx="1.6" cy="-5" r=".9" fill="#fff"/><path d="M-6 1H6" stroke="#fff" stroke-width="1.6"/>',
];
