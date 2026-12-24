/**
 * @jest-environment node
 */
// Keeps docs/rtm.md honest (the Requirements Traceability Matrix).
//
// - Every test case marked "Automated" in the RTM must have at least one
//   test whose name starts with that ID (e.g. "TC-EN04-06 refuses Bristol 0").
// - Every ID used in a test name must be listed in the RTM.
// So you can't tick a requirement as covered by a test that doesn't exist,
// or tag a test with an ID nobody can trace.
const { describe, expect, it } = require('@jest/globals');
const { readFileSync, readdirSync, statSync } = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '..');
const ID = /TC-[A-Z]{2}\d{2}-\d{2}/g;

/** All test files in the project (skipping node_modules and hidden folders). */
function testFiles(dir) {
  const found = [];
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) found.push(...testFiles(full));
    else if (/\.test\.(js|ts|tsx)$/.test(name) && name !== 'rtm.test.js') found.push(full);
  }
  return found;
}

// IDs on RTM rows whose Type column is "Automated", and every ID in the RTM.
const rtm = readFileSync(path.join(root, 'docs', 'rtm.md'), 'utf8');
const rows = rtm.split('\n').filter((line) => line.startsWith('|'));
const automatedInRtm = new Set(
  rows.filter((line) => line.includes('| Automated |')).flatMap((line) => line.match(ID) ?? []),
);
const allInRtm = new Set(rows.flatMap((line) => line.match(ID) ?? []));

// IDs used in test names (inside it(...) / describe(...) strings).
const usedInTests = new Set(
  testFiles(root).flatMap((file) => readFileSync(file, 'utf8').match(ID) ?? []),
);

describe('docs/rtm.md traceability', () => {
  it('lists at least one automated test case', () => {
    expect(automatedInRtm.size).toBeGreaterThan(0);
  });

  it('has a test for every automated test case', () => {
    const missing = [...automatedInRtm].filter((id) => !usedInTests.has(id));
    expect(missing).toEqual([]);
  });

  it('lists every test case ID that a test uses', () => {
    const unlisted = [...usedInTests].filter((id) => !allInRtm.has(id));
    expect(unlisted).toEqual([]);
  });
});
