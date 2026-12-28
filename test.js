// node test.js: checks the rules, the arenas and the computer tank
const Sim = require('./public/sim.js'), bot = require('./public/bot.js'), assert = require('assert');
for (const a of Sim.ARENAS) {
  assert(a.map.length === 14 && a.map.every(r => r.length === 14), a.name); assert(Sim.valid(a.map), a.name + ' is fair and open');
  for (const [x, y] of Sim.START) assert(a.map[y][x] === '.', a.name + ' start');
}
const bad = Sim.ARENAS[0].map.map((r, y) => y === 6 || y === 7 ? 'wwwwwwwwwwwwww' : r); assert(!Sim.valid(bad), 'a blocked arena is refused'); assert(!Sim.valid(['x']) && !Sim.valid(null));
const E = Array(14).fill('.'.repeat(14)), at = (S, i, x, y, d) => Object.assign(S.tanks[i], { x: x * 32, y: y * 32, d, safe: 0 });
const run = (S, n, a, b) => { const ev = []; for (let i = 0; i < n; i++) { Sim.step(S, [a, b]); ev.push(...S.ev); } return ev; };
{ // driving, walls, corners
  const S = Sim.create({ map: E }); at(S, 0, 3, 8, 0); run(S, 10, { d: 0 }); assert.equal(S.tanks[0].y, 8 * 32 - 30);
  const T = Sim.create({ map: E.map((r, y) => y === 5 ? 'b.bbbbbbbbbbbb' : r) }); at(T, 0, 1, 8, 0); T.tanks[0].x += 12; run(T, 90, { d: 0 }); assert(T.tanks[0].y < 5 * 32, 'slides into the gap'); run(T, 200, { d: 3 }); assert.equal(T.tanks[0].x, 0);
}
{ // shots: bricks, steel, water, tanks, shields, shot against shot
  const S = Sim.create({ map: E.map((r, y) => y === 5 ? 'bs.'.padEnd(14, '.') : y === 6 ? 'ww'.padEnd(14, '.') : r) }); at(S, 0, 0, 8, 0); at(S, 1, 13, 5, 0); run(S, 9, { d: -1, f: true }); assert.equal(S.map[5][0], 'c'); run(S, 30, { d: -1, f: true }); assert.equal(S.map[5][0], '.'); assert.equal(S.map[6][0], 'w');
  at(S, 0, 1, 8, 0); run(S, 40, { d: -1, f: true }); assert.equal(S.map[5][1], 's'); S.tanks[0].strong = true; run(S, 40, { d: -1, f: true }); assert.equal(S.map[5][1], '.');
  const D = Sim.create({ map: E }); at(D, 0, 3, 9, 0); at(D, 1, 3, 4, 0); let ev = run(D, 20, { d: -1, f: true }); assert(ev.some(e => e.k === 'dead' && e.me === 1)); assert.equal(D.tanks[1].lives, 2);
  run(D, 90); assert(!D.tanks[1].out && D.tanks[1].safe > 0, 'comes back, safe for a moment'); at(D, 0, 5, 9, 0); run(D, 14, { d: -1, f: true }); assert.equal(D.tanks[1].lives, 2, 'safe');
  const X = Sim.create({ map: E }); at(X, 0, 3, 10, 0); at(X, 1, 3, 3, 2); ev = run(X, 12, { d: -1, f: true }, { d: -1, f: true }); assert(ev.some(e => e.k === 'clang') && X.tanks.every(t => t.lives === 3), 'shots cancel');
}
{ // endings
  const G = Sim.create({ map: E }); at(G, 0, 7, 5, 0); at(G, 1, 0, 0, 0); run(G, 60, { d: -1, f: true }); assert.equal(G.gens[1], 2, 'the alarm holds'); run(G, 400, { d: -1, f: true }); assert.deepEqual([G.over.winner, G.over.why], [0, 'gen']);
  const O = Sim.create({ map: E }); at(O, 0, 5, 9, 2); run(O, 120, { d: -1, f: true }); assert(!O.over && O.gens[0] === 3, "you can't blow up your own");
  const T = Sim.create({ map: E, secs: 2 }); T.tanks[1].lives = 2; run(T, 70); assert.deepEqual([T.over.winner, T.over.why], [0, 'time']);
  const D = Sim.create({ map: E, secs: 2 }); run(D, 70); assert(D.extra && !D.over); at(D, 1, 3, 9, 0); at(D, 0, 3, 4, 0); D.tanks[1].d = 0; run(D, 30, { d: -1 }, { d: -1, f: true }); assert.deepEqual([D.over.winner, D.over.why], [1, 'next']);
  const Q = Sim.create({ map: E, secs: 2 }); run(Q, 2000); assert.equal(Q.over.why, 'draw');
}
{ // power-ups
  const S = Sim.create({ map: Sim.ARENAS[1].map }); S.item = { x: 8, y: 11, kind: 'wall' }; run(S, 1); assert.equal(S.map[12][5], 's'); run(S, 600); assert.equal(S.map[12][5], 'b');
  const F = Sim.create({ map: E }); F.item = { x: 8, y: 11, kind: 'fast' }; run(F, 1); const y = F.tanks[0].y; run(F, 10, { d: 0 }); assert.equal(y - F.tanks[0].y, 60);
}
{ // full tank, go-slow and burglary proof
  const S = Sim.create({ map: E }); at(S, 1, 2, 12, 0); S.item = { x: 8, y: 11, kind: 'slow' }; run(S, 1); assert(S.tanks[1].slow > 238); let y = S.tanks[1].y; run(S, 20, { d: -1 }, { d: 0 }); assert.equal(y - S.tanks[1].y, 30, 'half speed');
  S.tanks[1].fast = 99; y = S.tanks[1].y; run(S, 20, { d: -1 }, { d: 0 }); assert.equal(y - S.tanks[1].y, 60, 'full tank in a go-slow is normal speed'); run(S, 240); assert.equal(S.tanks[1].slow, 0);
}
{ // NEPA: how often, how long, never at the start, and the same for both
  const n = [0, 0, 0, 0]; let min = 1e9, max = 0;
  for (let seed = 1; seed <= 4000; seed++) { const S = Sim.create({ map: E, seed: seed * 7919 }); let k = 0; S.end = 1e9; for (let t = 0; t < 3600; t++) { S.item = null; Sim.step(S, [null, null]); if (S.ev.some(e => e.k === 'dark')) { k++; assert(S.t > 600); min = Math.min(min, S.dark); max = Math.max(max, S.dark); } } n[Math.min(k, 3)]++; }
  console.log('NEPA in a 2-minute fight: never, once, twice, more', n.map(v => Math.round(v / 40) + '%').join(' '), 'lasting', min / 30, 'to', max / 30, 's'); assert(n[0] > 800 && n[0] < 1150 && min >= 90 && max <= 300);
}
// Whole fights: the same buttons give the same fight, every fight ends, and neither side is luckier
const fight = (map, a, b, seed) => { const S = Sim.create({ map, seed }), m = [{ seed: seed * 7 + 1 }, { seed: seed * 13 + 5 }], log = []; while (!S.over) { const i = [bot(S, 0, a, m[0]), bot(S, 1, b, m[1])]; log.push(i); Sim.step(S, i); for (const T of S.tanks) assert(T.x >= 0 && T.y >= 0 && T.x <= 416 && T.y <= 416); } return { S, log }; };
{ const { S, log } = fight(Sim.ARENAS[0].map, 'tough', 'boss', 5), R = Sim.create({ map: Sim.ARENAS[0].map, seed: 5 }); for (const i of log) Sim.step(R, i); assert.deepEqual(R, S); }
const G = +process.argv[2] || 40;
for (const [a, b] of [['tough', 'tough'], ['boss', 'boss'], ['boss', 'tough'], ['tough', 'easy']]) for (const A of Sim.ARENAS) {
  let win = [0, 0, 0], secs = 0, why = {}; for (let s = 1; s <= G; s++) { const flip = s % 2 && a !== b, { S } = fight(A.map, flip ? b : a, flip ? a : b, s); let w = S.over.winner; if (w >= 0 && flip) w = 1 - w; win[w < 0 ? 2 : w]++; secs += S.t / 30; why[S.over.why] = (why[S.over.why] || 0) + 1; }
  console.log(`${a} v ${b}`.padEnd(14), A.name.padEnd(22), 'won', win.join('/'), 'avg', Math.round(secs / G) + 's', JSON.stringify(why));
}
console.log('ok');
