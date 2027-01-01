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
  it('has the sizes in docs/REDESIGN.md, and nothing below 12', () => {
    const sizes = Object.fromEntries(Object.entries(typeScale).map(([name, step]) => [name, step.fontSize]));
    expect(sizes).toEqual({
      headline: 50, screen: 43, picked: 38, sentence: 31, question: 27, heading: 20, link: 17, body: 16, small: 14, label: 12,
    });
    for (const { fontSize, lineHeight } of Object.values(typeScale)) {
      expect(fontSize).toBeGreaterThanOrEqual(12);
      expect(lineHeight).toBeGreaterThan(fontSize);
    }
  });

  it('no screen or component sets its own fontSize or lineHeight', () => {
    const offenders = files.filter((f) => /\b(fontSize|lineHeight)\s*:\s*\d/.test(readFileSync(f, 'utf8')));
    expect(offenders.map((f) => path.relative(root, f))).toEqual([]);
  });

  it('font scaling is never turned off, and text is never cut to a fixed number of lines', () => {
    // One exception, asked for by Tony (2026-12-31): the streak and XP
    // pills at the top of Today each stay on one line. They still grow with
    // the font size until that line is full, and are never cut off
    // (lib/statsBar.ts). Only the TodayHeader function is skipped, not its file.
    const withoutHeader = (code: string) => code.replace(/export function TodayHeader\([\s\S]*?\n\}\r?\n/, '');
    const offenders = files.filter((f) =>
      /allowFontScaling=\{false\}|maxFontSizeMultiplier|adjustsFontSizeToFit|numberOfLines/.test(
        withoutHeader(readFileSync(f, 'utf8')),
      ),
    );
    expect(offenders.map((f) => path.relative(root, f))).toEqual([]);
  });

  it('no screen or component has a colour of its own: they all come from theme.ts, so both modes work', () => {
    const offenders = files.filter((f) => /['"`]#[0-9A-Fa-f]{3,8}\b|rgba?\(/.test(readFileSync(f, 'utf8')));
    expect(offenders.map((f) => path.relative(root, f))).toEqual([]);
  });
});
