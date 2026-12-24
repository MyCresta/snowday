import { L, machine, machineThe } from '../i18n.js?v=2';
import { sfx, buzz } from '../audio.js?v=2';
import { esc } from './art.js?v=2';
const HUE = ['#e4572e', '#8e5bd0', '#e0a100', '#e0568a', '#2b6be0', '#17807a'];
export const SHOUT = '<svg viewBox="0 0 100 90"><path d="M14 34h16l34-22v62L30 54H14a6 6 0 0 1-6-6v-8a6 6 0 0 1 6-6Z" fill="#fff"/><path d="M24 56l7 22h11l-6-20" fill="#fff"/><path d="M74 28q10 15 0 30M84 18q18 25 0 50" stroke="#ffc93c" stroke-width="7" fill="none" stroke-linecap="round"/></svg>';
export const LISTEN = '<svg viewBox="0 0 100 90"><path d="M36 82c-10 0-15-8-13-18 1-6-7-12-7-26C16 20 29 8 45 8s28 12 28 27c0 18-15 20-18 32-2 9-9 15-19 15Z" fill="#ffd9b8"/><path d="M30 38c0-10 7-16 15-16s14 6 14 13c0 9-12 9-12 18 0 4-3 7-7 6" stroke="#b3694a" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M83 26q7 10 0 22" stroke="#ffc93c" stroke-width="7" fill="none" stroke-linecap="round"/></svg>';
const heart = on => `<svg viewBox="0 0 24 22" class="${on ? '' : 'lost'}"><path d="M12 21C-6 9 4-3 12 5 20-3 30 9 12 21Z"/></svg>`;

export class WorkshopUI {
  constructor(root, app) {
    this.app = app; this.root = root; this.taps = 0; this.key = '';
    root.innerHTML = '<div class="ws"><div class="ws-top"><b class="ws-lv"></b><span class="ws-hearts"></span></div><div class="ws-steps"></div><div class="ws-time"><i></i></div><div class="ws-main"></div><div class="ws-over" hidden></div></div>';
    const $ = s => root.querySelector(s); this.el = { box: root.firstChild, lv: $('.ws-lv'), hearts: $('.ws-hearts'), steps: $('.ws-steps'), time: $('.ws-time'), bar: $('.ws-time i'), main: $('.ws-main'), over: $('.ws-over') };
    this.ac = new AbortController(); this.el.main.addEventListener('pointerdown', e => this.press(e), { signal: this.ac.signal });
    this.el.over.addEventListener('pointerdown', e => { const b = e.target.closest('.mash'); if (b) { e.preventDefault(); this.taps++; sfx('tap'); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); } }, { signal: this.ac.signal });
    this.iv = setInterval(() => { if (this.taps) { this.app.send({ t: 'in', k: 'tap', n: this.taps }); this.taps = 0; } }, 220);
    this.raf = requestAnimationFrame(this.loop);
  }
  destroy() { cancelAnimationFrame(this.raf); clearInterval(this.iv); this.ac.abort(); }
  loop = () => {
    this.raf = requestAnimationFrame(this.loop); if (this.v?.phase !== 'play' || this.v.practice) return;
    const k = Math.max(0, (this.end - performance.now()) / this.v.total), low = k < .3; this.el.bar.style.transform = `scaleX(${k})`; if (low !== this.low) { this.low = low; this.el.time.classList.toggle('low', low); if (low) sfx('count'); }
  };
  press(e) {
    const b = e.target.closest('[data-c]'); if (!b || this.v?.phase !== 'play' || this.v.ok) return; e.preventDefault();
    const id = +b.dataset.c, c = this.v.controls.find(c => c[0] === id); if (!c) return; let v = 1;
    if (c[1] === 'sw') v = c[3] ? 0 : 1; if (c[1] === 'lvl') { const n = e.target.closest('[data-v]'); if (!n) return; v = +n.dataset.v; if (v === c[3]) return; }
    if (c[1] !== 'btn') c[3] = v; this.mark(); this.held = { id, v: c[3], t: performance.now() }; sfx('tap'); buzz(12); const m = b.closest('.mc'); m.classList.remove('hit'); void m.offsetWidth; m.classList.add('hit'); this.app.send({ t: 'in', k: 'ctl', id, v });
  }
  /** An order as [what to do, machine]. */
  text(o) { const n = esc(machineThe(o.n)); return o.kind === 'btn' ? L.t.oBtn(n) : o.kind === 'lvl' ? L.t.oLvl(n, o.v) : o.v ? L.t.oOn(n) : L.t.oOff(n); }
  build(v) {
    const t = L.t, m = this.el.main; m.className = 'ws-main ' + (v.role || '');
    if (v.role === 'call') {
      if (!v.order) { m.innerHTML = `<div class="ws-head"><b>${t.waitTurn}</b></div>`; return; }
      const [a, b] = this.text(v.order);
      m.innerHTML = `<div class="ws-head">${SHOUT}<b>${t.youShout}</b></div><div class="ws-order"><small>${v.order.who ? t.tell(esc(v.order.who)) : t.tellAll}</small><p>${a}</p><strong>${b}</strong></div><p class="ws-tip">${v.order.who ? t.tipWho(esc(v.order.who)) : t.tipAll}</p>`;
    } else if (v.role === 'fix') {
      let bub = ''; if (v.bubble) { const [a, b] = this.text(v.bubble); bub = `<div class="ws-bubble"><small>${esc(v.bubble.who)}:</small> ${a} <b>${b}</b></div>`; }
      m.innerHTML = `<div class="ws-head">${LISTEN}<b>${t.youListen}</b></div>${bub || `<p class="ws-tip">${t.tipListen}</p>`}<div class="ws-panel" data-n="${v.controls.length}">${v.controls.map(([id, k, n], i) => `<div class="mc k-${k}" style="--c:${HUE[(v.controls[0][0] + i) % 6]}"${k === 'lvl' ? '' : ` data-c="${id}"`} data-id="${id}"><div class="mc-n">${esc(machine(n)).replace(/ /g, '<br>')}</div>${k === 'btn' ? '<div class="mc-btn"><i></i></div>' : k === 'sw' ? `<div class="mc-sw"><span>${t.off}</span><i></i><span>${t.on}</span></div>` : `<div class="mc-lvl" data-c="${id}">${[1, 2, 3, 4].map(x => `<b data-v="${x}">${x}</b>`).join('')}</div>`}</div>`).join('')}</div>`;
    } else m.innerHTML = '';
  }
  mark() { for (const c of this.v.controls) { const el = this.el.main.querySelector(`[data-id="${c[0]}"]`); if (!el) continue; if (c[1] === 'sw') el.classList.toggle('on', !!c[3]); if (c[1] === 'lvl') el.querySelectorAll('b').forEach(b => b.classList.toggle('sel', +b.dataset.v === c[3])); } }
  msg(v) {
    if (v.t !== 'g') return; const e = this.el, t = L.t; this.v = v; this.end = performance.now() + v.ms;
    if (this.held && performance.now() - this.held.t < 450) { const c = v.controls.find(c => c[0] === this.held.id); if (c) c[3] = this.held.v; }   // the host may not have seen our last press yet
    const key = [L.lang, v.level, v.turn, v.role, v.order?.cid, v.bubble?.cid, v.controls.map(c => c[0])].join(); if (key !== this.key) { this.key = key; this.build(v); } this.mark();
    e.lv.textContent = v.practice ? t.practice : t.level(v.level, v.levels); e.hearts.innerHTML = Array.from({ length: v.maxHearts }, (_, i) => heart(i < v.hearts)).join('');
    e.steps.innerHTML = Array.from({ length: v.turns }, (_, i) => `<i class="${i < v.turn - (v.phase === 'done' || v.phase === 'clear' ? 0 : 1) ? 'd' : ''}"></i>`).join(''); e.time.classList.toggle('off', !!v.practice);
    if (v.fx) { const c = { ok: 'fx-ok', miss: 'fx-miss', no: 'fx-no' }[v.fx]; e.box.classList.remove('fx-ok', 'fx-miss', 'fx-no'); void e.box.offsetWidth; e.box.classList.add(c); sfx(v.fx === 'ok' ? 'ok' : v.fx === 'miss' ? 'miss' : 'splat'); if (v.fx === 'miss') buzz([50, 50, 50]); }
    // What covers the screen: nothing while you have a job to do.
    const st = v.phase === 'play' ? (!v.role ? 'wait' : v.ok ? 'mine' : 'play') : v.phase, sk = st + v.level + '.' + v.turn + v.role; e.over.hidden = st === 'play';
    if (sk !== this.st) {
      this.st = sk; const big = (cls, h) => { e.over.className = 'ws-over ' + cls; e.over.innerHTML = `<div class="big">${h}</div>`; };
      if (st === 'intro') { big('', `<small>${t.level(v.level, v.levels)}</small><h2>${t.lv[v.level - 1]}</h2><p>${t.lvSub[v.level - 1]}</p>`); sfx('bell'); }
      if (st === 'ready') { big(v.role || '', v.role === 'call' ? `${SHOUT}<h2>${t.youShout}</h2><p>${t.jobShout}</p>` : v.role === 'fix' ? `${LISTEN}<h2>${t.youListen}</h2><p>${t.jobListen}</p>` : `<h2>${t.waitTurn}</h2>`); sfx('order'); buzz(30); }
      if (st === 'mine') big('okc', `<h2>${t.jobDone}</h2><p class="okn"></p>`);
      if (st === 'done') { big(v.last === 'ok' ? 'okc' : 'bad', `<h2>${v.last === 'ok' ? t.allDone : t.tooSlow}</h2>${v.last === 'ok' ? '' : `<div class="ws-hearts">${heart(false)}</div><p>${t.lostHeart}</p>`}`); if (v.last === 'ok') sfx('thaw'); }
      if (st === 'clear') { big('okc', `<h2>${t.cleared}</h2>`); sfx('win'); }
      if (st === 'freeze') { big('ice', `<h2>${t.freezeT}</h2><p>${t.freezeS}</p><button class="mash"><b>${t.freezeB}</b></button><div class="mashbar"><i></i></div>`); sfx('frozen'); buzz([80, 60, 80]); }
      if (st === 'wait') big('', `<h2>${t.waitTurn}</h2>`);
    }
    if (st === 'mine') e.over.querySelector('.okn').textContent = t.okOf(v.okN, v.okT);
    if (st === 'freeze') { const i = e.over.querySelector('.mashbar i'); if (i) i.style.width = v.freeze * 100 + '%'; }
  }
}
