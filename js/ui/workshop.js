import { L, machine, machineThe } from '../i18n.js';
import { sfx, buzz } from '../audio.js';
import { esc } from './art.js';
const HUE = ['#e4572e', '#17a398', '#e0a100', '#8e5bd0', '#e0568a', '#4f9a2e'];

export class WorkshopUI {
  constructor(root, app) {
    this.app = app; this.root = root; this.key = ''; this.taps = 0;
    root.innerHTML = `<div class="ws"><div class="ws-top"><div class="ws-lv"></div><div class="ws-power"><i></i><svg viewBox="0 0 40 24" class="ws-sleigh"><path d="M4 6h5l3 7h15c4 0 6-3 6-8l4-1c0 9-3 14-10 14H12C7 18 5 12 4 6z" fill="#d8293a"/><path d="M8 22h26c3 0 4-2 4-4M14 18v4M28 18v4" stroke="#ffc93c" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg></div></div>
      <div class="ws-order"><small></small><p></p><strong></strong><div class="ws-time"><i></i></div></div><div class="ws-panel"></div><div class="ws-over" hidden></div></div>`;
    const $ = s => root.querySelector(s); this.el = { lv: $('.ws-lv'), pw: $('.ws-power'), bar: $('.ws-power i'), sl: $('.ws-sleigh'), ord: $('.ws-order'), sm: $('.ws-order small'), p: $('.ws-order p'), b: $('.ws-order strong'), tm: $('.ws-time i'), panel: $('.ws-panel'), over: $('.ws-over') };
    this.ac = new AbortController(); this.el.panel.addEventListener('pointerdown', e => this.press(e), { signal: this.ac.signal });
    this.el.over.addEventListener('pointerdown', e => { if (e.target.closest('.mash')) { e.preventDefault(); this.taps++; this.fill = Math.min(1, (this.fill || 0) + .01); sfx('tap'); const b = e.target.closest('.mash'); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); } }, { signal: this.ac.signal });
    this.iv = setInterval(() => { if (this.taps) { this.app.send({ t: 'in', k: 'tap', n: this.taps }); this.taps = 0; } }, 220);
    this.raf = requestAnimationFrame(this.loop);
  }
  destroy() { cancelAnimationFrame(this.raf); clearInterval(this.iv); this.ac.abort(); }
  loop = () => {
    this.raf = requestAnimationFrame(this.loop); const o = this.order; if (!o) return; const k = Math.max(0, (o.end - performance.now()) / o.total);
    this.el.tm.style.transform = `scaleX(${k})`; const low = k < .33; if (low !== this.low) { this.low = low; this.el.ord.classList.toggle('low', low); }
  };
  press(e) {
    const b = e.target.closest('[data-c]'); if (!b || this.v?.phase !== 'play') return; e.preventDefault();
    const id = +b.dataset.c, c = this.v.controls.find(c => c[0] === id); if (!c) return; let v = 1;
    if (c[1] === 'sw') v = c[3] ? 0 : 1; if (c[1] === 'lvl') { const n = e.target.closest('[data-v]'); if (!n) return; v = +n.dataset.v; if (v === c[3]) return; }
    if (c[1] !== 'btn') c[3] = v; this.mark(); this.held = { id, v: c[3], t: performance.now() }; sfx('tap'); buzz(12); const m = b.closest('.mc'); m.classList.remove('hit'); void m.offsetWidth; m.classList.add('hit'); this.app.send({ t: 'in', k: 'ctl', id, v });
  }
  build(v) {
    this.el.panel.dataset.n = v.controls.length;
    this.el.panel.innerHTML = v.controls.map(([id, k, n], i) => `<div class="mc k-${k}" style="--c:${HUE[(v.controls[0][0] + i) % 6]}"${k === 'lvl' ? '' : ` data-c="${id}"`} data-id="${id}"><div class="mc-n">${esc(machine(n)).replace(/ /g, '<br>')}</div>${k === 'btn' ? '<div class="mc-btn"><i></i></div>' : k === 'sw' ? `<div class="mc-sw"><span>${L.t.off}</span><i></i><span>${L.t.on}</span></div>` : `<div class="mc-lvl" data-c="${id}">${[1, 2, 3, 4].map(x => `<b data-v="${x}">${x}</b>`).join('')}</div>`}</div>`).join('');
  }
  mark() { for (const c of this.v.controls) { const el = this.el.panel.querySelector(`[data-id="${c[0]}"]`); if (!el) continue; if (c[1] === 'sw') el.classList.toggle('on', !!c[3]); if (c[1] === 'lvl') el.querySelectorAll('b').forEach(b => { b.classList.toggle('sel', +b.dataset.v === c[3]); }); } }
  msg(v) {
    if (v.t !== 'g') return; const old = this.v, e = this.el; this.v = v;
    // A view that left the host before it saw our last press must not flip the switch back.
    if (this.held && performance.now() - this.held.t < 450) { const c = v.controls.find(c => c[0] === this.held.id); if (c) c[3] = this.held.v; }
    const key = L.lang + v.controls.map(c => c[0]).join(); if (key !== this.key) { this.key = key; this.build(v); } this.mark();
    e.lv.textContent = L.t.level(v.level, v.levels); e.bar.style.width = v.power + '%'; e.sl.style.left = v.power + '%'; e.pw.classList.toggle('danger', v.power < 22);
    const o = v.order, ok = o && o.id + ':' + o.v;
    if (o) {
      this.order = { end: performance.now() + o.left, total: o.total };
      if (ok !== this.ok) { const n = machineThe(o.n), [a, b] = o.kind === 'btn' ? L.t.oBtn(n) : o.kind === 'lvl' ? L.t.oLvl(n, o.v) : o.v ? L.t.oOn(n) : L.t.oOff(n); e.sm.textContent = L.t.yourOrder; e.p.textContent = a; e.b.textContent = b; e.ord.classList.remove('new', 'idle'); void e.ord.offsetWidth; e.ord.classList.add('new'); sfx('order'); }
    } else { this.order = null; e.sm.textContent = ''; e.p.textContent = ''; e.b.textContent = L.t.waitOrder; e.ord.classList.add('idle'); e.ord.classList.remove('low', 'new'); this.low = false; }
    this.ok = ok;
    if (v.fx) { const c = { ok: 'fx-ok', miss: 'fx-miss', no: 'fx-no' }[v.fx], b = this.root.firstChild; b.classList.remove('fx-ok', 'fx-miss', 'fx-no'); void b.offsetWidth; b.classList.add(c); sfx(v.fx === 'ok' ? 'ok' : v.fx === 'miss' ? 'miss' : 'splat'); if (v.fx === 'miss') buzz([50, 50, 50]); }
    const st = v.wait ? 'wait' : v.phase, ch = st !== this.st || (old && old.level !== v.level); this.st = st; e.over.hidden = st === 'play';
    if (ch) {
      if (st === 'intro') { e.over.innerHTML = `<div class="big"><small>${L.t.level(v.level, v.levels)}</small><h2>${L.t.lv[v.level - 1]}</h2><p>${L.t.lvSub}</p></div>`; sfx('bell'); }
      if (st === 'clear') { e.over.innerHTML = `<div class="big ok"><h2>${L.t.cleared}</h2></div>`; sfx('win'); }
      if (st === 'freeze') { this.fill = 0; e.over.innerHTML = `<div class="big ice"><h2>${L.t.freezeT}</h2><p>${L.t.freezeS}</p><button class="mash"><b>${L.t.freezeB}</b></button><div class="mashbar"><i></i></div></div>`; sfx('frozen'); buzz([80, 60, 80]); }
      if (st === 'wait') e.over.innerHTML = `<div class="big"><h2>${L.t.nextLevel}</h2></div>`;
    }
    if (st === 'freeze') { const i = e.over.querySelector('.mashbar i'); if (i) i.style.width = v.freeze * 100 + '%'; }
  }
}
