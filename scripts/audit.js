// =============================================================================
// scripts/audit.js — CI's dependency security gate (with a reviewed allowlist)
// -----------------------------------------------------------------------------
// Runs `npm audit` on the packages the app depends on (dev tools left out) and
// FAILS if any advisory is rated high or critical, unless that exact advisory
// is listed in audit-allowlist.json with a reason, an expiry date and an issue.
//
// Why not just `npm audit --audit-level=high`? npm can't ignore one advisory.
// When a high advisory doesn't affect us and has no fix (see issue #38), the
// only alternatives would be lowering the gate for EVERYTHING, or a red CI
// forever. This keeps the gate strict for every other advisory.
//
// Rules:
//   - npm couldn't finish the scan       -> FAILS (exit 2), never a silent pass
//   - allowlist entry missing details    -> FAILS (reason, dates, issue required)
//   - allowlisted + not expired          -> reported, doesn't fail
//   - allowlisted but expired            -> FAILS (forces a re-check)
//   - high/critical, not allowlisted     -> FAILS
//   - allowlist entry no longer needed   -> warning only (tidy it up)
//
// Run locally: npm run audit:ci
// Written in plain CommonJS JavaScript so Node runs it without any build step.
// =============================================================================

const { spawnSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const path = require('node:path');

const BLOCKING = new Set(['high', 'critical']);
const DATE = /^\d{4}-\d{2}-\d{2}$/; // YYYY-MM-DD

/**
 * True for a real calendar date in YYYY-MM-DD form. The regex checks the
 * shape; the round trip catches impossible dates. (JavaScript quietly turns
 * 2027-02-31 into 3 March, so converting back gives a different string.)
 */
function isRealDate(value) {
  if (!DATE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/**
 * Did npm actually finish a scan? When the registry is down or the network
 * fails, `npm audit --json` prints `{ "message": …, "error": … }` instead of a
 * report. That has no `vulnerabilities`, which must NOT be read as "no
 * vulnerabilities", or CI would go green without any audit at all.
 * A real report always has auditReportVersion, vulnerabilities and
 * metadata.vulnerabilities (the counts).
 *
 * @param {unknown} report parsed JSON from npm
 * @returns {boolean}
 */
function isCompleteReport(report) {
  return (
    typeof report === 'object' &&
    report !== null &&
    !('error' in report) &&
    typeof report.auditReportVersion === 'number' &&
    typeof report.vulnerabilities === 'object' &&
    report.vulnerabilities !== null &&
    typeof report.metadata?.vulnerabilities === 'object'
  );
}

/**
 * Checks every allowlist entry has the review details CONTRIBUTING.md asks
 * for. An entry without an expiry date would waive an advisory forever, so
 * a broken entry fails the audit instead of being trusted.
 *
 * @param {object[]} entries
 * @returns {string[]} one message per problem (empty = all good)
 */
function validateAllowlist(entries) {
  if (!Array.isArray(entries)) return ['audit-allowlist.json: "advisories" must be a list'];
  const problems = [];
  entries.forEach((entry, index) => {
    const name = `audit-allowlist.json entry ${index + 1} (${entry?.id ?? 'no id'})`;
    for (const field of ['id', 'package', 'reason', 'issue']) {
      if (typeof entry?.[field] !== 'string' || entry[field].trim() === '') problems.push(`${name}: missing "${field}"`);
    }
    for (const field of ['added', 'expires']) {
      const value = entry?.[field];
      if (typeof value !== 'string' || !isRealDate(value)) {
        problems.push(`${name}: "${field}" must be a real date like 2027-03-23`);
      }
    }
    if (typeof entry?.issue === 'string' && !entry.issue.startsWith('https://')) {
      problems.push(`${name}: "issue" must be a link to the GitHub issue`);
    }
  });
  return problems;
}

/**
 * Pulls every real advisory out of an `npm audit --json` report.
 * In the report, each vulnerable package has a `via` list. Entries that are
 * OBJECTS are actual advisories; entries that are STRINGS just say "I'm
 * vulnerable because I depend on that other package", so we skip those.
 *
 * @param {object} report parsed `npm audit --json` output
 * @returns {{id: string, pkg: string, severity: string, title: string}[]}
 */
function collectAdvisories(report) {
  const found = new Map(); // id -> advisory (a Map removes duplicates)
  for (const [pkg, vuln] of Object.entries(report.vulnerabilities ?? {})) {
    for (const via of vuln.via ?? []) {
      if (typeof via !== 'object' || !via.url) continue;
      const id = via.url.split('/').pop(); // ".../advisories/GHSA-xxxx" -> "GHSA-xxxx"
      found.set(id, { id, pkg, severity: via.severity, title: via.title });
    }
  }
  return [...found.values()];
}

/**
 * Decides pass/fail. Pure function (no files, no network), so it's unit tested
 * in scripts/__tests__/audit.test.js.
 *
 * @param {ReturnType<typeof collectAdvisories>} advisories
 * @param {{id: string, expires: string}[]} allowlist
 * @param {string} today date as YYYY-MM-DD
 * @returns {{failures: string[], allowed: string[], unused: string[]}}
 */
function evaluate(advisories, allowlist, today) {
  const byId = new Map(allowlist.map((entry) => [entry.id, entry]));
  const failures = [];
  const allowed = [];

  for (const adv of advisories) {
    if (!BLOCKING.has(adv.severity)) continue; // moderate/low never block
    const entry = byId.get(adv.id);
    const line = `${adv.severity.toUpperCase()} ${adv.id} in ${adv.pkg}: ${adv.title}`;
    if (!entry) {
      failures.push(line);
    } else if (entry.expires < today) {
      // YYYY-MM-DD strings sort like dates, so a plain < comparison works.
      failures.push(`${line} (allowlist entry EXPIRED on ${entry.expires}; re-check it)`);
    } else {
      allowed.push(`${line} (allowlisted until ${entry.expires})`);
    }
  }

  // Entries that no longer match any advisory: probably fixed, so remove them.
  const seen = new Set(advisories.map((adv) => adv.id));
  const unused = allowlist.filter((entry) => !seen.has(entry.id)).map((entry) => entry.id);

  return { failures, allowed, unused };
}

function main() {
  const root = path.join(__dirname, '..');
  const allowlist = JSON.parse(readFileSync(path.join(root, 'audit-allowlist.json'), 'utf8')).advisories;

  // A broken allowlist entry (e.g. no expiry date) fails before anything else.
  const problems = validateAllowlist(allowlist);
  if (problems.length > 0) {
    for (const problem of problems) console.error(`BLOCKING  ${problem}`);
    process.exit(1);
  }

  // npm audit exits with code 1 when it finds anything, so we read its JSON
  // output ourselves instead of trusting the exit code. shell: true lets this
  // find `npm` on Windows as well as Linux.
  const result = spawnSync('npm audit --omit=dev --json', { cwd: root, encoding: 'utf8', shell: true });
  let report;
  try {
    report = JSON.parse(result.stdout);
  } catch {
    console.error('Could not read npm audit output:\n', result.stderr || result.stdout);
    process.exit(2);
  }
  // npm answered, but with an error (e.g. registry unreachable): no scan
  // happened, so fail rather than pretend everything is fine.
  if (!isCompleteReport(report)) {
    console.error('npm audit did not complete a scan, so the audit failed:\n', report.message ?? result.stdout);
    process.exit(2);
  }

  const today = new Date().toISOString().slice(0, 10); // "2026-12-23"
  const { failures, allowed, unused } = evaluate(collectAdvisories(report), allowlist, today);

  for (const line of allowed) console.log(`allowed   ${line}`);
  for (const id of unused) console.warn(`warning   ${id} is in audit-allowlist.json but no longer reported; remove it`);
  if (failures.length > 0) {
    for (const line of failures) console.error(`BLOCKING  ${line}`);
    console.error('\nAudit failed. See "When the audit fails" in CONTRIBUTING.md.');
    process.exit(1);
  }
  console.log('Audit passed: no unreviewed high or critical advisories.');
}

// Only run main() when started from the command line (`node scripts/audit.js`),
// not when the test file imports this module.
if (require.main === module) main();

module.exports = { collectAdvisories, evaluate, isCompleteReport, validateAllowlist };
