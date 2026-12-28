# Tanker

A quick tank fight for phones, made by heyGo. Protect your generator and blow up theirs. "Tank Game" is a working title.

**Works now:** fighting the computer (Easy, Tough, Boss) in three Lagos arenas, or in arenas you build yourself.
**Not built yet:** playing a friend, names, invites, sharing on WhatsApp and four players. The design for these is on the canvas.

## Run it

It's a plain website with no build step. Serve the `public` folder with any web server, for example:

    npx serve public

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
- `test.js`: `node test.js` checks the rules, then plays 480 computer fights and shows who won and how long they took.

Raise the `?v=` numbers in `index.html` when you change a file, or phones may keep the old one.

Scores and built arenas are saved on the phone only.

## Playing a friend: what it needs

Both phones have to swap buttons many times a second, so it needs a small server that keeps connections open (WebSockets). Ordinary PHP hosting can't do that.

The fonts, Silkscreen and Chakra Petch, are under the SIL Open Font License (`public/fonts/LICENSE.txt`).
