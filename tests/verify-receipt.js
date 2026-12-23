#!/usr/bin/env node
// Verify a KDG Zip Wheel draw receipt against an entry list.
//
//   node tests/verify-receipt.js receipt.csv entries.txt
//
// The page hashes the exact list it drew from as:
//   sha256( JSON.stringify( [[name, tickets], ...] ) )
// so anyone holding the published entry list and the receipt can check that the
// spins in the receipt happened against that list, and that the list was not
// edited afterwards.
"use strict";
const fs = require("node:fs");
const crypto = require("node:crypto");

const [receiptPath, entriesPath] = process.argv.slice(2);
if (!receiptPath || !entriesPath) {
  console.error("usage: node tests/verify-receipt.js receipt.csv entries.txt");
  process.exit(2);
}

// Same parser as index.html (amounts to: "Name x3" gives 3 tickets).
function parse(text) {
  const out = [];
  for (const raw of text.split(/\r?\n/)) {
    let line = raw.trim();
    if (!line) continue;
    let tickets = 1;
    const m = line.match(/^(.*?)\s*(?:[×*]\s*|\s+x\s*)(\d{1,6})$/i);
    if (m && m[1].trim()) { line = m[1].trim(); tickets = Math.max(1, parseInt(m[2], 10)); }
    out.push({ name: line, tickets });
  }
  return out;
}

// Minimal CSV row splitter honouring double quotes (the receipt quotes every field).
function splitCSV(line) {
  const out = [];
  let cur = "", inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') inQ = false;
      else cur += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ",") { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

const entries = parse(fs.readFileSync(entriesPath, "utf8"));
const canonical = JSON.stringify(entries.map(e => [e.name, e.tickets]));
const expected = crypto.createHash("sha256").update(canonical, "utf8").digest("hex");

const lines = fs.readFileSync(receiptPath, "utf8").split(/\r?\n/).filter(l => l.trim());
const rows = lines.map(splitCSV);
const header = rows.findIndex(r => r[0] === "Spin");
if (header === -1) { console.error("Not a receipt: no \"Spin\" header row found."); process.exit(1); }
const spins = rows.slice(header + 1).map(r => ({
  n: r[0], at: r[1], winner: r[2], entries: r[3], tickets: r[4], kept: r[5], note: r[6], hash: r[7]
}));
const declared = (rows.find(r => r[0] === "Entry-list SHA-256 (current)") || [])[1];

console.log(`entries file : ${entriesPath} — ${entries.length} entries, ${entries.reduce((s, e) => s + e.tickets, 0)} tickets`);
console.log(`hash (file)  : ${expected}`);
if (declared) console.log(`hash (receipt): ${declared}  ${declared === expected ? "MATCH" : "MISMATCH"}`);
console.log("");
const onThisList = spins.filter(s => s.hash === expected);
const other = spins.filter(s => s.hash !== expected);
console.log(`spins in receipt        : ${spins.length}`);
console.log(`  drawn from this list  : ${onThisList.length} (${onThisList.filter(s => s.kept === "yes").length} kept)`);
console.log(`  drawn from another list: ${other.length}`);
for (const s of spins) {
  const mark = s.hash === expected ? "ok " : "?? ";
  console.log(`  ${mark}#${s.n} ${s.at} ${s.winner} — ${s.kept === "yes" ? "kept" : "discarded" + (s.note ? ` (${s.note})` : "")}`);
}
const transformed = spins.length !== entries.length;
console.log("");
let verdict, code;
if (other.length && !onThisList.length) {
  verdict = "VERDICT: no spin in this receipt matches this entry list.";
  code = 1;
} else if (other.length) {
  verdict = "VERDICT: receipt covers more than one list (entries changed between spins) — check the rows marked ??.";
  code = 1;
} else if (!spins.length) {
  verdict = "VERDICT: receipt contains no spins — nothing to verify.";
  code = 1;
} else {
  verdict = "VERDICT: every spin in this receipt was drawn from exactly this entry list.";
  code = 0;
}
console.log(verdict);
if (transformed) console.log(`Note: the wheel had ${entries.length} entries; a fresh draw would give each entry ${(1 / entries.length * 100).toFixed(2)}% (weighted by tickets).`);

// Exit status is the machine-readable verdict: 0 = verified, 1 = failed.
// Without this, a mismatched receipt looks like a pass to any script or CI job.
process.exit(code);
