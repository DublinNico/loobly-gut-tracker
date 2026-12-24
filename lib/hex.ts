// Pure helper: turn raw bytes into hexadecimal text.
// Used for the database key: 32 random bytes -> 64 hex characters ("0-9a-f"),
// which can be stored in SecureStore and passed to SQLCipher.

/**
 * Bytes to lowercase hex, two characters per byte: [0, 15, 255] -> "000fff".
 * Time O(n), space O(n).
 */
export function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (const byte of bytes) {
    // toString(16) gives base 16 ("f" for 15); padStart adds the leading 0 ("0f").
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}
