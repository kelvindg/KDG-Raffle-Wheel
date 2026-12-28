# KDG Zip Wheel

A dark-mode, animated spinning wheel that runs entirely in your browser. It is a single HTML file with no dependencies and no server, and nothing you type is uploaded.

## Features
- **Modern pure-black theme**: flat panels, Inter type, crisp white accents, no gradients.
- **Long, fast spins.** You can set the spin time (4–36 s) and the top speed (2–18 rev/s); the defaults (20 s, 10 rev/s) sit dead centre of both sliders. Each spin speeds up, holds full speed, then slows down for a long, tense finish.
- **Sharp at any resolution**: the wheel is redrawn as vector shapes and text every frame at 2–3× the screen resolution, never a rotated bitmap.
- **Motion blur**, a spring-loaded pointer that flicks on every peg, tick sounds, a whoosh, a win fanfare and confetti.
- **Secure randomness.** The winner is drawn with `crypto.getRandomValues()` using rejection sampling, so there is no modulo bias. The landing spot inside the winner's slice is also random.
- **Built-in fairness test** runs 100,000 draws and shows expected vs. actual odds with a chi-square p-value.
- **Weighted tickets**: write `Name x3` to give someone 3 tickets.
- Shuffle, sort, dedupe, and import from TXT/CSV.
- **Presets**: **Sample** loads 26 names; **Decision** loads a Yes/No wheel — ten of each, alternating, 20 slices — and titles the wheel `DECISION`.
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

## Draw receipt
Every spin is logged — kept **and** discarded — in the **Draw receipt** panel: spin number, UTC time,
winner, entry count, ticket count, whether it was kept (and why not, e.g. *spin again*), and the
SHA-256 of the exact entry list it was drawn from. A result is only added to the receipt once it is
kept or discarded, so nothing can be both kept and quietly re-spun.

- **Receipt CSV** downloads the full log; **Copy** puts a readable version on the clipboard.
- The winners CSV also carries `Spin` and `Entry-list SHA-256` columns.
- Clear the receipt whenever you like — kept winners stay in the winner list.

The hash is `sha256(JSON.stringify([[name, tickets], …]))` of the list as drawn, so a published entry
list and a published receipt can be checked by anyone:

```bash
node tests/verify-receipt.js wheel-receipt-2026-12-22.csv entries.txt
```

That re-hashes the entry file, reports which spins were drawn from it, and flags rows drawn from a
different list (entries changed between spins). Editing the list after the fact no longer matches.

**The one limit that remains:** the receipt lives in the organiser's browser. It proves the maths and
pins the entry list, but it is only as trustworthy as the moment you publish it — download or paste it
somewhere public before the browser is cleared. For anything with money attached, publish the entry
list and the receipt together.

## Audit the draw yourself
The RNG, ticket parser, entry-list hash and receipt logic are tested outside the browser with the
shipped code copied verbatim into `tests/fairness-audit.js` (16 checks: `randInt` uniformity at 7
moduli, exact ticket weighting, the 26-name default list, single-entry certainty, ticket-parser edge
cases, 53-bit `randFloat`, no `Math.random` on the draw path, the page's SHA-256 matched against
Node for inputs from 0 to 100 kB, the entry-list hash, and the Decision preset staying 20 alternating
slices with an exact 50/50 split):

```bash
node tests/fairness-audit.js     # exits non-zero on any failed check
```

Fairness limits worth stating plainly: the draw happens in the organiser's own browser, so it proves
the *maths* is unbiased, not that the entry list or the kept result was never edited. For anything
with money attached, publish the entry list (or its hash) and export the winner history.
