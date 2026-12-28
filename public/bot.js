// The computer tank. It presses the same buttons as a person: bot(S, me, level, mem) returns { d, f }.
(root => {
  const Sim = typeof module !== 'undefined' ? require('./sim.js') : root.Sim, { N, C, DX, DY } = Sim;
  const LEVELS = { // react: steps before it answers what it sees. miss: how often it lets a chance go. dodge: how often it sees a shot coming. rate: steps between shots. guard: how near you can get before it comes home.
    easy: { react: 20, miss: .7, dodge: 0, every: 26, rate: 58, guard: 0, lazy: .5 },
    tough: { react: 9, miss: .3, dodge: .5, every: 12, rate: 18, guard: 6, lazy: .06 },
    boss: { react: 4, miss: .05, dodge: .9, every: 6, rate: 0, guard: 7, lazy: 0 },
  };
  const rnd = m => { m.seed = Math.imul(m.seed ^ m.seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((m.seed ^ m.seed >>> 13) >>> 0) / 4294967296; };
  const cell = v => Math.round(v / C);
  // Cheapest way to a goal. Bricks cost more, because they have to be shot first.
  const route = (S, me, goal, m) => {
    const T = S.tanks[me], from = cell(T.x) + cell(T.y) * N, cost = Array(N * N).fill(Infinity), prev = Array(N * N).fill(-1), left = new Set([from]); cost[from] = 0; const jit = m.jit ??= Array.from({ length: 7 }, () => rnd(m));
    while (left.size) {
      let at = -1; for (const k of left) if (at < 0 || cost[k] < cost[at]) at = k; left.delete(at);
      const x = at % N, y = (at - x) / N; if (goal(x, y)) { const path = []; for (let k = at; k !== from; k = prev[k]) path.unshift(k); return path; }
      if (Sim.baseAt(x, y) >= 0) continue;
      for (let d = 0; d < 4; d++) {
        const u = x + DX[d], v = y + DY[d], k = u + v * N; if (u < 0 || v < 0 || u >= N || v >= N) continue;
        const q = S.map[v][u], side = Sim.baseAt(u, v); if (q === 'w' || (q === 's' && !T.strong) || side === me) continue;
        const c = cost[at] + (q === 'b' ? 11 : q === 'c' || q === 's' ? 6 : 1) + jit[k % 7] ; if (c < cost[k]) { cost[k] = c; prev[k] = at; left.add(k); }
      }
    }
    return null;
  };
  const sees = (S, me, tx, ty) => { // the way to face to hit that point from here, or -1
    const T = S.tanks[me], x = T.x + 16, y = T.y + 16; let d = -1;
    if (Math.abs(tx - x) < 13) d = ty < y ? 0 : 2; else if (Math.abs(ty - y) < 13) d = tx > x ? 1 : 3; if (d < 0) return -1;
    const n = Math.max(Math.abs(tx - x), Math.abs(ty - y)); for (let i = 16; i < n; i += 8) { const k = S.map[Math.floor((y + DY[d] * i) / C)]?.[Math.floor((x + DX[d] * i) / C)]; if ('bcs'.includes(k)) return -1; }
    return d;
  };
  const bot = (S, me, level, m) => { // no faster than its level allows
    const o = think(S, me, level, m); if (o.f && m.shot > S.t - LEVELS[level].rate) o.f = false; else if (o.f && !S.tanks[me].cool) m.shot = S.t; return o;
  };
  const think = (S, me, level, m) => {
    const L = LEVELS[level], T = S.tanks[me], E = S.tanks[1 - me], out = { d: -1, f: false }; m.seed ??= 7 + me * 99; m.see ??= 0; m.think ??= 0; m.shot ??= -99;
    if (T.out) { m.path = null; m.see = 0; return out; }
    // A shot is coming: shoot it down, or step aside
    if (m.dodge > 0) { m.dodge--; out.d = m.way; return out; }
    for (const b of S.shots) if (b.by !== me && b !== m.saw) {
      const ahead = (T.x + 16 - b.x) * DX[b.d] + (T.y + 16 - b.y) * DY[b.d], side = Math.abs((T.x + 16 - b.x) * DY[b.d]) + Math.abs((T.y + 16 - b.y) * DX[b.d]);
      if (ahead > 0 && ahead < C * 6 && side < 16) {
        m.saw = b; if (T.safe > 20 || rnd(m) > L.dodge) break;
        if (T.d === (b.d + 2) % 4 && !T.cool) { out.f = true; return out; }
        const ways = [(b.d + 1) % 4, (b.d + 3) % 4].filter(d => !Sim.solid(S, Math.floor((T.x + 16 + DX[d] * C) / C), Math.floor((T.y + 16 + DY[d] * C) / C)));
        if (ways.length) { m.way = ways[Math.floor(rnd(m) * ways.length)]; m.dodge = 7; m.path = null; out.d = m.way; return out; }
      }
    }
    // The other tank is in its sights
    // In the dark it sees no more than you do: what's near its tank, or beside a generator
    const far = Math.hypot(E.x - T.x, E.y - T.y), lit = Sim.BASE.some(([x, y]) => Math.hypot(E.x - (x + .5) * C, E.y - y * C) < C * 1.8);
    const hid = (S.dark && far > Sim.SEE && !lit) || S.map[cell(E.y)]?.[cell(E.x)] === 'g' && far > C * 2.5, d = E.out || hid || E.safe > 30 ? -1 : sees(S, me, E.x + 16, E.y + 16);
    if (d >= 0) {
      if (!m.see) m.skip = rnd(m) < L.miss; m.see++;
      if (!m.skip && m.see > L.react) { if (T.d !== d) { out.d = d; return out; } out.f = true; if (m.see % 9 < 5) out.d = d; return out; }
    } else m.see = 0;
    // Their generator is in its sights
    const [gx, gy] = Sim.BASE[1 - me], g = sees(S, me, (gx + 1) * C + (T.x + 16 < (gx + 1) * C ? -16 : 16), gy * C + 16);
    if (g >= 0) { if (T.d !== g) out.d = g; else out.f = true; return out; }
    // Otherwise go somewhere: an item that's near, back to guard, or their generator
    if (m.lazy > 0) { m.lazy--; return out; }
    const cx = cell(T.x), cy = cell(T.y), next = m.path?.[0];
    if (next !== undefined && Math.abs(next % N * C - T.x) < 5 && Math.abs(Math.floor(next / N) * C - T.y) < 5) { m.path.shift(); if (rnd(m) < L.lazy) m.lazy = 20; }
    if (--m.think <= 0 || !m.path?.length) {
      m.think = L.every; const I = S.item, [bx, by] = Sim.BASE[me], near = Math.hypot(E.x / C - bx, E.y / C - by) < L.guard;
      const [ox, oy] = Sim.BASE[1 - me], ahead = Math.hypot(T.x / C - ox, T.y / C - oy) + S.gens[1 - me] * 2 < Math.hypot(E.x / C - bx, E.y / C - by) + S.gens[me] * 2 - 1; // winning the race: keep going
      const goal = I && Math.abs(I.x - cx) + Math.abs(I.y - cy) < (level === 'easy' ? 4 : 9) ? (x, y) => x === I.x && y === I.y
        : near && !E.out && !ahead ? (x, y) => x === cell(E.x) && y === cell(E.y) : (x, y) => Sim.baseAt(x, y) === 1 - me;
      m.path = route(S, me, goal, m) || route(S, me, (x, y) => Sim.baseAt(x, y) === 1 - me, m);
    }
    const to = m.path?.[0]; if (to === undefined) return out;
    const tx = to % N, ty = (to - tx) / N, dx = tx * C - T.x, dy = ty * C - T.y;
    const way = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0), k = S.map[ty][tx];
    if ('bcs'.includes(k) || Sim.baseAt(tx, ty) >= 0) { if (T.d !== way) out.d = way; else { out.f = true; if (S.t % 6 === 0) out.d = way; } } else { out.d = way; }
    return out;
  };
  bot.LEVELS = LEVELS;
  if (typeof module !== 'undefined') module.exports = bot; else root.Bot = bot;
})(typeof globalThis !== 'undefined' ? globalThis : this);
