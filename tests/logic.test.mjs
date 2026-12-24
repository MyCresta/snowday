// Run with: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { Snowball, makeArena, moveCircle, R } from '../js/logic/snowball.js';
import { Workshop, LEVELS } from '../js/logic/workshop.js';
import { Grinch, makeSides, NIGHTS } from '../js/logic/grinch.js';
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
/** Plays the workshop with people who need `slow` seconds, give or take, and forget some orders. */
function shift(n, slow, forget, seed) {
  const r = rng(seed), g = new Workshop(crew(n), { rnd: r }), todo = new Map(); let t = 0;
  while (!g.over && t < 1500) {
    g.tick(.05); t += .05; for (const id of g.p.keys()) g.view(id);
    if (g.phase === 'freeze') for (const p of g.live()) if (r() < .2) g.input(p.id, { k: 'tap', n: 1 });
    for (const p of g.live()) { const o = p.order; if (!o || todo.get(p.id)?.cid === o.cid) continue; todo.set(p.id, { cid: o.cid, at: t + slow * (.6 + r() * .9), to: o.to, v: o.v, skip: r() < forget }); }
    for (const [id, o] of todo) if (t >= o.at) { todo.delete(id); if (!o.skip) g.input(o.to, { k: 'ctl', id: o.cid, v: o.v }); }
  }
  return { win: g.win, level: g.level, t, over: g.over };
}
test('workshop: finishes, good teams win and sleepy teams lose', () => {
  const rep = [];
  for (const n of [1, 2, 3, 5, 6, 8, 12, 16]) for (const [name, slow, forget] of [['good', 4.5, .08], ['ok', 6, .2], ['bad', 9, .5]]) {
    let w = 0, L = 0, T = 0; for (let s = 1; s <= 20; s++) { const x = shift(n, slow, forget, s * 31 + n); assert.ok(x.over, [n, name, s, x.level].join()); w += x.win; L += x.level; T += x.t; } rep.push([n, name, w / 20, L / 20, Math.round(T / 20)]);
    if (name === 'good') assert.ok(w >= 16, `${n} good ${w}`); if (name === 'bad') assert.ok(w <= 4, `${n} bad ${w}`);
  }
  console.table(rep);
});
test('workshop: names are unique, leaving never blocks an order', () => {
  for (const n of [1, 6, 16]) { const g = new Workshop(crew(n), { rnd: rng(4) }); g.level = LEVELS - 1; g.nextLevel(); const names = g.live().flatMap(p => p.controls.map(c => c.n.join())); assert.equal(new Set(names).size, names.length); }
  const g = new Workshop(crew(4), { rnd: rng(2) }); for (let i = 0; i < 200; i++) g.tick(.05); g.leave('p1'); for (const p of g.live()) if (p.order) assert.notEqual(p.order.to, 'p1'); g.join({ id: 'p9', name: 'n' }); assert.ok(g.view('p9').wait);
});
test('grinch: both sides manned, and always at least two suspects', () => {
  for (let n = 4; n <= 16; n++) for (let s = 1; s < 40; s++) {
    const ids = crew(n).map(p => p.id), N = makeSides(ids, rng(s * 13)); assert.equal(N.length, NIGHTS);
    for (const g of N) for (const b of [0, 1]) assert.ok(ids.filter(i => g[i] === b).length >= 2);
    for (const i of ids) assert.ok(ids.filter(j => N.every(g => g[j] === g[i])).length >= 2);
  }
});
function play(n, { ruin = 2, votes = 'grinch', humans = true } = {}, seed = 1) {
  const g = new Grinch(crew(n), { rnd: rng(seed) }); let i = 0;
  while (!g.over && i++ < 20000) {
    g.tick(.1); for (const p of g.players) { if (p.bot) continue; const v = g.view(p.id); if (v.phase !== 'reveal') assert.ok(!('grinch' in v)); if (v.clue) assert.notEqual(v.clue.about, g.grinch);
      if (g.phase === 'night' && g.night <= ruin && p.id === g.grinch) g.input(p.id, { k: 'act' });
      if (g.phase === 'role' || g.phase === 'morning') g.input(p.id, { k: 'ok' });
      if (g.phase === 'vote') g.input(p.id, { k: 'vote', id: votes === 'grinch' ? (p.id === g.grinch ? g.players.find(q => q !== p).id : g.grinch) : g.players.find(q => q.id !== g.grinch && q !== p).id }); }
  }
  assert.ok(g.over); return g.result();
}
test('grinch: all endings work', () => {
  for (const n of [4, 5, 6, 8, 16]) { assert.equal(play(n).outcome, 'caught'); assert.equal(play(n, { votes: 'x' }).outcome, 'escaped'); assert.equal(play(n, { ruin: 1 }).outcome, 'saved'); }
  for (let s = 1; s < 30; s++) assert.ok(['caught', 'escaped', 'saved'].includes(play(1, {}, s * 7).outcome));
  const g = new Grinch(crew(5), { rnd: rng(5) }); g.leave(g.grinch); for (let i = 0; i < 300; i++) g.tick(.1); assert.ok(g.over); assert.equal(g.outcome, 'left');
});
