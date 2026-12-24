import { L } from '../i18n.js?v=2';
import { sfx, buzz } from '../audio.js?v=2';
import { esc, faceImg, ORN } from './art.js?v=2';
const W = 300, H = 330;
const halfW = y => 22 + (y - .1) / .8 * 118;               // half width of the tree at height y (0..1)
/** Keeps an ornament on the branches. x and y are 0..1 over the whole picture. */
export function onTree(x, y) { y = Math.max(.17, Math.min(.86, y)); const w = halfW(y) / W - .035, d = Math.max(.03, Math.min(w, Math.abs(x - .5))); return [.5 + (x < .5 ? -d : d), y]; }
const TREE = `<g><rect x="135" y="288" width="30" height="34" rx="4" fill="#6b4630"/>
<path d="M150 96C186 150 222 190 284 268 292 280 284 292 270 292 190 304 110 304 30 292 16 292 8 280 16 268 78 190 114 150 150 96Z" fill="#17513f"/>
<path d="M150 58C180 108 208 142 252 200 260 212 252 221 240 221 180 232 120 232 60 221 48 221 40 212 48 200 92 142 120 108 150 58Z" fill="#1e664f"/>
<path d="M150 22C172 66 192 92 220 132 226 142 220 150 210 150 170 158 130 158 90 150 80 150 74 142 80 132 108 92 128 66 150 22Z" fill="#288063"/></g>`;
const OUT = 'M150 10C172 66 192 92 222 134 226 144 222 150 214 152 226 168 238 182 254 200 260 212 252 221 242 223 256 236 270 250 286 268 294 280 286 294 270 294L166 304V324H134V304L30 294C14 294 6 280 14 268 30 250 44 236 58 223 48 221 40 212 46 200 62 182 74 168 86 152 78 150 74 144 78 134 108 92 128 66 150 10Z';
const STAR = '<path d="M150 4l6.500 14 15 1.700-11.200 10.300 3.100 15-13.400-7.500-13.400 7.500 3.100-15L128.500 19.700l15-1.700z" fill="#ffc93c" stroke="#e29a10" stroke-width="2" stroke-linejoin="round"/>';
export function tree(items, { ruined = [], side = -1, cls = '' } = {}) {
  const orn = items.map(([, x, y, o, bad]) => `<g transform="translate(${x * W} ${y * H}) ${bad ? 'rotate(' + ((x * 997 | 0) % 120 - 60) + ') scale(.95)' : 'scale(1.15)'}" ${bad ? 'class="orn bad"' : 'class="orn"'}>${ORN[o]}${bad ? '<path d="M-6-7 0-1-3 2 5 9" stroke="#26331a" stroke-width="2" fill="none"/>' : ''}</g>`).join('');
  const slime = ruined.map(s => { const f = s ? '' : 'transform="translate(300 0) scale(-1 1)"'; return `<g ${f} class="slime"><path d="M156 60c20 18 34 40 44 62 6 14 16 6 14 24-1 12-13 10-15 1-3-12-10-8-13 2-2 10-12 8-13-2-1-14-10-10-17-22zM156 186c34-10 62 2 86 26 12 12 26 14 25 32-1 12-15 11-16 0-1-10-13-10-15 3-2 16-18 15-18-1 0-13-13-13-16 0-2 12-14 11-15-1-1-15-16-9-31-19z" fill="#9bd12f" stroke="#5f8a12" stroke-width="2"/><circle cx="196" cy="128" r="4" fill="#d8f58a"/><circle cx="214" cy="222" r="5" fill="#d8f58a"/></g>`; }).join('');
  return `<svg class="tree ${cls}" viewBox="0 0 ${W} ${H}">${TREE}${orn}${slime}${side >= 0 ? `<svg x="${side ? 0 : 150}" width="150" height="${H}" viewBox="${side ? 0 : 150} 0 150 ${H}"><path class="dim" d="${OUT}"/></svg><path d="M150 0V${H}" stroke="#fff" stroke-width="2" stroke-dasharray="3 8" opacity=".6"/>` : ''}${STAR}</svg>`;
}

const STEP = ['<path d="M12 3l6 8h-3l5 8H4l5-8H6z"/>', '<path d="M2 12Q12 2 22 12 12 22 2 12Z"/><circle cx="12" cy="12" r="3.500" fill="var(--bg)"/>', '<path d="M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8l-6 5v-5H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/>'];
export class GrinchUI {
  constructor(root, app) {
    this.app = app; this.root = root; this.st = ''; this.ac = new AbortController(); const o = { signal: this.ac.signal };
    root.innerHTML = '<div class="gr"></div>'; this.box = root.firstChild;
    this.box.addEventListener('pointerdown', e => this.down(e), o); for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, () => this.box.querySelector('.secret')?.classList.remove('open'), o);
    this.box.addEventListener('click', e => this.click(e), o); this.iv = setInterval(() => this.clock(), 200);
  }
  destroy() { clearInterval(this.iv); this.ac.abort(); }
  p(id) { return this.v.list.find(p => p.id === id) || { name: '?', hat: 0 }; }
  nm(id) { return esc(this.p(id).name); }
  who(id) { return id === this.app.pid ? `${this.nm(id)} (${L.t.you})` : this.nm(id); }
  chips(ids) { return `<div class="chips">${ids.map(id => `<span class="chip">${faceImg(this.p(id).hat)}${this.who(id)}</span>`).join('')}</div>`; }
  clock() { const c = this.box.querySelector('.tick'); if (!c || !this.end) return; const s = Math.max(0, Math.ceil((this.end - performance.now()) / 1000)); if (c.textContent !== '' + s) { c.textContent = s; c.classList.toggle('hurry', s <= 5); if (s <= 5 && s > 0 && (this.v.phase === 'night' || this.v.phase === 'vote')) sfx('count'); } }
  down(e) {
    if (e.target.closest('.secret')) { e.preventDefault(); this.box.querySelector('.secret').classList.add('open'); this.peeked = true; const b = this.box.querySelector('[data-g=ok]'); if (b && !this.v.ok) b.disabled = false; buzz(15); return; }
    const w = e.target.closest('.treebox'); if (w && this.v.phase === 'night' && !this.v.watch) {
      e.preventDefault(); const r = w.querySelector('svg').getBoundingClientRect(), k = Math.min(r.width / W, r.height / H), ox = r.left + (r.width - W * k) / 2, oy = r.top + (r.height - H * k) / 2; let x = (e.clientX - ox) / k / W, y = (e.clientY - oy) / k / H;
      if ((x > .5 ? 1 : 0) !== this.v.side) { const t = this.box.querySelector('.do'); t.classList.remove('nudge'); void t.offsetWidth; t.classList.add('nudge'); return; }
      if (this.hung >= this.v.max) return; [x, y] = onTree(x, y); const o = (this.hung * 5 + this.v.night * 2 + (this.app.me()?.hat || 0)) % 6; this.hung++; sfx('ok'); buzz(10);
      this.app.send({ t: 'in', k: 'hang', x, y, o }); this.v.items.push([this.v.side, x, y, o, 0]); this.paint(); this.left();
    }
  }
  click(e) {
    const b = e.target.closest('[data-g]'); if (!b || b.disabled) return; const a = b.dataset.g; sfx('tap');
    if (a === 'ok') { this.app.send({ t: 'in', k: 'ok' }); this.v.ok = true; b.disabled = true; b.textContent = L.t.waitOthers; }
    if (a === 'vote') { this.app.send({ t: 'in', k: 'vote', id: b.dataset.id }); this.v.my = b.dataset.id; this.vote(); }
    if (a === 'end') this.app.send({ t: 'skip' });
  }
  left() { const e = this.box.querySelector('.left'); if (e) e.innerHTML = Array.from({ length: this.v.max }, (_, i) => `<i class="${i < this.hung ? 'd' : ''}"></i>`).join(''); const t = this.box.querySelector('.tapme'); if (t && this.hung) t.hidden = true; if (this.hung >= this.v.max) { const d = this.box.querySelector('.do'); if (d) d.textContent = L.t.hungAll; } }
  paint() { const t = this.box.querySelector('.treebox .in'); if (t) t.innerHTML = tree(this.v.items, { side: this.v.watch ? -1 : this.v.side }); }
  secret(open, bad) { return `<div class="secret"><div class="cover"><svg viewBox="0 0 60 60"><path d="M6 30Q30 8 54 30 30 52 6 30Z" fill="none" stroke="#fff" stroke-width="4"/><circle cx="30" cy="30" r="8" fill="#fff"/><path d="M12 52 48 8" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg><b>${L.t.hold}</b><span>${L.t.holdSub}</span></div><div class="inside ${bad ? 'bad' : ''}">${open}</div></div>`; }
  board() { const v = this.v; return `<div class="board n${v.suspects.length}">${v.suspects.map(id => `<button class="sus ${v.my === id ? 'sel' : ''}" data-g="vote" data-id="${id}" ${id === this.app.pid || v.watch ? 'disabled' : ''}>${faceImg(this.p(id).hat)}<b>${this.nm(id)}</b>${id === this.app.pid ? `<i>${L.t.you}</i>` : ''}</button>`).join('')}</div>`; }
  vote() { const s = this.box.querySelector('.board'); if (s) { s.outerHTML = this.board(); this.box.querySelector('.vn').textContent = L.t.voted(this.v.voted, this.v.votersN); const e = this.box.querySelector('[data-g=end]'); if (e) e.disabled = this.v.voted * 2 < this.v.votersN; } }
  steps(n) { return `<div class="gsteps">${[L.t.st1, L.t.st2, L.t.st3].map((x, i) => `<span class="${i === n ? 'now' : i < n ? 'd' : ''}"><svg viewBox="0 0 24 24" fill="currentColor">${STEP[i]}</svg>${x}</span>`).join('')}</div>`; }
  bar() { return `<div class="bar"><span>${L.t.night(this.v.night, this.v.nights)}</span><b class="tick"></b></div>`; }
  msg(v) {
    if (v.t !== 'g') return; this.v = v; this.end = performance.now() + v.ms; const st = v.phase + v.night + L.lang, t = L.t, bad = v.role === 'grinch', me = this.app.pid;
    if (st === this.st) {
      if (v.phase === 'night') this.paint(); if (v.phase === 'vote') this.vote();
      const r = this.box.querySelector('.rdy'); if (r) r.textContent = t.ready(v.okN, v.onN); return;
    }
    this.st = st; this.hung = v.mine; const side = s => s ? t.right : t.left, host = this.app.isHost;
    const okBtn = (label, dis) => v.watch ? `<p class="mut">${t.watching}</p>` : `<button class="btn go" data-g="ok" ${v.ok || dis ? 'disabled' : ''}>${v.ok ? t.waitOthers : label}</button><p class="mut rdy">${t.ready(v.okN, v.onN)}</p>`;
    let h = '';
    if (v.phase === 'role') h = `<h2>${t.secret}</h2><p class="tip">${t.secretSub}</p>${v.watch ? '' : this.secret(`${faceImg(this.app.me()?.hat || 0, 'xl', bad ? 'grinch' : 'happy')}<b>${bad ? t.roleGrinch : t.roleNice}</b><span>${bad ? t.roleGrinchSub : t.roleNiceSub}</span>`, bad)}<div class="foot">${okBtn(t.gotIt, !this.peeked)}</div>`;
    else if (v.phase === 'night') {
      const mates = v.list.filter(p => p.id !== me && v.sides[p.id] === v.side).map(p => p.id);
      h = `${this.bar()}${this.steps(0)}${v.watch ? `<p class="mut">${t.watching}</p>` : `<h2 class="do">${t.doTap(side(v.side))}</h2><div class="left"></div>`}<div class="treebox"><div class="in"></div>${v.watch ? '' : `<b class="tapme ${v.side ? 'r' : 'l'}">${t.tapHere}</b>`}</div>${v.watch ? '' : `<div class="with"><small>${mates.length ? t.with(side(v.side)) : t.aloneSide}</small>${this.chips(mates)}</div>`}`; sfx('bell');
    } else if (v.phase === 'morning') {
      h = `${this.bar()}${this.steps(1)}<h2 class="bad">${t.mornBad(side(v.bad))}</h2><div class="treebox small">${tree(v.items, { ruined: [v.bad] })}</div><p class="tip">${v.night === 1 ? t.mornSub1 : t.mornSub2}</p>${this.chips(v.suspects)}<div class="foot">${okBtn(t.next)}</div>`; sfx('evil'); buzz([80, 50, 80]);
    } else if (v.phase === 'vote') {
      const sus = v.suspects.includes(me), only = sus && v.suspects.length < 2;
      h = `${this.bar()}${this.steps(2)}<h2 class="do">${t.voteT}</h2><p class="coach">${v.watch ? t.watching : sus ? t.coachSus : t.coachNice}</p>${this.board()}${only ? '' : `<p class="tip">${t.voteS}</p>`}<div class="foot"><p class="mut vn">${t.voted(v.voted, v.votersN)}</p>${host ? `<button class="btn ghost" data-g="end" disabled>${t.voteEnd}</button>` : ''}</div>`; sfx('bell');
    } else if (v.phase === 'wrong') { h = `<div class="reveal quick"><h2>${v.accused ? t.wrong(this.nm(v.accused)) : t.tieT}</h2>${v.accused ? faceImg(this.p(v.accused).hat, 'xxl') : ''}<p>${t.wrongSub}</p></div>`; sfx('miss'); }
    else if (v.phase === 'reveal') {
      h = `<div class="reveal"><p>${v.accused ? t.accused(this.nm(v.accused)) : t.tieT}</p><h2>${t.reveal}</h2><div class="who">${faceImg(0, 'xxl', 'grinch')}<b>${this.nm(v.grinch)}</b></div><h3>${t[v.outcome]}</h3></div>`; sfx('count'); setTimeout(() => sfx(v.outcome === 'escaped' ? 'evil' : 'win'), 2100);
    }
    this.box.className = 'gr ' + v.phase; this.box.innerHTML = h; this.box.scrollTop = 0; if (v.phase === 'night') { this.paint(); if (!v.watch) this.left(); } this.clock();
  }
}
