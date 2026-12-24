// Run with: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { Snowball, makeArena, moveCircle, R } from '../js/logic/snowball.js';
import { Workshop } from '../js/logic/workshop.js';
import { Grinch } from '../js/logic/grinch.js';
const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647;
const crew = n => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i, hat: i }));

test('snowball: full rounds with 1 to 16 players stay sane', () => {
  for (let n = 1; n <= 16; n++) {
    const g = new Snowball(crew(n), { rnd: rng(n * 77 + 1) }), sizes = [0, 1].map(t => g.players.filter(p => p.team === t).length);
    assert.equal(sizes[0], sizes[1]); assert.ok(sizes[0] >= 2);
    const r = rng(n + 5); let i = 0;
    while (!g.over && i++ < 5000) {
      for (const p of g.players) if (!p.bot && r() < .05) { const a = r() * 7; g.input(p.id, { k: 'mv', x: Math.cos(a), y: Math.sin(a) }); if (r() < .7) g.input(p.id, { k: 'th', a: null }); }
      g.tick(1 / 30); g.snap();
      for (const p of g.players) assert.ok(p.x >= R && p.x <= g.arena.w - R && p.y >= R && p.y <= g.arena.h - R && Number.isFinite(p.x));
    }
    assert.ok(g.over); assert.ok(g.score[0] + g.score[1] > 3, 'people get hit'); assert.equal(g.time, 0);
  }
});
test('snowball: thawing, auto-thaw, team bonus, no friendly fire', () => {
  const g = new Snowball(crew(4), { rnd: rng(3) }); g.count = 0; const [a, b] = g.players.filter(p => p.team === 0), [c, d] = g.players.filter(p => p.team === 1); g.arena.obs = [];
  const put = (p, x, y) => { p.x = x; p.y = y; }; put(a, 100, 500); put(b, 600, 900); put(c, 250, 500); put(d, 600, 100);
  g.input(a.id, { k: 'th', a: 0 }); for (let i = 0; i < 20; i++) g.tick(1 / 30); assert.ok(c.frozen > 0); assert.equal(g.score[0], 1);
  put(d, 280, 520); for (let i = 0; i < 35; i++) g.tick(1 / 30); assert.equal(c.frozen, 0); assert.equal(d.thaws, 1);
  put(d, 600, 100); c.shield = 0; g.input(a.id, { k: 'th', a: 0 }); for (let i = 0; i < 20; i++) g.tick(1 / 30); assert.ok(c.frozen > 0); for (let i = 0; i < 320; i++) g.tick(1 / 30); assert.equal(c.frozen, 0, 'auto thaw');
  c.shield = 0; const s = g.score[0]; g.hit(c, a, g.players); g.hit(d, a, g.players); assert.equal(g.score[0], s + 5); assert.equal(c.frozen + d.frozen, 0);
  put(a, 100, 500); put(b, 200, 500); b.shield = 0; a.cd = 0; put(c, 700, 900); g.input(a.id, { k: 'th', a: 0 }); for (let i = 0; i < 20; i++) g.tick(1 / 30); assert.equal(b.frozen, 0);
});
test('snowball: join, leave and return keep teams even', () => {
  const g = new Snowball(crew(5), { rnd: rng(9) }); g.join({ id: 'x', name: 'X', hat: 1 }); g.leave('p0'); g.leave('p1'); g.join({ id: 'p0', name: 'P0', hat: 0 });
  const s = [0, 1].map(t => g.players.filter(p => p.team === t && !p.gone).length); assert.equal(s[0], s[1]); assert.ok(!g.get('p0').gone); assert.ok(g.get('p1').gone);
});
test('snowball: every map is fully walkable', () => {
  for (const n of [4, 8, 12, 16]) for (let m = 0; m < 3; m++) {
    const a = makeArena(n, () => (m + .1) / 3), S = 20, seen = new Set(), q = [[Math.round(a.w / 2 / S), Math.round((a.h - 60) / S)]], free = (x, y) => { const p = { x: x * S, y: y * S }; moveCircle(p, 0, 0, a); return Math.hypot(p.x - x * S, p.y - y * S) < 2; };
    while (q.length) { const [x, y] = q.pop(), k = x + ',' + y; if (seen.has(k) || !free(x, y)) continue; seen.add(k); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
    let all = 0; for (let x = 0; x * S < a.w; x++) for (let y = 0; y * S < a.h; y++) if (free(x, y)) all++; assert.ok(seen.size > all * .995, `map ${m} for ${n}`);
  }
});
/** Plays the workshop with people who need `slow` seconds from shout to press, and fail to find some machines. */
function shift(n, slow, forget, seed) {
  const r = rng(seed), g = new Workshop(crew(n), { rnd: r }); let t = 0, key = '', plan = [];
  while (!g.over && t < 1500) {
    g.tick(.05); t += .05; for (const id of g.p.keys()) g.view(id);
    if (g.phase === 'freeze') for (const p of g.on()) if (r() < .2) g.input(p.id, { k: 'tap', n: 1 });
    if (g.phase !== 'play') continue;
    const k = g.level + '.' + g.turn; if (k !== key) { key = k; plan = g.on().filter(p => p.role === 'call' && p.order && !p.bot).map(p => ({ to: p.to, o: p.order, at: t + slow * (.6 + r() * .9), skip: r() < forget })); const to = plan.map(x => x.to); assert.equal(new Set(to).size, to.length, 'nobody gets two jobs'); for (const p of g.on()) assert.ok(p.role === 'call' ? g.p.get(p.to).role === 'fix' : p.role === 'fix'); }
    for (const x of plan) if (t >= x.at && !x.skip) g.input(x.to, { k: 'ctl', id: x.o.cid, v: x.o.v });
    if (n === 1) { const b = g.p.get('bot0'); if (b.role === 'call' && !b.ok) g.input('p0', { k: 'ctl', id: b.order.cid, v: b.order.v }); }
  }
  assert.ok(g.over); return { win: g.win, level: g.level, t };
}
test('workshop: one job each, slow families still win, careless ones lose', () => {
  const rep = [];
  for (const n of [1, 2, 3, 5, 6, 8, 16]) for (const [name, slow, forget] of [['good', 5, .02], ['slow', 9, .04], ['bad', 12, .5]]) {
    let w = 0, T = 0; for (let s = 1; s <= 30; s++) { const x = shift(n, slow, forget, s * 31 + n); w += x.win; T += x.t; } rep.push([n, name, w / 30, Math.round(T / 30)]);
    if (name === 'good') assert.ok(w >= 25, `${n} good ${w}`); if (name === 'bad' && n > 1) assert.ok(w <= 6, `${n} bad ${w}`);
  }
  console.table(rep);
});
test('workshop: everybody shouts during practice, names are unique, leaving never blocks a turn', () => {
  for (const n of [2, 3, 5, 6, 7, 16]) { const g = new Workshop(crew(n), { rnd: rng(4) }), seen = new Set(); for (let i = 0; i < g.practice; i++) { g.nextTurn(); assert.ok(g.isPractice); g.on().filter(p => p.role === 'call').forEach(p => seen.add(p.id)); } assert.equal(seen.size, n); const nm = g.on().flatMap(p => p.controls.map(c => c.n.join())); assert.equal(new Set(nm).size, nm.length); }
  for (let s = 1; s < 40; s++) { const g = new Workshop(crew(5), { rnd: rng(s) }); while (g.phase !== 'play') g.tick(.1); g.leave('p' + s % 5); g.join({ id: 'p9', name: 'N' }); for (const p of g.on()) if (p.order && !p.ok) assert.ok(g.p.get(p.to).on); let i = 0; const turn = g.turn; while (g.turn === turn && i++ < 5000) { g.tick(.05); for (const p of g.on()) if (p.order && !p.ok) g.input(p.to, { k: 'ctl', id: p.order.cid, v: p.order.v }); } assert.ok(i < 200); assert.ok(g.p.get('p9').role); }
  const g = new Workshop(crew(3), { rnd: rng(8) }); g.leave('p0'); g.leave('p1'); for (let i = 0; i < 20000 && !g.over; i++) g.tick(.05); assert.ok(g.over, 'one person left');
});
function play(n, votes, seed = 1) {
  const g = new Grinch(crew(n), { rnd: rng(seed) }); let i = 0; const sus = [];
  while (!g.over && i++ < 20000) {
    g.tick(.1);
    if (g.phase === 'vote' && sus.length < g.night) { sus.push(g.suspects.length); assert.ok(g.suspects.includes(g.grinch)); for (const b of [0, 1]) assert.ok(g.players.some(p => g.side[p.id] === b), 'both sides manned'); }
    for (const p of g.players) { if (p.bot) continue; const v = g.view(p.id); if (v.phase !== 'reveal') assert.ok(!('grinch' in v)); if (v.phase === 'night') assert.equal(v.bad, -1);
      if (g.phase === 'role' || g.phase === 'morning') g.input(p.id, { k: 'ok' });
      if (g.phase === 'vote') g.input(p.id, { k: 'vote', id: votes === 'right' && p.id !== g.grinch ? g.grinch : g.suspects.find(q => q !== g.grinch && q !== p.id) || g.grinch }); }
  }
  assert.ok(g.over); return { ...g.result(), sus };
}
test('grinch: fair number of suspects and all endings work', () => {
  for (let n = 4; n <= 16; n++) for (let s = 1; s < 25; s++) {
    const a = play(n, 'right', s * 7); assert.equal(a.outcome, 'caught'); assert.ok(a.sus[0] >= 3 && a.sus[0] < n);
    const b = play(n, 'wrong', s * 7); if (b.sus.length > 1) assert.equal(b.sus[1], 2);
  }
  let esc = 0; for (let s = 1; s < 60; s++) esc += play(6, 'wrong', s).outcome === 'escaped'; assert.ok(esc > 30);
  for (const n of [1, 2, 3]) for (let s = 1; s < 30; s++) assert.ok(['caught', 'escaped'].includes(play(n, 'x', s * 7).outcome));
  const g = new Grinch(crew(5), { rnd: rng(5) }); g.leave(g.grinch); for (let i = 0; i < 300; i++) g.tick(.1); assert.ok(g.over); assert.equal(g.outcome, 'left');
});
