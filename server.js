// Tanker's game server. It serves the game and is the referee when two phones fight:
// phones only send which buttons are down, this runs the rules (public/sim.js) and tells both what happened.
// One process, no database: names, friends and scores are in one file (DATA). Fights are only in memory, so a restart ends them.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), { WebSocketServer } = require('ws'), Sim = require('./public/sim.js');
const PORT = +process.env.PORT || 8080, DATA = process.env.DATA || path.join(__dirname, 'data', 'store.json'), PUB = path.join(__dirname, 'public');
// For tests only: FAST=10 makes every wait 10 times shorter
const FAST = +process.env.FAST || 1, S1 = 1000 / FAST;
const ASK = 30 * S1, LINK = 120 * S1, HOLD = 90 * S1, HOSTBACK = 60 * S1, READY = 2 * S1, COUNT = 2400 / FAST, AWAY = 15 * S1, BANK = 30 * S1, QUIET = 2500, RESUME = 1500 / FAST, SECS = [120, 180, 300];
const ASKS = 3, ASKS_IN = 600 * S1, FRIENDS = 60, PER_IP = +process.env.PER_IP || 400, STEP = 1000 / Sim.HZ;

/* ---------- Names, friends and scores ---------- */
let store = { players: {}, pairs: {} }, dirty = false;
try { const s = JSON.parse(fs.readFileSync(DATA, 'utf8')); if (s && s.players && s.pairs) store = s; } catch (e) { if (e.code !== 'ENOENT') { console.error('Could not read', DATA, e.message); fs.copyFileSync(DATA, DATA + '.broken'); } }
const write = () => { if (!dirty) return; dirty = false; try { fs.mkdirSync(path.dirname(DATA), { recursive: true }); fs.writeFileSync(DATA + '.new', JSON.stringify(store)); fs.renameSync(DATA + '.new', DATA); } catch (e) { dirty = true; console.error('Could not save', e.message); } };
setInterval(write, 3000).unref(); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { write(); process.exit(0); });
const DAY = 864e5, tidy = () => { const old = Date.now() - 180 * DAY; for (const [k, p] of Object.entries(store.players)) if (p.at < old) forget(k); }; setInterval(tidy, DAY).unref();
const key = (a, b) => a < b ? a + b : b + a, pair = (a, b) => store.pairs[key(a, b)];
const pals = new Map(), link = (a, b) => { for (const [x, y] of [[a, b], [b, a]]) { if (!pals.has(x)) pals.set(x, new Set()); pals.get(x).add(y); } }; for (const k of Object.keys(store.pairs)) link(k.slice(0, 16), k.slice(16)); // who has fought whom
const friends = me => [...pals.get(me) || []].map(id => ({ id, p: pair(me, id) })).filter(f => f.p && !f.p.off?.length).filter(f => store.players[f.id]).sort((a, b) => b.p.at - a.p.at).slice(0, FRIENDS);
const score = (me, them) => { const p = pair(me, them); return p ? [p[me] || 0, p[them] || 0] : [0, 0]; };
const forget = me => { delete store.players[me]; for (const x of pals.get(me) || []) { delete store.pairs[key(me, x)]; pals.get(x)?.delete(me); } pals.delete(me); dirty = true; };
const clean = (s, n) => typeof s === 'string' ? s.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, n).trim() : '';

/* ---------- Who is here ---------- */
const here = new Map(), at = new Map(), rooms = new Map(), asked = new Map(); // player -> connection, player -> room, code -> room, pair -> times invited
const tell = (id, m) => { const c = here.get(id); if (c && c.ws.readyState === 1) c.ws.send(JSON.stringify(m)); };
const name = id => store.players[id]?.name || 'Someone', busy = id => { const r = at.get(id); return !!r && r.state !== 'wait'; };
const list = me => ({ k: 'friends', list: friends(me).map(f => ({ id: f.id, name: name(f.id), on: here.has(f.id), busy: busy(f.id), score: score(me, f.id) })) });
const spread = me => { for (const f of friends(me)) if (here.has(f.id)) tell(f.id, list(f.id)); };

/* ---------- Invites ---------- */
const place = a => { // one of ours, or one somebody built
  if (Number.isInteger(a) && Sim.ARENAS[a]) return { name: Sim.ARENAS[a].name, map: Sim.ARENAS[a].map, id: a };
  if (a && typeof a === 'object' && Sim.valid(a.map)) return { name: clean(a.name, 20) || 'My arena', map: a.map.map(String), own: true }; return null;
};
const left = r => Math.max(0, r.until - Date.now());
const face = (r, me) => { const them = me === r.host ? r.guest : r.host; return { code: r.code, them: them ? name(them) : null, id: them || null, link: r.link, secs: r.secs, arena: { name: r.arena.name, map: r.arena.map, own: !!r.arena.own }, ms: left(r), score: them ? score(me, them) : [0, 0], again: !!r.again }; };
const close = (r, why, to = [r.host, r.guest]) => { rooms.delete(r.code); for (const p of [r.host, r.guest]) if (p && at.get(p) === r) at.delete(p); for (const p of to) if (p) tell(p, { k: 'gone', code: r.code, why, them: face(r, p).them, id: face(r, p).id }); for (const p of [r.host, r.guest]) if (p) { tell(p, list(p)); spread(p); } };
const leave = me => { const r = at.get(me); if (r && r.state === 'wait') close(r, r.host === me ? 'cancelled' : 'no', [r.host === me ? r.guest : r.host]); };
const makeRoom = (host, guest, arena, secs, again) => {
  const r = { code: crypto.randomBytes(5).toString('hex'), host, guest, link: !guest, arena, secs, again, state: 'wait', until: Date.now() + (guest ? ASK : LINK) };
  rooms.set(r.code, r); at.set(host, r); tell(host, { k: 'wait', ...face(r, host) }); if (guest) tell(guest, { k: 'ask', ...face(r, guest) }); return r;
};
const invite = (me, m) => {
  const arena = place(m.arena), secs = SECS.includes(m.secs) ? m.secs : 120; if (!arena) return tell(me, { k: 'oops', text: 'That arena can\'t be used. Choose another one.' });
  if (busy(me)) return; const to = typeof m.to === 'string' ? m.to : null; if (m.to && !friends(me).some(f => f.id === to)) return tell(me, { k: 'oops', text: "They're not on your list any more." });
  if (to) {
    const theirs = at.get(to); if (theirs && theirs.state === 'wait' && theirs.host === to && theirs.guest === me) return accept(me, theirs.code); // both asked each other: that's a yes
    if (!here.has(to) || busy(to)) return tell(me, { k: 'gone', why: here.has(to) ? 'busy' : 'away', them: name(to), id: to });
    const k = me + to, now = Date.now(), had = (asked.get(k) || []).filter(t => now - t < ASKS_IN); if (had.length >= ASKS) return tell(me, { k: 'oops', text: `${name(to)} hasn't answered your last ${ASKS} invites. Give them 10 minutes.` }); asked.set(k, [...had, now]);
  }
  leave(me); makeRoom(me, to, arena, secs, !!m.again);
};
const accept = (me, code) => {
  const r = rooms.get(code); if (!r || r.state !== 'wait') { if (r && (r.host === me || r.guest === me)) return resume(me); return tell(me, { k: 'gone', code, why: 'late' }); }
  if (r.host === me) return tell(me, { k: 'wait', ...face(r, me) });
  if ((r.guest && r.guest !== me) || (r.held && r.held !== me && Date.now() < r.heldTo)) return tell(me, { k: 'gone', code, why: 'taken' });
  if (busy(me)) return; const mine = at.get(me); if (mine && mine !== r) leave(me);
  r.guest = me; r.held = null; r.joined = true; at.set(me, r); asked.delete(r.host + me); r.until = Date.now() + HOSTBACK; begin(r);
};
const begin = r => { // starts once both are really here. The host may still be in WhatsApp
  if (!r.joined || r.state !== 'wait') return; const both = [r.host, r.guest].every(p => here.has(p) && !here.get(p).away);
  if (!both) { for (const p of [r.host, r.guest]) tell(p, { k: 'wait', ...face(r, p), joined: true }); return; }
  r.state = 'ready'; r.S = Sim.create({ map: r.arena.map, secs: r.secs, seed: crypto.randomBytes(4).readInt32LE() }); r.side = [r.host, r.guest]; r.q = [[], []]; r.d = [-1, -1]; r.seen = [0, 0]; r.last = [0, 0]; r.bank = [BANK, BANK]; r.off = [0, 0]; r.out = []; r.due = Date.now() + READY + COUNT;
  for (const s of [0, 1]) tell(r.side[s], { k: 'start', ...face(r, r.side[s]), side: s, seed: r.S.seed, ready: READY, in: READY + COUNT });
  for (const p of r.side) spread(p);
};

/* ---------- Fights ---------- */
const finish = (r, over) => { // over: only when it ends for a reason that isn't in the rules, like leaving
  if (r.state === 'done') return; r.state = 'done'; const o = over || r.S.over, [a, b] = r.side;
  link(a, b); const p = store.pairs[key(a, b)] ??= { at: 0 }; delete p.off; p.at = Date.now(); if (o.winner >= 0) p[r.side[o.winner]] = (p[r.side[o.winner]] || 0) + 1; dirty = true;
  for (const s of [0, 1]) tell(r.side[s], { k: 'end', over: over || null, score: score(r.side[s], r.side[1 - s]) });
  rooms.delete(r.code); for (const q of r.side) if (at.get(q) === r) at.delete(q); for (const q of r.side) { tell(q, list(q)); spread(q); }
};
const pause = (r, s, ms = Math.min(AWAY, r.bank[s])) => { if (r.off[s] || !['play', 'pause', 'ready'].includes(r.state)) return; r.off[s] = Date.now(); r.state = 'pause'; r.lastBy = [Date.now() + ms, s]; r.ends ??= []; r.ends[s] = Date.now() + ms; if (r.off[1 - s]) return; for (const i of [0, 1]) tell(r.side[i], { k: 'pause', you: i === s, them: name(r.side[1 - i]), ms }); };
const send = (r, s) => tell(r.side[s], { k: 'state', S: { ...r.S, ev: [] }, side: s, in: Math.max(0, Math.round(r.due - Date.now())), ...face(r, r.side[s]) });
const comeback = (r, s) => { if (r.off[s]) { r.bank[s] = Math.max(2000 / FAST, r.bank[s] - (Date.now() - r.off[s])); r.off[s] = 0; } if (r.off[0] || r.off[1]) { const o = r.off[0] ? 0 : 1; send(r, s); return tell(r.side[s], { k: 'pause', you: false, them: name(r.side[o]), ms: Math.max(0, r.ends[o] - Date.now()) }); } r.state = 'play'; r.q = [[], []]; r.d = [-1, -1]; r.last = [r.S.t, r.S.t]; r.out = []; r.due = Date.now() + RESUME; r.seen = [r.due, r.due]; send(r, 0); send(r, 1); };
const resume = me => { // back after losing the connection: put them where they were
  const r = at.get(me); if (!r) return false; if (r.state === 'wait') { if (r.host === me || r.joined) { if (r.joined) begin(r); else tell(me, { k: 'wait', ...face(r, me) }); } else tell(me, { k: 'ask', ...face(r, me) }); return true; }
  comeback(r, r.side.indexOf(me)); return true;
};
const fight = (r, now) => {
  if (r.state === 'ready') { if (now >= r.due) { r.state = 'play'; r.seen = [now, now]; } return; }
  if (r.state === 'pause') { const late = [0, 1].filter(s => r.off[s] && now > r.ends[s]); if (late.length === 1 && !r.off[1 - late[0]]) finish(r, { winner: 1 - late[0], why: 'left', left: Math.max(0, r.S.end - r.S.t) }); else if (late.length === 2) { rooms.delete(r.code); for (const p of r.side) if (at.get(p) === r) at.delete(p); } return; }
  if (r.state !== 'play') return; if (now - r.due > 1000) r.due = now; // this machine was asleep
  while (now >= r.due && !r.S.over) {
    r.due += STEP; const n = r.S.t + 1, I = [0, 1].map(s => { let f = false; const q = r.q[s]; while (q.length && q[0][0] <= n) { const u = Sim.unpack(q.shift()[1]); r.d[s] = u.d; f ||= u.f; } return { d: r.d[s], f }; });
    Sim.step(r.S, I); r.out.push(Sim.pack(I[0]), Sim.pack(I[1])); if (r.S.t % 2 === 0 || r.S.over) flush(r);
  }
  if (r.S.over) return finish(r); for (const s of [0, 1]) if (now - r.seen[s] > QUIET) pause(r, s);
};
const flush = r => { const n = r.S.t - r.out.length / 2 + 1, h = r.S.t % 60 === 0 || r.S.over ? Sim.hash(r.S) : undefined; for (const s of [0, 1]) tell(r.side[s], { k: 't', n, i: r.out, l: r.last[s] - r.S.t, h }); r.out = []; };
let slow = 0; setInterval(() => { const now = Date.now(); for (const r of [...rooms.values()]) { if (r.state !== 'wait') fight(r, now); else if (now > r.until && !(r.held && now < r.heldTo)) close(r, r.joined ? 'gone' : 'nobody'); } if (Date.now() - now > 25 && ++slow % 50 === 1) console.warn('Falling behind:', rooms.size, 'rooms'); }, 8);

/* ---------- Messages ---------- */
const does = {
  invite, open(me, m) { const r = rooms.get(m.code); if (!r || r.state !== 'wait' || (r.guest && r.guest !== me)) return tell(me, { k: 'gone', code: m.code, why: r && r.host !== me ? 'taken' : 'late' }); if (r.host === me) return tell(me, { k: 'wait', ...face(r, me) }); tell(me, { k: 'ask', ...face(r, me), them: name(r.host), id: r.host, score: score(me, r.host), byLink: r.link }); },
  hold(me, m) { const r = rooms.get(m.code); if (!r || r.state !== 'wait' || r.host === me || (r.held && r.held !== me && Date.now() < r.heldTo)) return; if (!r.held) { r.held = me; r.heldTo = Date.now() + HOLD; r.until = Math.max(r.until, r.heldTo); } tell(r.host, { k: 'held', ms: left(r) }); },
  accept: (me, m) => accept(me, m.code), no(me, m) { const r = rooms.get(m.code); if (r && r.state === 'wait' && r.guest === me) close(r, 'no', [r.host]); else if (r && r.held === me) { r.held = null; } },
  cancel: me => leave(me), quit(me) { const r = at.get(me); if (!r) return; if (r.state === 'wait') return leave(me); if (r.side) finish(r, { winner: 1 - r.side.indexOf(me), why: 'left', left: Math.max(0, r.S.end - r.S.t) }); },
  i(me, m) { const r = at.get(me); if (!r || !r.side || !Number.isInteger(m.n) || !Array.isArray(m.b) || m.b.length > 12) return; const s = r.side.indexOf(me), T = r.S.t; r.seen[s] = Math.max(r.seen[s], Date.now()); if (r.state !== 'play' && r.state !== 'ready') return; m.b.forEach((b, j) => { const n = m.n + j; if (n > r.last[s] && n > T - 90 && n < T + 90 && Number.isInteger(b) && b >= 0 && b < 13) { r.q[s].push([n, b]); r.last[s] = n; } }); },
  away(me, m, c) { c.away = true; const r = at.get(me); if (r && r.side) pause(r, r.side.indexOf(me)); }, back(me, m, c) { c.away = false; resume(me); }, sync(me) { const r = at.get(me); if (r && r.side && r.state === 'play') send(r, r.side.indexOf(me)); },
  name(me, m) { const n = clean(m.name, 16); if (!n) return; store.players[me] = { ...store.players[me], name: n, at: Date.now() }; dirty = true; tell(me, { k: 'you', name: n }); spread(me); },
  unfriend(me, m) { const p = typeof m.id === 'string' && pair(me, m.id); if (p) { p.off = [me]; dirty = true; tell(me, list(me)); tell(m.id, list(m.id)); } },
  forget(me) { does.quit(me); const f = friends(me); forget(me); tell(me, { k: 'forgot' }); for (const x of f) tell(x.id, list(x.id)); },
  ping: (me, m) => tell(me, { k: 'pong', t: m.t }), friends: me => tell(me, list(me)),
};
const ips = new Map(), wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
const hello = (c, m) => {
  if (typeof m.id !== 'string' || !/^[0-9a-f]{32}$/.test(m.id)) return c.ws.close(4000, 'bad id'); const me = c.me = crypto.createHash('sha256').update('tank' + m.id).digest('hex').slice(0, 16), old = here.get(me);
  here.set(me, c); if (old && old !== c) { old.ws.send('{"k":"elsewhere"}'); old.ws.close(4001, 'elsewhere'); } const n = clean(m.name, 16); if (n && store.players[me]?.name !== n) { store.players[me] = { ...store.players[me], name: n }; dirty = true; } if (store.players[me]) { store.players[me].at = Date.now(); dirty = true; }
  tell(me, { k: 'hi', id: me, name: store.players[me]?.name || '' }); tell(me, list(me)); if (!resume(me)) { const r = [...rooms.values()].find(r => r.state === 'wait' && r.guest === me); if (r) tell(me, { k: 'ask', ...face(r, me) }); else tell(me, { k: 'idle' }); } spread(me);
};
wss.on('connection', (ws, req, ip) => {
  const c = { ws, me: null, away: false, n: 0, alive: true }; ws.on('pong', () => { c.alive = true; }); ws.on('error', () => {});
  const wait = setTimeout(() => { if (!c.me) ws.close(4000, 'no hello'); }, 10000);
  ws.on('message', d => {
    if (++c.n > 90) return c.n > 400 ? ws.terminate() : undefined; // a second's worth, see below
    let m; try { m = JSON.parse(d); } catch { return; } if (!m || typeof m !== 'object') return; c.alive = true;
    try { if (m.k === 'hello' && !c.me) hello(c, m); else if (c.me && here.get(c.me) === c && Object.hasOwn(does, m.k)) { if (m.k === 'invite' || m.k === 'accept') { if (!store.players[c.me]?.name) return tell(c.me, { k: 'oops', text: 'Choose a nickname first.' }); does[m.k](c.me, m, c); } else does[m.k](c.me, m, c); } } catch (e) { console.error(e); }
  });
  ws.on('close', () => { clearTimeout(wait); const k = (ips.get(ip) || 1) - 1; if (k > 0) ips.set(ip, k); else ips.delete(ip); if (!c.me || here.get(c.me) !== c) return; here.delete(c.me); const r = at.get(c.me); if (r && r.side && r.state !== 'done') pause(r, r.side.indexOf(c.me)); spread(c.me); });
  ws.c = c;
});
setInterval(() => { for (const ws of wss.clients) ws.c.n = 0; }, 1000).unref();
setInterval(() => { for (const ws of wss.clients) { if (!ws.c.alive) ws.terminate(); else { ws.c.alive = false; ws.ping(); } } const now = Date.now(); for (const [k, v] of asked) if (!v.some(t => now - t < ASKS_IN)) asked.delete(k); }, 12000).unref();

/* ---------- The website ---------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const server = http.createServer((req, res) => {
  let u; try { u = new URL(req.url, 'http://x'); u.p = decodeURIComponent(u.pathname); } catch { res.writeHead(400).end(); return; } if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
  if (u.p === '/health') return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ ok: true, here: here.size, rooms: rooms.size }));
  const f = path.join(PUB, u.p === '/' ? 'index.html' : u.p); if (!f.startsWith(PUB + path.sep) || !TYPES[path.extname(f)]) return res.writeHead(404).end('Not found');
  fs.readFile(f, (e, b) => {
    if (e) return res.writeHead(404).end('Not found'); const html = f.endsWith('index.html');
    if (html) { const r = rooms.get(u.searchParams.get('f') || ''); if (r) b = String(b).replace(/<title>.*?<\/title>/, `<title>${esc(name(r.host))} wants to fight you</title>`).replace(/(<meta name="description" content=")[^"]*/, `$1${esc(r.arena.name)}. Blow up their generator before they get yours. Free, with nothing to install.`); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)], 'Cache-Control': html ? 'no-cache' : 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' }).end(req.method === 'HEAD' ? undefined : b);
  });
});
server.on('upgrade', (req, sock, head) => {
  const ip = (process.env.PROXY ? String(req.headers['x-forwarded-for'] || '').split(',').pop().trim() : '') || req.socket.remoteAddress; let ok = req.url.split('?')[0].endsWith('/ws') && (ips.get(ip) || 0) < PER_IP;
  try { const o = req.headers.origin; if (o && new URL(o).host !== req.headers.host && !(process.env.ORIGINS || '').split(',').includes(o)) ok = false; } catch { ok = false; }
  if (!ok) return sock.end('HTTP/1.1 403 Forbidden\r\n\r\n'); ips.set(ip, (ips.get(ip) || 0) + 1); wss.handleUpgrade(req, sock, head, ws => wss.emit('connection', ws, req, ip));
});
server.listen(PORT, () => console.log('Tanker is on port ' + server.address().port));
