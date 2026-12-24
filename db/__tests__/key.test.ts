// Tests for db/key.ts: the database key is made once, kept, and never
// silently replaced. SecureStore and the random-byte maker are replaced with
// fakes (jest.mock), so this runs in CI without a phone.
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

import { getOrCreateDbKey } from '@/db/key';

// jest.mock swaps the real module for our fake everywhere in this file,
// including inside db/key.ts. (Jest moves these calls above the imports.)
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
}));
jest.mock('expo-crypto', () => ({
  getRandomBytesAsync: jest.fn(),
}));

// Typed handles on the fakes, so we can set what they return and check calls.
const getItem = jest.mocked(SecureStore.getItemAsync);
const setItem = jest.mocked(SecureStore.setItemAsync);
const randomBytes = jest.mocked(Crypto.getRandomBytesAsync);

const SAVED_KEY = 'ab'.repeat(32); // a valid 64-character key

beforeEach(() => {
  jest.clearAllMocks(); // forget calls from the previous test
});

describe('getOrCreateDbKey', () => {
  it('TC-EN04-12 first launch: makes a 256-bit key and saves it in SecureStore', async () => {
    getItem.mockResolvedValue(null); // nothing saved yet
    randomBytes.mockResolvedValue(new Uint8Array(32).fill(1));

    const key = await getOrCreateDbKey();

    expect(randomBytes).toHaveBeenCalledWith(32);
    expect(key).toBe('01'.repeat(32));
    expect(setItem).toHaveBeenCalledWith('loobly_db_key', key);
  });

  it('TC-EN04-12 later launches: returns the saved key and makes no new one', async () => {
    getItem.mockResolvedValue(SAVED_KEY);

    await expect(getOrCreateDbKey()).resolves.toBe(SAVED_KEY);
    expect(randomBytes).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
  });

  it.each(['', 'not-a-key', 'AB'.repeat(32), 'ab'.repeat(31)])(
    'TC-EN04-12 a damaged saved key (%p) throws instead of being replaced',
    async (damaged) => {
      getItem.mockResolvedValue(damaged);

      await expect(getOrCreateDbKey()).rejects.toThrow('damaged');
      // Replacing it would lock the user out of their data, so we must not.
      expect(setItem).not.toHaveBeenCalled();
    },
  );
});
