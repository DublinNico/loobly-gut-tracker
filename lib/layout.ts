// =============================================================================
// lib/layout.ts: how big things are, and when they fit (pure logic)
// -----------------------------------------------------------------------------
// Text grows with the phone's font size setting, and is never cut off. These
// answer "is there still room?", so a screen can wrap, shrink a drawing, or put
// things under each other.
// =============================================================================
import { averageText } from '@/lib/insights/stoolChart';
import { edge, screenEdge, spacing, touchTarget, typeScale, type TypeVariant } from '@/theme';

/** Above this font size setting, things side by side get a line each, or wrap. */
export const STACK_ABOVE_FONT_SCALE = 1.3;

/** "Medicines", the longest tab name in either language, at normal font size. */
const LONGEST_TAB = 58;

/** Do the words fit under the tab icons? If not, the tabs show icons only. O(1). */
export function tabNamesFit(tabWidth: number, fontScale: number): boolean {
  return tabWidth >= LONGEST_TAB * fontScale;
}

// ---- Today's round buttons -----------------------------------------------------

/** The widest words under a circle ("Heartburn"; Irish words are shorter), in font sizes, with a little air. */
const CIRCLE_WORDS = 5.4;
/** How far the row of circles reaches past the screen's side padding, on each side. */
export const CIRCLES_OUT = spacing.sm;

/**
 * The words under Today's circles are never broken ("Heartbur-n"): they step
 * down a size if they don't fit, and then the circles go two a line. O(1).
 */
export function circleWords(screenWidth: number, fontScale: number): { perLine: 4 | 2; variant: 'small' | 'label' } {
  const row = screenWidth - 2 * (screenEdge - CIRCLES_OUT);
  for (const perLine of [4, 2] as const) {
    for (const variant of ['small', 'label'] as const) {
      if (typeScale[variant].fontSize * fontScale * CIRCLE_WORDS <= row / perLine) return { perLine, variant };
    }
  }
  return { perLine: 2, variant: 'label' };
}

// ---- A row of the day's log ----------------------------------------------------

/** The picture's column, so the names line up, and the three dots at the end. */
export const ROW_PICTURE = 50;
export const ROW_DOTS = 16;
/** In font sizes, with a little air: the longest word in a name ("Míchompordach", Irish for "Uncomfortable"), and a time. */
const LONGEST_NAME = 7.7;
const TIME = 2.75;

/**
 * A name in the log is never broken ("Uncomforta-ble"): when it doesn't fit
 * beside the time, the time goes under it, and only then does it step down a
 * size. O(1).
 */
export function logRow(screenWidth: number, fontScale: number): { timeUnder: boolean; variant: 'body' | 'small' | 'label' } {
  const room = screenWidth - 2 * screenEdge - ROW_PICTURE - ROW_DOTS - 2 * spacing.gap;
  const needs = (variant: 'body' | 'small' | 'label') => typeScale[variant].fontSize * fontScale * LONGEST_NAME;
  const beside = room - spacing.gap - typeScale.small.fontSize * fontScale * TIME;
  if (needs('body') <= beside) return { timeUnder: false, variant: 'body' };
  return { timeUnder: true, variant: (['body', 'small'] as const).find((v) => needs(v) <= room) ?? 'label' };
}

// ---- Very large text -----------------------------------------------------------

/** The sizes that step down, largest first. */
const BIG_STEPS = ['headline', 'screen', 'picked', 'sentence', 'question', 'heading'] as const satisfies readonly TypeVariant[];
/** How much larger than normal a big size may get before it steps down. */
const BIG_GROWS_TO = 1.15;

/**
 * Which size to use at this font size setting. The biggest words are already big:
 * doubled, "Uncomfortable" would be wider than the phone and break in the middle.
 * So above a little growth they step down the scale, but never end up smaller
 * than at the normal setting. Small text always grows in full. O(1): six steps.
 */
export function largeTextStep(variant: TypeVariant, fontScale: number): TypeVariant {
  const from = (BIG_STEPS as readonly TypeVariant[]).indexOf(variant);
  if (from < 0 || fontScale <= BIG_GROWS_TO) return variant;
  const normal = typeScale[variant].fontSize;
  // The smallest step that is still at least the normal size.
  const fits = BIG_STEPS.slice(from).filter((step) => typeScale[step].fontSize * fontScale >= normal);
  return fits[fits.length - 1];
}

/** Nunito 900: a letter's average width, as a share of the font size (a little over, to be safe). */
const LETTER_WIDTH = 0.62;
/** A space's width, in letters (0.26 font sizes in real Nunito 900). */
const SPACE = 0.42;

/**
 * The biggest size, from `variant` down, at which the longest word of `text`
 * still fits `room`, so it never breaks in the middle ("Decem-ber") on a small
 * phone or with large text. O(n) for n letters.
 */
export function wordStep(variant: TypeVariant, text: string, room: number, fontScale: number): TypeVariant {
  // A no-break space keeps two words on one line ("Deireadh Fómhair"); it's narrower than a letter.
  const size = (word: string) => [...word].reduce((sum, letter) => sum + (letter === '\u00a0' ? SPACE : 1), 0);
  const letters = Math.max(...text.split(' ').map(size));
  const steps = BIG_STEPS.slice(Math.max(0, (BIG_STEPS as readonly TypeVariant[]).indexOf(variant)));
  const fits = (step: TypeVariant) =>
    typeScale[largeTextStep(step, fontScale)].fontSize * fontScale * LETTER_WIDTH * letters <= room;
  return steps.find(fits) ?? steps[steps.length - 1];
}

// ---- The two numbers on Insights -------------------------------------------------

/** Between the two numbers. */
export const NUMBERS_GAP = spacing.md;
/**
 * True when the two numbers need a line each: side by side, the longest word of a
 * name ("Meánchodladh") or a number would break in the middle. O(n) for n letters.
 */
export function numbersStack(names: readonly string[], values: readonly string[], room: number, fontScale: number): boolean {
  const column = (room - NUMBERS_GAP) / 2;
  const tooWide = (texts: readonly string[], variant: TypeVariant) =>
    Math.max(...texts.flatMap((text) => text.split(' ')).map((word) => word.length)) *
      LETTER_WIDTH * typeScale[largeTextStep(variant, fontScale)].fontSize * fontScale > column;
  return tooWide(names, 'body') || tooWide(values, 'question');
}

// ---- The colour key --------------------------------------------------------------

/** The coloured dot beside a word in the key, and the room between them. */
export const KEY_DOT = 16;
/** Nunito 800: a letter's average width in the key's words, in font sizes (a little over, to be safe). */
const KEY_LETTER = 0.55;

/**
 * The size and gap that keep "Constipated, Healthy, Loose" on one line: with larger
 * text the gaps shrink first, then the words go down a size. null = even that is
 * too wide (the very largest text on a small phone), so the line may wrap. O(n)
 * for n letters.
 */
export function keyFit(words: readonly string[], room: number, fontScale: number): { variant: 'small' | 'label'; gap: number } | null {
  const letters = words.reduce((sum, word) => sum + word.length, 0);
  for (const variant of ['small', 'label'] as const) {
    for (const gap of [spacing.lg, spacing.gap, spacing.sm]) {
      const text = letters * KEY_LETTER * typeScale[variant].fontSize * fontScale;
      if (text + words.length * (KEY_DOT + spacing.xs) + (words.length - 1) * gap <= room) return { variant, gap };
    }
  }
  return null;
}

// ---- The calendar --------------------------------------------------------------

/** Between a chosen day and the ring round it. */
export const DAY_RING_GAP = 1;
/** The biggest a day's circle gets. */
const DAY_MAX = 40;

/**
 * How big a day's circle is when each day has `share` of the width: small enough
 * that a chosen day's ring stays inside its own share and never touches the next
 * day. The tap area is the whole share, so still a finger wide. O(1).
 */
export function dayCircle(share: number): number {
  return Math.min(DAY_MAX, Math.floor(share) - 2 * (DAY_RING_GAP + edge.picked));
}

/** Two digits side by side in Nunito 900, in font sizes. */
const TWO_DIGITS = 1.2;
/** The day's number never splits ("2" over "8"): with very large text it steps down a size. O(1). */
export function dayNumberStep(circle: number, fontScale: number): 'body' | 'small' | 'label' {
  for (const variant of ['body', 'small'] as const) {
    if (typeScale[variant].fontSize * fontScale * TWO_DIGITS <= circle) return variant;
  }
  return 'label';
}

/** Saved's seven week circles: as designed, or smaller on a very narrow phone so two never touch. O(1). */
export function weekCircle(screenWidth: number): number {
  return Math.min(42, Math.floor((screenWidth - 2 * screenEdge) / 7) - 2);
}

// ---- The stool chart on Insights -------------------------------------------------

/** How much taller a bar gets with each Bristol type. */
const BAR_STEP = 28;
/** The height of the chart above its line: a type 7 bar. */
export const BAR_AREA = 7 * BAR_STEP;
/** "Nothing passed": a very short bar, far under a type 1. */
export const TRIED_BAR = 8;
/** An average's bar: the looser, the taller. O(1). */
export const barHeight = (average: number): number => average * BAR_STEP;

/**
 * Where the bars go in a chart `width` wide, with a column for each of `count`
 * days. A day with k bars splits its column between them. O(1).
 */
export function barLayout(width: number, count: number) {
  const week = count <= 7;
  const share = width / count;
  const betweenDays = week ? spacing.sm : spacing.xxs;
  const betweenBars = week ? spacing.xxs : 1;
  const barWidth = (k: number) => (share - betweenDays - (k - 1) * betweenBars) / k;
  return {
    share,
    barWidth,
    /** The left side of day i's bar j, out of k. */
    barLeft: (i: number, j: number, k: number) => i * share + betweenDays / 2 + j * (barWidth(k) + betweenBars),
  };
}

/** A digit, and the point, in Nunito 900, in font sizes. */
const DIGIT = 0.62;
const POINT = 0.3;
/** How far the smallest number may reach past each side of its bar: half the room between two bars. */
export const NUMBER_OVERHANG = spacing.xxs / 2;

/**
 * The average on a bar, at the biggest size that fits its width: "3.5", or with
 * very large text the nearest whole type. A kind's average never rounds into
 * another kind (hard 1 to 2, healthy 3 to 4, loose 5 to 7). The smallest size may
 * reach a hair past the bar's sides (NUMBER_OVERHANG), so "1.5" still shows when a
 * day has two bars on a small phone. It's inside the bar if it's tall enough, otherwise above it. null = too narrow for any number. O(1).
 */
export function barNumber(
  average: number,
  width: number,
  height: number,
  fontScale: number,
): { text: string; variant: 'body' | 'small' | 'label'; inside: boolean } | null {
  for (const text of [averageText(average), String(Math.round(average))]) {
    const wide = text.includes('.') ? 2 * DIGIT + POINT : DIGIT;
    for (const variant of ['body', 'small', 'label'] as const) {
      const room = variant === 'label' ? width + 2 * NUMBER_OVERHANG : width - spacing.xxs;
      if (typeScale[variant].fontSize * fontScale * wide > room) continue;
      return { text, variant, inside: typeScale[variant].lineHeight * fontScale <= height - spacing.xs };
    }
  }
  return null;
}

// ---- Scrolling to a card -------------------------------------------------------

/**
 * Where to scroll so a card is seen whole, or from its top if it's taller than
 * the view. With room to spare, its section's heading stays at the top. O(1).
 */
export function scrollToCard(sectionY: number, cardY: number, cardHeight: number, viewHeight: number): number {
  const top = sectionY + cardY;
  return Math.min(top, Math.max(sectionY, top + cardHeight + spacing.sm - viewHeight));
}

// ---- Pictures ------------------------------------------------------------------

/** Between two picture tiles. */
const TILE_GAP = 6;
/** When seven tiles need the room. */
const TILE_GAP_NARROW = 2;

/**
 * A row of equal picture tiles in `room`: never narrower than a finger needs
 * (or than `minWidth`, e.g. for a word under it). Seven 44dp tiles fit a 360dp
 * phone exactly, with a smaller gap. If they still don't fit, `fits` is false and
 * the row scrolls sideways or wraps. O(1).
 */
export function tileRow(count: number, room: number, minWidth: number = touchTarget): { width: number; gap: number; fits: boolean } {
  for (const gap of [TILE_GAP, TILE_GAP_NARROW]) {
    const width = Math.floor((room - (count - 1) * gap) / count);
    if (width >= minWidth) return { width, gap, fits: true };
  }
  return { width: minWidth, gap: TILE_GAP, fits: false };
}

/**
 * How big a drawing may be: as big as the design, less on a short phone or with
 * large text, but never below `min`. `rest` = what the other things on the
 * screen need, in dp. O(1).
 */
export function pictureSize({ windowHeight, rest, max, min }: { windowHeight: number; rest: number; max: number; min: number }): number {
  return Math.round(Math.max(min, Math.min(max, windowHeight - rest)));
}
