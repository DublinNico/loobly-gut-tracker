// =============================================================================
// lib/appearance.ts: Light, Dark or Match my phone (pure logic)
// -----------------------------------------------------------------------------
// Light or Dark is picked with the switch at the top of Today. Saving it and asking the phone for its own
// mode happen in hooks/useTheme.tsx.
// =============================================================================
import type { ThemeMode } from '@/theme';

/** Shown when the phone couldn't keep the choice. */
export const APPEARANCE_NOT_SAVED = "Couldn't save this choice, so it may be gone next time you open Loobly.";

/** In the order Settings lists them. 'system' = match the phone, the default. */
export const APPEARANCE_CHOICES = ['light', 'dark', 'system'] as const;
export type AppearanceChoice = (typeof APPEARANCE_CHOICES)[number];

export const APPEARANCE_LABEL: Record<AppearanceChoice, string> = {
  light: 'Light',
  dark: 'Dark',
  system: 'Match my phone',
};

/** The saved text as a choice. Nothing saved, or anything unexpected: match the phone. O(1). */
export function parseChoice(saved: string | null | undefined): AppearanceChoice {
  return APPEARANCE_CHOICES.find((c) => c === saved) ?? 'system';
}

/** Which colour set to show. A phone that doesn't say counts as light. O(1). */
export function resolveMode(choice: AppearanceChoice, phoneMode: string | null | undefined): ThemeMode {
  if (choice !== 'system') return choice;
  return phoneMode === 'dark' ? 'dark' : 'light';
}
