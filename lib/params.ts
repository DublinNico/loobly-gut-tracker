// Reading route parameters safely (review fix B).
//
// useLocalSearchParams<{ id: string }>() only TELLS TypeScript what to expect;
// it checks nothing. At run time a parameter can be missing, empty, or an
// array (if the link repeats it: ?id=a&id=b). This turns whatever arrived
// into either one usable string or null, so screens handle "no id" on purpose.

/** One non-empty string, or null for missing / empty / repeated parameters. */
export function oneParam(value: string | string[] | undefined): string | null {
  if (typeof value !== 'string') return null; // missing, or an array
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}
