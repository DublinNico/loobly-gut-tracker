// Unit tests for scripts/audit.js: the pass/fail rules of CI's audit gate.
// Uses a tiny fake `npm audit --json` report instead of the real network.
const { describe, expect, it } = require('@jest/globals');

const { collectAdvisories, evaluate, isCompleteReport, validateAllowlist } = require('../audit');

// A fake report shaped like npm's: one real advisory object, plus a package
// that's only vulnerable because of a dependency (a string in `via`).
const report = {
  auditReportVersion: 2,
  metadata: { vulnerabilities: { high: 1, moderate: 1 } },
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

  it('TC-EN01-03 fails on a high advisory that is not allowlisted', () => {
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

  it('TC-EN01-06 still allows it ON the expiry date (boundary)', () => {
    const { failures } = evaluate(advisories, [{ id: 'GHSA-high-1', expires: TODAY }], TODAY);
    expect(failures).toEqual([]);
  });

  it('TC-EN01-06 fails the day after the expiry date', () => {
    const { failures } = evaluate(advisories, [{ id: 'GHSA-high-1', expires: '2026-12-22' }], TODAY);
    expect(failures[0]).toContain('EXPIRED');
  });

  it('warns about allowlist entries that are no longer needed', () => {
    const { unused } = evaluate(advisories, [{ id: 'GHSA-gone', expires: '2027-01-01' }], TODAY);
    expect(unused).toEqual(['GHSA-gone']);
  });
});

describe('isCompleteReport', () => {
  it('accepts a real report', () => {
    expect(isCompleteReport(report)).toBe(true);
  });

  it("TC-EN01-04 rejects npm's error output when the registry is unreachable", () => {
    // This is exactly what npm prints when the network fails.
    const npmError = { message: 'request to … failed, reason: connect ECONNREFUSED', error: { summary: '', detail: '' } };
    expect(isCompleteReport(npmError)).toBe(false);
  });

  it.each([null, {}, { vulnerabilities: {} }, 'oops'])('rejects incomplete output %#', (bad) => {
    expect(isCompleteReport(bad)).toBe(false);
  });
});

describe('validateAllowlist', () => {
  const good = {
    id: 'GHSA-high-1',
    package: 'domutils',
    reason: 'Not reachable from our code',
    added: '2026-12-23',
    expires: '2027-03-23',
    issue: 'https://github.com/DublinNico/loobly-gut-tracker/issues/38',
  };

  it('accepts a complete entry', () => {
    expect(validateAllowlist([good])).toEqual([]);
  });

  it('TC-EN01-05 rejects an entry with no expiry date (it would never expire)', () => {
    const noExpiry = { ...good, expires: undefined };
    expect(validateAllowlist([noExpiry]).join()).toContain('"expires"');
  });

  it('rejects an impossible date like 2027-02-31', () => {
    expect(validateAllowlist([{ ...good, expires: '2027-02-31' }]).join()).toContain('"expires"');
  });

  it('rejects a missing reason or a non-link issue', () => {
    const problems = validateAllowlist([{ ...good, reason: ' ', issue: '#38' }]).join();
    expect(problems).toContain('"reason"');
    expect(problems).toContain('"issue"');
  });

  it('rejects a file where advisories is not a list', () => {
    expect(validateAllowlist(undefined)).toHaveLength(1);
  });
});
