// The rules of a fight. No screen, no clock, no Math.random: the same start and the same buttons always give the same fight,
// so a server can run this file as the referee when two phones play each other.
(root => {
  const N = 14, C = 32, W = N * C, HZ = 30; // 14 x 14 squares, 32 units each, 30 steps a second
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0]; // up, right, down, left
  const SPEED = 3, SHOT = 12, COOL = 15, LIVES = 3, GEN = 3; // units a step, steps between shots, tanks each, hits a generator takes
  const ALARM = 3 * HZ; // after a hit, a generator can't be hit again for this long: time to run back and defend
  const BACK = 3 * HZ, SAFE = 2 * HZ, DROP = 20 * HZ, EXTRA = 60 * HZ;
  const KINDS = ['fast', 'slow', 'wall', 'shield', 'shot'], LASTS = { fast: 10 * HZ, slow: 8 * HZ, shield: 8 * HZ, wall: 20 * HZ };
  // NEPA: after a quiet start, every stretch has a chance that light goes at some moment in it. Often never, sometimes again and again.
  // It's dark for both sides at the same time. SEE: how far a tank can see in the dark.
  const NEPA = { every: 20 * HZ, chance: .25, min: 3 * HZ, max: 10 * HZ }, SEE = C * 3.4;
  // b brick (two shots), s steel, w water, g bush. During a fight, c is a cracked brick. Only the top half is written: the bottom is the same map turned round, so both sides are equal.
  const TOP = '......b..b....';
  const turn = half => [...half, ...half.map(r => [...r].reverse().join('')).reverse()];
  const ARENAS = [
    { name: 'Third Mainland Bridge', note: 'Narrow. Nowhere to hide.', map: turn([TOP, '.bb...bbbb.bb.', 'www.s....s.www', 'wwww..bb..wwww', 'wwww......wwww', 'wwwws.bb.swwww', 'wwww..b...wwww']) },
    { name: 'Balogun Market', note: 'Tight corners. Bricks everywhere.', map: turn([TOP, '.bb.b.bbbb.bb.', '.b.....b....b.', '...bb.b.bb.b..', 'bb.b..b..b.bb.', '.....bb.......', '.bb.gg..bb.bb.']) },
    { name: 'Makoko', note: 'Mostly water. Shoot across it.', map: turn([TOP, '......bbbb....', 'ww..w.....ww..', 'ww..ww.gg.ww..', '.......gg....b', 'bwwww.wwwww.ww', '......ww......']) },
  ];
  // Side 0 is at the bottom, side 1 at the top
  const BASE = [[5, 13], [7, 0]], START = [[8, 11, 0], [5, 2, 2]];
  const baseAt = (x, y) => BASE.findIndex(([bx, by]) => y === by && (x === bx || x === bx + 1));
  // Squares nobody can build on: the generators, the walls round them and where the tanks start
  const fixed = (x, y) => { const f = (x, y) => (y < 2 && x > 5 && x < 10) || (x === 5 && y === 2); return f(x, y) || f(N - 1 - x, N - 1 - y); };
  const walls = side => side ? [[6, 0], [9, 0], [6, 1], [7, 1], [8, 1], [9, 1]] : [[4, 13], [7, 13], [4, 12], [5, 12], [6, 12], [7, 12]];
  // Can the two tanks get to each other? Bricks can be shot away, steel and water can't.
  const open = map => {
    const seen = new Set(), q = [[START[0][0], START[0][1]]];
    while (q.length) {
      const [x, y] = q.pop(), k = x + y * N;
      if (x < 0 || y < 0 || x >= N || y >= N || seen.has(k) || 'sw'.includes(map[y][x])) continue;
      seen.add(k); if (x === START[1][0] && y === START[1][1]) return true;
      for (let d = 0; d < 4; d++) q.push([x + DX[d], y + DY[d]]);
    }
    return false;
  };
  const valid = map => Array.isArray(map) && map.length === N && map.every(r => typeof r === 'string' && /^[.bswg]{14}$/.test(r))
    && map.every((r, y) => [...r].every((k, x) => k === map[N - 1 - y][N - 1 - x] && (!fixed(x, y) || k === ARENAS[0].map[y][x] || k === '.'))) && open(map);

  const rnd = S => { S.seed = S.seed + 0x6D2B79F5 | 0; let t = Math.imul(S.seed ^ S.seed >>> 15, 1 | S.seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const tank = side => ({ x: START[side][0] * C, y: START[side][1] * C, d: START[side][2], go: false, cool: 0, lives: LIVES, out: 0, safe: SAFE, fast: 0, slow: 0, strong: false });
  const create = ({ map, secs = 120, seed = 1 }) => ({ t: 0, end: secs * HZ, extra: false, seed: seed | 0, map: map.map(r => [...r]), tanks: [tank(0), tank(1)], gens: [GEN, GEN], alarm: [0, 0], wall: [0, 0], shots: [], item: null, nepa: 0, dark: 0, over: null, ev: [] });

  const solid = (S, x, y) => x < 0 || y < 0 || x >= N || y >= N || 'bcsw'.includes(S.map[y][x]) || baseAt(x, y) >= 0;
  const fits = (S, me, x, y) => {
    for (const a of [x, x + C - 1]) for (const b of [y, y + C - 1]) if (solid(S, Math.floor(a / C), Math.floor(b / C))) return false;
    const T = S.tanks[me], o = S.tanks[1 - me]; if (o.out || !o.lives) return true;
    const hit = (x, y) => Math.abs(x - o.x) < C && Math.abs(y - o.y) < C;
    return !hit(x, y) || (hit(T.x, T.y) && (x - o.x) ** 2 + (y - o.y) ** 2 > (T.x - o.x) ** 2 + (T.y - o.y) ** 2);
  };
  const drive = (S, me) => {
    const T = S.tanks[me], nx = T.x + DX[T.d], ny = T.y + DY[T.d];
    if (fits(S, me, nx, ny)) { T.x = nx; T.y = ny; return true; }
    // Clipping a corner: slide sideways into the gap instead of stopping dead
    const k = DX[T.d] ? 'y' : 'x', off = T[k] % C, to = off <= C / 2 ? T[k] - off : T[k] - off + C; if (!off) return false;
    const at = { x: T.x, y: T.y, [k]: to }; if (!fits(S, me, at.x + DX[T.d], at.y + DY[T.d])) return false;
    const s = { x: T.x, y: T.y }; s[k] += Math.sign(to - T[k]); if (!fits(S, me, s.x, s.y)) return false;
    T.x = s.x; T.y = s.y; return true;
  };
  const finish = (S, winner, why) => { if (!S.over) { S.over = { winner, why, left: Math.max(0, S.end - S.t) }; S.ev.push({ k: 'over' }); } };
  const hitTank = (S, me, by) => {
    const T = S.tanks[me]; if (T.safe) { S.ev.push({ k: 'clang', x: T.x + 16, y: T.y + 16 }); return; }
    T.lives--; T.out = BACK; T.go = false; T.fast = 0; T.slow = 0; T.strong = false; S.ev.push({ k: 'dead', me, x: T.x + 16, y: T.y + 16 });
    if (S.extra) finish(S, by, 'next'); else if (!T.lives) finish(S, by, 'tanks');
  };
  const land = (S, b, x, y) => { // what a shot hits on this square: true if it stops
    if (x < 0 || y < 0 || x >= N || y >= N) return true;
    const side = baseAt(x, y);
    if (side >= 0) { if (side !== b.by && S.alarm[side]) S.ev.push({ k: 'clang', x: b.x, y: b.y }); else if (side !== b.by) { S.gens[side]--; S.alarm[side] = ALARM; S.ev.push({ k: 'gen', side, x: b.x, y: b.y }); if (S.gens[side] < 1) finish(S, b.by, 'gen'); else if (S.extra) finish(S, b.by, 'next'); } return true; }
    const k = S.map[y][x]; if (!'bcs'.includes(k)) return false;
    if (k === 'b' && !b.strong) { S.map[y][x] = 'c'; S.ev.push({ k: 'crack', x: b.x, y: b.y }); }
    else if (k !== 's' || b.strong) { S.map[y][x] = '.'; S.ev.push({ k: 'brick', x: x * C + 16, y: y * C + 16, steel: k === 's' }); } else S.ev.push({ k: 'clang', x: b.x, y: b.y });
    return true;
  };
  const steel = (S, side, on) => { // the bricks round a generator turn to steel for a while, and come back whole
    for (const [x, y] of walls(side)) {
      if (S.tanks.some(T => T.lives && !T.out && Math.abs(T.x - x * C) < C && Math.abs(T.y - y * C) < C)) continue; // not on top of a tank
      S.map[y][x] = on ? 's' : 'b';
    }
  };
  const give = (S, me, kind) => {
    const T = S.tanks[me]; S.ev.push({ k: 'get', me, kind });
    if (kind === 'fast') T.fast = LASTS.fast; else if (kind === 'slow') S.tanks[1 - me].slow = LASTS.slow; else if (kind === 'shot') T.strong = true; else if (kind === 'shield') T.safe = Math.max(T.safe, LASTS.shield);
    else { S.wall[me] = LASTS.wall; steel(S, me, true); }
  };
  const drop = S => { // somewhere open in the middle, so it's as near to one side as the other
    const free = []; for (const y of [5, 6, 7, 8]) for (let x = 0; x < N; x++) if ('.g'.includes(S.map[y][x]) && !S.tanks.some(T => Math.abs(T.x - x * C) < C && Math.abs(T.y - y * C) < C)) free.push([x, y]);
    if (!free.length) return; const [x, y] = free[Math.floor(rnd(S) * free.length)], kind = KINDS[Math.floor(rnd(S) * KINDS.length)];
    S.item = { x, y, kind }; S.ev.push({ k: 'drop', x: x * C + 16, y: y * C + 16 });
  };

  // One step. inputs: for each side { d: 0-3 or -1, f: true while the fire button is down }
  const step = (S, inputs) => {
    S.ev = []; if (S.over) return S; S.t++;
    if (S.t % NEPA.every === 0 && rnd(S) < NEPA.chance) S.nepa = S.t + 1 + Math.floor(rnd(S) * (NEPA.every - 1));
    if (S.dark && !--S.dark) S.ev.push({ k: 'light' });
    if (S.nepa && S.t >= S.nepa && !S.dark) { S.nepa = 0; S.dark = NEPA.min + Math.floor(rnd(S) * (NEPA.max - NEPA.min + 1)); S.ev.push({ k: 'dark' }); }
    for (const me of [0, 1]) {
      const T = S.tanks[me], I = inputs[me] || { d: -1 }; if (T.cool) T.cool--; if (T.safe) T.safe--; if (T.fast) T.fast--; if (T.slow) T.slow--;
      if (S.alarm[me]) S.alarm[me]--;
      if (S.wall[me] && !--S.wall[me]) steel(S, me, false);
      if (T.out) { // coming back
        if (T.out > 1) { T.out--; continue; }
        const [x, y, d] = START[me], o = S.tanks[1 - me]; if (!o.out && Math.abs(o.x - x * C) < C && Math.abs(o.y - y * C) < C) continue;
        Object.assign(T, { x: x * C, y: y * C, d, out: 0, safe: SAFE, cool: 0 }); S.ev.push({ k: 'back', me }); continue;
      }
      T.go = I.d >= 0 && I.d < 4;
      if (T.go) { T.d = I.d; const n = SPEED * (T.fast ? 2 : 1); for (let i = 0; i < (T.slow ? (n + S.t % 2) >> 1 : n); i++) drive(S, me); }
      if (I.f && !T.cool && !S.shots.some(b => b.by === me)) { T.cool = COOL; S.shots.push({ x: T.x + 16 + DX[T.d] * 10, y: T.y + 16 + DY[T.d] * 10, d: T.d, by: me, strong: T.strong }); S.ev.push({ k: 'shot', me }); }
      if (S.item && Math.abs(T.x - S.item.x * C) < 22 && Math.abs(T.y - S.item.y * C) < 22) { const k = S.item.kind; S.item = null; give(S, me, k); }
    }
    for (let i = 0; i < SHOT / 4 && !S.over; i++) {
      for (const b of S.shots) {
        if (b.gone) continue; b.x += DX[b.d] * 4; b.y += DY[b.d] * 4;
        const o = 1 - b.by, T = S.tanks[o];
        if (!T.out && b.x > T.x + 1 && b.x < T.x + C - 1 && b.y > T.y + 1 && b.y < T.y + C - 1) { b.gone = true; hitTank(S, o, b.by); continue; }
        // The shot is as wide as half a tank: between two squares, it hits both
        const px = DX[b.d] ? 0 : 7, py = DY[b.d] ? 0 : 7, cells = new Set([-1, 1].map(s => Math.floor((b.x + px * s) / C) + ',' + Math.floor((b.y + py * s) / C)));
        let stop = false; for (const c of cells) { const [x, y] = c.split(',').map(Number); if (land(S, b, x, y)) stop = true; if (S.over) break; }
        if (stop) b.gone = true;
      }
      const [p, q] = S.shots; if (p && q && !p.gone && !q.gone && p.by !== q.by && Math.abs(p.x - q.x) < 9 && Math.abs(p.y - q.y) < 9) { p.gone = q.gone = true; S.ev.push({ k: 'clang', x: p.x, y: p.y }); }
    }
    S.shots = S.shots.filter(b => !b.gone);
    if (S.over) return S;
    if (!S.item && S.t % DROP === 0) drop(S);
    if (!S.extra && S.t >= S.end) {
      const [a, b] = S.tanks; if (a.lives !== b.lives) finish(S, a.lives > b.lives ? 0 : 1, 'time'); else { S.extra = true; S.ev.push({ k: 'extra' }); }
    } else if (S.extra && S.t >= S.end + EXTRA) finish(S, -1, 'draw');
    return S;
  };
  const copy = S => ({ ...S, map: S.map.map(r => r.slice()), tanks: S.tanks.map(T => ({ ...T })), gens: [...S.gens], alarm: [...S.alarm], wall: [...S.wall], shots: S.shots.map(b => ({ ...b })), item: S.item && { ...S.item }, over: S.over && { ...S.over }, ev: [] });
  // The same fight seen from the other end: side 1 becomes side 0, at the bottom
  const flip = S => ({ ...S, map: [...S.map].reverse().map(r => [...r].reverse()), tanks: [1, 0].map(i => ({ ...S.tanks[i], x: W - C - S.tanks[i].x, y: W - C - S.tanks[i].y, d: (S.tanks[i].d + 2) % 4 })),
    gens: [S.gens[1], S.gens[0]], alarm: [S.alarm[1], S.alarm[0]], wall: [S.wall[1], S.wall[0]], shots: S.shots.map(b => ({ ...b, x: W - b.x, y: W - b.y, d: (b.d + 2) % 4, by: 1 - b.by })),
    item: S.item && { ...S.item, x: N - 1 - S.item.x, y: N - 1 - S.item.y }, over: S.over && { ...S.over, winner: S.over.winner < 0 ? -1 : 1 - S.over.winner },
    ev: S.ev.map(e => { const o = { ...e }; if ('x' in e) { o.x = W - e.x; o.y = W - e.y; } if ('me' in e) o.me = 1 - e.me; if ('side' in e) o.side = 1 - e.side; return o; }) });
  // A short number for the whole fight, to check that a phone and the server agree
  const hash = S => { let h = 2166136261; for (const c of JSON.stringify([S.t, S.seed, S.extra, S.nepa, S.dark, S.gens, S.alarm, S.wall, S.item, S.tanks.map(T => [T.x, T.y, T.d, T.cool, T.lives, T.out, T.safe, T.fast, T.slow, T.strong]), S.shots.map(b => [b.x, b.y, b.d, b.by]), S.map.map(r => r.join('')), S.over])) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  // Buttons as one small number: 0-4 for the way, 8 more for fire
  const pack = i => (i.d >= 0 && i.d < 4 ? i.d + 1 : 0) + (i.f ? 8 : 0), unpack = b => ({ d: (b & 7) - 1, f: (b & 8) > 0 });
  const api = { copy, flip, hash, pack, unpack, N, C, W, HZ, DX, DY, LIVES, GEN, ALARM, KINDS, LASTS, NEPA, SEE, walls, ARENAS, BASE, START, baseAt, fixed, open, valid, create, step, solid };
  if (typeof module !== 'undefined') module.exports = api; else root.Sim = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
