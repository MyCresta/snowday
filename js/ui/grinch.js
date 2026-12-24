import { L } from '../i18n.js';
import { sfx, buzz } from '../audio.js';
import { esc, faceImg, ORN } from './art.js';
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
  const orn = items.map(([, x, y, o, , bad]) => `<g transform="translate(${x * W} ${y * H}) ${bad ? 'rotate(' + ((x * 997 | 0) % 120 - 60) + ') scale(.95)' : 'scale(1.15)'}" ${bad ? 'class="orn bad"' : 'class="orn"'}>${ORN[o]}${bad ? '<path d="M-6-7 0-1-3 2 5 9" stroke="#26331a" stroke-width="2" fill="none"/>' : ''}</g>`).join('');
  const slime = ruined.map(s => { const f = s ? '' : 'transform="translate(300 0) scale(-1 1)"'; return `<g ${f} class="slime"><path d="M156 60c20 18 34 40 44 62 6 14 16 6 14 24-1 12-13 10-15 1-3-12-10-8-13 2-2 10-12 8-13-2-1-14-10-10-17-22zM156 186c34-10 62 2 86 26 12 12 26 14 25 32-1 12-15 11-16 0-1-10-13-10-15 3-2 16-18 15-18-1 0-13-13-13-16 0-2 12-14 11-15-1-1-15-16-9-31-19z" fill="#9bd12f" stroke="#5f8a12" stroke-width="2"/><circle cx="196" cy="128" r="4" fill="#d8f58a"/><circle cx="214" cy="222" r="5" fill="#d8f58a"/></g>`; }).join('');
  return `<svg class="tree ${cls}" viewBox="0 0 ${W} ${H}">${TREE}${orn}${slime}${side >= 0 ? `<svg x="${side ? 0 : 150}" width="150" height="${H}" viewBox="${side ? 0 : 150} 0 150 ${H}"><path class="dim" d="${OUT}"/></svg><path d="M150 0V${H}" stroke="#fff" stroke-width="2" stroke-dasharray="3 8" opacity=".6"/>` : ''}${STAR}</svg>`;
}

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
  chips(ids) { return `<div class="chips">${ids.map(id => `<span class="chip">${faceImg(this.p(id).hat)}${this.nm(id)}</span>`).join('')}</div>`; }
  clock() { const c = this.box.querySelector('.tick'); if (!c || !this.end) return; const s = Math.max(0, Math.ceil((this.end - performance.now()) / 1000)); if (c.textContent !== '' + s) { c.textContent = s; c.classList.toggle('hurry', s <= 5); if (s <= 5 && s > 0 && (this.v.phase === 'night' || this.v.phase === 'vote')) sfx('count'); } }
  down(e) {
    if (e.target.closest('.secret')) { e.preventDefault(); this.box.querySelector('.secret').classList.add('open'); this.peeked = true; const b = this.box.querySelector('[data-g=ok]'); if (b) b.disabled = false; buzz(15); return; }
    const w = e.target.closest('.treebox'); if (w && this.v.phase === 'night' && !this.v.watch) {
      e.preventDefault(); const r = w.querySelector('svg').getBoundingClientRect(), k = Math.min(r.width / W, r.height / H), ox = r.left + (r.width - W * k) / 2, oy = r.top + (r.height - H * k) / 2; let x = (e.clientX - ox) / k / W, y = (e.clientY - oy) / k / H;
      if ((x > .5 ? 1 : 0) !== this.v.side) { const t = this.box.querySelector('.sidetag'); t.classList.remove('nudge'); void t.offsetWidth; t.classList.add('nudge'); return; }
      if (this.hung >= 8) return; [x, y] = onTree(x, y); const o = (this.hung * 5 + this.v.night * 2 + (this.app.me()?.hat || 0)) % 6; this.hung++; sfx('ok'); buzz(10);
      this.app.send({ t: 'in', k: 'hang', x, y, o }); this.v.items.push([this.v.side, x, y, o, this.v.night, 0]); this.paint(); this.left();
    }
  }
  click(e) {
    const b = e.target.closest('[data-g]'); if (!b || b.disabled) return; const a = b.dataset.g; sfx('tap');
    if (a === 'ok') { this.app.send({ t: 'in', k: 'ok' }); b.disabled = true; b.textContent = L.t.waitOthers; }
    if (a === 'act') { this.app.send({ t: 'in', k: 'act' }); b.disabled = true; b.textContent = L.t.actDone; }
    if (a === 'vote') { this.app.send({ t: 'in', k: 'vote', id: b.dataset.id }); this.v.my = b.dataset.id; this.vote(); }
    if (a === 'end') this.app.send({ t: 'skip' });
  }
  left() { const e = this.box.querySelector('.left'); if (e) e.textContent = this.hung >= 8 ? '✓' : `${this.hung}/8`; }
  paint() { const t = this.box.querySelector('.treebox'); if (t) t.innerHTML = tree(this.v.items, { side: this.v.watch ? -1 : this.v.side, ruined: [] }); }
  secret(open) { const v = this.v, bad = v.role === 'grinch'; return `<div class="secret"><div class="cover"><svg viewBox="0 0 60 60"><path d="M6 30Q30 8 54 30 30 52 6 30Z" fill="none" stroke="#fff" stroke-width="4"/><circle cx="30" cy="30" r="8" fill="#fff"/><path d="M12 52 48 8" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg><b>${L.t.hold}</b><span>${L.t.holdSub}</span></div><div class="inside ${bad ? 'bad' : ''}">${open}</div></div>`; }
  board() {
    const v = this.v; return `<div class="board">${v.list.map(p => `<button class="row ${v.my === p.id ? 'sel' : ''}" data-g="vote" data-id="${p.id}" ${p.id === this.app.pid || v.watch ? 'disabled' : ''}>${faceImg(p.hat)}<b>${esc(p.name)}${p.id === this.app.pid ? ` <i>(${L.t.you})</i>` : ''}</b><span class="dots">${v.hist.map(h => `<u class="${h.bad >= 0 && h.side[p.id] === h.bad ? 'r' : ''}"></u>`).join('')}</span><em>${v.voted.includes(p.id) ? '✓' : ''}</em></button>`).join('')}</div>`;
  }
  vote() { const s = this.box.querySelector('.board'); if (s) { s.outerHTML = this.board(); this.box.querySelector('.vn').textContent = L.t.voted(this.v.voted.length, this.v.onN); } }
  msg(v) {
    if (v.t !== 'g') return; this.v = v; this.end = performance.now() + v.ms; const st = v.phase + v.night + L.lang, t = L.t;
    if (st === this.st) {
      if (v.phase === 'night') { this.paint(); }
      if (v.phase === 'vote') this.vote();
      const r = this.box.querySelector('.rdy'); if (r) r.textContent = t.ready(v.okN, v.onN); return;
    }
    this.st = st; this.hung = v.mine; const host = this.app.isHost, side = s => s ? t.right : t.left;
    const okBtn = (label, dis) => v.watch ? `<p class="mut">${t.watching}</p>` : `<button class="btn go" data-g="ok" ${v.ok || dis ? 'disabled' : ''}>${v.ok ? t.waitOthers : label}</button><p class="mut rdy">${t.ready(v.okN, v.onN)}</p>`;
    let h = '';
    if (v.phase === 'role') {
      const bad = v.role === 'grinch'; h = `<h2>${t.secret}</h2>${v.watch ? '' : this.secret(`${faceImg(this.app.me()?.hat || 0, 'xl', bad ? 'grinch' : 'happy')}<b>${bad ? t.roleGrinch : t.roleNice}</b><span>${bad ? t.roleGrinchSub(v.need) : t.roleNiceSub}</span>`)}<div class="foot">${okBtn(t.gotIt, !this.peeked)}</div>`;
    } else if (v.phase === 'night') {
      const mates = v.list.filter(p => p.id !== this.app.pid && v.sides[p.id] === v.side).map(p => p.id);
      h = `<div class="bar"><span>${t.night(v.night, v.nights)}</span><b class="tick"></b></div>${v.watch ? `<p class="mut">${t.watching}</p>` : `<div class="sidetag">${v.side ? '' : '<i>◀</i> '}${t.sideMe(side(v.side))}${v.side ? ' <i>▶</i>' : ''}</div><p class="tip">${t.tapTree} <b class="left">${v.mine}/8</b></p>`}<div class="treebox"></div>${v.watch ? '' : `<div class="with"><small>${t.with}</small>${this.chips(mates)}</div><div class="foot"><button class="btn act" data-g="act" ${v.used ? 'disabled' : ''}>${v.used ? t.actDone : v.role === 'grinch' ? t.actBad : t.actNice}</button></div>`}`; sfx('bell');
    } else if (v.phase === 'morning') {
      const last = v.hist[v.hist.length - 1], b = last.bad; h = `<div class="bar"><span>${t.night(v.night, v.nights)}</span><b class="tick"></b></div><h2 class="${b >= 0 ? 'bad' : 'good'}">${b >= 0 ? t.mornBad(side(b)) : t.mornOk}</h2><div class="treebox small">${tree(v.items, { ruined: b >= 0 ? [b] : [] })}</div><p class="tip">${b >= 0 ? t.mornBadSub : t.mornOkSub}</p>${b >= 0 ? this.chips(v.list.filter(p => last.side[p.id] === b).map(p => p.id)) : ''}${v.clue && v.clue.night === v.night ? this.secret(`<small>${t.clueT}</small><span>${t.clue(this.nm(v.clue.about))}</span>`) : ''}<div class="foot">${okBtn(t.next)}</div>`; sfx(b >= 0 ? 'evil' : 'win'); if (b >= 0) buzz([80, 50, 80]);
    } else if (v.phase === 'vote') {
      h = `<div class="bar"><span>${t.voteT}</span><b class="tick"></b></div><p class="tip">${t.voteS}</p>${this.board()}<p class="mut">${t.boardTip}</p>${v.clue ? this.secret(`<small>${t.clueT}</small><span>${t.clue(this.nm(v.clue.about))}</span>`) : ''}<div class="foot"><p class="mut vn">${t.voted(v.voted.length, v.onN)}</p>${host ? `<button class="btn ghost" data-g="end">${t.voteEnd}</button>` : ''}</div>`; sfx('bell');
    } else if (v.phase === 'reveal') {
      h = `<div class="reveal"><p>${v.outcome === 'saved' ? t.saved : v.accused ? t.accused(this.nm(v.accused)) : t.tie}</p><h2>${t.reveal}</h2><div class="who">${faceImg(0, 'xxl', 'grinch')}<b>${this.nm(v.grinch)}</b></div><h3>${t[v.outcome]}</h3></div>`; sfx('count'); setTimeout(() => sfx(v.outcome === 'escaped' ? 'evil' : 'win'), 2100);
    }
    this.box.className = 'gr ' + v.phase; this.box.innerHTML = h; this.box.scrollTop = 0; if (v.phase === 'night') this.paint(); this.clock();
  }
}
