# Tanker

A quick tank fight for phones, made by heyGo. Protect your generator and blow up theirs. "Tank Game" is a working title.

**Works now:** playing a friend live on two phones, fighting the computer (Easy, Tough, Boss), three Lagos arenas, and arenas you build yourself.
**Not built yet:** four players. The design is on the canvas.

## Run it

It needs Node.js 18 or newer. One command starts both the website and the game server:

    npm install
    npm start

Open http://localhost:8080. Or with Docker:

    docker build -t tanker .
    docker run -d --restart unless-stopped -p 8080:8080 -v tanker-data:/app/data tanker

`/health` shows how many people are here and how many fights are on.

### On a server

Put it behind HTTPS on its own address, like `tank-test.example.com`. WhatsApp sharing with a picture needs HTTPS. The web server in front must pass WebSockets through and keep the address. For nginx:

    location / {
      proxy_pass http://127.0.0.1:8080;
      proxy_http_version 1.1;
      proxy_set_header Upgrade $http_upgrade;
      proxy_set_header Connection "upgrade";
      proxy_set_header Host $host;
      proxy_set_header X-Forwarded-For $remote_addr;
      proxy_read_timeout 120s;
    }

Then start the game with `PROXY=1`, so it sees each person's own address.

| Setting | What it does | Normally |
|---|---|---|
| `PORT` | the port | 8080 |
| `DATA` | the file with names, friends and scores | `data/store.json` |
| `PROXY` | set to 1 behind nginx or similar, never otherwise | off |
| `PER_IP` | the most connections from one internet address. Many phones on one network can share an address | 400 |
| `ORIGINS` | other websites allowed to connect, separated by commas, like `https://heygo.ng` | none |

Run only one copy: fights are kept in its memory. Restarting it ends the fights that are on, but names, friends and scores are kept. Back up `DATA`.

If the website is served from somewhere else, set `window.TANK_SERVER = 'wss://the-server/ws'` before `net.js` in `index.html`, and add that website to `ORIGINS`. Opened without a game server, playing alone still works.

Phone: arrows on the left, fire on the right. Keyboard: arrow keys or WASD, space to fire, P to pause.

## The rules

- 2 minutes. Each side has 3 tanks and a generator that takes 3 hits.
- After a hit, a generator can't be hit again for 3 seconds, so there's time to run back and defend.
- A brick takes two shots. Steel stays up. Shots cross water, tanks don't. Bushes hide tanks.
- Two shots that meet cancel out. Your own shots can't hurt your own generator.
- A lost tank comes back after 3 seconds and is safe for 2 more.
- Every 20 seconds a power-up drops in the middle, unless one is still waiting there: Full tank (twice as fast), Go-slow (the other tank at half speed), Burglary proof (iron bars on your generator), Agbara (nothing can hurt you) or Strong shot (breaks steel).
- NEPA can take light at any time after the first 20 seconds. It's random: about 1 fight in 4 has none, and 1 in 10 has three or more. It lasts 3 to 10 seconds, for both sides at once. You see only what's near your tank or a generator, and shots in the air. The computer sees no more than you do. The numbers are in `NEPA` in `sim.js`.
- When time is up, the side with more tanks wins. If that's equal, the next hit wins. After one more minute it's a draw.
- Every arena is the same map turned round, so both sides are equal. A blocked arena can't be saved.

## Files

- `public/sim.js`: the rules and the arenas. It uses no screen, clock or random numbers of its own: the same start and the same buttons always give the same fight. That lets a server run the same file as the referee when two phones play.
- `public/bot.js`: the computer tank. It presses the same buttons a person does. How good each level is, is set in `LEVELS` at the top.
- `public/app.js`, `app.css`, `index.html`: the screens, drawing, sound and controls.
- `public/net.js`: the phone's line to the server. It reconnects by itself.
- `server.js`: the website, invites, and the referee.
- `test-server.js`: `node test-server.js` checks the server with pretend phones, including 20 fights at once.
- `test.js`: `node test.js` checks the rules, then plays 480 computer fights and shows who won and how long they took.

Raise the `?v=` numbers in `index.html` when you change a file, or phones may keep the old one.

Scores against the computer and built arenas are saved on the phone only. An arena you built goes to the server only while that invite or fight lasts.

## Playing a friend: how it works

- **Invite:** a WhatsApp link works for 2 minutes and one person. After one fight you're on each other's list and can invite directly, with 30 seconds to answer. Strangers can't invite you, 3 unanswered invites in 10 minutes is the most, and anyone can be removed from the list.
- **The server is the referee.** Phones only send which buttons are down. It runs `sim.js` 30 times a second and sends both phones the buttons that counted.
- **Your tank answers at once.** Each phone runs the same rules a few steps ahead with its own buttons, then corrects itself when the server answers. This hides a slow connection up to a point: around half a second of delay is playable, close to a second is not fair. Every 2 seconds it compares its fight with the server's.
- **Lost connection:** the fight pauses for 15 seconds (30 in total per person). Not back in time, or leaving, loses. Reloading the page brings you back into the fight.
- **What's kept:** a nickname, who you've fought and the scores, tied to a random number on the phone. No phone numbers. "Your name" has a button that deletes it all. Anyone unseen for 180 days is deleted.

The fonts, Silkscreen and Chakra Petch, are under the SIL Open Font License (`public/fonts/LICENSE.txt`).
