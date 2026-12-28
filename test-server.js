// Two pretend phones against the real server. Run: node test-server.js
const { spawn } = require('child_process'), WebSocket = require('ws'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), Sim = require('./public/sim.js');
const PORT = 18080 + Math.floor(Math.random() * 500), DATA = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tank-')), 's.json'), sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0; const is = (c, t) => { if (!c) { console.error('FAILED: ' + t); process.exitCode = 1; } else ok++; };
let srv; const boot = async () => { srv = spawn('node', ['server.js'], { cwd: __dirname, env: { ...process.env, PORT, DATA, FAST: 10, PER_IP: 60 }, stdio: ['ignore', 'pipe', 'inherit'] }); await new Promise(r => srv.stdout.once('data', r)); };
class Phone {
  constructor(name, id = crypto.randomBytes(16).toString('hex')) { this.name = name; this.id = id; this.got = []; }
  async open() { this.ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`); this.ws.on('message', d => this.hear(JSON.parse(d))); this.ws.on('error', () => {}); this.ws.on('close', () => { this.closed = true; }); this.closed = false; await new Promise(r => this.ws.once('open', r)); this.send({ k: 'hello', id: this.id, name: this.name }); this.me = (await this.wait('hi')).id; return this; }
  send(m) { this.ws.send(JSON.stringify(m)); }
  hear(m) { if (m.k === 'start') { this.C = Sim.create({ map: m.arena.map, secs: m.secs, seed: m.seed }); this.side = m.side; this.bad = 0; this.checked = 0; } if (m.k === 'state') this.C = m.S; if (m.k === 't') { for (let j = 0; j < m.i.length; j += 2) if (m.n + j / 2 === this.C.t + 1) Sim.step(this.C, [Sim.unpack(m.i[j]), Sim.unpack(m.i[j + 1])]); if (m.h !== undefined) { this.checked++; if (Sim.hash(this.C) !== m.h) this.bad++; } return; } this.got.push(m); this.poke?.(); }
  async wait(k, ms = 4000) { const end = Date.now() + ms; for (;;) { const i = this.got.findIndex(m => m.k === k); if (i >= 0) return this.got.splice(i, 1)[0]; if (Date.now() > end) throw new Error(`${this.name} never got "${k}", has: ${this.got.map(m => m.k)}`); await Promise.race([new Promise(r => { this.poke = r; }), sleep(50)]); } }
  has(k) { return this.got.some(m => m.k === k); } drop(k) { this.got = this.got.filter(m => m.k !== k); }
}
const meet = async (a, b, x = {}) => { a.got = []; b.got = []; a.send({ k: 'invite', arena: 0, secs: 120, ...x }); const w = await a.wait('wait'); b.send({ k: 'open', code: w.code }); await b.wait('ask'); b.send({ k: 'accept', code: w.code }); await a.wait('start'); await b.wait('start'); return w.code; };
(async () => {
  await boot(); let a = await new Phone('Ada').open(), b = await new Phone('Tunde').open(), c = await new Phone('Chi').open();
  // a link, a fight, and leaving
  const code = await meet(a, b); is(a.side === 0 && b.side === 1, 'sides'); c.send({ k: 'open', code }); is((await c.wait('gone')).why !== undefined, 'a third person cannot join'); c.send({ k: 'accept', code }); await c.wait('gone');
  await sleep(600); for (let i = 0; i < 40; i++) { a.send({ k: 'i', n: a.C.t + 3, b: [i % 13] }); b.send({ k: 'i', n: b.C.t + 3, b: [(i * 5) % 13] }); await sleep(60); }
  is(a.checked > 0 && !a.bad && !b.bad, `both phones agree with the server (${a.checked} checks, ${a.bad}+${b.bad} wrong)`); is(a.C.tanks[0].x !== 160 || a.C.shots.length || a.C.t > 60, 'the fight moves');
  b.send({ k: 'quit' }); const e = await a.wait('end'); is(e.over.winner === 0 && e.score[0] === 1 && e.score[1] === 0, 'leaving loses'); is((await b.wait('end')).score[1] === 1, 'score seen from the other side');
  // now friends: a direct invite, no, cancel, no answer, both asking, asking too often
  await sleep(50); const fr = a.got.filter(m => m.k === 'friends').pop(); is(fr.list.length === 1 && fr.list[0].name === 'Tunde' && fr.list[0].on, 'friends after a fight');
  a.got = []; b.got = []; a.send({ k: 'invite', to: b.me, arena: 1, secs: 180 }); let q = await b.wait('ask'); b.send({ k: 'no', code: q.code }); is((await a.wait('gone')).why === 'no', 'not now');
  a.send({ k: 'invite', to: b.me, arena: 1 }); await b.wait('ask'); a.send({ k: 'cancel' }); is((await b.wait('gone')).why === 'cancelled', 'cancelled');
  a.send({ k: 'invite', to: b.me, arena: 1 }); await b.wait('ask'); is((await a.wait('gone', 4500)).why === 'nobody', 'no answer'); a.send({ k: 'invite', to: b.me, arena: 1 }); is(!!(await a.wait('oops')).text, 'no pestering');
  c.send({ k: 'invite', to: a.me, arena: 0 }); is(!!(await c.wait('oops')).text, 'strangers cannot invite you');
  a.got = []; b.got = []; b.send({ k: 'invite', to: a.me, arena: 0 }); await a.wait('ask'); a.send({ k: 'invite', to: b.me, arena: 0 }); await a.wait('start'); await b.wait('start'); is(true, 'asking each other starts it');
  // losing the connection and coming back
  const beat = setInterval(() => { for (const p of [a, b]) if (p.ws.readyState === 1 && p.C) p.send({ k: 'i', n: p.C.t + 3, b: [1] }); }, 100);
  await sleep(700); b.ws.terminate(); let p = await a.wait('pause'); is(!p.you && p.ms > 0, 'paused'); await sleep(200); await b.open(); await b.wait('state'); await a.wait('state'); await sleep(900); is(a.C.t === b.C.t || Math.abs(a.C.t - b.C.t) <= 4, 'both carry on together'); is(Math.abs(a.C.t) > 10, 'it moves again');
  a.got = []; b.ws.terminate(); await a.wait('pause'); is((await a.wait('end', 5000)).over.winner === a.side, 'not coming back loses'); clearInterval(beat);
  // the host goes to WhatsApp, the friend says yes
  await b.open(); a.got = []; b.got = []; a.send({ k: 'invite', arena: { name: 'My <b>place', map: Sim.ARENAS[1].map }, secs: 300 }); const w = await a.wait('wait'); is(w.arena.name === 'My bplace' && w.arena.own, 'own arena'); a.send({ k: 'away' }); await sleep(50);
  const html = await (await fetch(`http://127.0.0.1:${PORT}/?f=${w.code}`)).text(); is(html.includes('<title>Ada wants to fight you</title>'), 'the link says who');
  b.send({ k: 'open', code: w.code }); await b.wait('ask'); b.send({ k: 'hold', code: w.code }); is((await a.wait('held')).ms > 0, 'held'); b.send({ k: 'accept', code: w.code }); is((await b.wait('wait')).joined, 'waits for the host'); is(!b.has('start'), 'not started without the host'); a.send({ k: 'back' }); await a.wait('start'); await b.wait('start');
  a.send({ k: 'quit' }); await b.wait('end'); 
  // rubbish
  for (const m of ['x', '[]', 'null', '{"k":"__proto__"}', '{"k":"constructor"}', '{"k":"invite","arena":{"map":[1]}}', '{"k":"invite","arena":-1}', '{"k":"i"}', '{"k":"i","n":1e99,"b":[1]}', '{"k":"accept"}', '{"k":"open","code":{}}', '{"k":"name","name":5}', '{"k":"unfriend","id":"__proto__"}', '{"k":"hold"}', '{"k":"no"}']) c.ws.send(m);
  await sleep(200); c.got = []; c.send({ k: 'ping', t: 1 }); await c.wait('pong'); is(true, 'survives rubbish');
  for (const u of ['/../server.js', '/%2e%2e/server.js', '/..%2fpackage.json', '/data/store.json', '/%00', '/%']) { const r = await new Promise(d => require('http').get({ port: PORT, path: u }, x => { x.resume(); d(x.statusCode); })); is(r >= 400, u + ' is refused'); }
  await new Promise(d => { const x = new WebSocket(`ws://127.0.0.1:${PORT}/ws`, { origin: 'https://evil.example' }); x.on('error', () => { is(true, 'other websites refused'); d(); }); x.on('open', () => { is(false, 'other websites refused'); d(); }); });
  // removing and deleting; names kept after a restart
  a.got = []; a.send({ k: 'unfriend', id: b.me }); is((await a.wait('friends')).list.length === 0, 'removed'); b.send({ k: 'invite', to: a.me, arena: 0 }); await b.wait('oops');
  await meet(a, c); a.send({ k: 'quit' }); await c.wait('end'); srv.kill('SIGTERM'); await new Promise(r => srv.once('exit', r)); await boot(); await a.open(); is((await a.wait('friends')).list[0]?.score[1] === 1, 'kept after a restart');
  a.send({ k: 'forget' }); await a.wait('forgot'); srv.kill('SIGTERM'); await new Promise(r => srv.once('exit', r)); is(!fs.readFileSync(DATA, 'utf8').includes('Ada'), 'deleted for good');
  // many at once
  await boot(); const many = await Promise.all([...Array(40)].map((_, i) => new Phone('P' + i).open())); await Promise.all([...Array(20)].map((_, i) => meet(many[2 * i], many[2 * i + 1]))); const t0 = Date.now(); await sleep(450); const s0 = many[0].C.t, at = Date.now(), iv = setInterval(() => many.forEach(p => p.send({ k: 'i', n: p.C.t + 3, b: [(Math.random() * 13) | 0] })), 66); await sleep(4000); clearInterval(iv);
  const hz = (many[0].C.t - s0) / (Date.now() - at) * 1000; is(hz > 28.5 && hz < 31.5, `20 fights at full speed (${hz.toFixed(1)} a second)`); is(many.every(p => !p.bad && p.checked), 'all 40 phones agree');
  console.log(process.exitCode ? 'NOT OK' : 'server ok', ok, 'checks'); srv.kill(); process.exit();
})().catch(e => { console.error(e); srv?.kill(); process.exit(1); });
