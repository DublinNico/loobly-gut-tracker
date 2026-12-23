// Unit tests for scripts/audit.js: the pass/fail rules of CI's audit gate.
// Uses a tiny fake `npm audit --json` report instead of the real network.
const { describe, expect, it } = require('@jest/globals');

const { collectAdvisories, evaluate } = require('../audit');

// A fake report shaped like npm's: one real advisory object, plus a package
// that's only vulnerable because of a dependency (a string in `via`).
const report = {
  vulnerabilities: {
    domutils: {
      via: [
        { url: 'https://github.com/advisories/GHSA-high-1', severity: 'high', title: 'Deep nesting' },
        { url: 'https://github.com/advisories/GHSA-mod-1', severity: 'moderate', title: 'Small thing' },
      ],
    },
    'css-select': { via: ['domutils'] },
  },
};
const TODAY = '2026-12-23';

describe('collectAdvisories', () => {
  it('keeps real advisories and skips "depends on" strings', () => {
    const ids = collectAdvisories(report).map((a) => a.id);
    expect(ids).toEqual(['GHSA-high-1', 'GHSA-mod-1']);
  });

  it('handles a clean report', () => {
    expect(collectAdvisories({ vulnerabilities: {} })).toEqual([]);
  });
});

describe('evaluate', () => {
  const advisories = collectAdvisories(report);

  it('fails on a high advisory that is not allowlisted', () => {
    const { failures } = evaluate(advisories, [], TODAY);
    expect(failures).toHaveLength(1);
    expect(failures[0]).toContain('GHSA-high-1');
  });

  it('never fails on moderate advisories', () => {
    const { failures } = evaluate(advisories, [], TODAY);
    expect(failures.join()).not.toContain('GHSA-mod-1');
  });

  it('allows an allowlisted advisory before it expires', () => {
    const { failures, allowed } = evaluate(advisories, [{ id: 'GHSA-high-1', expires: '2027-03-23' }], TODAY);
    expect(failures).toEqual([]);
    expect(allowed).toHaveLength(1);
  });

  it('still allows it ON the expiry date (boundary)', () => {
    const { failures } = evaluate(advisories, [{ id: 'GHSA-high-1', expires: TODAY }], TODAY);
    expect(failures).toEqual([]);
  });

  it('fails the day after the expiry date', () => {
    const { failures } = evaluate(advisories, [{ id: 'GHSA-high-1', expires: '2026-12-22' }], TODAY);
    expect(failures[0]).toContain('EXPIRED');
  });

  it('warns about allowlist entries that are no longer needed', () => {
    const { unused } = evaluate(advisories, [{ id: 'GHSA-gone', expires: '2027-01-01' }], TODAY);
    expect(unused).toEqual(['GHSA-gone']);
  });
});
