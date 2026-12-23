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

module.exports = { collectAdvisories, evaluate };
