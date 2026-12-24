// The lobby and the running game. Lives on the host's phone; everybody else only sees what it sends.
import { Snowball } from './logic/snowball.js?v=2';
import { Workshop } from './logic/workshop.js?v=2';
import { Grinch } from './logic/grinch.js?v=2';
import { VERSION } from './config.js?v=2';
export const HATS = 12;
export const MINS = { snowball: 1, workshop: 1, grinch: 1 };
export const MAX = 16;

export class Room {
  /** net: { send(pid, msg), cast(msg, opts), rate() } */
  constructor(net, { code, host, lang, saved, save = () => {} }) {
    Object.assign(this, { net, code, host, save }); this.lang = saved?.lang || lang || 'en';
    this.players = new Map(); for (const p of saved?.players || []) this.players.set(p.id, { ...p, online: false, seen: 0 });
    this.phase = 'lobby'; this.game = null; this.g = null; this.ready = new Set(); this.last = {}; this.flushT = 0; this.snapT = 0; this.now = 0; this.res = null;
  }
  online() { return [...this.players.values()].filter(p => p.online); }
  roomMsg() {
    return { t: 'room', v: VERSION, rv: this.rv || 0, code: this.code, phase: this.phase, game: this.game, lang: this.lang, host: this.host, ready: [...this.ready], res: this.res,
      players: [...this.players.values()].filter(p => p.online || this.now - p.seen < 60).map(p => ({ id: p.id, name: p.name, hat: p.hat, on: p.online, stars: p.stars })) };
  }
  sync() {
    this.rv = (this.rv || 0) + 1; this.net.cast(this.roomMsg());
    this.save({ lang: this.lang, players: [...this.players.values()].map(({ id, name, hat, stars }) => ({ id, name, hat, stars })) });
  }
  uniqueName(name, id) {
    const base = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 12) || 'Elf'; let n = base, i = 2;
    while ([...this.players.values()].some(p => p.id !== id && p.online && p.name.toLowerCase() === n.toLowerCase())) n = base.slice(0, 10) + ' ' + i++;
    return n;
  }
  freeHat(want) {
    const used = new Set(this.online().map(p => p.hat)); want = Math.abs(want | 0) % HATS;
    for (let i = 0; i < HATS; i++) if (!used.has((want + i) % HATS)) return (want + i) % HATS; return want;
  }
  hello(pid, m) {
    let p = this.players.get(pid);
    if (!p || !p.online) {
      if (this.online().length >= MAX) { this.net.send(pid, { t: 'full' }); return false; }
      if (!p) { p = { id: pid, stars: 0 }; this.players.set(pid, p); }
      p.hat = this.freeHat(m.hat ?? p.hat ?? 0); p.online = true;
      p.seen = this.now; p.name = this.uniqueName(m.name, pid);
      if (this.phase === 'game') this.g.join(p);
      this.sync();
    } else { p.seen = this.now; this.net.send(pid, this.roomMsg()); }
    if (this.phase === 'game') this.sendGame(pid);
    return true;
  }
  sendGame(pid) { if (this.g.init) this.net.send(pid, this.g.init()); else this.net.send(pid, this.g.view(pid)); }
  drop(pid) {
    const p = this.players.get(pid); if (!p || !p.online) return;
    p.online = false; p.seen = this.now; this.ready.delete(pid);
    if (this.phase === 'game') this.g.leave(pid);
    this.sync(); this.maybeStart();
  }
  onMsg(pid, m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hello') { this.hello(pid, m); return; }
    const p = this.players.get(pid); if (!p || !p.online) return; p.seen = this.now;
    if (m.t === 'bye') return this.drop(pid);
    if (m.t === 'in') { if (this.phase === 'game') this.g.input(pid, m); return; }
    if (m.t === 'ready' && this.phase === 'howto') { this.ready.add(pid); this.sync(); this.maybeStart(); return; }
    if (m.t === 'hat' && this.phase === 'lobby') { const old = p.hat; p.hat = -1; p.hat = this.freeHat(old + 1); this.sync(); return; }
    if (pid !== this.host) return;
    if (m.t === 'pick' && MINS[m.game] && this.phase !== 'game') { if (this.online().length < MINS[m.game]) return; this.game = m.game; this.phase = 'howto'; this.ready.clear(); this.res = null; this.sync(); }
    else if (m.t === 'start' && this.phase === 'howto') this.start();
    else if (m.t === 'again' && this.phase === 'result') this.start();
    else if (m.t === 'lobby') { this.phase = 'lobby'; this.g = null; this.res = null; this.sync(); }
    else if (m.t === 'skip' && this.phase === 'game') this.g.skip?.();
    else if (m.t === 'lang') { this.lang = m.lang === 'sv' ? 'sv' : 'en'; this.sync(); }
    else if (m.t === 'kick' && m.id !== this.host) { this.net.send(m.id, { t: 'kicked' }); this.drop(m.id); this.players.delete(m.id); this.sync(); }
  }
  maybeStart() { if (this.phase === 'howto' && this.online().every(p => this.ready.has(p.id))) this.start(); }
  start() {
    const list = this.online().map(p => ({ id: p.id, name: p.name, hat: p.hat }));
    if (list.length < MINS[this.game]) { this.phase = 'lobby'; this.g = null; this.sync(); return; }
    this.g = this.game === 'snowball' ? new Snowball(list, { last: this.last.teams }) : this.game === 'workshop' ? new Workshop(list) : new Grinch(list, { last: this.last.grinch });
    this.phase = 'game'; this.res = null; this.sync();
    if (this.g.init) this.net.cast(this.g.init()); else this.flush(true);
  }
  flush(force) {
    if (!this.g || !this.g.dirty) return;
    for (const id of [...this.g.dirty]) { if (this.players.get(id)?.online) this.net.send(id, this.g.view(id)); this.g.dirty.delete(id); }
  }
  tick(dt) {
    this.now += dt;
    if (this.phase !== 'game') return;
    const g = this.g; g.tick(Math.min(dt, .1));
    if (g.over) {
      this.res = g.result(); this.phase = 'result';
      if (this.game === 'snowball') this.last.teams = Object.fromEntries(g.players.map(p => [p.id, p.team]));
      if (this.game === 'grinch') this.last.grinch = g.grinch;
      if (g.snap) this.net.cast(g.snap());
      for (const id of this.res.winners) { const p = this.players.get(id); if (p) p.stars++; }
      this.g = null; this.sync(); return;
    }
    if (g.snap) { if (g.rosterDirty) this.net.cast(g.init()); this.net.snapshot(g, dt); }
    else if ((this.flushT -= dt) <= 0) { this.flushT = this.net.flushEvery(); this.flush(); }
  }
}
