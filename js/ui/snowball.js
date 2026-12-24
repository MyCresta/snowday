import { L } from '../i18n.js?v=2';
import { sfx, buzz } from '../audio.js?v=2';
import { drawKid, drawSnowman, drawPine, drawWall, TEAM } from './art.js?v=2';
import { moveCircle, SPEED, RANGE } from '../logic/snowball.js?v=2';
const TAU = Math.PI * 2;

export class SnowballUI {
  constructor(root, app) {
    this.app = app; this.root = root; this.buf = []; this.parts = []; this.texts = []; this.move = null; this.aim = null; this.vec = { x: 0, y: 0 }; this.sent = { x: 0, y: 0, t: 0 }; this.cd = 0; this.shake = 0; this.self = null; this.used = { walk: false, thr: false };
    root.innerHTML = `<div class="sb"><canvas></canvas><div class="sb-top"><div class="score s0">0</div><div class="clock">2:00</div><div class="score s1">0</div></div>
      <div class="sb-banner"></div><div class="sb-count"></div><div class="stick" hidden><i></i></div><div class="hint walk"><svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="5 6"/><path d="M24 9l5 7H19zM24 39l5-7H19zM9 24l7-5v10zM39 24l-7-5v10z" fill="currentColor"/></svg><span>${L.t.walk}</span></div>
      <div class="throw"><svg viewBox="0 0 100 100"><circle class="ring" cx="50" cy="50" r="46"/></svg><b></b></div><div class="hint thr">${L.t.throwHint.replace('\n', '<br>')}</div></div>`;
    const $ = s => root.querySelector(s);
    this.cv = $('canvas'); this.g = this.cv.getContext('2d'); this.el = { s0: $('.s0'), s1: $('.s1'), clock: $('.clock'), banner: $('.sb-banner'), count: $('.sb-count'), stick: $('.stick'), nub: $('.stick i'), thr: $('.throw'), ring: $('.ring'), hw: $('.hint.walk'), ht: $('.hint.thr') };
    this.ac = new AbortController(); const o = { signal: this.ac.signal, passive: false }, area = $('.sb');
    area.addEventListener('pointerdown', e => this.down(e), o); addEventListener('pointermove', e => this.moveEv(e), o); addEventListener('pointerup', e => this.up(e), o); addEventListener('pointercancel', e => this.up(e, true), o);
    this.keys = new Set(); addEventListener('keydown', e => { this.keys.add(e.code); if (e.code === 'Space') { e.preventDefault(); this.fire(null); } }, o); addEventListener('keyup', e => this.keys.delete(e.code), o); addEventListener('resize', () => this.size(), o);
    this.size(); this.raf = requestAnimationFrame(this.loop);
  }
  destroy() { cancelAnimationFrame(this.raf); this.ac.abort(); this.app.send({ t: 'in', k: 'mv', x: 0, y: 0 }); }
  size() { const r = this.root.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); this.W = r.width; this.H = r.height; this.d = d; this.cv.width = r.width * d; this.cv.height = r.height * d; this.ground = null; }

  // --- fingers ---
  down(e) {
    e.preventDefault(); if (e.button) return; const thr = this.el.thr.getBoundingClientRect(), pad = 26;
    const onThrow = e.clientX > thr.left - pad && e.clientY > thr.top - pad;
    if (onThrow && !this.aim) { this.aim = { id: e.pointerId, x: thr.left + thr.width / 2, y: thr.top + thr.height / 2, sx: e.clientX, sy: e.clientY, dx: 0, dy: 0, on: false }; this.el.thr.classList.add('press'); }
    else if (!onThrow && e.pointerType === 'mouse') { const p = this.me(); if (p) this.fire(Math.atan2(e.clientY - this.sy(p.y) + 14, e.clientX - this.sx(p.x))); }
    else if (!this.move) { this.move = { id: e.pointerId, x: e.clientX, y: e.clientY }; this.el.stick.hidden = false; this.stick(0, 0); }
  }
  stick(x, y) { const r = this.root.getBoundingClientRect(); this.el.stick.style.transform = `translate(${this.move.x - r.left}px,${this.move.y - r.top}px)`; this.el.nub.style.transform = `translate(${x}px,${y}px)`; }
  moveEv(e) {
    if (this.move?.id === e.pointerId) {
      e.preventDefault(); const M = 44; let x = e.clientX - this.move.x, y = e.clientY - this.move.y; const l = Math.hypot(x, y);
      if (l > M * 1.5) { this.move.x += x * (1 - M * 1.5 / l); this.move.y += y * (1 - M * 1.5 / l); }  // the stick follows a long drag
      const k = l > M ? M / l : 1; x *= k; y *= k; this.stick(x, y); const s = l < 7 ? 0 : Math.min(1, .35 + l / M * .65) / (Math.hypot(x, y) || 1); this.vec = { x: x * s, y: y * s };
      if (l > 20 && !this.used.walk) { this.used.walk = true; this.el.hw.classList.add('gone'); }
    }
    if (this.aim?.id === e.pointerId) { e.preventDefault(); const a = this.aim; a.dx = e.clientX - a.sx; a.dy = e.clientY - a.sy; a.on = Math.hypot(a.dx, a.dy) > 16; }
  }
  up(e, cancel) {
    if (this.move?.id === e.pointerId) { this.move = null; this.vec = { x: 0, y: 0 }; this.el.stick.hidden = true; }
    if (this.aim?.id === e.pointerId) { const a = this.aim; this.aim = null; this.el.thr.classList.remove('press'); if (!cancel) this.fire(a.on ? Math.atan2(a.dy, a.dx) : null); }
  }
  fire(a) {
    const s = this.last, me = s?.p[this.my]; if (!me || me[2 + 1] || this.count > 0) return;
    if (this.cd > 0) { if (this.cd < .3) this.queued = { a }; return; }
    this.cd = .68; this.app.send({ t: 'in', k: 'th', a: a === null ? null : Math.round(a * 1000) / 1000 });
    if (!this.used.thr) { this.used.thr = true; this.el.ht.classList.add('gone'); }
  }

  // --- messages ---
  msg(m) {
    if (m.t === 'gi') { this.arena = m.arena; this.ro = m.roster; this.my = m.roster.findIndex(p => p.id === this.app.pid); this.ground = null; if (this.my >= 0 && !this.told) { this.told = true; const t = m.roster[this.my].team; this.banner(L.t.youAre(t ? L.t.blue : L.t.red), 't' + t, 3600); } }
    else if (m.t === 's') {
      if (!this.arena || m.p.length !== this.ro.length) { this.app.resync(); if (!this.arena) return; }
      const n = performance.now(); m.at = n; const prev = this.last; this.last = m; this.buf.push(m); if (this.buf.length > 40) this.buf.shift();
      const off = n - m.c; this.off = this.off === undefined || off < this.off ? off : this.off + Math.min(.6, (off - this.off) * .02);
      if (prev) this.gap = (this.gap || 50) * .9 + Math.min(300, n - prev.at) * .1;
      for (const e of m.e) this.event(e); this.hud(m, prev);
    }
  }
  hud(m, prev) {
    const e = this.el; if (!prev || prev.sc[0] !== m.sc[0] || prev.sc[1] !== m.sc[1]) for (const i of [0, 1]) { const x = e['s' + i]; if (x.textContent !== '' + m.sc[i]) { x.textContent = m.sc[i]; x.classList.remove('pop'); void x.offsetWidth; x.classList.add('pop'); } }
    if (!prev || prev.T !== m.T) { e.clock.textContent = Math.floor(m.T / 60) + ':' + String(m.T % 60).padStart(2, '0'); e.clock.classList.toggle('hurry', m.T <= 15); if (m.T <= 5 && m.T > 0 && prev) sfx('count'); }
    if (!prev || prev.C !== m.C) { this.count = m.C; if (m.C > 0) { e.count.textContent = m.C <= 3 ? m.C : ''; e.count.classList.remove('pop'); void e.count.offsetWidth; e.count.classList.add('pop'); sfx('count'); } }
    const me = m.p[this.my], was = prev?.p[this.my]; if (!me) return;
    this.root.firstChild.classList.toggle('isfrozen', !!me[3]);
    if (me[3]) { e.banner.className = 'sb-banner ice show'; const k = me[3] > 6; if (!was?.[3] || this.bk !== k) { this.bk = k; e.banner.innerHTML = `<b>${L.t.frozen}</b><span>${k ? L.t.thawing : L.t.frozenSub}</span>`; } } else if (was?.[3]) { e.banner.className = 'sb-banner'; this.used.stuck = false; }
  }
  banner(txt, cls, ms) { const b = this.el.banner; b.className = 'sb-banner show ' + cls; b.innerHTML = `<b>${txt}</b>`; clearTimeout(this.bt); this.bt = setTimeout(() => { if (b.classList.contains(cls)) b.className = 'sb-banner'; }, ms); }
  event([k, x, y, a, b]) {
    const mine = a === this.my, by = b === this.my, near = this.self && Math.hypot(x - this.self.x, y - this.self.y) < 420;
    if (k === 'go') { this.el.count.textContent = L.t.go; this.el.count.classList.add('go'); setTimeout(() => this.el.count.textContent = '', 700); sfx('go'); }
    if (k === 't' && near) sfx('throw');
    if (k === 's') { this.puff(x, y, 7); if (near) sfx('splat'); }
    if (k === 'h') { this.puff(x, y - 16, 18); if (mine) { sfx('frozen'); buzz([60, 40, 120]); this.shake = 1; this.queued = null; } else if (by) { sfx('hit'); buzz(35); } else if (near) sfx('splat'); this.texts.push({ x, y: y - 46, s: '+1', c: TEAM[this.ro[b]?.team ?? 0].main, t: 0 }); }
    if (k === 'w') { this.puff(x, y - 10, 12, '#ffe9a8'); if (mine || by) sfx('thaw'); }
    if (k === 'a') { const t = this.ro[b]?.team ?? 0; this.banner(L.t.allFrozen(t ? L.t.blue : L.t.red), 't' + t, 2600); this.self = null; sfx('bell'); }
    if (k === 'c' || k === 'g') { if (mine) { sfx('pick'); this.texts.push({ x, y: y - 50, s: k === 'c' ? L.t.fast : L.t.triple, c: '#1d2b52', t: -.6 }); } }
  }
  puff(x, y, n, c = '#fff') { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 30 + Math.random() * 110; this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .7 - 40, r: 2 + Math.random() * 4, t: 0, c }); } }

  // --- drawing ---
  me() { return this.self; }
  sx(x) { return (x - this.cx) * this.z + this.W / 2; } sy(y) { return (y - this.cy) * this.z + this.H / 2; }
  sample() {
    const delay = Math.max(70, Math.min(260, (this.gap || 50) * 1.6)), t = performance.now() - (this.off || 0) - delay, B = this.buf; let i = B.length - 1; while (i > 0 && B[i].c > t) i--;
    const a = B[i], b = B[i + 1] || a, k = b === a ? 0 : Math.max(0, Math.min(1, (t - a.c) / (b.c - a.c || 1)));
    const p = b.p.map((q, j) => { const o = a.p[j]; if (!q || !o || Math.hypot(q[0] - o[0], q[1] - o[1]) > 160) return q; let d = q[2] - o[2]; d = Math.atan2(Math.sin(d), Math.cos(d)); return [o[0] + (q[0] - o[0]) * k, o[1] + (q[1] - o[1]) * k, o[2] + d * k, q[3], q[4]]; });
    const old = new Map(a.b.map(q => [q[0], q])), balls = b.b.filter(q => old.has(q[0])).map(q => { const o = old.get(q[0]); return [q[0], o[1] + (q[1] - o[1]) * k, o[2] + (q[2] - o[2]) * k, o[3] + (q[3] - o[3]) * k]; });
    return { p, balls, picks: b.k };
  }
  predict(dt) {
    const s = this.last, me = s.p[this.my]; if (!me) { this.self = null; return; }
    let { x, y } = this.vec; const K = this.keys, h = c => K.has(c) ? 1 : 0; if (K.size) { const kx = h('KeyD') + h('ArrowRight') - h('KeyA') - h('ArrowLeft'), ky = h('KeyS') + h('ArrowDown') - h('KeyW') - h('ArrowUp'); if (kx || ky) { const l = Math.hypot(kx, ky); x = kx / l; y = ky / l; this.kb = true; } } if (this.kb && !this.move && !(h('KeyD') + h('ArrowRight') + h('KeyA') + h('ArrowLeft') + h('KeyS') + h('ArrowDown') + h('KeyW') + h('ArrowUp'))) { x = y = 0; this.kb = false; }
    const n = performance.now(), ch = Math.hypot(x - this.sent.x, y - this.sent.y), every = this.app.slow() ? Math.max(130, 55 * (s.r || 1)) : 45;
    if ((ch > .06 || (ch > 0 && !x && !y)) && n - this.sent.t > every || n - this.sent.t > 900) { this.sent = { x, y, t: n }; this.app.send({ t: 'in', k: 'mv', x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 }); }
    const still = !!me[3] || this.count > 0; if (!this.self) this.self = { x: me[0], y: me[1], dir: me[2] };
    const p = this.self, v = SPEED * (me[4] & 2 ? 1.45 : 1) * dt;
    if (!still && (x || y)) { moveCircle(p, x * v, y * v, this.arena); p.dir = Math.atan2(y, x); }
    p.walk = !still && !!(x || y);
    const ex = me[0] - p.x, ey = me[1] - p.y, d = Math.hypot(ex, ey), free = still ? 0 : p.walk ? 45 : 2;
    if (d > 170) { p.x = me[0]; p.y = me[1]; } else if (d > free) { const k = Math.min(1, dt * (still ? 14 : p.walk ? 5 : 4)) * (d - free) / d; p.x += ex * k; p.y += ey * k; }
  }
  makeGround() {
    const a = this.arena, c = document.createElement('canvas'), q = Math.min(1.5, this.d); c.width = a.w * q; c.height = a.h * q; const g = c.getContext('2d'); g.scale(q, q);
    g.fillStyle = '#eef5ff'; g.fillRect(0, 0, a.w, a.h); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 60; i++) { g.fillStyle = i % 2 ? 'rgba(205,222,247,.35)' : 'rgba(255,255,255,.8)'; g.beginPath(); g.ellipse(r() * a.w, r() * a.h, 40 + r() * 90, 14 + r() * 30, 0, 0, TAU); g.fill(); }
    for (const [t, y] of [[1, 0], [0, a.h]]) { const G = g.createLinearGradient(0, y, 0, y ? y - 190 : 190); G.addColorStop(0, t ? 'rgba(43,107,224,.30)' : 'rgba(216,41,58,.28)'); G.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = G; g.fillRect(0, y ? y - 190 : 0, a.w, 190); }
    g.strokeStyle = 'rgba(120,150,205,.35)'; g.lineWidth = 3; g.setLineDash([4, 14]); g.lineCap = 'round'; g.beginPath(); g.moveTo(20, a.h / 2); g.lineTo(a.w - 20, a.h / 2); g.stroke(); this.ground = c;
  }
  loop = now => {
    this.raf = requestAnimationFrame(this.loop); const dt = Math.min(.05, (now - (this.pt || now)) / 1000); this.pt = now; if (!this.last || !this.arena) return;
    if (!this.ground) this.makeGround();
    this.cd = Math.max(0, this.cd - dt); if (this.cd === 0 && this.queued) { const q = this.queued; this.queued = null; this.fire(q.a); }
    this.el.ring.style.strokeDashoffset = 289 * (this.cd / .68); this.predict(dt);
    const g = this.g, S = this.sample(), A = this.arena, me = this.self || { x: A.w / 2, y: A.h / 2 }; const z = this.z = Math.max(.62, Math.sqrt(this.W * this.H / 405000)), hw = this.W / 2 / z, hh = this.H / 2 / z;
    // The camera follows you, but does not show much outside the arena.
    const lim = (c, h, max, m0, m1) => h * 2 >= max + m0 + m1 ? (max + m1 - m0) / 2 : Math.max(h - m0, Math.min(max - h + m1, c)); const cx = lim(me.x, hw, A.w, 50, 50), cy = lim(me.y, hh, A.h, 90, 150);
    this.cx = this.cx === undefined ? cx : this.cx + (cx - this.cx) * Math.min(1, dt * 9); this.cy = this.cy === undefined ? cy : this.cy + (cy - this.cy) * Math.min(1, dt * 9);
    this.shake = Math.max(0, this.shake - dt * 3); const q = this.shake * 7;
    g.setTransform(this.d, 0, 0, this.d, 0, 0); g.fillStyle = '#24508a'; g.fillRect(0, 0, this.W, this.H);
    g.translate(this.W / 2 + Math.sin(now / 18) * q, this.H / 2); g.scale(z, z); g.translate(-this.cx, -this.cy);
    g.fillStyle = '#c6daf6'; g.beginPath(); g.roundRect(-14, -14, A.w + 28, A.h + 28, 40); g.fill(); g.save(); g.beginPath(); g.roundRect(0, 0, A.w, A.h, 28); g.clip(); g.drawImage(this.ground, 0, 0, A.w, A.h); g.restore();
    const T = now / 1000, items = [], mt = this.my >= 0 ? this.ro[this.my].team : -1;
    for (const o of A.obs) items.push([o.r ? o.y + 6 : o.y + o.h, () => o.r ? drawPine(g, o.x, o.y, o.r) : drawWall(g, o)]);
    for (const k of S.picks) items.push([k[3], () => this.pick(g, k, T)]);
    S.p.forEach((p, i) => {
      if (!p) return; const r = this.ro[i]; if (!r) return; const mine = i === this.my && this.self; let [x, y, dir, fr, fl] = p; if (mine) { x = me.x; y = me.y; dir = this.aim?.on ? Math.atan2(this.aim.dy, this.aim.dx) : me.dir; fl = (fl & 7) | (me.walk ? 8 : 0); }
      items.push([y, () => this.person(g, x, y, dir, fr, fl, r, mine, T, r.team === mt)]);
    });
    items.sort((a, b) => a[0] - b[0]); 
    if (this.self && !S.p[this.my]?.[3]) { g.strokeStyle = TEAM[mt].main; g.lineWidth = 3; g.globalAlpha = .75; g.beginPath(); g.ellipse(me.x, me.y, 24, 12, 0, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    if (this.aim?.on && this.self) this.aimLine(g, me, Math.atan2(this.aim.dy, this.aim.dx));
    for (const i of items) i[1]();
    for (const [, x, y, d] of S.balls) { const h = 16 + Math.sin(Math.min(1, d / 100) * Math.PI) * 12; g.fillStyle = 'rgba(40,60,110,.25)'; g.beginPath(); g.ellipse(x, y, 7, 3.5, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.strokeStyle = '#8fafdf'; g.lineWidth = 2; g.beginPath(); g.arc(x, y - h, 7.5, 0, TAU); g.fill(); g.stroke(); }
    this.parts = this.parts.filter(p => (p.t += dt) < .5); for (const p of this.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; g.globalAlpha = 1 - p.t * 2; g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); } g.globalAlpha = 1;
    this.texts = this.texts.filter(t => (t.t += dt) < .9); g.textAlign = 'center'; for (const t of this.texts) { g.globalAlpha = Math.min(1, (.9 - t.t) * 3); g.font = '26px Lilita'; g.lineWidth = 6; g.strokeStyle = '#fff'; g.lineJoin = 'round'; const y = t.y - Math.max(0, t.t) * 34; g.strokeText(t.s, t.x, y); g.fillStyle = t.c; g.fillText(t.s, t.x, y); } g.globalAlpha = 1;
    g.setTransform(this.d, 0, 0, this.d, 0, 0); if (mt >= 0 && !S.p[this.my]?.[3]) this.arrows(g, S, mt);
  };
  aimLine(g, me, a) { g.save(); g.translate(me.x, me.y - 14); g.rotate(a); const G = g.createLinearGradient(0, 0, RANGE, 0); G.addColorStop(0, 'rgba(29,43,82,.55)'); G.addColorStop(1, 'rgba(29,43,82,.08)'); g.fillStyle = G; g.beginPath(); g.roundRect(20, -7, RANGE - 30, 14, 7); g.fill(); g.restore(); }
  pick(g, k, T) {
    const y = k[3] - 8 - Math.sin(T * 3 + k[0]) * 4, x = k[2]; g.fillStyle = 'rgba(255,201,60,.35)'; g.beginPath(); g.ellipse(x, k[3] + 6, 26, 12, 0, 0, TAU); g.fill();
    if (k[1] === 0) { g.fillStyle = '#d8293a'; g.beginPath(); g.roundRect(x - 13, y - 15, 24, 24, 5); g.fill(); g.strokeStyle = '#d8293a'; g.lineWidth = 4; g.beginPath(); g.arc(x + 12, y - 4, 6, -1.5, 1.5); g.stroke(); g.fillStyle = '#5b2f1a'; g.beginPath(); g.ellipse(x - 1, y - 15, 12, 4.5, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 4, y - 16, 3, 0, TAU); g.arc(x + 3, y - 15, 2.6, 0, TAU); g.fill(); g.strokeStyle = 'rgba(120,140,180,.7)'; g.lineWidth = 2; g.beginPath(); for (const d of [-5, 4]) { g.moveTo(x + d, y - 22); g.quadraticCurveTo(x + d + 5, y - 27, x + d, y - 32); } g.stroke(); }
    else for (const [a, b] of [[-9, 4], [9, 4], [0, -9]]) { g.fillStyle = '#fff'; g.strokeStyle = '#6f97d6'; g.lineWidth = 2.5; g.beginPath(); g.arc(x + a, y + b, 9, 0, TAU); g.fill(); g.stroke(); }
  }
  person(g, x, y, dir, fr, fl, r, mine, T, mate) {
    const s = 1.22;
    if (fr) { const th = (fr - 1) / 99; drawSnowman(g, x, y + 8, s, { team: r.team, hat: r.hat, shake: th > .05 ? Math.sin(T * 40) * 1.4 : 0 }); if (th > .02 || mate) { g.lineWidth = 6; g.strokeStyle = 'rgba(29,43,82,.18)'; g.beginPath(); g.ellipse(x, y + 4, 34, 18, 0, 0, TAU); g.stroke(); g.strokeStyle = '#ff9f1c'; g.beginPath(); g.ellipse(x, y + 4, 34, 18, 0, -Math.PI / 2, -Math.PI / 2 + TAU * th); g.stroke(); } }
    else { if (fl & 1) g.globalAlpha = .55 + Math.sin(T * 18) * .25; drawKid(g, x, y + 8, s, { team: r.team, hat: r.hat, dir, walk: fl & 8, t: T, load: !mine || this.cd < .1 }); g.globalAlpha = 1; if (fl & 2) { g.strokeStyle = 'rgba(255,159,28,.8)'; g.lineWidth = 3; for (const d of [-8, 0, 8]) { g.beginPath(); g.moveTo(x - Math.cos(dir) * 20 + d * Math.sin(dir), y - 14 - Math.sin(dir) * 20 - d * Math.cos(dir)); g.lineTo(x - Math.cos(dir) * 34 + d * Math.sin(dir), y - 14 - Math.sin(dir) * 34 - d * Math.cos(dir)); g.stroke(); } } }
    g.font = '800 14px Nunito'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,.92)'; g.strokeText(r.name, x, y + 27); g.fillStyle = TEAM[r.team].dark; g.fillText(r.name, x, y + 27);
  }
  /** Arrows at the edge of the screen point to frozen teammates. */
  arrows(g, S, mt) {
    S.p.forEach((p, i) => {
      if (!p || !p[3] || i === this.my || this.ro[i]?.team !== mt) return; const x = this.sx(p[0]), y = this.sy(p[1]) - 14, m = 34, top = 84;
      if (x > 0 && x < this.W && y > 60 && y < this.H) return; const X = Math.max(m, Math.min(this.W - m, x)), Y = Math.max(top, Math.min(this.H - m, y)), a = Math.atan2(y - Y, x - X);
      g.save(); g.translate(X, Y); g.fillStyle = '#fff'; g.strokeStyle = TEAM[mt].main; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 20, 0, TAU); g.fill(); g.stroke(); g.save(); g.rotate(a); g.fillStyle = TEAM[mt].main; g.beginPath(); g.moveTo(31, 0); g.lineTo(20, -8); g.lineTo(20, 8); g.fill(); g.restore(); drawSnowman(g, 0, 14, .68, { team: mt, hat: this.ro[i].hat }); g.restore();
    });
  }
}
