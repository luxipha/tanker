(() => {
const { N, C, W, HZ, ARENAS, START, BASE, KINDS } = Sim, app = document.getElementById('app'), $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const load = (k, d) => { try { return JSON.parse(localStorage.getItem('tank-' + k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem('tank-' + k, JSON.stringify(v)); } catch {} };
const still = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- Pictures, all drawn here ---------- */
const COL = { dark: '#1d2418', sand: '#e3cfa2', b: '#b4472e', mortar: '#6d2415', s: '#8d948a', w: '#2f7fa8', g: '#4d7a35', sun: '#f6b92b', blue: '#4aa3e8', red: '#d8432f', cream: '#f7f0dc' };
const ink = (c, size, parts) => { c.save(); c.scale(size / 24, size / 24); for (const [f, d] of parts) { c.fillStyle = f; c.fill(typeof d === 'string' ? paths[d] ??= new Path2D(d) : d); } c.restore(); }, paths = {};
const TREAD = 'M2 4h5v18H2zM17 4h5v18h-5z', LINKS = ['M2 7h5v2H2zm0 5h5v2H2zm0 5h5v2H2zM17 7h5v2h-5zm0 5h5v2h-5zm0 5h5v2h-5z', 'M2 5h5v2H2zm0 5h5v2H2zm0 5h5v2H2zm0 5h5v2H2zM17 5h5v2h-5zm0 5h5v2h-5zm0 5h5v2h-5zm0 5h5v2h-5z'];
const TANKS = [['#f6b92b', '#a86f0c', '#3a2c10'], ['#4aa3e8', '#1c5a91', '#12304c']];
const tank = (c, x, y, size, who, dir = 0, roll = 0) => { // x, y: its middle
  const [a, b, t] = TANKS[who]; c.save(); c.translate(x, y); c.rotate(dir * Math.PI / 2); c.translate(-size / 2, -size / 2);
  ink(c, size, [[t, TREAD], [b, LINKS[roll]], [a, 'M7 7h10v14H7z'], [b, 'M9 10h6v8H9z'], [a, 'M11 1h2v12h-2z']]); c.restore();
};
const gen = (c, x, y, w, h, who, hp = 3) => { // a generator, with fire once it's been hit
  c.save(); c.translate(x, y); c.scale(w / 24, h / 24);
  const p = (f, d) => { c.fillStyle = f; c.fill(paths[d] ??= new Path2D(d)); };
  p(COL.dark, 'M1 5h22v15H1zM3 20h4v2H3zm14 0h4v2h-4z'); p(hp > 0 ? who ? COL.blue : COL.sun : '#5f665c', 'M3 7h12v9H3z'); p(COL.cream, 'M5 9h5v2H5zm0 3h8v2H5z'); p('#8d948a', 'M16 7h5v9h-5z'); p(COL.dark, 'M17 8h3v1h-3zm0 2h3v1h-3zm0 2h3v1h-3z');
  if (hp < 3) { p(COL.red, 'M4 8V4h2V1h2v3h2v4z'); p(COL.sun, 'M5 8V6h2V4h1v4z'); } if (hp < 2) { p(COL.red, 'M12 8V3h2V0h2v3h3v5z'); p(COL.sun, 'M14 8V5h2V3h1v5z'); }
  c.restore();
};
const square = (c, k, x, y, n) => { // one square of the map
  const r = (f, a, b, w, h) => { c.fillStyle = f; c.fillRect(x + a * n / 26, y + b * n / 26, w * n / 26, h * n / 26); };
  if (k === 'b' || k === 'c') {
    r(COL.b, 0, 0, 26, 26); r(COL.mortar, 0, 11, 26, 2); r(COL.mortar, 0, 24, 26, 2); r(COL.mortar, 12, 0, 2, 11); r(COL.mortar, 5, 13, 2, 11); r(COL.mortar, 19, 13, 2, 11);
    if (k === 'c') { r(COL.sand, 8, 0, 6, 7); r(COL.sand, 12, 7, 5, 8); r(COL.sand, 0, 15, 7, 6); r(COL.sand, 19, 18, 7, 8); r(COL.sand, 21, 0, 5, 5); }
  } else if (k === 's') { r('#b9bfb4', 0, 0, 26, 26); r('#5f665c', 3, 3, 20, 20); r(COL.s, 5, 5, 16, 16); }
  else if (k === 'w') { r(COL.w, 0, 0, 26, 26); r('#5fa9cb', 0, 5, 26, 2); r('#5fa9cb', 0, 18, 26, 2); }
  else if (k === 'g') { r(COL.g, 0, 0, 26, 26); c.fillStyle = '#3a6126'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) c.fillRect(x + (i * 6.5 + 1) * n / 26, y + (j * 6.5 + 1) * n / 26, 4.5 * n / 26, 4.5 * n / 26); }
};
const ITEM = { fast: ['Full tank', 'Fuel full ground. Drive twice as fast for 10 seconds.', '#f6b92b', 'M4 3h9v18H4zM6 5v5h5V5zM14 9h3v8h2V8l-3-3 1-1 4 4v11h-6v-8h-1z'], slow: ['Go-slow', 'Traffic holds the other tank. Half speed for 8 seconds.', '#ffdf8a', 'M2 6h17l3 5v7H2zM4 8v3h4V8zM10 8v3h4V8zM16 8v3h3l-2-3zM5 19h4v3H5zM15 19h4v3h-4z'], shot: ['Strong shot', 'One shot breaks a brick, and steel breaks too. Lasts until you lose a tank.', '#ff6b55', 'M4 15h11v5H4zM6 9h7v5H6zM12 3h3v7h-3zM17 3h4v3h-4zM17 8h4v2h-4z'], shield: ['Agbara', 'Nothing can hurt you for 8 seconds.', '#4aa3e8', 'M12 2 3 5v8c0 5 5 8 9 9 4-1 9-4 9-9V5z'], wall: ['Burglary proof', 'Iron bars cover your generator for 20 seconds.', '#b9bfb4', 'M2 2h20v2H2zM2 20h20v2H2zM2 11h20v2H2zM3 4h2v16H3zM8 4h2v16H8zM14 4h2v16h-2zM19 4h2v16h-2z'] };
const item = (c, kind, x, y, n) => { c.fillStyle = COL.dark; c.fillRect(x, y, n, n); c.strokeStyle = ITEM[kind][2]; c.lineWidth = n / 14; c.strokeRect(x + n / 28, y + n / 28, n * 13 / 14, n * 13 / 14); c.save(); c.translate(x + n * .17, y + n * .17); ink(c, n * .66, [[ITEM[kind][2], ITEM[kind][3]]]); c.restore(); };
const danfo = (c, x, y, n, flip) => { c.save(); c.translate(x, y); if (flip) c.scale(-1, 1); c.translate(-n / 2, -n / 2); ink(c, n, [[COL.sun, 'M1 5h18l4 6v8H1z'], [COL.dark, 'M1 13h22v2H1zM4 18h5v4H4zM15 18h5v4h-5z'], ['#cfe3f2', 'M3 7h4v4H3zM9 7h4v4H9zM15 7h3l3 4h-6z']]); c.restore(); };
const bars = (c, x, y, n) => { square(c, 'b', x, y, n); c.save(); c.translate(x, y); c.scale(n / 26, n / 26); c.fillStyle = '#1d24188c'; c.fillRect(0, 0, 26, 26); c.fillStyle = COL.cream; for (const [a, b, w, h] of [[0, 2, 26, 3], [0, 21, 26, 3], [2, 0, 3, 26], [9, 0, 3, 26], [16, 0, 3, 26], [23, 0, 3, 26]]) c.fillRect(a, b, w, h); c.restore(); };
const night = (c, lamps) => { // everything black, with a soft hole for each light
  const e = night.e ??= document.createElement('canvas'), n = 448; if (e.width !== n) e.width = e.height = n; const q = e.getContext('2d'); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, n, n); q.fillStyle = '#0a0d08'; q.fillRect(0, 0, n, n); q.globalCompositeOperation = 'destination-out';
  for (const [x, y, r] of lamps) { const g = q.createRadialGradient(x, y, r * .7, x, y, r); g.addColorStop(0, '#000'); g.addColorStop(1, '#0000'); q.fillStyle = g; q.beginPath(); q.arc(x, y, r, 0, 7); q.fill(); }
  c.drawImage(e, -6, -6, W + 12, W + 12);
};
const blast = (c, x, y, n) => { c.save(); c.translate(x - n / 2, y - n / 2); ink(c, n, [[COL.sun, 'M10 0h4v4h4V2h3v4h-2v4h5v4h-4v3h2v4h-4v-2h-3v5h-5v-4H6v2H2v-4h3v-3H0v-4h4V7H2V3h4v2h4z'], [COL.red, 'M9 6h6v3h3v6h-3v3H9v-3H6V9h3z'], [COL.cream, 'M10 10h4v4h-4z']]); c.restore(); };
// A canvas that stays sharp: draw() works in units of its own width
const paint = (e, w, h, draw) => { if (!e) return; const s = Math.max(1, Math.round(e.clientWidth * Math.min(3, devicePixelRatio || 1)) / w); e.width = Math.round(w * s); e.height = Math.round(h * s); const c = e.getContext('2d'); c.scale(s, s); draw(c); };
const mini = (e, map) => paint(e, N, N, c => { c.fillStyle = COL.sand; c.fillRect(0, 0, N, N); map.forEach((r, y) => [...r].forEach((k, x) => { if (COL[k]) { c.fillStyle = COL[k]; c.fillRect(x, y, 1.02, 1.02); } })); c.fillStyle = COL.blue; c.fillRect(7, 0, 2, 1); c.fillStyle = COL.sun; c.fillRect(5, 13, 2, 1); });
const patch = (c, rows, ox = 0, oy = 0) => rows.forEach((r, y) => [...r].forEach((k, x) => square(c, k, ox + x * 26, oy + y * 26, 26.2)));

/* ---------- Sound ---------- */
let ac = null, noise = null;
const wake = () => { if (!load('sound', true)) return; try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch {} };
const tone = (type, a, b, len, vol, late = 0) => { if (!ac || !load('sound', true)) return; const t = ac.currentTime + late, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len); };
const boom = (len, vol, low) => { if (!ac || !load('sound', true)) return; if (!noise) { noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = 'lowpass'; f.frequency.setValueAtTime(low, t); f.frequency.exponentialRampToValueAtTime(80, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f).connect(g).connect(ac.destination); s.start(t); s.stop(t + len); };
const buzz = n => { try { navigator.vibrate?.(n); } catch {} };

/* ---------- Screens ---------- */
const I = { back: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M15 4 7 12l8 8"/></svg>', plus: '<svg width="36" height="36" viewBox="0 0 24 24" aria-hidden="true" style="flex:none"><path fill="#f6b92b" d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z"/></svg>', arrow: r => `<svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true" style="transform:rotate(${r}deg)"><path fill="currentColor" d="M12 5 21 18H3z"/></svg>`, life: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M2 5h5v16H2zM17 5h5v16h-5zM8 8h8v12H8zM11 2h2v8h-2z"/></svg>' };
const btn = (label, act, cls = '', more = '') => `<button class="btn ${cls}" data-act="${act}" ${more}>${label}</button>`;
const top = (title, back) => `<div class="top"><button class="sq" data-act="${back}" aria-label="Back">${I.back}</button><h1 class="px" tabindex="-1">${title}</h1></div>`;
const LEVEL = { easy: 'Easy', tough: 'Tough', boss: 'Boss' };
let now = '';
const show = (name, html, cls = '') => { now = name; app.className = cls; app.innerHTML = html; scrollTo(0, 0); app.querySelector('h1,h2')?.focus?.({ preventScroll: true }); };
const go = name => { stop(); if (location.hash.slice(1) !== name) history.pushState(null, '', '#' + name); (screens[name] || screens.home)(); };
const mine = () => load('mine', []).filter(a => a && typeof a.name === 'string' && Sim.valid(a.map));
const chosen = () => { const id = load('arena', 0), own = mine().find(a => a.id === id); return own || ARENAS[id] || ARENAS[0]; };
const wins = () => { const s = load('score', {})[load('level', 'easy')] || [0, 0]; return s; };
let draft = null, sure = null, tab = null, mode = 'bot', pend = null; // pend: the invite they're about to accept

const screens = {
  home() {
    const [w, l] = wins(), lv = load('level', 'easy');
    show('home', `<div class="scene"><canvas id="scene" aria-hidden="true" style="aspect-ratio:390/400"></canvas><h1 class="px" tabindex="-1">Tank<br>Game</h1></div>
      <p style="font-size:20px;line-height:1.35">Protect your generator. Blow up theirs.</p>
      <div class="stack"><div id="livestrip" hidden></div>${btn('Play a friend', 'friend', 'xl', 'id="pf"')}${btn('Play alone', 'play', 'cream')}</div>
      <div class="fill"></div>${friendScore() || `<div class="score"><span>You and the computer (${LEVEL[lv]})</span><b>${w}-${l}</b></div>`}
      <div class="row" style="justify-content:center;margin:-10px 0 -8px"><button class="link" data-act="go:how">How to play</button><button class="link" data-act="sound">Sound: ${load('sound', true) ? 'on' : 'off'}</button>${load('name', '') ? '<button class="link" data-act="go:you">Your name</button>' : ''}</div><p class="made">Made by heyGo</p>`);
    online(); paint($('scene'), 390, 400, c => {
      c.fillStyle = COL.sand; c.fillRect(0, 0, 390, 400); patch(c, ['bbb.........bbb', 'bb...........bb', 'b.............b', '', '', '', '', '', '', 'gg...........ww', 'ggg........wwww', 'gggg......wwwww', 'ssss.bbbb.wwwww', 'ssss.b..b.wwwww', 'ssss.b..b.wwwww', 'ssss.b..b.wwwww']);
      tank(c, 104, 272, 92, 0, 1); tank(c, 288, 272, 92, 1, 3); c.fillStyle = COL.dark; c.fillRect(186, 268, 16, 8); gen(c, 156, 334, 52, 52, 0);
    });
  },
  how() {
    show('how', `${top('How to play', 'go:home')}<div class="stack" style="gap:20px">${[['Drive', 'Hold the arrows on the left. Slide your thumb to turn.'], ['Fire', 'A brick takes two shots. Steel stays up. You can shoot across water, and hide in the bush.'], ['Protect your generator', 'Hit theirs 3 times to win. After each hit it\'s safe for 3 seconds. You also lose if all 3 of your tanks are gone.']].map((s, i) => `<div class="step"><canvas id="how${i}" aria-hidden="true"></canvas><div><h2>${s[0]}</h2><p>${s[1]}</p></div></div>`).join('')}</div><button class="link" data-act="go:power">What are the power-ups?</button><div class="fill"></div>${btn(load('told', false) && !pend ? 'Got it' : 'Got it, let\'s fight', 'told', 'xl')}`);
    const bg = c => { c.fillStyle = COL.sand; c.fillRect(0, 0, 130, 130); };
    paint($('how0'), 130, 130, c => { bg(c); tank(c, 65, 65, 56, 0); c.fillStyle = COL.dark; for (let d = 0; d < 4; d++) { c.save(); c.translate(65, 65); c.rotate(d * Math.PI / 2); c.beginPath(); c.moveTo(0, -58); c.lineTo(11, -40); c.lineTo(-11, -40); c.fill(); c.restore(); } });
    paint($('how1'), 130, 130, c => { bg(c); patch(c, ['bcb.s', 'b...s']); tank(c, 39, 96, 50, 0); c.fillStyle = COL.dark; c.fillRect(35, 42, 8, 14); });
    paint($('how2'), 130, 130, c => { bg(c); patch(c, ['.....', '.bbb.', '.b.b.', '.b.b.']); gen(c, 39, 54, 52, 52, 0); });
  },
  power() {
    show('power', `${top('Power-ups', 'back')}<p>One drops in the middle every 20 seconds. The first tank there gets it.</p><div class="stack" style="gap:22px">${KINDS.map(k => `<div class="step pw"><canvas id="pw-${k}" aria-hidden="true"></canvas><div><h2>${ITEM[k][0]}</h2><p>${ITEM[k][1]}</p></div></div>`).join('')}<div class="step pw"><canvas id="pw-nepa" aria-hidden="true"></canvas><div><h2>And NEPA</h2><p>Light can go at any time, for both of you. You only see around your own tank, but the gens stay on.</p></div></div></div>`);
    paint($('pw-nepa'), 80, 80, c => { c.fillStyle = '#0a0d08'; c.fillRect(0, 0, 80, 80); c.fillStyle = COL.sand; c.beginPath(); c.arc(40, 42, 27, 0, 7); c.fill(); tank(c, 40, 42, 34, 0); });
    for (const k of KINDS) paint($('pw-' + k), 80, 80, c => item(c, k, 0, 0, 80));
  },
  arena() {
    const own = mine(), id = load('arena', 0), pal = mode === 'friend', t = tab ?? (own.some(a => a.id === id) ? 1 : 0), list = t ? own : ARENAS.map((a, i) => ({ ...a, id: i }));
    show('arena', `${top('Choose the arena', 'go:home')}<div class="tabs" role="tablist">${['Lagos', 'Yours'].map((n, i) => `<button role="tab" aria-selected="${i === t}" data-act="tab:${i}">${n}</button>`).join('')}</div>
      <div class="stack" style="gap:10px">${list.map((a, i) => t && sure === a.id ? `<div class="arena sure"><h2>Delete ${esc(a.name)}?</h2><div class="row">${btn('Delete', 'del:' + a.id, 'red')}${btn('Keep it', 'keep', 'cream')}</div></div>` : `<div class="arena ${a.id === id ? 'on' : ''}"><button class="pick" data-act="pick:${a.id}" aria-pressed="${a.id === id}"><canvas id="map${i}" aria-hidden="true"></canvas><span><b>${esc(a.name)}</b>${t ? 'Built by you' : a.note}</span></button>${t ? `<div class="row"><button data-act="edit:${a.id}" aria-label="Edit ${esc(a.name)}">Edit</button><button class="no" data-act="ask:${a.id}" aria-label="Delete ${esc(a.name)}">Delete</button></div>` : ''}</div>`).join('')}
      ${t && !own.length ? '<p>You haven\'t built one yet. Make one that suits how you fight.</p>' : ''}<button class="new" data-act="build">${I.plus}<span><b>Build your own</b>${pal ? 'Dare a friend to beat you there' : 'Fight in a place you made'}</span></button></div>
      <div class="fill"></div>${pal ? '' : `<div><p class="label">The computer is</p><div class="three">${Object.entries(LEVEL).map(([k, n]) => `<button aria-pressed="${k === load('level', 'easy')}" data-act="level:${k}">${n}</button>`).join('')}</div></div>`}
      ${pal ? btn('Invite a friend', 'go:invite', 'xl') : btn('Fight here', 'fight', 'xl')}`);
    list.forEach((a, i) => mini($('map' + i), a.map));
  },
  build() {
    draft ??= { map: ARENAS[0].map.map((r, y) => [...r].map((k, x) => Sim.fixed(x, y) ? k : '.').join('')), tool: 'b' };
    show('build', `${top('Build your arena', 'go:arena')}<p>Tap or draw on the map. The other side copies you, so it's always fair.</p><canvas id="build" style="aspect-ratio:1" role="img" aria-label="The map you are building"></canvas><p class="say" id="say" role="status"></p>
      <div class="tools">${[['b', 'Brick'], ['s', 'Steel'], ['w', 'Water'], ['g', 'Bush'], ['.', 'Clear']].map(([k, n]) => `<button data-act="tool:${k}" aria-pressed="${k === draft.tool}"><canvas id="tool-${k}" aria-hidden="true"></canvas>${n}</button>`).join('')}</div><div class="fill"></div>
      <div class="row">${btn('Start over', 'wipe', 'dark')}${btn('Save it', 'name', '', 'id="saveit"')}</div>`);
    for (const k of 'bswg.') paint($('tool-' + k), 26, 26, c => { c.fillStyle = COL.sand; c.fillRect(0, 0, 26, 26); square(c, k, 0, 0, 26); });
    drawBuild(); const e = $('build'); let last = null, put = null;
    const at = v => { const r = e.getBoundingClientRect(), x = Math.floor((v.clientX - r.left) / r.width * N), y = Math.floor((v.clientY - r.top) / r.height * N); if (x < 0 || y < 0 || x >= N || y >= N || last === x + ',' + y) return; last = x + ',' + y; if (Sim.fixed(x, y)) return; put ??= draft.map[y][x] === draft.tool ? '.' : draft.tool; const m = draft.map.map(r => [...r]); m[y][x] = m[N - 1 - y][N - 1 - x] = put; draft.map = m.map(r => r.join('')); drawBuild(); };
    e.onpointerdown = v => { v.preventDefault(); e.setPointerCapture?.(v.pointerId); last = put = null; at(v); }; e.onpointermove = v => { if (put !== null && v.buttons !== 0) at(v); }; e.onpointerup = e.onpointercancel = () => { put = null; };
  },
  name() {
    if (!draft || !Sim.valid(draft.map)) return go('build');
    show('name', `${top('Your arena', 'go:build')}<canvas id="big" aria-hidden="true" style="width:min(100%,38vh);aspect-ratio:1;align-self:center"></canvas><div><label class="label" for="aname" style="display:block">Name your arena</label><input id="aname" type="text" maxlength="20" autocomplete="off" value="${esc(draft.name || '')}" placeholder="Suya Compound"><p id="nerr" role="alert" style="margin-top:8px;color:#ff9d8a" hidden>Give it a name first.</p></div><p>You know every corner of it. See if anyone can beat you there.</p><div class="fill"></div>${mode === 'friend' ? btn('Dare a friend', 'keepit:invite', 'xl') : btn('Fight here', 'keepit:fight', 'xl')}${btn('Keep it for later', 'keepit', 'dark')}`);
    mini($('big'), draft.map);
  },
};
const drawBuild = () => {
  paint($('build'), 364, 364, c => {
    c.fillStyle = COL.sand; c.fillRect(0, 0, 364, 364); draft.map.forEach((r, y) => [...r].forEach((k, x) => square(c, k, x * 26, y * 26, 26.2)));
    c.fillStyle = '#1d241822'; for (let i = 1; i < N; i++) { c.fillRect(i * 26, 0, 1, 364); c.fillRect(0, i * 26, 364, 1); }
    BASE.forEach(([x, y], i) => gen(c, x * 26, y * 26, 52, 26, i)); START.forEach(([x, y, d], i) => tank(c, x * 26 + 13, y * 26 + 13, 26, i, d));
  });
  const ok = Sim.valid(draft.map); $('say').textContent = ok ? 'Ready to fight in' : 'Blocked. Leave a way through for the tanks.'; $('say').classList.toggle('bad', !ok); $('saveit').disabled = !ok;
};

/* ---------- The fight ---------- */
let F = null; // the fight on screen
const keys = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };
const stop = () => { if (F) { cancelAnimationFrame(F.raf); clearTimeout(F.wait); F = null; } };
const begin = () => {
  stop(); const a = chosen(), secs = 120, level = load('level', 'easy');
  F = { arena: a, level, S: Sim.create({ map: a.map, secs, seed: Math.floor(Math.random() * 2 ** 31) }), mem: { seed: Math.floor(Math.random() * 2 ** 31) }, them: LEVEL[level], held: [], fire: false, tapFire: false, turn: -1, bits: [], count: 3, lag: 0, last: 0, paused: false, roll: [0, 0], told: '' };
  board(); countdown();
};
const board = () => {
  const a = F.arena; if (location.hash !== '#fight') history.pushState(null, '', '#fight');
  show('fight', `<h1 class="px" tabindex="-1" style="position:absolute;opacity:0;pointer-events:none">${esc(a.name)}</h1><div class="hud"><div><b>You</b><span id="mylives" style="color:var(--sun)"></span></div><button id="clock" data-act="pause" aria-label="Pause">2:00</button><div><b>${esc(F.them)}</b><span id="itslives" style="color:var(--blue)"></span></div></div>
    <div id="board"><canvas id="cv" role="img" aria-label="The arena"></canvas><div id="flash" class="px" hidden>UP NEPA!</div><div id="over"></div></div><p id="tell" role="status">You're yellow, at the bottom.</p>
    <div class="pad"><div id="stick" role="group" aria-label="Drive">${[0, 90, 180, 270].map(r => `<i>${I.arrow(r)}</i>`).join('')}</div><button id="fire" class="px" aria-label="Fire">FIRE</button></div>`, 'fight');
  F.prev = snap(F.S); hud(); draw(1); controls();
};
const snap = S => ({ tanks: S.tanks.map(t => ({ x: t.x, y: t.y, out: t.out })), shots: S.shots.map(b => ({ x: b.x, y: b.y, by: b.by })) });
const countdown = () => {
  const f = F; if (!f) return; const o = $('over'); o.hidden = false;
  if (f.count > 0) { o.innerHTML = `<p>${esc(f.arena.name)}</p><p class="px num">${f.count}</p><p style="font-size:20px;font-weight:700">${f.net ? esc(load('name', 'You')) : 'You'} vs ${esc(f.them)}</p>`; tone('square', 330, 320, .12, .05); f.count--; f.wait = setTimeout(countdown, f.net ? Math.max(50, (f.at - performance.now()) / (f.count + 1)) : 800); return; }
  o.hidden = true; o.innerHTML = ''; tone('square', 660, 650, .25, .06); f.on = true; f.last = performance.now(); f.raf = requestAnimationFrame(f.net ? netFrame : frame);
};
const controls = () => {
  const s = $('stick'), arrows = [...s.children], fire = $('fire'), f = F; let id = null;
  const aim = e => { const r = s.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; if (Math.hypot(x, y) < r.width * .09) return; let d = Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : (y > 0 ? 2 : 0);
    if (f.stick >= 0 && d !== f.stick) { const a = Math.abs(x), b = Math.abs(y); if (Math.max(a, b) < Math.min(a, b) * 1.25) d = f.stick; } // near a diagonal: keep going the way you were
    if (d !== f.stick) { f.stick = d; f.turn = d; buzz(6); } arrows.forEach((a, i) => a.classList.toggle('on', i === d)); };
  f.stick = -1; const off = e => { if (e.pointerId !== id) return; id = null; f.stick = -1; arrows.forEach(a => a.classList.remove('on')); };
  s.onpointerdown = e => { e.preventDefault(); wake(); if (id !== null) return; id = e.pointerId; try { s.setPointerCapture(id); } catch {} aim(e); }; s.onpointermove = e => { if (e.pointerId === id) aim(e); }; s.onpointerup = s.onpointercancel = s.onlostpointercapture = off;
  let shot = null; const up = e => { if (e.pointerId === shot) { shot = null; f.fire = false; fire.classList.remove('on'); } };
  fire.onpointerdown = e => { e.preventDefault(); wake(); shot = e.pointerId; try { fire.setPointerCapture(shot); } catch {} f.fire = f.tapFire = true; fire.classList.add('on'); }; fire.onpointerup = fire.onpointercancel = fire.onlostpointercapture = up; fire.onclick = e => { if (!e.detail) f.tapFire = true; };
  for (const e of [s, fire, $('board')]) e.oncontextmenu = v => v.preventDefault();
};
addEventListener('keydown', e => { if (!F || now !== 'fight' || e.ctrlKey || e.metaKey) return; if (e.code in keys) { e.preventDefault(); const d = keys[e.code]; if (!F.held.includes(d)) { F.held.push(d); F.turn = d; } } else if (e.code === 'Space' && document.activeElement?.dataset?.act === undefined) { e.preventDefault(); wake(); F.fire = F.tapFire = true; } else if (e.code === 'Escape' || e.code === 'KeyP') pause(!F.paused); });
addEventListener('keyup', e => { if (!F) return; if (e.code in keys) F.held = F.held.filter(d => d !== keys[e.code]); else if (e.code === 'Space') F.fire = false; });
const pause = on => {
  if (F?.net) return menu(on); if (!F?.on || F.S.over || F.paused === on) return; F.paused = on; const o = $('over'); o.hidden = !on;
  if (on) { cancelAnimationFrame(F.raf); F.fire = false; F.held = []; o.innerHTML = `<h2 class="px" tabindex="-1" style="font-size:30px;margin-bottom:12px">Paused</h2>${btn('Carry on', 'resume')}<div style="height:6px"></div>${btn('Leave the fight', 'go:home', 'dark')}`; o.querySelector('h2').focus(); }
  else { o.innerHTML = ''; F.last = performance.now(); F.raf = requestAnimationFrame(frame); }
};
document.addEventListener('visibilitychange', () => { if (!F?.net && document.hidden) pause(true); Net.send({ k: document.hidden ? 'away' : 'back' }); }); addEventListener('blur', () => { if (F) { F.held = []; F.fire = false; } });

const say = (t, secs = 3) => { if (F.told !== t) { F.told = t; $('tell').innerHTML = t; } F.quiet = F.S.t + secs * HZ; };
const hud = () => { const S = F.S, k = S.tanks.map(t => t.lives).join() + Math.ceil(Math.max(0, S.end - S.t) / HZ) + S.extra; if (F.hud === k) return; F.hud = k; const s = Math.ceil(Math.max(0, S.end - S.t) / HZ), c = $('clock');
  c.textContent = S.extra ? '0:00' : Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); c.classList.toggle('low', s <= 15); ['mylives', 'itslives'].forEach((id, i) => { $(id).innerHTML = [0, 1, 2].map(n => I.life.replace('<svg', `<svg class="${n < S.tanks[i].lives ? '' : 'gone'}"`)).join(''); $(id).setAttribute('aria-label', S.tanks[i].lives + ' tanks left'); }); };
const spray = (x, y, col, n, speed = 2.4) => { if (still.matches) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = speed * (.3 + Math.random()); F.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, col, n: 3 + Math.random() * 4, life: 14 + Math.random() * 10 }); } };
const hear = S => { for (const e of S.ev) {
  if (e.k === 'shot') tone('square', e.me ? 300 : 420, 110, .09, e.me ? .025 : .045);
  else if (e.k === 'crack') { spray(e.x, e.y, COL.b, 4); boom(.08, .12, 1200); }
  else if (e.k === 'brick') { spray(e.x, e.y, e.steel ? '#b9bfb4' : COL.b, 9); boom(.14, .2, 1500); }
  else if (e.k === 'clang') { spray(e.x, e.y, COL.cream, 3); tone('triangle', 1300, 700, .06, .05); }
  else if (e.k === 'dead') { F.bits.push({ boom: true, x: e.x, y: e.y, life: 16, vx: 0, vy: 0 }); spray(e.x, e.y, TANKS[e.me][0], 14, 3.4); boom(.5, .4, 900); F.shake = 10; if (!e.me) { buzz([60, 40, 90]); say(S.tanks[0].lives ? `<b>They got you.</b> ${S.tanks[0].lives} ${S.tanks[0].lives > 1 ? 'tanks' : 'tank'} left. Back in 3 seconds.` : ''); } else if (S.tanks[1].lives) say(`<b>Got them!</b> ${S.tanks[1].lives} ${S.tanks[1].lives > 1 ? 'tanks' : 'tank'} to go.`); }
  else if (e.k === 'gen') { spray(e.x, e.y, COL.sun, 14, 3); boom(.4, .4, 700); F.shake = 8; const n = S.gens[e.side]; if (n) { if (e.side) say(`<b>Hit!</b> ${n} more to go. It's safe for 3 seconds.`); else { buzz([80, 50, 80]); say(`<b>Your generator is hit!</b> It can take ${n} more. Go back and defend.`, 4); } } }
  else if (e.k === 'get') { if (!e.me) { tone('square', 520, 540, .08, .05); tone('square', 780, 800, .12, .05, .08); say(`<b>${ITEM[e.kind][0]}.</b> ${ITEM[e.kind][1]}`); } else say(e.kind === 'slow' ? "<b>Go-slow!</b> You're stuck in traffic. Half speed for 8 seconds." : `They got <b>${ITEM[e.kind][0]}</b>.`); }
  else if (e.k === 'drop') { tone('sine', 700, 900, .15, .05); say('<b>A power-up!</b> Get there first.'); }
  else if (e.k === 'dark') { F.flash = null; $('flash').hidden = true; tone('sawtooth', 180, 40, .7, .05); buzz(40); say('<b>NEPA took light!</b> You can only see around your tank. The gens are still on.', 12); }
  else if (e.k === 'light') { F.flash = S.t + HZ * 1.3; $('flash').hidden = false; [392, 523, 659, 784].forEach((f, i) => tone('square', f, f * 1.01, .14, .05, i * .07)); say('<b>Light is back.</b> Check where they are now.'); }
  else if (e.k === 'extra') { say('<b>Next hit wins.</b> You have the same tanks left. Hit them or their generator first.', 99); tone('square', 220, 440, .4, .06); buzz(120); }
} };
const press = () => { const d = F.held.length ? F.held[F.held.length - 1] : F.stick, turn = F.turn; F.turn = -1; const f = F.fire || F.tapFire; F.tapFire = false; return { d: d >= 0 ? d : turn, f }; }; // a quick tap still counts
const frame = t => {
  if (!F || F.paused) return; const f = F, ms = 1000 / HZ; f.lag = Math.min(f.lag + t - f.last, 150); f.last = t;
  while (f.lag >= ms && !f.S.over) { f.lag -= ms; f.prev = snap(f.S); const input = press(); Sim.step(f.S, [input, Bot(f.S, 1, f.level, f.mem)]); hear(f.S); f.S.tanks.forEach((T, i) => { if (T.go && (T.x !== f.prev.tanks[i].x || T.y !== f.prev.tanks[i].y)) f.roll[i] += T.fast ? 2 : 1; }); for (const b of f.bits) { b.x += b.vx; b.y += b.vy; b.vy += .05; b.life--; } f.bits = f.bits.filter(b => b.life > 0); if (f.shake) f.shake--; if (f.flash && f.S.t > f.flash) { f.flash = null; $('flash').hidden = true; } if (f.quiet && f.S.t > f.quiet) { f.quiet = 0; f.told = ''; $('tell').textContent = ''; } }
  hud(); draw(f.S.over ? 1 : f.lag / ms);
  if (f.S.over) { f.done ??= t; for (const b of f.bits) { b.x += b.vx / 2; b.y += b.vy / 2; b.life -= .5; } f.bits = f.bits.filter(b => b.life > 0); if (t - f.done > 1300) return result(); }
  f.raf = requestAnimationFrame(frame);
};
const draw = k => {
  const e = $('cv'); if (!e) return; const S = F.S, P = F.prev, px = Math.round(e.clientWidth * Math.min(2.5, devicePixelRatio || 1)); if (e.width !== px) e.width = e.height = px;
  const c = e.getContext('2d'), s = px / W, mid = (a, b) => a + (b - a) * k; if (!S.dark) F.len = 0; else F.len ||= S.dark; const last = F.len; c.setTransform(s, 0, 0, s, 0, 0); if (F.shake && !still.matches) c.translate((F.shake % 3 - 1) * 2, (F.shake % 2) * 2);
  c.fillStyle = COL.sand; c.fillRect(-4, -4, W + 8, W + 8); const n = C + .4, barred = new Set([0, 1].flatMap(i => S.wall[i] ? Sim.walls(i).map(([x, y]) => x + y * N) : []));
  S.map.forEach((r, y) => r.forEach((q, x) => { if (q !== '.' && q !== 'g') { if (q === 's' && barred.has(x + y * N)) bars(c, x * C, y * C, n); else square(c, q, x * C, y * C, n); } }));
  BASE.forEach(([x, y], i) => { if (S.gens[i] > 0 || Math.floor(S.t / 4) % 2) gen(c, x * C, y * C, 2 * C, C, i, S.gens[i]); else gen(c, x * C, y * C, 2 * C, C, i, 0); if (S.alarm[i] && Math.floor(S.alarm[i] / 5) % 2) { c.strokeStyle = COL.cream; c.lineWidth = 3; c.strokeRect(x * C + 1.5, y * C + 1.5, 2 * C - 3, C - 3); } });
  if (S.item) item(c, S.item.kind, S.item.x * C - 2, S.item.y * C - 2 + (still.matches ? 0 : Math.sin(S.t / 6) * 2), C + 4);
  S.tanks.forEach((T, i) => { if (T.out || !T.lives) return; const o = P.tanks[i], jump = o.out || Math.abs(o.x - T.x) + Math.abs(o.y - T.y) > 40, x = (jump ? T.x : mid(o.x, T.x)) + 16 + (F.off?.[i].x || 0), y = (jump ? T.y : mid(o.y, T.y)) + 16 + (F.off?.[i].y || 0); tank(c, x, y, C, i, T.d, F.roll[i] >> 2 & 1);
    if (T.safe && (T.safe > 30 || Math.floor(T.safe / 4) % 2)) { c.strokeStyle = COL.blue; c.lineWidth = 3.5; c.fillStyle = '#4aa3e83a'; c.beginPath(); c.arc(x, y, 23, 0, 7); c.fill(); c.stroke(); } if (T.strong) { c.fillStyle = COL.red; c.fillRect(x - 3, y - 3, 6, 6); } });
  S.map.forEach((r, y) => r.forEach((q, x) => { if (q === 'g') { const under = S.tanks[0]; c.globalAlpha = !under.out && Math.abs(under.x - x * C) < C && Math.abs(under.y - y * C) < C ? .6 : 1; square(c, q, x * C, y * C, n); c.globalAlpha = 1; } }));
  S.tanks.forEach((T, i) => { if (!T.slow || T.out) return; const x = T.x + 16, y = T.y + 16, up = !(T.d % 2); for (const s of [-1, 1]) danfo(c, x + (up ? s * 27 : 0), y + (up ? 0 : s * 25), 24, s < 0); });
  if (S.dark && !(S.dark > last - 14 && S.dark % 5 < 2)) { // it flickers as it goes
    const T = S.tanks[0], o = P.tanks[0], lamps = [[(5 + 1) * C, 13.5 * C, 54], [8 * C, .5 * C, 54]]; if (!T.out) lamps.push([o.out ? T.x + 16 : mid(o.x, T.x) + 16, o.out ? T.y + 16 : mid(o.y, T.y) + 16, Sim.SEE]);
    for (const b of S.shots) { const p = P.shots.find(q => q.by === b.by) || b; lamps.push([mid(p.x, b.x), mid(p.y, b.y), 20]); } for (const b of F.bits) if (b.boom) lamps.push([b.x, b.y, 60]); night(c, lamps);
  }
  for (const b of S.shots) { const o = P.shots.find(q => q.by === b.by) || b; c.fillStyle = b.strong ? COL.red : S.dark ? COL.sun : COL.dark; const x = mid(o.x, b.x), y = mid(o.y, b.y), h = Sim.DX[b.d]; c.fillRect(x - (h ? 6 : 3.5), y - (h ? 3.5 : 6), h ? 12 : 7, h ? 7 : 12); }
  for (const b of F.bits) if (b.boom) blast(c, b.x, b.y, 40 + (16 - b.life) * 2.4); else { c.fillStyle = b.col; c.fillRect(b.x - b.n / 2, b.y - b.n / 2, b.n, b.n); }
};
const result = () => {
  const net = F.net, S = net ? F.end.S : F.S, { level, arena } = F, { winner, why, left } = S.over, won = winner === 0, name = F.them, s = Math.ceil(left / HZ), clock = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'), n = S.tanks[1].lives, all = load('score', {}); let sc = all[level] || [0, 0];
  if (net) sc = F.end.score; else if (winner >= 0) { sc[won ? 0 : 1]++; all[level] = sc; save('score', all); }
  const text = why === 'draw' ? 'Nobody could finish it. Settle it now.' : why === 'left' ? won ? `${esc(name)} left the fight.` : 'You left the fight.' : won ? { gen: `You blew up ${net ? esc(name) + "'s" : 'their'} generator with ${clock} left.`, tanks: `That was their last tank. You had ${S.tanks[0].lives} left.`, time: 'Time\'s up, and you have more tanks left.', next: 'You got the hit that mattered.' }[why]
    : { gen: S.gens[1] === 1 ? "They blew up your generator. One more hit and you'd have won." : 'They blew up your generator.', tanks: `That was your last tank. They had ${n} left.`, time: 'Time\'s up, and they have more tanks left.', next: 'They hit first.' }[why];
  const up = won && level !== 'boss' ? (level === 'easy' ? 'tough' : 'boss') : null, foe = net && { id: F.id, arena: F.pick, secs: F.secs }; stop(); history.replaceState(null, '', '#end');
  show('end', `<div class="pic"><canvas id="pic" aria-hidden="true" style="aspect-ratio:390/270"></canvas></div><h1 class="px" tabindex="-1" style="color:var(${won || winner < 0 ? '--sun' : '--blue'})">${winner < 0 ? 'A draw' : won ? 'You win' : esc(name) + ' wins'}</h1><p>${text}</p><div class="score" style="border-bottom:2px solid var(--line);padding-bottom:14px"><span>You and ${esc(name)}${net ? '' : ', on ' + esc(arena.name)}</span><b>${sc[0]}-${sc[1]}</b></div><div class="fill"></div><div class="stack">${net ? btn('Run it back', 'again', 'xl') + (won ? btn('Rub it in on WhatsApp', 'rub', 'cream') : btn('Change the arena', 'friend', 'cream')) : btn('Run it back', 'fight', 'xl') + (up ? btn(`Fight ${LEVEL[up]}`, 'up:' + up, 'cream') : btn('Change the arena', 'go:arena', 'cream'))}${btn('Home', 'go:home', 'dark')}</div>`, 'end');
  last = net ? { ...foe, them: name, score: sc, why } : null;
  paint($('pic'), 390, 270, c => { c.fillStyle = COL.sand; c.fillRect(0, 0, 390, 270); patch(c, won || winner < 0 ? ['bbbb.......bbbb', 'bbb.........bbb', 'bb...........bb', '', '', '', '', 'ww...........gg', 'wwww.......gggg', 'wwwwww...gggggg', 'wwwwww...gggggg'] : ['', '', '', '', '', '...bb.....b....', '...b......bb...', 'ss.b.......b.ss', 'ss..b.....bb.ss', 'sssbb.....b.sss', 'sssbbb...bbbsss']);
    if (won || winner < 0) tank(c, 195, 135, 130, 0); else { for (const [f, x, y, w] of [['#b9bfb4', 206, 8, 26], ['#8d948a', 178, 26, 40], ['#8d948a', 208, 52, 36], ['#5f665c', 170, 74, 56]]) { c.fillStyle = f; c.fillRect(x, y, w, w); } gen(c, 130, 112, 130, 130, 0, 1); } });
};

/* ---------- A fight with a friend ---------- */
// The server runs the real fight and sends the buttons both sides pressed. This phone runs the same rules on them (F.C),
// then plays a few steps ahead with its own buttons (F.S), so the tank answers the thumb at once.
let last = null, wait = null, ask = null, askTimer = 0, palList = null, secs = load('secs', 120);
const seen = S => F.side ? Sim.flip(S) : S, turnd = d => F.side && d >= 0 ? (d + 2) % 4 : d, MS = 1000 / HZ;
const beginNet = (m, S) => {
  stop(); layer(''); wait = ask = pend = null; F = { net: true, arena: m.arena, pick: m.arena.own ? m.arena : Math.max(0, ARENAS.findIndex(a => a.name === m.arena.name)), secs: m.secs, side: m.side, them: m.them, id: m.id, C: S, S: null, held: [], fire: false, tapFire: false, turn: -1, bits: [], count: 3, lag: 0, last: 0, paused: false, roll: [0, 0], told: '', off: [{ x: 0, y: 0 }, { x: 0, y: 0 }], mine: new Map(), out: [], theirs: -1, rate: 1, lead: 3, P: S.t, end: null };
  F.S = seen(S); board();
};
const run = ms => { // the fight carries on in ms from now, on the server. This phone starts a little earlier, so its buttons get there in time
  const f = F; f.hold = false; f.P = f.C.t; f.mine.clear(); f.out = []; f.shown = null; f.lag = 0; f.at = performance.now() + Math.max(0, ms - Net.rtt / 2 - 70); clearTimeout(f.wait); f.raf ||= requestAnimationFrame(netFrame); f.last = performance.now();
};
const netFrame = t => {
  const f = F; if (!f?.net) return; const go = t >= f.at && !f.hold && !f.end; let fresh = f.news; f.news = false;
  if (go) { f.on = true; f.lag = Math.min(f.lag + (t - Math.max(f.last, f.at)) * f.rate, 400); }
  f.last = t; if (go && f.C.t > f.P) { f.P = f.C.t; fresh = true; }
  while (go && f.lag >= MS) {
    f.lag -= MS; if (f.P - f.C.t > 28) { f.lag = 0; f.stuck = true; break; } f.stuck = false; f.P++; fresh = true; const i = press(); i.d = turnd(i.d); const b = Sim.pack(i); f.mine.set(f.P, b); if (!f.out.length) f.outAt = f.P; f.out.push(b); tick();
    if (f.out.length >= 2) { Net.send({ k: 'i', n: f.outAt, b: f.out }); f.out = []; }
  }
  if (fresh) guess(); for (const o of f.off) { o.x *= .84; o.y *= .84; }
  if (f.S) { hud(); draw(f.S.over || !go ? 1 : f.lag / MS); }
  $('tell') && f.stuck && !f.slow ? (f.slow = true, say('<b>Slow connection.</b> Hold on.', 9999)) : !f.stuck && f.slow && (f.slow = false, f.told = '', $('tell').textContent = '');
  if (f.end) { f.done ??= t; if (t - f.done > (f.end.S.over.why === 'left' ? 300 : 1300)) return result(); if (t - f.tock > MS || !f.tock) { f.tock = t; tick(); } }
  f.raf = requestAnimationFrame(netFrame);
};
const tick = () => { const f = F; for (const b of f.bits) { b.x += b.vx; b.y += b.vy; b.vy += .05; b.life--; } f.bits = f.bits.filter(b => b.life > 0); if (f.shake) f.shake--; if (f.flash && f.S.t > f.flash) { f.flash = null; $('flash').hidden = true; } if (f.quiet && f.S.t > f.quiet) { f.quiet = 0; f.told = ''; $('tell').textContent = ''; } };
const guess = () => { // from what the server has said, to now
  const f = F; if (f.end) { f.S = f.end.S; f.prev = snap(f.S); return; } let S = Sim.copy(f.C), prev = S;
  for (let n = S.t + 1; n <= f.P; n++) { prev = Sim.copy(S); const me = Sim.unpack(f.mine.get(n) || 0), them = { d: f.theirs, f: false }; Sim.step(S, f.side ? [them, me] : [me, them]); if (n > (f.heard || 0)) { f.heard = n; for (const e of S.ev) if (e.k === 'shot' && e.me === f.side) tone('square', 420, 110, .09, .045); } }
  const V = seen(S), O = seen(prev), h = f.shown; V.over = null;
  if (h) for (const i of [0, 1]) { const now = h.t === V.t ? V : h.t === O.t ? O : null, a = h.tanks[i]; if (now && !a.out && !now.tanks[i].out) { const x = f.off[i].x + a.x - now.tanks[i].x, y = f.off[i].y + a.y - now.tanks[i].y; f.off[i] = Math.abs(x) + Math.abs(y) > 70 ? { x: 0, y: 0 } : { x, y }; } }
  V.tanks.forEach((T, i) => { const o = O.tanks[i]; if (T.go && (T.x !== o.x || T.y !== o.y) && f.P !== f.rolled) f.roll[i] += T.fast ? 2 : 1; }); f.rolled = f.P;
  f.shown = { t: V.t, tanks: V.tanks.map(T => ({ x: T.x, y: T.y, out: T.out })) }; f.prev = snap(O); f.S = V;
};
const menu = on => { if (!F || F.end || F.hold) return; const o = $('over'); if (on && o.hidden === false) return; o.hidden = !on; o.innerHTML = on ? `<h2 class="px" tabindex="-1" style="font-size:26px">Leave?</h2><p>The fight is still on. If you leave, ${esc(F.them)} wins.</p>${btn('Keep fighting', 'resume')}<div style="height:6px"></div>${btn('Leave', 'quit', 'dark')}` : ''; };

/* ---------- Finding each other ---------- */
const layerBox = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'layer', hidden: true }));
const layer = html => { layerBox.hidden = !html; layerBox.innerHTML = html ? `<div class="box" role="alertdialog" aria-modal="true">${html}</div>` : ''; if (html) layerBox.querySelector('h2')?.focus?.(); };
const oops = text => layer(`<h2 tabindex="-1">${esc(text)}</h2>${btn('OK', 'shut')}`);
const secsLeft = o => Math.max(0, Math.ceil((o.ends - performance.now()) / 1000));
const ring = o => `<div class="ring" style="--p:${Math.min(100, (o.ends - performance.now()) / o.of * 100)}%"><div><b>${secsLeft(o)}</b><span>seconds</span></div></div>`;
const slot = (who, name, text, on = true) => `<div class="slot ${on ? who ? 'blue' : '' : 'none'}"><canvas data-tank="${who}" aria-hidden="true"></canvas><b>${esc(name)}</b><span>${text}</span></div>`;
const slots = () => { for (const e of app.querySelectorAll('[data-tank]')) paint(e, 96, 96, c => tank(c, 48, 48, 96, +e.dataset.tank)); };
const mapBox = map => { const e = $('askmap'); if (e) mini(e, map); };
const online = () => { const b = $('pf'); if (!b) return; const off = Net.tried && !Net.up; b.disabled = off; b.innerHTML = off ? '<span>Play a friend<small>Can\'t reach the game server</small></span>' : 'Play a friend'; const s = $('livestrip'); if (wait) { s.hidden = false; s.innerHTML = `<button class="new" data-act="go:room" style="min-height:60px"><span><b>${wait.them ? 'Waiting for ' + esc(wait.them) : 'Your link is open'}</b></span></button>`; } else s.hidden = true; };
const friendScore = () => { const f = palList?.find(f => f.score[0] + f.score[1]); return f ? `<div class="score"><span>You and ${esc(f.name)}</span><b>${f.score[0]}-${f.score[1]}</b></div>` : ''; };
const need = then => { if (load('name', '')) return true; after = then; go('you'); return false; }; let after = null;
Object.assign(screens, {
  you() {
    const n = load('name', ''); show('you', `${top(n ? 'Your name' : 'Name your tank driver', 'back')}${pend ? `<p style="font-size:19px">Be quick, ${esc(pend.them)} is waiting.</p>` : ''}<canvas data-tank="0" aria-hidden="true" style="width:120px;height:120px;align-self:center"></canvas><div><label class="label" for="nick" style="display:block">Nickname</label><input id="nick" type="text" maxlength="16" autocomplete="off" value="${esc(n)}"><p id="nerr" role="alert" style="margin-top:8px;color:#ff9d8a" hidden>Type a name first.</p><p style="margin-top:10px">The people you fight can see this, so don't use your full name or number.</p></div><div class="fill"></div>${btn(n ? 'Save it' : "I'm ready", 'nick', 'xl')}${n ? '<button class="link" data-act="wipeme">Delete my name, friends and scores</button>' : ''}`); slots(); if (!n) $('nick').focus();
  },
  invite() {
    if (!need('invite')) return; mode = 'friend'; const a = chosen(), l = palList || [];
    show('invite', `${top('Invite a friend', 'go:arena')}<div class="step"><canvas id="askmap" aria-hidden="true" style="width:84px;height:84px"></canvas><div>Fighting on<b style="display:block;font-size:20px;line-height:1.25">${esc(a.name)}</b></div></div>
      <div><p class="label">Battle time</p><div class="three">${[120, 180, 300].map(n => `<button aria-pressed="${n === secs}" data-act="secs:${n}">${n / 60} min</button>`).join('')}</div></div>
      <div><p class="label">Friends</p>${l.length ? l.map(f => sure === f.id ? `<div class="pal"><span><b>Remove ${esc(f.name)}?</b>They can't invite you unless you fight again.</span><button class="btn red" data-act="unpal:${f.id}">Remove</button><button class="btn cream" data-act="keeppal">Keep</button></div>` : `<div class="pal"><i class="${f.on ? 'on' : ''}"></i><button class="who" data-act="askpal:${f.id}" aria-label="${esc(f.name)}, options"><b>${esc(f.name)}</b>${f.busy ? 'In a fight' : f.on ? 'Online now' : 'Not here right now'} · ${f.score[0]}-${f.score[1]}</button>${f.on && !f.busy ? btn('Invite', 'dare:' + f.id) : ''}</div>`).join('') : '<p style="padding:10px 0">Nobody yet. Send a link. After one fight, you\'ll find each other here.</p>'}</div>
      <div class="fill"></div>${l.length ? '<p style="text-align:center">Someone not on the list?</p>' : ''}${btn('Send a link on WhatsApp', 'link', l.length ? 'cream' : 'xl')}`); mapBox(a.map);
  },
  room() {
    if (!wait) return go('home'); const w = wait, them = w.them || 'Your friend';
    show('room', `${top('Waiting', 'cancel')}<div class="two">${slot(0, load('name', 'You'), 'Ready')}${slot(1, them, w.held ? 'Getting ready' : w.joined ? 'Said yes' : 'Not here yet', !!w.joined)}</div><div id="ring" style="align-self:center">${ring(w)}</div><h2 class="px" style="font-size:28px;text-align:center">${w.joined ? 'They said yes' : 'Waiting for ' + esc(w.them || 'your friend')}</h2><p style="text-align:center">${esc(w.arena.name)}, ${w.secs / 60} minutes.<br>${w.joined ? 'It starts when you\'re both here.' : 'It starts when they accept.'}</p><div class="fill"></div>${w.link && !w.joined ? btn('Send the link again', 'share', 'cream') : ''}${btn('Cancel', 'cancel', 'dark')}`); slots();
  },
  asked() {
    if (!pend) return go('home'); const p = pend; show('asked', `<div class="mapbig"><canvas id="askmap" aria-hidden="true"></canvas></div><h1 class="px" tabindex="-1" style="font-size:clamp(24px,7.4vw,30px);color:var(--sun)">${p.arena.own ? `${esc(p.them)}: beat me in ${esc(p.arena.name)}` : `${esc(p.them)} wants to fight you`}</h1><p style="font-size:19px">${p.arena.own ? 'They built this arena.' : esc(p.arena.name) + '.'} ${p.secs / 60} minutes. Blow up their generator before they get yours.</p><p id="askleft" style="font-weight:700"></p><div class="fill"></div>${btn('Accept', 'yes', 'xl')}${btn('Not now', 'no', 'dark')}`); mapBox(p.arena.map); clock();
  },
  gone() { const g = lostTo || {}; show('gone', `${top('No answer', 'go:home')}<div class="two">${slot(0, load('name', 'You'), 'Ready')}${slot(1, g.them || 'Your friend', 'Not here', false)}</div><h2 class="px" style="font-size:28px;text-align:center">${g.why === 'nobody' && !g.them ? 'Nobody came' : esc(g.them || 'Your friend') + ' isn\'t available'}</h2><p style="text-align:center">${{ nobody: g.them ? 'No answer in 30 seconds.' : 'Nobody accepted in 2 minutes.', no: 'They tapped Not now.', busy: 'They\'re in a fight.', away: 'They\'re not here right now.', gone: 'They said yes, but didn\'t come back.' }[g.why] || ''}</p><div class="fill"></div>${g.id && g.why !== 'away' ? btn('Try again', 'dare:' + g.id, 'xl') : ''}${btn(g.id ? 'Invite someone else' : 'Try again', 'go:invite', g.id && g.why !== 'away' ? 'cream' : 'xl')}${btn('Home', 'go:home', 'dark')}`); slots(); },
});
let lostTo = null;
const clock = () => { // the seconds on screen
  const r = $('ring'); if (r && wait) r.innerHTML = ring(wait); const a = $('askleft'); if (a && pend) a.textContent = secsLeft(pend) + ' seconds to answer'; const b = $('asksecs'); if (b && ask) b.textContent = secsLeft(ask); const p = $('awaysecs'); if (p && F?.away) p.textContent = secsLeft(F.away);
  if (ask && ask.ends < performance.now()) { ask = null; layer(''); }
}; setInterval(clock, 500);
const got = m => ({ ...m, ends: performance.now() + m.ms, of: Math.max(m.ms, 1) });
let due = null; const sendSoon = m => { if (Net.send(m)) return; Net.now(); clearTimeout(due?.timer); due = { m, timer: setTimeout(() => { due = null; linkNow = false; layer(''); oops("Can't connect. Check your data and try again."); }, 9000) }; layer('<h2 tabindex="-1">Connecting…</h2>'); };
const link = () => location.origin + location.pathname + '?f=' + wait.code;
const share = async () => { const t = wait.arena.own ? `I built an arena and nobody can beat me in it. Try: ${link()}` : `Come and fight me on ${wait.arena.name}, now: ${link()}`; try { if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({ text: t }); } catch (e) { if (e.name === 'AbortError') return; } open('https://wa.me/?text=' + encodeURIComponent(t), '_blank', 'noopener'); };
const yes = p => { pend = p; Net.send({ k: 'hold', code: p.code }); if (!need('yes')) return; if (!load('told', false)) return go('how'); layer(''); sendSoon({ k: 'accept', code: p.code }); };
Net.on('up', () => { online(); const n = load('name', ''); if (n) Net.send({ k: 'name', name: n }); if (due) { clearTimeout(due.timer); layer(''); Net.send(due.m); due = null; } const f = new URLSearchParams(location.search).get('f'); if (f && /^[0-9a-f]{10}$/.test(f)) { Net.send({ k: 'open', code: f }); history.replaceState(null, '', location.pathname + location.hash); } if (document.hidden) Net.send({ k: 'away' }); });
Net.on('down', () => { online(); if (F?.net && !F.end) { F.hold = true; F.away = null; const o = $('over'); o.hidden = false; o.innerHTML = '<h2 class="px" style="font-size:26px">No connection</h2><p>Trying to get you back. After 15 seconds, ' + esc(F.them) + ' wins.</p><p>Check your data.</p>'; } });
Net.on('idle', () => { if (wait) { wait = null; if (now === 'room') go('home'); } if (F?.net && !F.end) { stop(); go('home'); oops('That fight has ended.'); } });
Net.on('elsewhere', () => { stop(); wait = null; go('home'); oops('You opened the game somewhere else. Reload this page to play here.'); });
Net.on('friends', m => { palList = m.list; if (now === 'invite') { const y = scrollY; screens.invite(); scrollTo(0, y); } else if (now === 'home') { const e = app.querySelector('.score'), h = friendScore(); if (h && e) e.outerHTML = h; } });
Net.on('you', () => {}); Net.on('oops', m => oops(m.text));
Net.on('wait', m => { wait = got({ ...m }); if (m.joined || now === 'room') { if (!F) go('room'); } else if (!F || F.over) { go('room'); if (m.link && linkNow) { linkNow = false; share(); } } }); let linkNow = false;
Net.on('held', m => { if (wait) { wait = got({ ...wait, ms: m.ms, held: true }); if (now === 'room') screens.room(); } });
Net.on('ask', m => {
  const a = got(m); if (m.byLink) { pend = a; return go('asked'); } if (F?.net) return; if (F?.on) pause(true); ask = a; tone('square', 520, 540, .1, .05); tone('square', 780, 800, .14, .05, .12); buzz([60, 60, 60]);
  layer(`<div class="spread"><h2 tabindex="-1">${m.again ? `${esc(m.them)} wants a rematch` : `${esc(m.them)} wants to fight you`}</h2><b id="asksecs">${secsLeft(a)}</b></div><p>${esc(m.arena.name)}${m.arena.own ? ', which they built' : ''}. ${m.secs / 60} minutes.${m.score[0] + m.score[1] ? ` It's ${m.score[0]}-${m.score[1]}.` : ''}</p>${btn(m.again ? 'Run it back' : 'Accept', 'yes')}${btn('Not now', 'no', 'cream')}`);
});
Net.on('gone', m => {
  if (ask?.code === m.code && m.code) { ask = null; layer(''); if (m.why === 'cancelled') return; } const was = wait && (!m.code || wait.code === m.code); if (was) wait = null;
  if (m.why === 'late' || m.why === 'taken') { if (pend?.code === m.code) pend = null; if (F) return; go('home'); return oops(m.why === 'taken' ? 'Someone else got to this fight first.' : "Too late. They're not waiting any more."); }
  if (m.why === 'cancelled') { if (pend?.code === m.code) { pend = null; go('home'); oops('They cancelled this fight.'); } return; }
  lostTo = m; if (was || now === 'room' || now === 'invite' || now === 'end' || now === 'gone') go('gone');
});
Net.on('start', m => {
  const S = Sim.create({ map: m.arena.map, secs: m.secs, seed: m.seed }), at = performance.now() + m.in - Net.rtt / 2; stop(); layer(''); wait = ask = pend = null;
  show('ready', `${top('Both ready', 'quit')}<div class="two">${slot(0, load('name', 'You'), 'Ready')}${slot(1, m.them, 'Ready')}</div><h2 class="px" style="font-size:36px;text-align:center">${esc(m.them)}<br>is here!</h2><div class="score" style="border-bottom:2px solid var(--line);padding-bottom:14px"><span>You and ${esc(m.them)}</span><b>${m.score[0]}-${m.score[1]}</b></div><p style="text-align:center">You're always yellow, at the bottom.</p><div class="fill"></div><p style="text-align:center">Starting in a moment</p>`); slots(); tone('square', 520, 540, .1, .05);
  clearTimeout(readyTimer); readyTimer = setTimeout(() => { if (now !== 'ready') return; beginNet(m, S); F.at = at; countNet(); }, Math.max(0, m.ready - Net.rtt / 2));
}); let readyTimer = 0;
const countNet = () => { const f = F; if (!f?.net || f.hold) return; const left = f.at - performance.now(), o = $('over'); if (left <= 60) { o.hidden = true; o.innerHTML = ''; tone('square', 660, 650, .25, .06); run(left); return; } const n = Math.min(3, Math.ceil(left / 800)); if (f.shownN !== n) { f.shownN = n; o.hidden = false; o.innerHTML = `<p>${esc(f.arena.name)}</p><p class="px num">${n}</p><p style="font-size:20px;font-weight:700">${esc(load('name', 'You'))} vs ${esc(f.them)}</p>`; tone('square', 330, 320, .12, .05); } f.wait = setTimeout(countNet, 40); };
const catchUp = () => { const t = performance.now(); if (t - (F.asked || -9999) > 1500) { F.asked = t; Net.send({ k: 'sync' }); } }; // ask for the whole picture, but not again while it's on its way
const adopt = (m, S) => { if (!F?.net || F.end) { clearTimeout(readyTimer); beginNet(m, S); } F.C = S; F.news = true; F.shown = null; F.heard = S.t; F.off = [{ x: 0, y: 0 }, { x: 0, y: 0 }]; F.away = null; };
Net.on('state', m => { const live = F?.net && !F.hold && !F.end && F.on; adopt(m, m.S); if (live && m.in < 100) { F.P = Math.max(F.P, m.S.t); return; } const o = $('over'); o.hidden = false; o.innerHTML = '<p class="px" style="font-size:30px">Carry on</p>'; run(m.in); F.wait = setTimeout(() => { if (F?.net && !F.hold) { $('over').hidden = true; $('over').innerHTML = ''; } }, Math.max(0, m.in - 200)); });
Net.on('pause', m => { if (now === 'ready') return; if (!F?.net || F.end) return; F.hold = true; F.away = got({ ms: m.ms }); const o = $('over'); o.hidden = false; o.innerHTML = `<b id="awaysecs" style="font-size:54px;color:var(--sun);line-height:1">${secsLeft(F.away)}</b><h2 class="px" style="font-size:26px">${m.you ? 'No connection' : esc(m.them) + ' lost connection'}</h2><p>The fight is paused. ${m.you ? `Trying to get you back, or ${esc(F.them)} wins.` : "If they're not back in time, you win."}</p>`; });
Net.on('t', m => {
  const f = F; if (!f?.net || f.end) return; for (let j = 0; j < m.i.length; j += 2) { const n = m.n + j / 2; if (n <= f.C.t) continue; if (n !== f.C.t + 1) { catchUp(); return; } const I = [Sim.unpack(m.i[j]), Sim.unpack(m.i[j + 1])]; Sim.step(f.C, I); f.theirs = I[1 - f.side].d; f.mine.delete(n); const V = seen(f.C); V.ev = V.ev.filter(e => !(e.k === 'shot' && e.me === 0)); hear(V); }
  f.news = true; f.lead += (m.l - f.lead) * .12; f.rate = f.lead < 2 ? 1.08 : f.lead > 5 ? .95 : f.lead > 3.5 ? .985 : 1;
  if (m.h !== undefined && Sim.hash(f.C) !== m.h) { f.bad = (f.bad || 0) + 1; catchUp(); }
});
Net.on('end', m => { const f = F; if (!f?.net) { if (now === 'ready') { go('home'); oops('They left.'); } return; } const S = Sim.copy(f.C); if (m.over) S.over = m.over; if (!S.over) { S.over = { winner: -1, why: 'draw', left: 0 }; } f.end = { S: seen(S), score: m.score }; f.S = f.end.S; f.prev = snap(f.S); f.hold = false; const o = $('over'); if (o) { o.hidden = true; o.innerHTML = ''; } f.raf ||= requestAnimationFrame(netFrame); });
Net.on('forgot', () => { for (const k of ['name', 'id', 'mine', 'score', 'arena']) try { localStorage.removeItem('tank-' + k); } catch {} location.href = location.pathname; });
const rub = () => { // the picture for WhatsApp
  const e = document.createElement('canvas'); e.width = e.height = 960; const c = e.getContext('2d'); c.scale(2, 2); c.fillStyle = COL.sand; c.fillRect(0, 0, 480, 480); patch(c, ['bbb............bbbb', 'bb..............bbb', 'b................bb', '', '', '', '', '', '', '', '', 'gg..............www', 'ggg............wwww', 'gggg..........wwwww']); tank(c, 119, 285, 118, 0, 1); c.fillStyle = COL.dark; c.fillRect(190, 274, 26, 12); blast(c, 351, 279, 150); gen(c, 318, 246, 66, 66, 1);
  c.textAlign = 'center'; const fit = (t, y, n, f) => { do c.font = `700 ${n}px ${f}`; while (c.measureText(t).width > 440 && n-- > 14); c.fillText(t, 240, y); }; fit('I BLEW UP', 84, 40, 'Silkscreen'); fit(last.them.toUpperCase() + "'S GEN", 130, 40, 'Silkscreen'); fit(`${load('name', 'Me')} ${last.score[0]}-${last.score[1]} ${last.them}`, 172, 24, '"Chakra Petch"'); c.fillStyle = COL.dark; c.fillRect(0, 392, 480, 88); c.textAlign = 'left'; c.font = '700 26px "Chakra Petch"'; c.fillStyle = COL.sun; c.fillText("You're next", 26, 445); c.textAlign = 'right'; c.font = '500 20px "Chakra Petch"'; c.fillStyle = COL.cream; c.fillText('Made by heyGo', 454, 444);
  const t = `I beat ${last.them} ${last.score[0]}-${last.score[1]}. You're next: ${location.origin + location.pathname}`; e.toBlob(async b => { const f = new File([b], 'tank-game.png', { type: 'image/png' }); try { if (navigator.canShare?.({ files: [f] })) return await navigator.share({ files: [f], text: t }); } catch (x) { if (x.name === 'AbortError') return; } open('https://wa.me/?text=' + encodeURIComponent(t), '_blank', 'noopener'); });
};

/* ---------- Buttons ---------- */
const acts = {
  play: () => { mode = 'bot'; go(load('told', false) ? 'arena' : 'how'); }, told: () => { const first = !load('told', false); save('told', true); if (pend) yes(pend); else if (first) begin(); else go('home'); },
  friend: () => { mode = 'friend'; go('arena'); }, secs: n => { secs = +n; save('secs', secs); screens.invite(); }, link: () => { linkNow = true; sendSoon({ k: 'invite', arena: pick(), secs }); }, dare: id => { sendSoon({ k: 'invite', to: id, arena: pick(), secs }); },
  share: () => share(), cancel: () => { Net.send({ k: 'cancel' }); wait = null; go(mode === 'friend' ? 'invite' : 'home'); }, yes: () => { const p = ask || pend; ask = null; layer(''); if (p) yes(p); }, no: () => { const p = ask || pend; ask = null; layer(''); if (p) Net.send({ k: 'no', code: p.code }); if (pend) { pend = null; go('home'); } }, shut: () => layer(''),
  again: () => { if (!last) return go('home'); sendSoon({ k: 'invite', to: last.id, arena: last.arena.own ? { name: last.arena.name, map: last.arena.map } : last.arena, secs: last.secs, again: true }); }, rub: () => last && rub(), quit: () => { clearTimeout(readyTimer); Net.send({ k: 'quit' }); if (!F?.net) go('home'); },
  nick: () => { const n = $('nick').value.trim().replace(/\s+/g, ' ').slice(0, 16); if (!n) { $('nerr').hidden = false; return $('nick').focus(); } save('name', n); Net.send({ k: 'name', name: n }); const t = after; after = null; if (t === 'yes' && pend) yes(pend); else go(t || 'home'); }, wipeme: () => layer(`<h2 tabindex="-1">Delete everything?</h2><p>Your name, friends, scores and arenas will be gone for good.</p>${btn('Delete', 'wipeyes', 'red')}${btn('Keep it', 'shut', 'cream')}`), wipeyes: () => { if (!Net.send({ k: 'forget' })) oops('No connection. Try again in a moment.'); },
  askpal: id => { sure = id; screens.invite(); }, keeppal: () => { sure = null; screens.invite(); }, unpal: id => { sure = null; Net.send({ k: 'unfriend', id }); }, fight: begin, up: k => { save('level', k); begin(); },
  sound: () => { save('sound', !load('sound', true)); screens.home(); wake(); tone('square', 520, 540, .1, .05); }, back: () => history.back(),
  tab: i => { tab = +i; sure = null; screens.arena(); }, pick: id => { save('arena', isNaN(id) ? id : +id); screens.arena(); }, level: k => { save('level', k); screens.arena(); },
  ask: id => { sure = id; screens.arena(); }, keep: () => { sure = null; screens.arena(); }, del: id => { save('mine', load('mine', []).filter(a => a.id !== id)); if (load('arena', 0) === id) save('arena', 0); sure = null; tab = 1; screens.arena(); },
  build: () => { draft = null; go('build'); }, edit: id => { const a = mine().find(a => a.id === id); if (a) { draft = { ...a, tool: 'b' }; go('build'); } }, tool: k => { draft.tool = k; for (const b of app.querySelectorAll('.tools button')) b.setAttribute('aria-pressed', b.dataset.act === 'tool:' + k); },
  wipe: () => { draft.map = draft.map.map((r, y) => [...r].map((k, x) => Sim.fixed(x, y) ? k : '.').join('')); drawBuild(); }, name: () => go('name'),
  keepit: then => { const n = $('aname').value.trim().replace(/\s+/g, ' ').slice(0, 20); if (!n) { $('nerr').hidden = false; return $('aname').focus(); } const all = load('mine', []), a = { id: draft.id || 'a' + Date.now().toString(36), name: n, map: draft.map }; const i = all.findIndex(x => x.id === a.id); if (i < 0) all.push(a); else all[i] = a; save('mine', all); save('arena', a.id); draft = null; tab = null; if (then === 'fight') begin(); else go(then || 'arena'); },
  pause: () => pause(true), resume: () => pause(false), go,
};
const pick = () => { const a = chosen(), i = ARENAS.indexOf(a); return i >= 0 ? i : { name: a.name, map: a.map }; };
document.body.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; wake(); const [a, ...r] = b.dataset.act.split(':'); if (a === 'go') { sure = null; if (r[0] === 'arena') tab = null; } acts[a]?.(r.join(':')); });
addEventListener('popstate', () => { if (F?.net && !F.end) { history.pushState(null, '', '#fight'); return menu(true); } stop(); const n = location.hash.slice(1); (n === 'fight' || n === 'end' ? screens.arena : screens[n] || screens.home)(); });
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (now === 'fight') draw(1); else if (now === 'home' || now === 'arena' || now === 'how' || now === 'power') screens[now](); else if (now === 'build') drawBuild(); }, 150); });
const first = location.hash.slice(1); (['how', 'power', 'arena', 'build', 'you'].includes(first) ? screens[first] : screens.home)();
if (!['', '#how', '#power', '#arena', '#build', '#you'].includes(location.hash)) history.replaceState(null, '', '#home');
Net.open();
})();
