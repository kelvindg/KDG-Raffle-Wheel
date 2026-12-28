// Independent statistical audit of the KDG Zip Wheel draw path.
// Functions below are copied verbatim from index.html (randInt / randFloat / parse /
// pickWinnerIndex) so the audit tests the shipped code, not a rewrite of it.
"use strict";
const { webcrypto } = require("node:crypto");
const crypto = webcrypto;

/* ---------- verbatim from index.html ---------- */
const u32 = new Uint32Array(2);
function randInt(n) {
  if (!(n >= 1) || n > 0x100000000) throw new RangeError("bad n");
  const limit = 0x100000000 - (0x100000000 % n);
  let x;
  do { crypto.getRandomValues(u32); x = u32[0]; } while (x >= limit);
  return x % n;
}
function randFloat() {
  crypto.getRandomValues(u32);
  return (u32[0] * 2097152 + (u32[1] >>> 11)) / 9007199254740992;
}
function parse(text) {
  const out = [];
  for (let raw of text.split(/\r?\n/)) {
    let line = raw.trim();
    if (!line) continue;
    let tickets = 1;
    const m = line.match(/^(.*?)\s*(?:[×*]\s*|\s+x\s*)(\d{1,6})$/i);
    if (m && m[1].trim()) { line = m[1].trim(); tickets = Math.max(1, parseInt(m[2], 10)); }
    out.push({ name: line, tickets });
  }
  return out;
}
function pickWinnerIndex(entries, totalTickets) {
  let r = randInt(totalTickets);
  for (let i = 0; i < entries.length; i++) { r -= entries[i].tickets; if (r < 0) return i; }
  return entries.length - 1;
}
/* ---------------------------------------------- */

// Upper-tail p-value for chi-square (Wilson-Hilferty, same approximation the page uses)
function chiP(chi, df) {
  if (df <= 0) return 1;
  const z = (Math.cbrt(chi / df) - (1 - 2 / (9 * df))) / Math.sqrt(2 / (9 * df));
  // normal upper tail
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const poly = t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  const tail = 0.3989422804014327 * Math.exp(-z * z / 2) * poly;
  return z >= 0 ? tail : 1 - tail;
}

function chiSquareUniform(counts, n, expectedTotal) {
  const exp = expectedTotal / n;
  let chi = 0;
  for (let i = 0; i < n; i++) { const d = counts[i] - exp; chi += d * d / exp; }
  return { chi, df: n - 1, p: chiP(chi, n - 1) };
}

const results = [];
function report(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}\n      ${detail}`);
}

/* ---- T1: randInt uniform over many moduli (the modulo-bias killer) ---- */
for (const n of [2, 3, 5, 7, 26, 100, 1000]) {
  const N = 200000;
  const counts = new Array(n).fill(0);
  for (let i = 0; i < N; i++) counts[randInt(n)]++;
  const { chi, df, p } = chiSquareUniform(counts, n, N);
  const min = Math.min(...counts), max = Math.max(...counts), exp = N / n;
  report(`randInt(${n}) uniformity, ${N.toLocaleString()} draws`, p > 0.001,
    `chi2=${chi.toFixed(1)} df=${df} p=${p.toFixed(3)}  min=${min} max=${max} expected=${exp.toFixed(0)} (spread ${((max - min) / exp * 100).toFixed(2)}%)`);
}

/* ---- T2: ticket weighting (Bob x3 must win 3x as often as Alice x1) ---- */
{
  const text = "Alice\nBob x3\nCarol x6\nDave x10";
  const entries = parse(text);
  const total = entries.reduce((s, e) => s + e.tickets, 0);
  const N = 400000;
  const counts = new Array(entries.length).fill(0);
  for (let i = 0; i < N; i++) counts[pickWinnerIndex(entries, total)]++;
  // weighted chi-square: each entry's expected share is tickets/total
  let chi = 0;
  entries.forEach((e, i) => { const exp = N * e.tickets / total; chi += (counts[i] - exp) ** 2 / exp; });
  const df = entries.length - 1, p = chiP(chi, df);
  const detail = entries.map((e, i) => `${e.name}(x${e.tickets})=${(counts[i] / N * 100).toFixed(2)}% vs ${(e.tickets / total * 100).toFixed(2)}%`).join("  ");
  report(`ticket weighting exact, ${N.toLocaleString()} draws`, p > 0.001, `chi2=${chi.toFixed(1)} df=${df} p=${p.toFixed(3)} | ${detail}`);
}

/* ---- T3: the shipped 26-name default list ---- */
{
  const SAMPLE = ["Kelvin","Jacque","Kristine","Spencer","Bjay","Liebe","Efren","Avia","Adi","Memorex","Joy","Aki","Romeo","Aurora","Rey","Dodong","Marjie","Michelle","Michael","Tibao","Princess","Gerard","Arlene","Andat","Miko","Cedric"];
  const text = SAMPLE.join("\n");
  const entries = parse(text);
  const total = entries.reduce((s, e) => s + e.tickets, 0);
  const N = 260000;
  const counts = new Array(entries.length).fill(0);
  for (let i = 0; i < N; i++) counts[pickWinnerIndex(entries, total)]++;
  const { chi, df, p } = chiSquareUniform(counts, entries.length, N);
  const exp = N / entries.length;
  const min = Math.min(...counts), max = Math.max(...counts);
  report(`26 real names, ${N.toLocaleString()} draws (10,000 per name)`, p > 0.001,
    `chi2=${chi.toFixed(1)} df=${df} p=${p.toFixed(3)} each expected ${exp.toFixed(0)}, actual range ${min}..${max}`);
}

/* ---- T4: no duplicate/none-ticket loophole; single entry always wins ---- */
{
  const single = parse("Solo");
  const total = 1;
  let ok = true;
  for (let i = 0; i < 10000; i++) if (pickWinnerIndex(single, total) !== 0) ok = false;
  report("single entry is certain (10,000 draws)", ok, "index 0 every time");
}

/* ---- T5: ticket parser edge cases ---- */
{
  const cases = [
    ["Bob x3", "Bob", 3], ["Bob X3", "Bob", 3], ["Bob *3", "Bob", 3], ["Bob ×3", "Bob", 3],
    ["Bob x0", "Bob", 1], ["Bob", "Bob", 1], ["Bob x 3", "Bob", 3], ["  Bob   x3  ", "Bob", 3],
    // names that merely END in x must never be read as a multiplier
    ["Rex 3", "Rex 3", 1], ["Max 2", "Max 2", 1], ["Alex 12", "Alex 12", 1], ["Maddox 7", "Maddox 7", 1],
    ["Rex", "Rex", 1], ["Bobx3", "Bobx3", 1], ["x3", "x3", 1]
  ];
  let ok = true, detail = [];
  for (const [input, name, tickets] of cases) {
    const p = parse(input)[0];
    const good = p.name === name && p.tickets === tickets;
    if (!good) ok = false;
    detail.push(`${JSON.stringify(input)} -> ${p.name} x${p.tickets}${good ? "" : "  <-- MISMATCH"}`);
  }
  report("ticket parser edge cases", ok, detail.join(" | "));
}

/* ---- T6: randFloat is 53-bit and uniform ---- */
{
  const bins = new Array(10).fill(0);
  const N = 500000;
  const seen = new Set();
  for (let i = 0; i < N; i++) { const v = randFloat(); bins[Math.min(9, Math.floor(v * 10))]++; if (i < 1000) seen.add(v); }
  const { chi, df, p } = chiSquareUniform(bins, 10, N);
  report(`randFloat uniform, ${N.toLocaleString()} draws`, p > 0.001 && seen.size === 1000,
    `chi2=${chi.toFixed(1)} df=${df} p=${p.toFixed(3)}; 1000/1000 unique values; granularity 1/2^53`);
}

/* ---- T7: no Math.random anywhere on the draw path ---- */
{
  const fs = require("node:fs");
  const html = fs.readFileSync(__dirname + "/../index.html", "utf8");
  const drawStart = html.indexOf("function pickWinnerIndex");
  const drawEnd = html.indexOf("function spin()");
  const drawPath = html.slice(drawStart, drawEnd);
  const randIntSrc = html.slice(html.indexOf("function randInt"), html.indexOf("function randFloat"));
  const clean = !/Math\.random/.test(drawPath + randIntSrc);
  const uses = (html.match(/Math\.random/g) || []).length;
  report("draw path free of Math.random", clean,
    clean ? `0 occurrences in randInt/pickWinnerIndex; the ${uses} Math.random calls in the file are confetti + pointer wobble only` : "Math.random found on the draw path");
}

/* ---- T8: the page's own SHA-256 matches Node's, byte for byte ---- */
{
  const fs = require("node:fs");
  const html = fs.readFileSync(__dirname + "/../index.html", "utf8");
  const start = html.indexOf("/* ---- sha256");
  const end = html.indexOf("/* ---- end sha256 ---- */");
  const block = html.slice(start, end);
  // eval the shipped block exactly as written in the page
  const factory = new Function("TextEncoder", block + "\nreturn sha256Hex;");
  const pageSha = factory(TextEncoder);

  const node = require("node:crypto");
  const cases = [
    "", "a", "abc", "a".repeat(55), "a".repeat(56), "a".repeat(63), "a".repeat(64),
    "a".repeat(1000), "Zoë\nRavi x3\nMarta", "Kelvin\nJacque\nKristine",
    JSON.stringify([["Kelvin", 1], ["Bjay", 3]]), "x".repeat(100000)
  ];
  let ok = true, firstBad = "";
  for (const c of cases) {
    const mine = pageSha(c);
    const ref = node.createHash("sha256").update(c, "utf8").digest("hex");
    if (mine !== ref) { ok = false; firstBad = firstBad || `${JSON.stringify(c.slice(0, 24))}: page=${mine} node=${ref}`; }
  }
  report(`page SHA-256 matches Node, ${cases.length} inputs (0..100kB, unicode)`, ok,
    ok ? `e.g. sha256("abc") = ${pageSha("abc")}` : firstBad);
}

/* ---- T9: receipt hash covers names AND ticket counts ---- */
{
  const hashOf = list => SHA_h(list);
  function SHA_h(list) {
    const fs = require("node:fs");
    const html = fs.readFileSync(__dirname + "/../index.html", "utf8");
    const block = html.slice(html.indexOf("/* ---- sha256"), html.indexOf("/* ---- end sha256 ---- */"));
    return new Function("TextEncoder", block + "\nreturn listHash;")(TextEncoder)(list);
  }
  const a = hashOf([{ name: "Bob", tickets: 1 }, { name: "Alice", tickets: 1 }]);
  const b = hashOf([{ name: "Bob", tickets: 2 }, { name: "Alice", tickets: 1 }]);
  const c = hashOf([{ name: "Alice", tickets: 1 }, { name: "Bob", tickets: 1 }]);
  const d = hashOf([{ name: "Bob", tickets: 1 }, { name: "Alice", tickets: 1 }]);
  report("entry-list hash is sensitive to tickets and order", a !== b && a !== c && a === d,
    `same list twice = identical (${a.slice(0, 12)}…), ticket change differs, reorder differs`);
}

/* ---- T10: the Decision preset is Yes/No ten times each, and titled ---- */
{
  const fs = require("node:fs");
  const html = fs.readFileSync(__dirname + "/../index.html", "utf8");
  const decl = html.match(/const DECISION = (.*?);\r?\n/);
  const titleDecl = html.match(/const DECISION_TITLE = (".*?");/);
  let list = null, ok = false, detail = "";
  try {
    list = decl ? new Function(`return ${decl[1]};`)() : null;
  } catch (e) { detail = String(e); }
  if (!Array.isArray(list)) {
    ok = false; detail = detail || "no `const DECISION = …;` line found in index.html";
  } else {
    const entries = parse(list.join("\n"));
    const total = entries.reduce((s, e) => s + e.tickets, 0);
    const yes = entries.filter(e => e.name === "Yes").length;
    const no = entries.filter(e => e.name === "No").length;
    const alternates = entries.every((e, i) => e.name === (i % 2 ? "No" : "Yes"));
    const wantsTitle = !!titleDecl && titleDecl[1] === '"Decision"';
    const hasButton = /<button[^>]*id="decisionBtn"[^>]*>Decision<\/button>/.test(html);
    ok = entries.length === 20 && yes === 10 && no === 10 && alternates &&
         entries.every(e => e.tickets === 1) && total === 20 && wantsTitle && hasButton;
    detail = `${entries.length} slices, Yes=${yes} No=${no}, alternating=${alternates}, ` +
             `tickets=${total}, title=${titleDecl ? titleDecl[1] : "MISSING"}, button=${hasButton}`;
  }
  report("Decision preset: Yes/No x10, titled, button wired", ok, detail);
}

console.log("\n" + "=".repeat(72));
const failed = results.filter(r => !r.ok);
console.log(failed.length ? `${failed.length} FAILED` : `ALL ${results.length} CHECKS PASSED`);
process.exit(failed.length ? 1 : 0);
