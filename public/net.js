// The line to the game server. It reconnects by itself. Net.on(kind, handler), Net.send(message).
(() => {
  const load = k => { try { return JSON.parse(localStorage.getItem('tank-' + k)); } catch { return null; } }, save = (k, v) => { try { localStorage.setItem('tank-' + k, JSON.stringify(v)); } catch {} };
  let id = load('id'); if (typeof id !== 'string' || !/^[0-9a-f]{32}$/.test(id)) { id = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''); save('id', id); }
  const url = window.TANK_SERVER || location.origin.replace(/^http/, 'ws') + location.pathname.replace(/[^/]*$/, '') + 'ws', on = {};
  let ws = null, tries = 0, timer = 0, want = false, dead = 0;
  const Net = { up: false, rtt: 120, tried: false, on: (k, f) => { on[k] = f; }, send: m => { if (Net.up && ws.readyState === 1) { ws.send(JSON.stringify(m)); return true; } return false; },
    open: () => { want = true; if (!ws) dial(); }, now: () => { tries = 0; if (want && !ws) { clearTimeout(timer); dial(); } }, stop: () => { want = false; ws?.close(); } };
  const say = (k, m) => on[k]?.(m);
  const dial = () => {
    clearTimeout(timer); let s; try { s = ws = new WebSocket(url); } catch { ws = null; Net.tried = true; return say('down'); }
    const slow = setTimeout(() => s.close(), 8000);
    s.onopen = () => { s.send(JSON.stringify({ k: 'hello', id, name: load('name') || '' })); };
    s.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } dead = performance.now(); if (m.k === 'hi') { clearTimeout(slow); Net.up = Net.tried = true; tries = 0; ping(); say('up'); } else if (m.k === 'pong') { const r = performance.now() - m.t; Net.rtt = r < Net.rtt ? r * .6 + Net.rtt * .4 : Net.rtt * .85 + r * .15; return; } else if (m.k === 'elsewhere') want = false; say(m.k, m); };
    s.onclose = () => { clearTimeout(slow); if (ws !== s) return; ws = null; const was = Net.up; Net.up = false; const first = !Net.tried; Net.tried = true; if (was || first) say('down'); if (want) timer = setTimeout(dial, Math.min(15000, 400 * 2 ** tries++) * (.8 + Math.random() * .4)); };
  };
  const ping = () => Net.send({ k: 'ping', t: performance.now() });
  setInterval(() => { if (!Net.up) return; if (performance.now() - dead > 9000 && !document.hidden) { const s = ws; ws = null; Net.up = false; s.onclose = null; s.close(); say('down'); return Net.now(); } ping(); }, 2500);
  addEventListener('online', Net.now); document.addEventListener('visibilitychange', () => { if (!document.hidden) { dead = Math.max(dead, performance.now() - 5000); Net.now(); } });
  window.Net = Net;
})();
