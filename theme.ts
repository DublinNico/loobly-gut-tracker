// =============================================================================
// theme.ts: Loobly's design tokens ("Gold" look, docs/REDESIGN.md)
// -----------------------------------------------------------------------------
// A "design token" is a named design value (a colour, a size, a font). Every
// screen and component uses these names, never a hex code or its own numbers.
//
// There are TWO colour sets, light and dark, with the SAME names. A screen asks
// for "card" and gets white in light mode and near-black in dark mode. Which set
// is in use is decided in hooks/useTheme.tsx:
//   const { colors } = useTheme();                  // in a component
//   const useStyles = makeStyles((colors) => ...);  // for its styles
// =============================================================================

/** Colours that are the same in both modes: the three meanings, and the drawings. */
export const fixedColors = {
  // ---- The three meanings. Text on them is always `onColour`. --------------
  mint: '#9FD1C9', // healthy, mood
  gold: '#AE9B56', // constipated, food, streak
  blue: '#7E9DC1', // loose, soft, water, sleep
  onColour: '#0C0B06',
  // Small labels, e.g. "Healthy": a pale background and dark text.
  mintLabel: '#E0F1EE',
  mintLabelText: '#23574E',
  goldLabel: '#F1EBD3',
  goldLabelText: '#5E4F18',
  blueLabel: '#E3EBF4',
  blueLabelText: '#2F4E73',
  white: '#FFFFFF',

  // ---- Drawings only: they never change with the mode. ---------------------
  stool: '#8B5A3C',
  stoolCrack: '#5E3A24',
  faceNeutral: '#D3D0C4', // the "Okay" face
  // Gus (from the artwork in assets/svg/gus)
  gusBody: '#7FAE45',
  gusRim: '#5B8C2A', // his leaf and arms
  gusStem: '#36561A',
  gusInk: '#3B2A20', // his eyes and mouth
  gusCheek: '#F0A08C',
  gusTongue: '#D9604F',
  // The launch screen and the first-launch intro, the same in both modes.
  // Words on it are near-black (onColour): white would be too faint.
  introBlue: '#7E9DC1',
  gusOnIntro: '#8FBF52',
} as const;

const light = {
  ...fixedColors,
  page: '#FAF9F5',
  card: '#FFFFFF',
  cardEdge: '#ECE9DD', // the 1px line round a card
  text: '#0C0B06',
  muted: '#5F5C4F', // secondary text
  track: '#E9E6DA', // the empty part of a chart
  // Buttons. "Pressed" is the shade while a finger is on it.
  main: '#AE9B56', // gold in both modes
  mainPressed: '#9A8849',
  onMain: '#0C0B06',
  second: '#EAE6D8',
  secondPressed: '#DAD5C3',
  roundButton: '#F4F1E7',
  // A picked row, chip, day or tab.
  selected: '#E0F1EE',
  selectedEdge: '#4C8F84',
  goldIcon: '#7A6828',
  // Each kind of log has its own colour: stool brown, meals gold, heartburn
  // orange, water blue, mood mint (selectedEdge).
  stoolIcon: '#8B5A3C',
  heartburnIcon: '#C2570C',
  blueIcon: '#3F638C',
  pictureBox: '#F4F1E7',
  pictureBoxSelected: '#FFFFFF',
  // Warnings only: blood, the GP card, errors, over a limit.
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
  page: '#0C0B06',
  card: '#1D1B14',
  cardEdge: '#1D1B14', // the same as the card: dark mode has no outline
  text: '#FFFFFF',
  muted: '#B8B4A5',
  track: '#322F24',
  main: '#AE9B56',
  mainPressed: '#9A8849',
  onMain: '#0C0B06',
  second: '#322F24',
  secondPressed: '#25231A',
  roundButton: '#322F24',
  selected: '#1F3F3A',
  selectedEdge: '#9FD1C9',
  goldIcon: '#AE9B56',
  stoolIcon: '#B87850', // lighter, to show on a dark card and a picked day
  heartburnIcon: '#E8935A',
  blueIcon: '#7E9DC1',
  pictureBox: '#FAF9F5',
  pictureBoxSelected: '#FAF9F5',
  brick: '#E5837A',
  brickTint: '#45201B',
  brickText: '#FFC9C2',
  onBrick: '#0C0B06',
};

export const palettes: Record<ThemeMode, Palette> = { light, dark };

/** The dim layer behind a pop-up. See-through, so it's never a text colour. */
export const scrims: Record<ThemeMode, string> = {
  light: 'rgba(12, 11, 6, 0.5)',
  dark: 'rgba(0, 0, 0, 0.7)',
};

// =============================================================================
// Shape and spacing
// =============================================================================

// Corner rounding in dp. `pill` is more than half of any button, so the ends
// are fully round.
export const radii = {
  picture: 12,
  chip: 14,
  row: 22,
  tab: 26,
  card: 28,
  tabBar: 36,
  pill: 999,
  confettiStrip: 3,
  confettiDot: 4.5,
} as const;

/**
 * The radius for something sitting `gap` inside a rounded corner, so the two
 * curves run parallel: innerRadius(28, 10) = 18. Never below 0. O(1).
 */
export const innerRadius = (outer: number, gap: number): number => Math.max(0, outer - gap);

// Spacing scale in dp: `sm` inside a group, `lg` between groups.
// `gap` (12) goes between cards, xxs (2) only nudges an icon into line.
export const spacing = { xxs: 2, xs: 4, sm: 8, gap: 12, md: 16, lg: 24, xl: 32 } as const;

/** Every screen's side padding. */
export const screenEdge = 20;

/** Line thickness: 1 round a card, 2 round whatever is picked. */
export const edge = { card: 1, selected: 2 } as const;

/** Minimum size (dp) of anything tappable, for accessibility. */
export const touchTarget = 44;
/** The big buttons (Save, Continue). */
export const buttonHeight = 60;
/** A picture row, e.g. one stool type. */
export const rowHeight = 70;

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
  screen: { fontSize: 38, lineHeight: 46 }, // "Today"
  headline: { fontSize: 36, lineHeight: 44 }, // the Saved heading, "3 of 4"
  big: { fontSize: 28, lineHeight: 36 }, // a tile's number
  question: { fontSize: 27, lineHeight: 34 }, // "What did it look like?"
  heading: { fontSize: 18, lineHeight: 24 }, // card and section headings
  button: { fontSize: 17, lineHeight: 22 },
  body: { fontSize: 15, lineHeight: 22 },
  small: { fontSize: 14, lineHeight: 20 }, // units, captions, chips
  label: { fontSize: 12, lineHeight: 16 }, // tabs, "Healthy"
} as const;
export type TypeVariant = keyof typeof typeScale;

// =============================================================================
// Meanings
// =============================================================================

/** The three colour meanings. */
export type Tone = 'mint' | 'gold' | 'blue';

/** A tone's label: its pale background and dark text. */
export const toneLabels: Record<Tone, { background: ColorName; text: ColorName }> = {
  mint: { background: 'mintLabel', text: 'mintLabelText' },
  gold: { background: 'goldLabel', text: 'goldLabelText' },
  blue: { background: 'blueLabel', text: 'blueLabelText' },
};
