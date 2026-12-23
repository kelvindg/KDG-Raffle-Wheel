# KDG Raffle Wheel

A dark-mode, animated raffle wheel that runs entirely in your browser. It is a single HTML file with no dependencies and no server, and nothing you type is uploaded.

## Features
- **Modern pure-black theme**: flat panels, Inter type, crisp white accents, no gradients.
- **Long, fast spins.** You can set the spin time (4–36 s) and the top speed (2–18 rev/s); the defaults (20 s, 10 rev/s) sit dead centre of both sliders. Each spin speeds up, holds full speed, then slows down for a long, tense finish.
- **Sharp at any resolution**: the wheel is redrawn as vector shapes and text every frame at 2–3× the screen resolution, never a rotated bitmap.
- **Motion blur**, a spring-loaded pointer that flicks on every peg, tick sounds, a whoosh, a win fanfare and confetti.
- **Secure randomness.** The winner is drawn with `crypto.getRandomValues()` using rejection sampling, so there is no modulo bias. The landing spot inside the winner's slice is also random.
- **Built-in fairness test** runs 100,000 draws and shows expected vs. actual odds with a chi-square p-value.
- **Weighted tickets**: write `Name x3` to give someone 3 tickets.
- Shuffle, sort, dedupe, and import from TXT/CSV.
- Option to remove each winner after the spin, a winner history, and copy or CSV export of that history.
- Keyboard shortcuts: **Space** spins, **F** toggles fullscreen. Entries and settings are saved in localStorage.

## Use
Open `index.html` in any modern browser, or use the live site:

- **https://wheel.d3guzman.com** (custom domain)
- https://kdg-raffle-wheel.pages.dev (Cloudflare Pages alias)

## Deploy
The site is a single `index.html` deployed to Cloudflare Pages:

```bash
./deploy.sh    # stages index.html + _headers into .deploy/ and runs `wrangler pages deploy`
```

`_headers` carries the security headers and CSP for the deployed copy. Auth is
wrangler OAuth — do not export `CLOUDFLARE_API_TOKEN`.

## How fairness works
1. When you press spin, the winner is chosen first: `randInt(totalTickets)` draws from `crypto.getRandomValues`, with rejection sampling so every ticket is equally likely.
2. The animation is then calculated so the wheel stops at a random point inside that winner's slice.
3. The pointer result therefore always matches the secure draw. The animation shows the result; it does not decide it.

## Audit the draw yourself
The RNG and ticket logic are tested outside the browser with the shipped code copied verbatim into
`tests/fairness-audit.js` (13 checks: `randInt` uniformity at 7 moduli, exact ticket weighting, the
26-name default list, single-entry certainty, ticket-parser edge cases, 53-bit `randFloat`, and a
static check that the draw path contains no `Math.random`):

```bash
node tests/fairness-audit.js     # exits non-zero on any failed check
```

Fairness limits worth stating plainly: the draw happens in the organiser's own browser, so it proves
the *maths* is unbiased, not that the entry list or the kept result was never edited. For anything
with money attached, publish the entry list (or its hash) and export the winner history.
