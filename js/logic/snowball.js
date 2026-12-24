// Snowball Mayhem: the rules, run only on the host's phone.
// Positions are in world units; angles in radians. No DOM in here, so it can be tested in Node.
export const R = 20;            // player radius
export const SPEED = 190;       // units per second
export const RANGE = 380;
const BALL_SPEED = 470;
const COOLDOWN = 0.65;
const THAW_DIST = 62;
const THAW_TIME = 1.0;          // seconds a teammate has to stand close
const AUTO_THAW = 10;           // nobody waits longer than this
const SHIELD = 1.6;             // seconds of safety after thawing
export const ROUND = 120;
const BOT_NAMES = ['Pepper', 'Nisse', 'Tinsel', 'Jingle', 'Pixie', 'Sprout'];

/** Moves a circle and pushes it out of walls. Shared with the phone's own prediction. */
export function moveCircle(p, dx, dy, arena, r = R) {
  p.x += dx; p.y += dy;
  for (const o of arena.obs) {
    if (o.r) {
      const ax = p.x - o.x, ay = p.y - o.y, d = Math.hypot(ax, ay) || 0.01, m = o.r + r;
      if (d < m) { p.x = o.x + ax / d * m; p.y = o.y + ay / d * m; }
    } else {
      const nx = Math.max(o.x, Math.min(p.x, o.x + o.w)), ny = Math.max(o.y, Math.min(p.y, o.y + o.h));
      let ax = p.x - nx, ay = p.y - ny; const d = Math.hypot(ax, ay);
      if (d === 0) { // centre is inside: leave by the nearest edge
        const l = p.x - o.x, ri = o.x + o.w - p.x, t = p.y - o.y, b = o.y + o.h - p.y, m = Math.min(l, ri, t, b);
        if (m === l) p.x = o.x - r; else if (m === ri) p.x = o.x + o.w + r;
        else if (m === t) p.y = o.y - r; else p.y = o.y + o.h + r;
      } else if (d < r) { p.x = nx + ax / d * r; p.y = ny + ay / d * r; }
    }
  }
  p.x = Math.max(r + 6, Math.min(arena.w - r - 6, p.x));
  p.y = Math.max(r + 6, Math.min(arena.h - r - 6, p.y));
}

function blocked(arena, x, y, pad = 0) {
  for (const o of arena.obs) {
    if (o.r) { if (Math.hypot(x - o.x, y - o.y) < o.r + pad) return true; }
    else if (x > o.x - pad && x < o.x + o.w + pad && y > o.y - pad && y < o.y + o.h + pad) return true;
  }
  return false;
}
function clearLine(arena, a, b) {
  const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(d / 14);
  for (let i = 1; i < n; i++) if (blocked(arena, a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n, 5)) return false;
  return true;
}

export function makeArena(n, rnd = Math.random) {
  const [w, h] = n <= 4 ? [620, 820] : n <= 8 ? [720, 960] : n <= 12 ? [900, 1180] : [1060, 1360];
  // Half of the map as fractions; the other half is the same thing turned 180 degrees, so it is fair.
  const maps = [
    [{ x: .5, y: .5, w: .26, t: 1 }, { x: .2, y: .62, r: 1 }, { x: .78, y: .68, w: .2 }, { x: .32, y: .8, w: .18 }, { x: .08, y: .8, r: 1 }],
    [{ x: .5, y: .5, r: 1.3 }, { x: .25, y: .57, w: .22 }, { x: .7, y: .66, r: 1 }, { x: .5, y: .77, w: .24 }, { x: .12, y: .74, r: 1 }],
    [{ x: .22, y: .5, w: .2 }, { x: .5, y: .62, w: .16 }, { x: .82, y: .62, r: 1 }, { x: .3, y: .72, r: 1 }, { x: .68, y: .8, w: .22 }],
  ];
  const obs = [];
  const put = o => { obs.push(o); };
  for (const m of maps[Math.floor(rnd() * maps.length)]) {
    const cx = m.x * w, cy = m.y * h;
    if (m.r) { const r = Math.round(30 * m.r); put({ x: cx, y: cy, r }); if (m.x !== .5 || m.y !== .5) put({ x: w - cx, y: h - cy, r }); }
    else {
      const ww = m.w * w, hh = 40; put({ x: cx - ww / 2, y: cy - hh / 2, w: ww, h: hh });
      if (m.x !== .5 || m.y !== .5) put({ x: w - cx - ww / 2, y: h - cy - hh / 2, w: ww, h: hh });
    }
  }
  return { w, h, obs: obs.map(o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v)]))) };
}

export class Snowball {
  constructor(players, { rnd = Math.random, round = ROUND, last = null } = {}) {
    this.rnd = rnd; this.time = round; this.count = 4; this.clock = 0;
    this.score = [0, 0]; this.balls = []; this.picks = []; this.events = []; this.ids = 1; this.pickT = 12;
    this.players = []; this.over = false; this.rosterDirty = true;
    const list = shuffle([...players], rnd);
    this.arena = makeArena(Math.max(list.length, 4), rnd);
    // Try a few shuffles and keep the one that differs most from last round's teams.
    let best = list, bestSame = 1e9;
    if (last) for (let k = 0; k < 12; k++) {
      const c = shuffle([...players], rnd); let same = 0;
      for (let i = 0; i < c.length; i++) for (let j = i + 2; j < c.length; j += 2)
        if (last[c[i].id] !== undefined && last[c[i].id] === last[c[j].id]) same++;
      if (same < bestSame) { best = c; bestSame = same; }
    }
    best.forEach((p, i) => this.add(p, i % 2));
    this.fillBots();
  }
  /** Even teams, and at least 2 against 2. */
  fillBots() {
    const size = t => this.players.filter(p => p.team === t && !p.gone).length;
    // An elf leaves again when its team is the bigger one.
    for (const t of [0, 1]) while (size(t) > Math.max(2, size(1 - t))) { const b = this.players.find(p => p.bot && !p.gone && p.team === t); if (!b) break; b.gone = true; b.frozen = 0; this.rosterDirty = true; }
    const want = Math.max(2, size(0), size(1));
    for (const t of [0, 1]) while (size(t) < want) {
      const used = this.players.filter(p => p.bot).length;
      this.add({ id: 'bot' + this.ids++, name: BOT_NAMES[used % BOT_NAMES.length], hat: 3 + used * 2, bot: true }, t);
    }
  }
  add(p, team) {
    const o = { id: p.id, name: p.name, hat: p.hat, bot: !!p.bot, team, x: 0, y: 0, dir: team ? Math.PI / 2 : -Math.PI / 2, mx: 0, my: 0,
      frozen: 0, thaw: 0, shield: 0, cd: 0, fast: 0, triple: 0, hits: 0, thaws: 0, gone: false, ai: { t: 0, wx: 0, wy: 0, think: 0, stuck: 0 } };
    this.players.push(o); this.spawn(o); this.rosterDirty = true; return o;
  }
  spawn(o) {
    const { w, h } = this.arena; let x, y, n = 0;
    do {
      x = 70 + this.rnd() * (w - 140); y = o.team ? 50 + this.rnd() * h * .09 : h - 50 - this.rnd() * h * .09; n++;
    } while (n < 40 && (blocked(this.arena, x, y, R + 4) || this.players.some(q => q !== o && !q.gone && Math.hypot(q.x - x, q.y - y) < 48)));
    o.x = x; o.y = y;
  }
  get(id) { return this.players.find(p => p.id === id); }
  join(p) {
    const old = this.get(p.id);
    if (old) { if (old.gone) { old.gone = false; this.spawn(old); this.rosterDirty = true; this.fillBots(); } return; }
    // Take over from a helper elf if there is one, otherwise go to the smaller team.
    const bots = this.players.filter(q => q.bot && !q.gone);
    let team;
    if (bots.length) { const s = this.score, b = bots.find(q => s[q.team] <= s[1 - q.team]) || bots[0]; b.gone = true; team = b.team; }
    else { const c = [0, 1].map(t => this.players.filter(q => q.team === t && !q.gone).length); team = c[0] <= c[1] ? 0 : 1; }
    this.add(p, team); this.fillBots();
  }
  leave(id) { const p = this.get(id); if (p && !p.gone) { p.gone = true; p.mx = p.my = 0; p.frozen = 0; this.fillBots(); this.rosterDirty = true; } }
  input(id, m) {
    const p = this.get(id); if (!p || p.gone) return;
    if (m.k === 'mv') {
      let x = +m.x || 0, y = +m.y || 0; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
      p.mx = x; p.my = y;
    } else if (m.k === 'th') this.throwBall(p, typeof m.a === 'number' && isFinite(m.a) ? m.a : null);
  }
  aim(p) {
    let best = null, bd = 1e9;
    for (const q of this.players) {
      if (q.gone || q.team === p.team || q.frozen) continue;
      let d = Math.hypot(q.x - p.x, q.y - p.y); if (d > RANGE + 60) continue;
      if (!clearLine(this.arena, p, q)) d += 1000;
      if (d < bd) { bd = d; best = q; }
    }
    if (!best) return p.dir;
    const t = Math.min(bd, RANGE) / BALL_SPEED * .7, v = SPEED * (best.fast ? 1.45 : 1);
    return Math.atan2(best.y + best.my * v * t - p.y, best.x + best.mx * v * t - p.x);
  }
  throwBall(p, a) {
    if (this.count > 0 || this.over || p.frozen || p.cd > 0) return;
    if (a === null) a = this.aim(p);
    p.dir = a; p.cd = COOLDOWN; p.shield = 0;
    for (const off of p.triple > 0 ? [-.2, 0, .2] : [0])
      this.balls.push({ id: this.ids++, x: p.x + Math.cos(a + off) * 14, y: p.y + Math.sin(a + off) * 14, vx: Math.cos(a + off) * BALL_SPEED, vy: Math.sin(a + off) * BALL_SPEED, d: 0, by: p });
    this.ev('t', p);
  }
  idx(p) { return this.players.indexOf(p); }
  ev(k, p, q) { this.events.push([k, Math.round(p.x), Math.round(p.y), p.id ? this.idx(p) : -1, q ? this.idx(q) : -1]); }

  tick(dt) {
    if (this.over) return;
    this.clock += dt;
    if (this.count > 0) { this.count = Math.max(0, this.count - dt); if (this.count === 0) this.events.push(['go', 0, 0, -1, -1]); return; }
    this.time -= dt;
    if (this.time <= 0) { this.time = 0; this.over = true; return; }
    const live = this.players.filter(p => !p.gone);
    for (const p of live) {
      p.cd = Math.max(0, p.cd - dt); p.shield = Math.max(0, p.shield - dt); p.fast = Math.max(0, p.fast - dt); p.triple = Math.max(0, p.triple - dt);
      if (p.frozen > 0) {
        p.frozen += dt;
        const helper = live.find(q => q !== p && q.team === p.team && !q.frozen && Math.hypot(q.x - p.x, q.y - p.y) < THAW_DIST);
        p.thaw = helper ? p.thaw + dt / THAW_TIME : Math.max(0, p.thaw - dt * .5);
        if (p.thaw >= 1) { helper.thaws++; this.free(p); this.ev('w', p, helper); }
        else if (p.frozen > AUTO_THAW) { this.free(p); this.ev('w', p); }
        continue;
      }
      if (p.bot) this.think(p, live, dt);
      const s = SPEED * (p.fast > 0 ? 1.45 : 1) * dt;
      if (p.mx || p.my) { p.dir = Math.atan2(p.my, p.mx); moveCircle(p, p.mx * s, p.my * s, this.arena); }
    }
    this.moveBalls(dt, live);
    this.pickups(dt, live);
  }
  free(p) { p.frozen = 0; p.thaw = 0; p.shield = SHIELD; }
  moveBalls(dt, live) {
    this.balls = this.balls.filter(b => {
      const steps = 2;
      for (let i = 0; i < steps; i++) {
        b.x += b.vx * dt / steps; b.y += b.vy * dt / steps; b.d += BALL_SPEED * dt / steps;
        if (b.d > RANGE || b.x < 0 || b.y < 0 || b.x > this.arena.w || b.y > this.arena.h || blocked(this.arena, b.x, b.y, 2)) { this.ev('s', b); return false; }
        for (const p of live) {
          if (p.team === b.by.team || p.frozen || p.shield > 0 || p.gone) continue;
          if (Math.hypot(p.x - b.x, p.y - b.y) < R + 8) { this.hit(p, b.by, live); return false; }
        }
      }
      return true;
    });
  }
  hit(p, by, live) {
    p.frozen = .001; p.thaw = 0; p.mx = p.my = p.bot ? 0 : p.mx; p.triple = 0; p.fast = 0;
    by.hits++; this.score[by.team]++; this.ev('h', p, by);
    const mates = live.filter(q => q.team === p.team);
    if (mates.every(q => q.frozen)) { // whole team frozen: bonus, and everyone is back in
      this.score[by.team] += 3; this.ev('a', p, by);
      for (const q of mates) { this.free(q); q.shield = 2.5; this.spawn(q); }
    }
  }
  pickups(dt, live) {
    this.pickT -= dt;
    if (this.pickT <= 0 && this.picks.length < 3) {
      this.pickT = 9; let x, y, n = 0;
      do { x = 60 + this.rnd() * (this.arena.w - 120); y = this.arena.h * (.25 + this.rnd() * .5); } while (blocked(this.arena, x, y, 34) && n++ < 40);
      this.picks.push({ id: this.ids++, k: this.rnd() < .5 ? 0 : 1, x: Math.round(x), y: Math.round(y) });
    }
    this.picks = this.picks.filter(k => {
      const p = live.find(q => !q.frozen && Math.hypot(q.x - k.x, q.y - k.y) < R + 20); if (!p) return true;
      if (k.k === 0) p.fast = 7; else p.triple = 7;
      this.ev(k.k === 0 ? 'c' : 'g', p); return false;
    });
  }
  think(p, live, dt) {
    const a = p.ai; a.think -= dt; a.t -= dt;
    const dist = q => Math.hypot(q.x - p.x, q.y - p.y);
    if (a.think <= 0) {
      a.think = .35 + this.rnd() * .3;
      const cold = live.filter(q => q.team === p.team && q !== p && q.frozen).sort((x, y) => dist(x) - dist(y))[0];
      const foe = live.filter(q => q.team !== p.team && !q.frozen).sort((x, y) => dist(x) - dist(y))[0];
      let tx = p.x, ty = p.y;
      if (cold && dist(cold) < 420) { if (dist(cold) > THAW_DIST * .7) { tx = cold.x; ty = cold.y; } }
      else if (foe) {
        const d = dist(foe);
        if (d > 260) { tx = foe.x; ty = foe.y; }
        else { const s = this.rnd() < .5 ? 1 : -1; tx = p.x - (foe.y - p.y) * s; ty = p.y + (foe.x - p.x) * s; }
      }
      const d = Math.hypot(tx - p.x, ty - p.y);
      if (a.stuck > 0) a.stuck--;
      else if (d > 4) { a.wx = (tx - p.x) / d * .8; a.wy = (ty - p.y) / d * .8; } else a.wx = a.wy = 0;
      if (a.lx !== undefined && (a.wx || a.wy) && Math.hypot(p.x - a.lx, p.y - a.ly) < 12) { // walking into a wall: sidestep
        const s = this.rnd() < .5 ? 1 : -1, o = a.wx; a.wx = -a.wy * s; a.wy = o * s; a.stuck = 2;
      }
      a.lx = p.x; a.ly = p.y;
      if (foe && a.t <= 0 && dist(foe) < RANGE * .85 && clearLine(this.arena, p, foe)) {
        a.t = 1.3 + this.rnd() * 1.4; this.throwBall(p, this.aim(p) + (this.rnd() - .5) * .5);
      }
    }
    p.mx = a.wx; p.my = a.wy;
  }
  /** Sent once at the start, and again when somebody joins or leaves. */
  init() {
    this.rosterDirty = false;
    return { t: 'gi', game: 'snowball', arena: this.arena, roster: this.players.map(p => ({ id: p.id, name: p.name, hat: p.hat, team: p.team, bot: p.bot ? 1 : 0, gone: p.gone ? 1 : 0 })) };
  }
  snap() {
    const r = Math.round;
    return {
      t: 's', c: r(this.clock * 1000), T: Math.ceil(this.time), C: Math.ceil(this.count), sc: this.score,
      p: this.players.map(p => p.gone ? 0 : [r(p.x), r(p.y), r(p.dir * 100) / 100, p.frozen ? 1 + Math.min(99, r(p.thaw * 99)) : 0,
        (p.shield > 0 ? 1 : 0) | (p.fast > 0 ? 2 : 0) | (p.triple > 0 ? 4 : 0) | (!p.frozen && (p.mx || p.my) ? 8 : 0)]),
      b: this.balls.map(b => [b.id, r(b.x), r(b.y), r(b.d / RANGE * 100)]), k: this.picks.map(k => [k.id, k.k, k.x, k.y]), e: this.events.splice(0),
    };
  }
  result() {
    const [a, b] = this.score, win = a === b ? -1 : a > b ? 0 : 1, humans = this.players.filter(p => !p.bot && !p.gone);
    const top = key => { const p = [...humans].sort((x, y) => y[key] - x[key])[0]; return p && p[key] > 0 ? { id: p.id, n: p[key] } : null; };
    return { game: 'snowball', win, score: this.score, winners: win < 0 ? [] : humans.filter(p => p.team === win).map(p => p.id),
      teams: [0, 1].map(t => this.players.filter(p => p.team === t && !p.gone).map(p => ({ id: p.id, name: p.name, hat: p.hat, bot: p.bot ? 1 : 0, hits: p.hits, thaws: p.thaws }))), mvp: top('hits'), helper: top('thaws') };
  }
}
export function shuffle(a, rnd = Math.random) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
