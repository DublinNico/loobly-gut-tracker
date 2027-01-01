// =============================================================================
// theme.ts: Loobly's design tokens ("Big Gus" look, docs/REDESIGN.md)
// -----------------------------------------------------------------------------
// A "design token" is a named design value (a colour, a size, a font). Every
// screen and component uses these names, never a hex code or its own numbers.
//
// There are TWO colour sets, light and dark, with the SAME names. A screen asks
// for "page" and gets white in light mode and near-black in dark mode. Which set
// is in use is decided in hooks/useTheme.tsx:
//   const { colors } = useTheme();                  // in a component
//   const useStyles = makeStyles((colors) => ...);  // for its styles
// =============================================================================

/** Colours that are the same in both modes: the meanings, the kinds of log, and the drawings. */
export const fixedColors = {
  // ---- What a stool result means. Words on them are always `onColour`. ------
  healthy: '#7FC241',
  hard: '#FF8B6B',
  loose: '#6CC4FA', // loose or soft
  // The same three on the calendar, a little paler.
  dayHealthy: '#A9DB62',
  dayHard: '#FF9C80',
  dayLoose: '#8FD3FF',
  onColour: '#12372A',

  // ---- Each kind of log. -----------------------------------------------------
  meals: '#FFB59E',
  water: '#8FD3FF',
  yellow: '#FFD23F', // heartburn and the streak; also the launch screen and intro
  mood: '#C3E66B',
  white: '#FFFFFF',

  // ---- Drawings only. ----------------------------------------------------------
  stoolCrack: '#5E3A24',
  flame: '#E3502B',
  flameCore: '#FFF0B5',
  apple: '#E3502B',
  plate: '#E4EBE7',
  greens: '#5E9B32',
  sausage: '#D9430F',
  // Gus (from the artwork in assets/svg/gus)
  gusBody: '#7FAE45',
  gusRim: '#5B8C2A', // his leaf and arms
  gusStem: '#36561A',
  gusInk: '#3B2A20', // his eyes and mouth
  gusCheek: '#F0A08C',
  gusTongue: '#D9604F',
} as const;

const light = {
  ...fixedColors,
  page: '#FFFFFF',
  text: '#12372A',
  muted: '#4A6359', // secondary text; never on a coloured top
  // The one main button. "Pressed" is the shade while a finger is on it.
  main: '#12372A',
  mainPressed: '#24503F',
  onMain: '#FFFFFF',
  // Whatever is picked.
  selected: '#E3F4B8',
  selectedEdge: '#12372A',
  chipEdge: '#C9D6D0',
  quiet: '#EEF3F0', // the text field, an unpicked stress level, a day with no stool
  track: '#E4EBE7', // an empty ring or day
  soft: '#E3F4B8', // the History panel, round - and + buttons, small buttons
  softPressed: '#D2E89C',
  // The bottom menu, and the card of a pop-up.
  raised: '#FFFFFF',
  tab: '#5A7268',
  tabOpen: '#12372A',

  // ---- The top of each screen. Words on it are always `text`. --------------------
  topToday: '#FFD23F',
  topStool: '#C3E66B',
  topSaved: '#6CC4FA',
  topMeal: '#FF9C80',
  topHeartburn: '#FFD23F',
  topCheckIn: '#8FD3FF',
  topMedicines: '#7FDCC4',
  /** A picture choice on a coloured top: see-through white. */
  tile: 'rgba(255, 255, 255, 0.45)',
  /** The flat oval under a big drawing. */
  ground: 'rgba(18, 55, 42, 0.14)',
  // The streak and XP pills on Today.
  topPill: '#FFFFFF',
  topPillFlame: '#D9430F',

  stool: '#8A5A3C',
  stoolShine: '#BC8862',
  stoolOnTile: '#8A5A3C', // on a small tile that isn't picked
  // Warnings only: blood, the GP card, errors, over a limit. Never on a coloured top.
  brick: '#B83A2E',
  brickTint: '#FBE3E0',
  brickText: '#8A2318',
  onBrick: '#FFFFFF',
};

/** Every colour name. A misspelt name is a compile error. */
export type ColorName = keyof typeof light;
/** One full colour set. Both modes must fill in every name. */
export type Palette = Record<ColorName, string>;
export type ThemeMode = 'light' | 'dark';

const dark: Palette = {
  ...fixedColors,
  page: '#0C1A14',
  text: '#FFFFFF',
  muted: '#B5C7BE',
  main: '#FFD23F',
  mainPressed: '#E0B52A',
  onMain: '#12372A',
  selected: '#2F4A16',
  selectedEdge: '#FFD23F',
  chipEdge: '#48635A',
  quiet: '#1C3128',
  track: '#2B4036',
  soft: '#274A23',
  softPressed: '#355F30',
  raised: '#14261E',
  tab: '#B5C7BE',
  tabOpen: '#FFD23F',
  topToday: '#244A8F',
  topStool: '#1F5A33',
  topSaved: '#1D4E7A',
  topMeal: '#8A3A2A',
  topHeartburn: '#244A8F',
  topCheckIn: '#1D4E7A',
  topMedicines: '#14604F',
  tile: 'rgba(255, 255, 255, 0.16)',
  ground: 'rgba(0, 0, 0, 0.22)',
  topPill: '#14275C',
  topPillFlame: '#FF9C80',
  stool: '#B07B50',
  stoolShine: '#E0AE8A',
  stoolOnTile: '#EBC3A6', // the normal brown is only 1.5 to 1 on a dark tile
  brick: '#E5837A',
  brickTint: '#45201B',
  brickText: '#FFC9C2',
  onBrick: '#0C1A14',
};

export const palettes: Record<ThemeMode, Palette> = { light, dark };

/** The dim layer behind a pop-up. See-through, so it's never a text colour. */
export const scrims: Record<ThemeMode, string> = {
  light: 'rgba(12, 26, 20, 0.5)',
  dark: 'rgba(0, 0, 0, 0.7)',
};

// =============================================================================
// Shape and spacing
// =============================================================================

// Corner rounding in dp. `pill` is more than half of any button, so the ends
// are fully round.
export const radii = {
  chip: 14, // chips, picture tiles, stress levels
  field: 20, // the text field, the time row, rows in a pop-up
  card: 28, // pop-ups and the GP card
  top: 44, // the bottom corners of a coloured top, and the History panel's top ones
  pill: 999,
  confettiStrip: 3,
  confettiDot: 4.5,
} as const;

// Spacing scale in dp: `sm` inside a group, `lg` between groups.
// `gap` (12) goes between buttons, xxs (2) only nudges an icon into line.
export const spacing = { xxs: 2, xs: 4, sm: 8, gap: 12, md: 16, lg: 24, xl: 32 } as const;

/** Every screen's side padding. */
export const screenEdge = 24;
/** Picture tiles sit a little nearer the edge, so seven fit in a row. */
export const tileEdge = 20;

/** Line thickness: 2 round a chip, 3 round a picked picture, level or day. */
export const edge = { chip: 2, picked: 3 } as const;

/** Minimum size (dp) of anything tappable, for accessibility. */
export const touchTarget = 44;
/** The big buttons (Save, Continue). */
export const buttonHeight = 64;
/** A text field, or a row in a pop-up. */
export const rowHeight = 56;

// =============================================================================
// Type (Nunito only)
// =============================================================================

// They must exactly match the keys passed to useFonts() in app/_layout.tsx.
export const fonts = {
  bold: 'Nunito_700Bold',
  extraBold: 'Nunito_800ExtraBold',
  black: 'Nunito_900Black',
} as const;
export type FontWeight = keyof typeof fonts;

// The ONLY text sizes in the app, each with its line height, in dp. Use
// AppText's `variant`, or spread one (`...typeScale.body`) where AppText can't be
// used (TextInput). Nothing goes below 12. They grow with the phone's font size.
export const typeScale = {
  headline: { fontSize: 50, lineHeight: 58 }, // "Nice one!" on Saved
  screen: { fontSize: 43, lineHeight: 52 }, // "December", "Insights"
  picked: { fontSize: 38, lineHeight: 46 }, // the picked choice, "Medicines"
  sentence: { fontSize: 31, lineHeight: 37 }, // Gus on Today
  question: { fontSize: 27, lineHeight: 34 }, // "What did it look like?"
  heading: { fontSize: 20, lineHeight: 26 }, // section headings and the main button
  link: { fontSize: 17, lineHeight: 24 }, // the action under the main button
  body: { fontSize: 16, lineHeight: 23 },
  small: { fontSize: 14, lineHeight: 20 }, // chips, captions, amounts
  label: { fontSize: 12, lineHeight: 16 }, // tabs
} as const;
export type TypeVariant = keyof typeof typeScale;
