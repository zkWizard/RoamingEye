/**
 * Append one row to docs/SCORECARD.md.
 *
 * Measures the production JS linked from dist/index.html, the unit-test
 * count (`vitest run`), and open / newly merged pull requests. Phone
 * first-globe time comes from scripts/measure-first-globe.mjs unless
 * LOOP_SCORE_PHONE is already set. Smoke and the reviewer line stay n/a
 * unless LOOP_SCORE_SMOKE or LOOP_SCORE_REVIEW is set.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const SCORECARD = join(process.cwd(), "docs", "SCORECARD.md");
const DIST_HTML = join(process.cwd(), "dist", "index.html");

function centralStamp(date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")} CT`;
}

function chicagoOffsetMinutes(date) {
  const name =
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Chicago",
      timeZoneName: "shortOffset",
      hour: "2-digit",
    })
      .formatToParts(date)
      .find((part) => part.type === "timeZoneName")?.value ?? "GMT-6";
  const match = /GMT([+-])(\d{1,2})(?::(\d{2}))?/.exec(name);
  if (!match) return -360;
  const sign = match[1] === "-" ? -1 : 1;
  return sign * (Number(match[2]) * 60 + Number(match[3] ?? 0));
}

/** "2026-12-08 13:50 CT" as a UTC Date. */
function parseCentral(stamp) {
  const match = /^(\d{4}-\d{2}-\d{2}) (\d{2}):(\d{2}) CT$/.exec(stamp);
  if (!match) return null;
  const utcGuess = new Date(`${match[1]}T${match[2]}:${match[3]}:00Z`);
  const offset = chicagoOffsetMinutes(utcGuess);
  return new Date(utcGuess.getTime() - offset * 60 * 1000);
}

function cell(value) {
  const text = (value ?? "").toString().replace(/\|/g, "/").trim();
  return text.length > 0 ? text : "n/a";
}

function bundle() {
  if (!existsSync(DIST_HTML)) {
    console.log("loop-score: no dist/index.html, running npm run build");
    execFileSync("npm", ["run", "build"], { stdio: "inherit" });
  }
  const html = readFileSync(DIST_HTML, "utf8");
  const refs = [
    ...new Set(
      [...html.matchAll(/\b(?:src|href)="(\/assets\/[^"]+\.js)"/g)].map(
        (match) => match[1]
      )
    ),
  ];
  if (refs.length === 0) {
    console.error("loop-score: dist/index.html links no JS");
    process.exit(1);
  }
  const entryRef = html.match(
    /<script[^>]*type="module"[^>]*src="(\/assets\/[^"]+\.js)"/
  )?.[1];
  let eagerBytes = 0;
  let entryBytes = null;
  for (const ref of refs) {
    const bytes = gzipSync(
      readFileSync(join(process.cwd(), "dist", ref.slice(1)))
    ).length;
    eagerBytes += bytes;
    if (ref === entryRef) entryBytes = bytes;
    console.log(`loop-score: ${ref} ${(bytes / 1024).toFixed(1)} kB gzip`);
  }
  if (entryBytes === null) {
    console.error("loop-score: dist/index.html has no module script");
    process.exit(1);
  }
  return {
    eagerKb: (eagerBytes / 1024).toFixed(1),
    entryKb: (entryBytes / 1024).toFixed(1),
  };
}

function testCount() {
  // `vitest list` collapses each `it.each` into one name, so the count
  // is the summary from the same run `npm test` uses.
  const file = join(tmpdir(), "loop-score-tests.json");
  execFileSync(
    "npx",
    [
      "vitest",
      "run",
      "--pool=threads",
      "--maxWorkers=4",
      "--reporter=json",
      `--outputFile=${file}`,
    ],
    { stdio: ["ignore", "inherit", "inherit"] }
  );
  const report = JSON.parse(readFileSync(file, "utf8"));
  const total = report.numTotalTests;
  if (!Number.isFinite(total) || total <= 0) {
    console.error("loop-score: vitest run returned no tests");
    process.exit(1);
  }
  return String(total);
}

function ghJson(args) {
  try {
    return JSON.parse(
      execFileSync("gh", args, {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      })
    );
  } catch (err) {
    const detail = err.stderr?.toString?.().trim() || err.message;
    console.log(`loop-score: gh unavailable (${detail}), leaving PR cells n/a`);
    return null;
  }
}

function pullRequests(previousStamp) {
  const open = ghJson([
    "pr",
    "list",
    "--state",
    "open",
    "--limit",
    "200",
    "--json",
    "number",
  ]);
  if (!open) return { open: "n/a", merged: "n/a" };
  const openCount = String(open.length);
  if (!previousStamp) return { open: openCount, merged: "n/a" };
  const since = parseCentral(previousStamp);
  if (!since) return { open: openCount, merged: "n/a" };
  const merged = ghJson([
    "pr",
    "list",
    "--state",
    "merged",
    "--limit",
    "200",
    "--json",
    "mergedAt",
  ]);
  if (!merged) return { open: openCount, merged: "n/a" };
  const count = merged.filter((pr) => new Date(pr.mergedAt) > since).length;
  return { open: openCount, merged: String(count) };
}

function lastStamp(markdown) {
  const stamps = [
    ...markdown.matchAll(/^\| (\d{4}-\d{2}-\d{2} \d{2}:\d{2} CT) /gm),
  ];
  return stamps.length > 0 ? stamps[stamps.length - 1][1] : null;
}

function phoneTime() {
  const given = process.env.LOOP_SCORE_PHONE?.trim();
  if (given) return given;
  console.log("loop-score: measuring phone first globe");
  const out = execFileSync(
    process.execPath,
    ["scripts/measure-first-globe.mjs"],
    {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "inherit"],
      timeout: 12 * 60 * 1000,
    }
  );
  process.stdout.write(out.endsWith("\n") ? out : `${out}\n`);
  const match = /^LOOP_SCORE_PHONE=(\S+)/m.exec(out);
  if (!match) {
    console.error("loop-score: phone timer did not print LOOP_SCORE_PHONE=");
    process.exit(1);
  }
  return match[1];
}

const markdown = readFileSync(SCORECARD, "utf8");
if (!markdown.includes("When (Central)")) {
  console.error("loop-score: docs/SCORECARD.md has no score table");
  process.exit(1);
}

const sizes = bundle();
const phone = phoneTime();
const tests = testCount();
const prs = pullRequests(lastStamp(markdown));
const row = [
  centralStamp(new Date()),
  cell(phone),
  sizes.eagerKb,
  sizes.entryKb,
  tests,
  cell(process.env.LOOP_SCORE_SMOKE),
  prs.open,
  prs.merged,
  cell(process.env.LOOP_SCORE_REVIEW),
]
  .map((value) => ` ${value} `)
  .join("|");
const line = `|${row}|`;
const lines = markdown.replace(/\s*$/, "\n").split("\n");
let lastTable = -1;
for (let i = 0; i < lines.length; i++) {
  if (lines[i].startsWith("|")) lastTable = i;
}
if (lastTable < 0) {
  console.error("loop-score: docs/SCORECARD.md has no score table");
  process.exit(1);
}
lines.splice(lastTable + 1, 0, line);
writeFileSync(SCORECARD, lines.join("\n"));
console.log(`loop-score: ${line}`);
