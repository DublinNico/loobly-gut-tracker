// Tests for lib/hex.ts: bytes -> hex text (used for the database key).
import { describe, expect, it } from '@jest/globals';

import { bytesToHex } from '@/lib/hex';

describe('bytesToHex', () => {
  it('gives an empty string for no bytes', () => {
    expect(bytesToHex(new Uint8Array([]))).toBe('');
  });

  it('pads small numbers and handles the edges 0 and 255', () => {
    expect(bytesToHex(new Uint8Array([0, 15, 16, 255]))).toBe('000f10ff');
  });

  it('TC-EN04-03 turns a 32-byte key into 64 lowercase hex characters', () => {
    const hex = bytesToHex(new Uint8Array(32).fill(171)); // 171 = 0xab
    expect(hex).toHaveLength(64);
    expect(hex).toMatch(/^[0-9a-f]{64}$/); // the same pattern db/key.ts checks
  });
});
