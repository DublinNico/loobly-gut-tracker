// Finds the test case IDs (e.g. TC-EN04-06) used by ACTIVE tests in a test file.
// Used by scripts/__tests__/rtm.test.js to check docs/rtm.md against the tests.
//
// An ID only counts when it starts a test or suite title that will really run:
//   it('TC-EN04-06 refuses Bristol 0', ...)        counts
//   it.each([0, 8])('TC-EN04-06 refuses %i', ...)  counts
//   // it('TC-EN04-06 ...')                        doesn't (commented out)
//   it.skip('TC-EN04-06 ...') / xit('TC-...')      doesn't (skipped)
// Otherwise commenting out a test would still look "covered" in the RTM.

/** A string that starts with a test case ID: the quote, then TC-XXnn-nn. */
const ID_AT_TITLE_START = /(['"`])(TC-[A-Z]{2}\d{2}-\d{2})\b/g;

/** The test calls Jest knows. x-prefixed ones and .skip/.todo don't run. */
const TEST_CALL = /\b(x?it|x?describe|x?test)\b(\.(skip|only|each|todo))?/g;

/** Removes /* block *\/ and // line comments (keeping the :// in URLs). */
function stripComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\])\/\/.*$/gm, '$1');
}

/** The set of test case IDs that active tests in `source` start their titles with. */
function activeTestIds(source) {
  const code = stripComments(source);
  const ids = new Set();
  for (const match of code.matchAll(ID_AT_TITLE_START)) {
    // The nearest test call before this title is the one it belongs to.
    const before = code.slice(0, match.index);
    const calls = [...before.matchAll(TEST_CALL)];
    const call = calls[calls.length - 1];
    if (!call) continue; // an ID in some other string, not a test title
    const skipped = call[1].startsWith('x') || call[3] === 'skip' || call[3] === 'todo';
    if (!skipped) ids.add(match[2]);
  }
  return ids;
}

module.exports = { activeTestIds };
