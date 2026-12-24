// The Secret Grinch: the rules, run only on the host's phone.
// Each night the group is split over the two sides of the tree. A ruined side means: the Grinch was on that side.
import { shuffle } from './snowball.js';
export const NIGHTS = 3, NEED = 2, MIN = 4, FILL = 5;
const BOTS = ['Pepper', 'Nisse', 'Tinsel', 'Jingle', 'Pixie'];
const T = { role: 25, night: 18, morning: 30, vote: 120, reveal: 7 };

/**
 * Players are put in small knots of 2 or 3 that always end up on the same side.
 * So even after every night there are at least two suspects left, and the talking matters.
 */
export function makeSides(ids, rnd = Math.random) {
  const list = shuffle([...ids], rnd), knots = [];
  const k = Math.min(6, Math.floor(list.length / 2));
  list.forEach((id, i) => { (knots[i % k] ||= []).push(id); });
  const nights = [], seen = new Set();
  for (let n = 0; n < NIGHTS; n++) {
    let best = null, bs = 1e9;
    for (let i = 0; i < 60; i++) {
      const bits = knots.map(() => rnd() < .5 ? 0 : 1), size = [0, 0]; bits.forEach((b, j) => size[b] += knots[j].length);
      if (!size[0] || !size[1]) continue;
      const key = bits.map(b => b ^ bits[0]).join(''), s = Math.abs(size[0] - size[1]) + (seen.has(key) ? 5 : 0) + rnd() * .5;
      if (s < bs) { bs = s; best = { bits, key }; }
    }
    seen.add(best.key); const side = {}; best.bits.forEach((b, j) => knots[j].forEach(id => side[id] = b)); nights.push(side);
  }
  return nights;
}

export class Grinch {
  constructor(players, { rnd = Math.random, last = null } = {}) {
    this.rnd = rnd; players = [...players];
    // With fewer than four people, helper elves join in so the game can still be tried.
    if (players.length < MIN) for (let i = 0; players.length < FILL; i++) players.push({ id: 'bot' + i, name: BOTS[i], hat: 3 + i * 2, bot: true });
    this.players = players.map(p => ({ id: p.id, name: p.name, hat: p.hat, bot: !!p.bot, on: true, ok: !!p.bot, wait: 1 })); this.over = false; this.dirty = new Set();
    const pool = this.players.length > 4 && last ? players.filter(p => p.id !== last) : players;
    this.grinch = pool[Math.floor(rnd() * pool.length)].id;
    this.sides = makeSides(players.map(p => p.id), rnd); this.night = 0; this.items = []; this.hist = []; this.votes = {}; this.used = {}; this.clues = {};
    this.watch = new Set(); this.go('role');
  }
  go(phase) {
    this.phase = phase; this.t = T[phase]; for (const p of this.players) { p.ok = p.bot; p.wait = 2 + this.rnd() * 5; }
    if (phase === 'night') { this.night++; this.used = {}; }
    if (phase === 'morning') {
      const bad = this.used[this.grinch] ? this.sides[this.night - 1][this.grinch] : -1;
      this.hist.push({ side: this.sides[this.night - 1], bad });
      if (bad >= 0) for (const i of this.items) if (i[4] === this.night && i[0] === bad) i[5] = 1;
      // Somebody nice has peeked out of the window: a true clue that the others may or may not believe.
      if (this.night === 2 || (this.night === 1 && this.players.length > 7)) {
        const nice = shuffle(this.players.filter(p => p.on && p.id !== this.grinch && !this.clues[p.id]), this.rnd);
        const about = shuffle(this.players.filter(p => p.id !== this.grinch && nice[0] && p.id !== nice[0].id), this.rnd);
        if (nice.length && about.length) this.clues[nice[0].id] = { about: about[0].id, night: this.night };
      }
    }
    this.all();
  }
  all() { for (const p of this.players) this.dirty.add(p.id); for (const w of this.watch) this.dirty.add(w); }
  get(id) { return this.players.find(p => p.id === id); }
  join(p) { const o = this.get(p.id); if (o) o.on = true; else this.watch.add(p.id); this.all(); }
  leave(id) { const o = this.get(id); if (o) { o.on = false; this.all(); } this.watch.delete(id); }
  bad() { return this.hist.filter(h => h.bad >= 0).length; }
  input(id, m) {
    const p = this.get(id); if (!p) return;
    if (m.k === 'ok' && (this.phase === 'role' || this.phase === 'morning')) { p.ok = true; this.all(); }
    if (this.phase === 'night') {
      if (m.k === 'hang' && this.items.filter(i => i[4] === this.night && i[6] === id).length < 8) {
        const f = v => Math.round(Math.max(0, Math.min(1, +v || 0)) * 1000) / 1000;
        this.items.push([this.sides[this.night - 1][id], f(m.x), f(m.y), Math.abs(m.o | 0) % 6, this.night, 0, id]); this.all();
      }
      if (m.k === 'act') { this.used[id] = true; this.dirty.add(id); }
    }
    if (m.k === 'vote' && this.phase === 'vote' && this.get(m.id) && m.id !== id) { this.votes[id] = m.id; this.all(); }
  }
  skip() { if (this.phase === 'morning' || this.phase === 'role' || this.phase === 'vote') this.t = 0; }
  tick(dt) {
    if (this.over) return;
    this.t -= dt; const on = this.players.filter(p => p.on);
    for (const p of on) if (p.bot && (p.wait -= dt) <= 0) this.think(p);
    // If the Grinch has left for good there is no game, so the round ends without a winner.
    this.gone = this.get(this.grinch).on ? 0 : (this.gone || 0) + dt;
    if (this.gone > 25 && this.phase !== 'reveal') { this.over = true; this.outcome = 'left'; return; }
    if ((this.phase === 'role' || this.phase === 'morning') && on.length && on.every(p => p.ok)) this.t = 0;
    if (this.phase === 'vote' && on.length && on.every(p => this.votes[p.id]) && this.t > 3) { this.t = 3; this.all(); }
    if (this.t > 0) return;
    if (this.phase === 'role') this.go('night');
    else if (this.phase === 'night') this.go('morning');
    else if (this.phase === 'morning') {
      if (this.night < NIGHTS) this.go('night');
      else if (this.bad() < NEED) { this.outcome = 'saved'; this.go('reveal'); }
      else this.go('vote');
    } else if (this.phase === 'vote') {
      const c = {}; for (const v of Object.values(this.votes)) c[v] = (c[v] || 0) + 1;
      const max = Math.max(0, ...Object.values(c)), top = Object.keys(c).filter(k => c[k] === max);
      this.accused = top.length === 1 ? top[0] : null; this.outcome = this.accused === this.grinch ? 'caught' : 'escaped'; this.go('reveal');
    } else this.over = true;
  }
  think(p) {
    if (this.phase === 'night') {
      p.wait = 1.2 + this.rnd() * 2;
      const right = this.sides[this.night - 1][p.id], y = .2 + this.rnd() * .6, x = .5 + (right ? 1 : -1) * (.04 + this.rnd() * .3 * y);
      this.input(p.id, { k: 'hang', x, y, o: Math.floor(this.rnd() * 6) });
      if (!this.used[p.id] && this.rnd() < .3 && (p.id !== this.grinch || this.night - this.bad() < NIGHTS)) this.input(p.id, { k: 'act' });
    } else if (this.phase === 'vote' && !this.votes[p.id]) {
      const score = q => this.hist.filter(h => h.bad >= 0 && h.side[q.id] === h.bad).length + this.rnd() * .5;
      const c = this.clues[p.id], pool = this.players.filter(q => q.id !== p.id && !(c && c.about === q.id)).sort((a, b) => score(b) - score(a));
      p.wait = 99; this.input(p.id, { k: 'vote', id: pool[0].id });
    }
  }
  view(id) {
    const me = this.get(id), n = Math.max(1, this.night), side = this.sides[n - 1], bad = this.grinch === id;
    const v = { t: 'g', game: 'grinch', phase: this.phase, night: this.night, nights: NIGHTS, ms: Math.round(this.t * 1000), watch: !me, role: me ? (bad ? 'grinch' : 'nice') : null,
      side: me ? side[id] : -1, sides: side, items: this.items.map(i => i.slice(0, 6)), used: !!this.used[id], ok: me ? me.ok : true,
      okN: this.players.filter(p => p.on && p.ok).length, onN: this.players.filter(p => p.on).length, hist: this.hist, need: NEED, clue: this.clues[id] || null, voted: Object.keys(this.votes), my: this.votes[id] || null,
      mine: this.items.filter(i => i[4] === this.night && i[6] === id).length, list: this.roster() };
    if (this.phase === 'reveal') Object.assign(v, { grinch: this.grinch, accused: this.accused || null, outcome: this.outcome, votes: this.votes });
    return v;
  }
  roster() { return this.players.map(p => ({ id: p.id, name: p.name, hat: p.hat, bot: p.bot ? 1 : 0, on: p.on ? 1 : 0 })); }
  result() {
    const nice = this.players.filter(p => p.on && p.id !== this.grinch).map(p => p.id), o = this.outcome;
    return { game: 'grinch', outcome: o, grinch: this.grinch, accused: this.accused || null, votes: this.votes, bad: this.bad(), list: this.roster(), winners: o === 'escaped' ? [this.grinch] : o === 'left' ? [] : nice, items: this.items.map(i => i.slice(0, 6)) };
  }
}
