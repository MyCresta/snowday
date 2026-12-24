// Santa's Broken Workshop: the rules, run only on the host's phone.
// Every phone has its own machines. The order on your screen is usually for a machine on somebody else's phone.
import { shuffle } from './snowball.js';
export const LEVELS = 5;
const TIME = [16, 13.5, 11.5, 9.5, 8.5];    // seconds to carry out an order, per level
const COUNT = [3, 4, 4, 5, 6];          // machines per phone, per level
export const NAMES_A = 12, NAMES_B = 12;

export class Workshop {
  constructor(players, { rnd = Math.random } = {}) {
    this.rnd = rnd; this.p = new Map(); this.level = 0; this.over = false; this.dirty = new Set(); this.done = 0; this.missed = 0; this.ids = 1;
    for (const p of players) this.p.set(p.id, this.fresh(p));
    this.nextLevel();
  }
  fresh(p) { return { id: p.id, name: p.name, controls: [], order: null, wait: 0, on: true, fixed: 0, fx: null, taps: 0 }; }
  live() { return [...this.p.values()].filter(p => p.on && p.controls.length); }
  all() { for (const id of this.p.keys()) this.dirty.add(id); }
  nextLevel() {
    this.level++; this.age = 0; this.power = 45; this.phase = 'intro'; this.t = this.level === 1 ? 4 : 5; this.eventDone = this.level < 2; this.freeze = null;
    this.deal(); this.all();
  }
  deal() {
    const on = [...this.p.values()].filter(p => p.on), n = Math.max(on.length < 3 ? 4 : 3, COUNT[this.level - 1]);
    const names = this.names(n * on.length);
    for (const p of this.p.values()) { p.controls = []; p.order = null; p.wait = .6 + this.rnd() * 1.2; }
    for (const p of on) {
      const kinds = shuffle(['btn', 'sw', 'lvl', 'btn', 'lvl', 'sw'].slice(0, n), this.rnd);
      p.controls = kinds.map(kind => ({ id: this.ids++, kind, n: names.pop(), v: kind === 'sw' ? (this.rnd() < .5 ? 1 : 0) : kind === 'lvl' ? 1 + Math.floor(this.rnd() * 4) : 0 }));
    }
  }
  /** Names use as many different first and last words as possible, so they are easy to tell apart when shouted. */
  names(n) {
    const out = [], seen = new Set(), a0 = shuffle([...Array(NAMES_A).keys()], this.rnd), b0 = shuffle([...Array(NAMES_B).keys()], this.rnd);
    for (let i = 0; out.length < n && i < NAMES_A * NAMES_B; i++) {
      const a = a0[i % NAMES_A], b = b0[(i + Math.floor(i / NAMES_A)) % NAMES_B], k = a * 100 + b;
      if (!seen.has(k)) { seen.add(k); out.push([a, b]); }
    }
    return shuffle(out, this.rnd);
  }
  join(p) { const o = this.p.get(p.id); if (o) o.on = true; else this.p.set(p.id, this.fresh(p)); this.dirty.add(p.id); }
  leave(id) {
    const o = this.p.get(id); if (!o) return; o.on = false; o.order = null;
    for (const q of this.p.values()) if (q.order && q.order.to === id) { q.order = null; q.wait = .3; this.dirty.add(q.id); }
  }
  gain() { // the longer a level drags on, the more every order counts, so it always ends
    return Math.max(1, Math.min(4, this.age / 45)) * 55 / (Math.max(2, this.live().length) * (3.5 + this.level * .5));
  }
  time() { const n = this.live().length; return TIME[this.level - 1] * (n > 9 ? 1.25 : n > 6 ? 1.12 : 1); }
  assign(p) {
    const busy = new Set(); for (const q of this.p.values()) if (q.order) busy.add(q.order.cid);
    const pool = [], own = [];
    for (const q of this.live()) for (const c of q.controls) if (!busy.has(c.id)) (q === p ? own : pool).push([q, c]);
    const from = pool.length && (this.rnd() < .88 || !own.length) ? pool : own; if (!from.length) { p.wait = .5; return; }
    const [q, c] = from[Math.floor(this.rnd() * from.length)];
    let v = 1; if (c.kind === 'sw') v = c.v ? 0 : 1; if (c.kind === 'lvl') do v = 1 + Math.floor(this.rnd() * 4); while (v === c.v);
    p.order = { cid: c.id, to: q.id, kind: c.kind, n: c.n, v, left: this.time(), total: this.time() }; this.dirty.add(p.id);
  }
  input(id, m) {
    const p = this.p.get(id); if (!p) return;
    if (m.k === 'tap' && this.phase === 'freeze') { if (p.controls.length) { this.freeze.taps += Math.min(8, Math.max(1, m.n | 0)); this.freezeDirty = true; } return; }
    if (m.k !== 'ctl' || this.phase !== 'play') return;
    const c = p.controls.find(c => c.id === m.id); if (!c) return;
    if (c.kind === 'sw') c.v = m.v ? 1 : 0; else if (c.kind === 'lvl') c.v = Math.max(1, Math.min(4, m.v | 0));
    const val = c.kind === 'btn' ? 1 : c.v;
    let hit = false;
    for (const q of this.p.values()) if (q.order && q.order.cid === c.id && q.order.v === val) {
      hit = true; q.order = null; q.wait = .5; q.fx = 'ok'; p.fixed++; this.done++; this.power += this.gain(); this.all();
    }
    if (hit) p.fx = 'ok'; else if (c.kind === 'btn') { this.power -= 1; p.fx = 'no'; this.all(); }
    this.check();
  }
  check() {
    if (this.phase !== 'play') return;
    if (this.power >= 100) {
      this.power = 100; this.t = 3.5; this.phase = 'clear'; this.all();
    } else if (this.power <= 0) { this.power = 0; this.finish(false); }
    else if (!this.eventDone && this.power >= 72) {
      this.eventDone = true; this.phase = 'freeze'; this.t = 8; this.freeze = { taps: 0, need: Math.max(1, this.live().length) * (14 + this.level * 2) }; this.all();
    }
  }
  finish(win) { this.over = true; this.win = win; }
  tick(dt) {
    if (this.over) return;
    if (this.phase === 'play') {
      this.age += dt; let miss = 0;
      for (const p of this.live()) {
        if (p.order) { p.order.left -= dt; if (p.order.left <= 0) { p.order = null; p.wait = .7; p.fx = 'miss'; miss++; } }
        else if ((p.wait -= dt) <= 0) this.assign(p);
      }
      if (miss) { this.missed += miss; this.power -= miss * this.gain() * 1.35; this.all(); this.check(); }
      return;
    }
    this.t -= dt;
    if (this.phase === 'freeze') {
      if (this.freeze.taps >= this.freeze.need) { this.power += 8; this.freeze = null; this.phase = 'play'; for (const p of this.p.values()) { p.fx = 'ok'; if (p.order) p.order.left += 2; } this.all(); this.check(); }
      else if (this.t <= 0) { this.power -= 15; this.freeze = null; this.phase = 'play'; for (const p of this.p.values()) p.fx = 'miss'; this.all(); this.check(); }
      else if (this.freezeDirty) { this.freezeDirty = false; this.all(); }
      return;
    }
    if (this.t <= 0) {
      if (this.phase === 'intro') { this.phase = 'play'; this.all(); }
      else if (this.level >= LEVELS) this.finish(true); else this.nextLevel();
    }
  }
  view(id) {
    const p = this.p.get(id) || { controls: [] }, o = p.order, fx = p.fx; p.fx = null;
    return { t: 'g', game: 'workshop', phase: this.phase, level: this.level, levels: LEVELS, power: Math.round(this.power * 10) / 10, ms: Math.round(this.t * 1000),
      controls: p.controls.map(c => [c.id, c.kind, c.n, c.v]), order: o && this.phase !== 'intro' ? { id: o.cid, kind: o.kind, n: o.n, v: o.v, left: Math.round(o.left * 1000), total: Math.round(o.total * 1000) } : null,
      fx, freeze: this.freeze ? Math.min(1, this.freeze.taps / this.freeze.need) : null, wait: !p.controls.length };
  }
  result() {
    const all = [...this.p.values()].filter(p => p.on), top = [...all].sort((a, b) => b.fixed - a.fixed)[0];
    return { game: 'workshop', win: this.win, level: this.level, levels: LEVELS, done: this.done, missed: this.missed, winners: this.win ? all.map(p => p.id) : [], mvp: top && top.fixed ? { id: top.id, n: top.fixed } : null };
  }
}
