// The database encryption key: made once, kept in the phone's safe.
//
// - expo-crypto makes 32 truly random bytes (256 bits) on first launch.
// - expo-secure-store saves them in the Android Keystore, which other apps
//   can't read. The key never goes in a file, a log or git.
// - Android doesn't back the Keystore up, so a reinstall means a new key
//   (that's why encrypted backup/restore is its own feature later, FR-22).
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

import { bytesToHex } from '@/lib/hex';

/** The name the key is saved under in SecureStore. Not secret itself. */
const KEY_NAME = 'loobly_db_key';

/** 32 bytes = 256-bit key, the strength SQLCipher uses. */
const KEY_BYTES = 32;

/** A valid key is exactly 64 hex characters. Checked before it goes near SQL. */
export const DB_KEY_PATTERN = /^[0-9a-f]{64}$/;

/**
 * Returns the database key, creating and saving it on first launch.
 * Throws if the stored value is ever not a valid key (corruption), rather
 * than silently making a new one, which would lock the user out of their data.
 */
export async function getOrCreateDbKey(): Promise<string> {
  const stored = await SecureStore.getItemAsync(KEY_NAME);
  if (stored !== null) {
    if (!DB_KEY_PATTERN.test(stored)) {
      throw new Error('The saved database key is damaged.');
    }
    return stored;
  }

  // First launch: make a new random key and save it.
  const key = bytesToHex(await Crypto.getRandomBytesAsync(KEY_BYTES));
  await SecureStore.setItemAsync(KEY_NAME, key);
  return key;
}
