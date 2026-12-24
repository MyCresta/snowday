// The Secret Grinch: the rules, run only on the host's phone.
// Two nights. Everybody hangs decorations on one side of the tree. In the morning the Grinch's side is ruined,
// so the Grinch is one of the people who were there. After each night the group gets one guess.
import { shuffle } from './snowball.js?v=2';
export const NIGHTS = 2, MIN = 4, FILL = 5, HANG = 6;
const BOTS = ['Pepper', 'Nisse', 'Tinsel', 'Jingle', 'Pixie'];
const T = { role: 40, night: 16, morning: 20, vote: 90, wrong: 8, reveal: 7.5 };

export class Grinch {
  constructor(players, { rnd = Math.random, last = null } = {}) {
    this.rnd = rnd; players = [...players];
    // With fewer than four people, helper elves join in so the game can still be tried.
    if (players.length < MIN) for (let i = 0; players.length < FILL; i++) players.push({ id: 'bot' + i, name: BOTS[i], hat: 3 + i * 2, bot: true });
    this.players = players.map(p => ({ id: p.id, name: p.name, hat: p.hat, bot: !!p.bot, on: true, ok: !!p.bot, wait: 1 })); this.over = false; this.dirty = new Set(); this.watch = new Set();
    const pool = this.players.length > 4 && last ? players.filter(p => p.id !== last) : players;
    this.grinch = pool[Math.floor(rnd() * pool.length)].id;
    this.suspects = this.players.map(p => p.id); this.night = 0; this.side = {}; this.items = []; this.votes = {}; this.bad = -1; this.wrong = null; this.go('role');
  }
  /**
   * Splits the group so the guess is fair: at least three suspects after the first night, exactly two after the second.
   * The Grinch's own side gets them, plus enough others to fill it up.
   */
  split() {
    const all = this.players.map(p => p.id), want = this.night === 1 ? Math.max(3, Math.ceil(all.length / 2)) : 2;
    const s = shuffle(this.suspects.filter(i => i !== this.grinch), this.rnd).slice(0, want - 1), here = new Set([this.grinch, ...s]);
    const rest = shuffle(all.filter(i => !here.has(i) && !this.suspects.includes(i)), this.rnd); while (here.size < Math.floor(all.length / 2) && rest.length) here.add(rest.pop());
    const g = this.rnd() < .5 ? 0 : 1; this.side = Object.fromEntries(all.map(i => [i, here.has(i) ? g : 1 - g]));
  }
  go(phase) {
    this.phase = phase; this.t = T[phase]; for (const p of this.players) { p.ok = p.bot; p.wait = 1.5 + this.rnd() * 5; }
    if (phase === 'night') { this.night++; this.items = []; this.votes = {}; this.split(); }
    if (phase === 'morning') { this.bad = this.side[this.grinch]; for (const i of this.items) if (i[0] === this.bad) i[4] = 1; this.suspects = this.suspects.filter(i => this.side[i] === this.bad); }
    this.all();
  }
  all() { for (const p of this.players) this.dirty.add(p.id); for (const w of this.watch) this.dirty.add(w); }
  get(id) { return this.players.find(p => p.id === id); }
  join(p) { const o = this.get(p.id); if (o) o.on = true; else this.watch.add(p.id); this.all(); }
  leave(id) { const o = this.get(id); if (o) { o.on = false; this.all(); } this.watch.delete(id); }
  /** Who may vote: everybody except somebody who could only vote for themselves. */
  voters() { return this.players.filter(p => p.on && this.suspects.some(s => s !== p.id)); }
  input(id, m) {
    const p = this.get(id); if (!p) return;
    if (m.k === 'ok' && (this.phase === 'role' || this.phase === 'morning')) { p.ok = true; this.all(); }
    if (m.k === 'hang' && this.phase === 'night' && this.items.filter(i => i[5] === id).length < HANG) {
      const f = v => Math.round(Math.max(0, Math.min(1, +v || 0)) * 1000) / 1000;
      this.items.push([this.side[id], f(m.x), f(m.y), Math.abs(m.o | 0) % 6, 0, id]); this.all();
    }
    if (m.k === 'vote' && this.phase === 'vote' && this.suspects.includes(m.id) && m.id !== id) { this.votes[id] = m.id; this.all(); }
  }
  skip() { if (['role', 'morning', 'vote', 'wrong'].includes(this.phase)) this.t = 0; }
  tick(dt) {
    if (this.over) return;
    this.t -= dt; const on = this.players.filter(p => p.on);
    for (const p of on) if (p.bot && (p.wait -= dt) <= 0) this.think(p);
    // If the Grinch has left for good there is no game, so the round ends without a winner.
    this.gone = this.get(this.grinch).on ? 0 : (this.gone || 0) + dt;
    if (this.gone > 25 && this.phase !== 'reveal') { this.over = true; this.outcome = 'left'; return; }
    if ((this.phase === 'role' || this.phase === 'morning') && on.every(p => p.ok)) this.t = Math.min(this.t, 0);
    if (this.phase === 'night' && this.t > 2 && on.every(p => this.items.filter(i => i[5] === p.id).length >= HANG)) this.t = 2;
    if (this.phase === 'vote' && this.voters().every(p => this.votes[p.id]) && this.t > 3) { this.t = 3; this.all(); }
    if (this.t > 0) return;
    if (this.phase === 'role' || this.phase === 'wrong') this.go('night');
    else if (this.phase === 'night') this.go('morning');
    else if (this.phase === 'morning') this.go('vote');
    else if (this.phase === 'vote') {
      const c = {}; for (const v of Object.values(this.votes)) c[v] = (c[v] || 0) + 1;
      const max = Math.max(0, ...Object.values(c)), top = Object.keys(c).filter(k => c[k] === max); this.accused = top.length === 1 ? top[0] : null;
      if (this.accused === this.grinch) { this.outcome = 'caught'; this.go('reveal'); }
      else if (this.night >= NIGHTS) { this.outcome = 'escaped'; this.go('reveal'); }
      else { if (this.accused) this.suspects = this.suspects.filter(i => i !== this.accused); this.go('wrong'); }
    } else this.over = true;
  }
  think(p) {
    if (this.phase === 'night') {
      p.wait = 1.2 + this.rnd() * 1.6; const y = .25 + this.rnd() * .55;
      this.input(p.id, { k: 'hang', x: .5 + (this.side[p.id] ? 1 : -1) * (.04 + this.rnd() * .3 * y), y, o: Math.floor(this.rnd() * 6) });
    } else if (this.phase === 'vote' && !this.votes[p.id]) { const c = this.suspects.filter(i => i !== p.id); if (c.length) this.input(p.id, { k: 'vote', id: c[Math.floor(this.rnd() * c.length)] }); }
  }
  roster() { return this.players.map(p => ({ id: p.id, name: p.name, hat: p.hat, bot: p.bot ? 1 : 0, on: p.on ? 1 : 0 })); }
  view(id) {
    const me = this.get(id), v = { t: 'g', game: 'grinch', phase: this.phase, night: this.night, nights: NIGHTS, ms: Math.round(this.t * 1000), watch: !me, role: me ? (this.grinch === id ? 'grinch' : 'nice') : null,
      side: me ? this.side[id] ?? -1 : -1, sides: this.side, bad: this.phase === 'night' ? -1 : this.bad, items: this.items.map(i => i.slice(0, 5)), ok: me ? me.ok : true, mine: this.items.filter(i => i[5] === id).length, max: HANG,
      okN: this.players.filter(p => p.on && p.ok).length, onN: this.players.filter(p => p.on).length, suspects: this.suspects, voted: Object.keys(this.votes).length, votersN: this.voters().length, my: this.votes[id] || null, accused: this.accused || null, list: this.roster() };
    if (this.phase === 'reveal') Object.assign(v, { grinch: this.grinch, outcome: this.outcome });
    return v;
  }
  result() {
    const nice = this.players.filter(p => p.on && p.id !== this.grinch).map(p => p.id), o = this.outcome;
    return { game: 'grinch', outcome: o, grinch: this.grinch, accused: this.accused || null, votes: this.votes, list: this.roster(), winners: o === 'escaped' ? [this.grinch] : o === 'left' ? [] : nice, items: this.items.map(i => i.slice(0, 5)) };
  }
}
