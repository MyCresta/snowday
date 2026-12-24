// Santa's Broken Workshop: the rules, run only on the host's phone.
// Everybody has exactly one job at a time. Half of the phones SHOUT an order, the other half LISTEN and use a machine.
// When all orders are done, the jobs change over.
import { shuffle } from './snowball.js?v=2';
export const LEVELS = 4, HEARTS = 5;
const TIME = [25, 21, 18, 15];     // seconds for one order, per level
const COUNT = [2, 3, 3, 4];        // machines per phone, per level
const NAMED = 2;                   // up to this level the order says who has the machine
const PRACTICE = 60;               // practice orders only end by themselves when somebody has walked off
export const NAMES_A = 12, NAMES_B = 12;

export class Workshop {
  constructor(players, { rnd = Math.random } = {}) {
    this.rnd = rnd; this.p = new Map(); this.level = 0; this.hearts = HEARTS; this.over = false; this.dirty = new Set(); this.done = 0; this.missed = 0; this.ids = 1; this.ptr = 0;
    for (const p of players) this.p.set(p.id, this.fresh(p));
    if (players.length === 1) this.p.set('bot0', { ...this.fresh({ id: 'bot0', name: 'Pepper' }), bot: true });
    this.practice = this.rounds(); this.nextLevel();
  }
  fresh(p) { return { id: p.id, name: p.name, controls: [], role: null, order: null, to: null, ok: false, on: true, fx: null }; }
  on() { return [...this.p.values()].filter(p => p.on); }
  /** How many turns it takes until everybody has shouted once. */
  rounds() { const n = this.on().length; return Math.ceil(n / Math.max(1, Math.floor(n / 2))); }
  all() { for (const id of this.p.keys()) this.dirty.add(id); }
  nextLevel() {
    this.level++; this.turn = 0; this.turns = this.level === 1 ? this.practice + 2 : 4; this.last = null; this.phase = 'intro'; this.t = 3.5;
    this.pool = this.names(); for (const p of this.p.values()) { p.controls = []; p.order = null; p.role = null; } this.all();
  }
  /** Names use as many different first and last words as possible, so they are easy to tell apart when shouted. */
  names() {
    const a = shuffle([...Array(NAMES_A).keys()], this.rnd), b = shuffle([...Array(NAMES_B).keys()], this.rnd), out = [];
    for (let i = 0; i < NAMES_A * NAMES_B; i++) out.push([a[i % NAMES_A], b[(i + Math.floor(i / NAMES_A)) % NAMES_B]]);
    return out;
  }
  deal(p) {
    const kinds = shuffle(shuffle(['btn', 'sw', 'lvl'], this.rnd).concat('btn').slice(0, COUNT[this.level - 1]), this.rnd);
    p.controls = kinds.map(kind => ({ id: this.ids++, kind, n: this.pool.shift(), v: kind === 'sw' ? (this.rnd() < .5 ? 1 : 0) : kind === 'lvl' ? 1 + Math.floor(this.rnd() * 4) : 0 }));
  }
  /** Hands out the jobs for the next turn. */
  nextTurn() {
    const list = this.on(); this.turn++; if (!list.length) return;
    for (const p of this.p.values()) { p.role = null; p.order = null; p.to = null; p.ok = false; }
    for (const p of list) if (!p.controls.length) this.deal(p);
    const n = list.length, k = Math.max(1, Math.floor(n / 2));
    for (let i = 0; i < k; i++) list[(this.ptr + i) % n].role = 'call';
    this.ptr = (this.ptr + k) % n;
    const fix = shuffle(list.filter(p => !p.role), this.rnd); for (const p of fix) p.role = 'fix';
    for (const p of list) if (p.role === 'call') this.give(p, fix.pop());
    this.isPractice = this.level === 1 && this.turn <= this.practice; this.total = this.isPractice ? PRACTICE : TIME[this.level - 1] * (n > 5 ? 1.15 : 1);
    this.phase = 'ready'; this.t = this.isPractice ? 3.2 : 2.6; this.botT = 3.5; this.all();
  }
  give(p, q) {
    if (!q) { p.order = null; p.ok = true; return; }
    const c = q.controls[Math.floor(this.rnd() * q.controls.length)]; let v = 1;
    if (c.kind === 'sw') v = c.v ? 0 : 1; if (c.kind === 'lvl') do v = 1 + Math.floor(this.rnd() * 4); while (v === c.v);
    p.order = { cid: c.id, kind: c.kind, n: c.n, v }; p.to = q.id;
  }
  join(p) { const o = this.p.get(p.id); if (o) o.on = true; else this.p.set(p.id, this.fresh(p)); this.dirty.add(p.id); }
  leave(id) {
    const o = this.p.get(id); if (!o) return; o.on = false; o.order = null; o.role = null;
    if (this.phase === 'play' || this.phase === 'ready') {
      const busy = new Set(this.on().map(p => p.to)), free = this.on().filter(p => p.role === 'fix' && !busy.has(p.id));
      for (const p of this.on()) if (p.to === id && !p.ok) this.give(p, free.pop());
      this.all(); this.check();
    }
  }
  input(id, m) {
    const p = this.p.get(id); if (!p) return;
    if (m.k === 'tap' && this.phase === 'freeze') { this.freeze.taps += Math.min(8, Math.max(1, m.n | 0)); this.freezeDirty = true; return; }
    if (m.k !== 'ctl' || this.phase !== 'play' || p.role !== 'fix' || p.ok) return;
    const c = p.controls.find(c => c.id === m.id); if (!c) return;
    if (c.kind === 'sw') c.v = m.v ? 1 : 0; else if (c.kind === 'lvl') c.v = Math.max(1, Math.min(4, m.v | 0));
    const val = c.kind === 'btn' ? 1 : c.v, boss = this.on().find(q => q.order && !q.ok && q.order.cid === c.id && q.order.v === val);
    if (boss) { boss.ok = p.ok = true; boss.fx = p.fx = 'ok'; this.done++; this.all(); this.check(); }
    else { p.fx = 'no'; this.dirty.add(id); }   // a wrong machine costs nothing but time
  }
  check() { if (this.phase === 'play' && this.on().every(p => p.role !== 'call' || p.ok)) { this.last = 'ok'; this.endTurn(); } }
  endTurn() { this.phase = 'done'; this.t = this.last === 'ok' ? 1.1 : 2; this.all(); }
  finish(win) { this.over = true; this.win = win; }
  tick(dt) {
    if (this.over) return;
    this.t -= dt;
    if (this.phase === 'play') {
      const bot = this.p.get('bot0');
      if (bot?.on && bot.role === 'fix' && !bot.ok && (this.botT -= dt) <= 0) { const o = this.on().find(q => q.to === 'bot0')?.order; if (o) this.input('bot0', { k: 'ctl', id: o.cid, v: o.v }); }
      if (this.phase === 'play' && this.t <= 0) {
        const n = this.on().filter(p => p.role === 'call' && !p.ok).length; this.missed += n; this.last = this.isPractice ? 'ok' : 'miss';
        if (!this.isPractice) { this.hearts--; for (const p of this.p.values()) p.fx = 'miss'; }
        this.endTurn();
      }
      return;
    }
    if (this.phase === 'freeze') {
      if (this.freeze.taps >= this.freeze.need) { this.last = 'ok'; this.freeze = null; this.nextTurn(); }
      else if (this.t <= 0) { this.last = 'miss'; this.hearts--; this.freeze = null; if (this.hearts <= 0) this.finish(false); else this.nextTurn(); }
      else if (this.freezeDirty) { this.freezeDirty = false; this.all(); }
      return;
    }
    if (this.t > 0) return;
    if (this.phase === 'intro') this.nextTurn();
    else if (this.phase === 'ready') { this.phase = 'play'; this.t = this.total; this.all(); this.check(); }
    else if (this.phase === 'done') {
      if (this.hearts <= 0) this.finish(false);
      else if (this.turn >= this.turns) { if (this.level >= LEVELS) this.finish(true); else { this.phase = 'clear'; this.t = 2.2; this.all(); } }
      else if (this.level >= 3 && this.turn === 2) { this.phase = 'freeze'; this.t = 10; this.freeze = { taps: 0, need: this.on().filter(p => !p.bot).length * 18 }; this.all(); }
      else this.nextTurn();
    } else this.nextLevel();
  }
  view(id) {
    const p = this.p.get(id) || {}, fx = p.fx; p.fx = null; const o = p.order, boss = p.role === 'fix' && this.on().find(q => q.to === id && q.bot);
    const total = this.on().filter(q => q.role === 'call').length, ok = this.on().filter(q => q.role === 'call' && q.ok).length;
    return { t: 'g', game: 'workshop', phase: this.phase, level: this.level, levels: LEVELS, hearts: this.hearts, maxHearts: HEARTS, turn: this.turn, turns: this.turns, last: this.last, practice: !!this.isPractice,
      ms: Math.round(this.t * 1000), total: Math.round((this.total || 1) * 1000), role: p.role || null, ok: !!p.ok, okN: ok, okT: total, fx,
      order: o ? { ...o, who: this.level <= NAMED ? this.p.get(p.to)?.name || null : null } : null, controls: p.role === 'fix' ? p.controls.map(c => [c.id, c.kind, c.n, c.v]) : [],
      bubble: boss ? { ...boss.order, who: boss.name } : null, freeze: this.freeze ? Math.min(1, this.freeze.taps / this.freeze.need) : null };
  }
  result() {
    return { game: 'workshop', win: this.win, level: this.level, levels: LEVELS, hearts: Math.max(0, this.hearts), maxHearts: HEARTS, done: this.done, missed: this.missed, winners: this.win ? this.on().filter(p => !p.bot).map(p => p.id) : [] };
  }
}
