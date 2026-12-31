/**
 * @jest-environment node
 */
/// <reference types="node" />
// The type scale (CLAUDE.md "Design tokens"): every text size comes from
// typeScale in theme.ts. This scans the screens and components so a stray
// `fontSize: 17` fails CI instead of slipping in.
import { describe, expect, it } from '@jest/globals';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import { typeScale } from '@/theme';

const root = path.join(__dirname, '..', '..');

/** Every .tsx file under a folder, tests left out. */
function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return name === '__tests__' ? [] : tsxFiles(full);
    return name.endsWith('.tsx') ? [full] : [];
  });
}

const files = ['app', 'components'].flatMap((d) => tsxFiles(path.join(root, d)));

describe('type scale', () => {
  it('has exactly the five CLAUDE.md steps (size / line height)', () => {
    expect(typeScale).toEqual({
      display: { fontSize: 36, lineHeight: 40 },
      title: { fontSize: 24, lineHeight: 31 },
      body: { fontSize: 16, lineHeight: 26 },
      small: { fontSize: 13, lineHeight: 20 },
      tiny: { fontSize: 12, lineHeight: 16 },
    });
  });

  it('no screen or component sets its own fontSize or lineHeight', () => {
    const offenders = files.filter((f) => /\b(fontSize|lineHeight)\s*:\s*\d/.test(readFileSync(f, 'utf8')));
    expect(offenders.map((f) => path.relative(root, f))).toEqual([]);
  });

  it('font scaling is never turned off, and text is never cut to a fixed number of lines', () => {
    // One exception, asked for by Tony (2026-12-31): the streak, XP and water
    // numbers at the top of Today always share one line. They still grow with
    // the font size until that line is full, and are never cut off
    // (lib/statsBar.ts). Only the StatsBar function is skipped, not its file.
    const withoutStatsBar = (code: string) => code.replace(/export function StatsBar\([\s\S]*?\n\}\r?\n/, '');
    const offenders = files.filter((f) =>
      /allowFontScaling=\{false\}|maxFontSizeMultiplier|adjustsFontSizeToFit|numberOfLines/.test(
        withoutStatsBar(readFileSync(f, 'utf8')),
      ),
    );
    expect(offenders.map((f) => path.relative(root, f))).toEqual([]);
  });
});
