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

/** "Sláintiúil" (Healthy), the longest word beside the chart, in `label` font sizes, with a gap after it. */
const ZONE_WORD = 5.1;
/** The biggest a dot gets, and the height of one Bristol type: two dots on one day never touch. */
const CHART_DOT = 34;
const CHART_STEP = 36;

/**
 * Where things go in a chart `width` wide, with a column for each of `count` days.
 * `x` is the middle of a day's column; `y` the height of a Bristol type, 7 at the
 * top, with a row 0 under type 1 for "nothing passed". O(1).
 */
export function stoolChartLayout(width: number, count: number, fontScale: number) {
  const words = typeScale.label.fontSize * fontScale * ZONE_WORD;
  const share = (width - words) / count;
  return {
    share,
    dot: Math.min(CHART_DOT, Math.floor(share) - 1),
    height: 7 * CHART_STEP + CHART_DOT + spacing.sm,
    x: (i: number) => words + (i + 0.5) * share,
    y: (type: number) => CHART_DOT / 2 + (7 - type) * CHART_STEP,
  };
}

/** A digit, and the point, in Nunito 900, in font sizes. */
const DIGIT = 0.62;
const POINT = 0.3;

/**
 * The average in a dot, at the biggest size that fits: "3.5", or with very large
 * text the nearest whole type. A kind's average never rounds into another kind
 * (hard 1 to 2, healthy 3 to 4, loose 5 to 7). O(1).
 */
export function dotNumber(average: number, dot: number, fontScale: number): { text: string; variant: 'body' | 'small' | 'label' } {
  for (const text of [averageText(average), String(Math.round(average))]) {
    const wide = text.includes('.') ? 2 * DIGIT + POINT : DIGIT;
    for (const variant of ['body', 'small', 'label'] as const) {
      if (typeScale[variant].fontSize * fontScale * wide <= dot - spacing.xs) return { text, variant };
    }
  }
  return { text: String(Math.round(average)), variant: 'label' };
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
