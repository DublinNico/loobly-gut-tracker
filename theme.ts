// =============================================================================
// theme.ts — Loobly's design tokens ("Bean pantry" palette)
// -----------------------------------------------------------------------------
// A "design token" is a named design value (a colour, a size, a font). Every
// screen and component reads its colours, spacing and fonts from HERE instead
// of typing hex codes or numbers directly. That gives us:
//   - one place to change a colour for the whole app
//   - autocomplete and typo-checking (colors.olvie is a compile error)
//   - CodeRabbit can flag any hard-coded hex that sneaks into a component
//
// The values come from the "Design tokens" section of CLAUDE.md.
// =============================================================================

// `as const` tells TypeScript these values never change. Without it, every
// value would just be typed as `string`; with it, TypeScript knows the exact
// keys (bg, card, ink…), which lets us build the ColorName type below.
export const colors = {
  // ---- Neutrals (backgrounds, text, lines) ----------------------------------
  bg: '#FAFAF7', // page background (off-white, not cream)
  card: '#FFFFFF', // card and chip background
  white: '#FFFFFF', // text on dark buttons (olive, teal, berry, brick)
  ink: '#3B2A20', // main text colour (cocoa)
  muted: '#6B5B4E', // secondary text
  border: '#EADFD0', // card borders, outline-button shadow
  track: '#F1E8DA', // the empty part of a progress bar

  // ---- Olive: primary actions (SAVE, CONTINUE), healthy stools, Gus --------
  olive: '#4E7A22',
  oliveShadow: '#36561A', // darker bottom edge of olive buttons
  oliveTint: '#EEF4E4', // pale background for selected olive items
  oliveLight: '#7FAE45', // lighter green; always use ink text on it

  // ---- Terracotta: food, constipated ---------------------------------------
  terracotta: '#E07A4F', // always use ink text on it
  terracottaShadow: '#B5562D',
  terracottaTint: '#FBE6DC',
  terracottaText: '#8F3B17', // readable text on terracottaTint

  // ---- Slate teal: water, loose stools, sleep ------------------------------
  teal: '#3E7C8C',
  tealShadow: '#2B5966',
  tealTint: '#E2EFF1',
  tealLight: '#5E9AA8',

  // ---- Berry: mood, XP, the Medicines tab ----------------------------------
  berry: '#A24C70',
  berryShadow: '#7A3553',
  berryTint: '#F7E6ED',
  berryText: '#6E2C49', // readable text on berryTint

  // ---- Brick: warnings (e.g. blood) ----------------------------------------
  brick: '#B83A2E',
  brickTint: '#FBE3E0',
  brickText: '#8A2318', // readable text on brickTint

  // ---- Mustard: heartburn/reflux, badges, stars ----------------------------
  mustard: '#E9B44C', // always use ink text on it
  mustardShadow: '#B8862A',
  mustardTint: '#FBF0D6',
  mustardText: '#6E4F0C', // readable text on mustardTint

  // ---- Gus the bean (from the artwork in assets/svg/gus) --------------------
  // Gus's body is oliveLight, his eyes are white/ink and his stem is
  // oliveShadow, so only the colours below are new.
  gusRim: '#5B8C2A', // darker green for his leaf and arms
  gusOnOlive: '#8FBF52', // lighter body used on olive backgrounds (splash/intro)
  gusCheek: '#F0A08C', // pink cheeks
  gusTongue: '#D9604F', // tongue when he's cheering

  // ---- Check-in faces 1-4 (from assets/svg/mood; face 5 is oliveLight) ------
  // Drawings only, never a text or button colour.
  moodAwful: '#E39A8A',
  moodMeh: '#F0B27A',
  moodOkay: '#F3CE7A',
  moodGood: '#B5CF8A',

  // ---- The bottom menu (from the wireframes and assets/svg/icons/tab-*) -----
  // Drawings and thin box edges only, never a text or button colour.
  berryLight: '#B5577A', // the pill, and the middle bar of Insights
  insightsRed: '#D9604F', // the last bar of Insights
  oliveTintEdge: '#C9DCA8',
  terracottaTintEdge: '#F0BFA8', // ours: no wireframe shows this tab (History) open
  berryTintEdge: '#E3B3C6',
  tealTintEdge: '#B7D4DA',
} as const;

// `keyof typeof colors` = the union of all the keys above:
// 'bg' | 'card' | 'white' | 'ink' | …  Components use it for colour props,
// so <AppText color="olvie"> fails to compile.
export type ColorName = keyof typeof colors;

// The dim layer behind a dialog: ink (#3B2A20 = 59, 42, 32) at 50% opacity.
// Kept out of `colors` on purpose: it's see-through, so it's never a text or
// button colour, and the contrast tests don't apply to it. No blur (slop rule).
export const scrim = 'rgba(59, 42, 32, 0.5)';

// Corner rounding in dp (density-independent pixels). CLAUDE.md: radius 14–18
// for cards and buttons. `progress` is half the progress bar's 14dp height,
// which gives the bar fully rounded ends. `calendarDot` is half of a 5dp dot.
export const radii = { sm: 14, md: 16, lg: 18, progress: 7, confettiStrip: 3, confettiDot: 4.5, calendarDot: 2.5 } as const;

// Spacing scale in dp. Design principle: use `sm` for gaps INSIDE a group and
// `lg` for gaps BETWEEN groups, so related things visibly belong together.
// xxs (2) is for nudging an icon into line with text, not for gaps between things.
export const spacing = { xxs: 2, xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

// Today's side edges (20, from the wireframe). Shared, because the stats bar
// needs it to work out how much room its numbers have.
export const screenEdge = spacing.md + spacing.xs;

// Font family names. They must exactly match the keys passed to useFonts()
// in app/_layout.tsx, or the text falls back to the system font.
export const fonts = {
  bold: 'Nunito_700Bold',
  extraBold: 'Nunito_800ExtraBold',
  black: 'Nunito_900Black',
} as const;

// 'bold' | 'extraBold' | 'black' — used by AppText's `weight` prop.
export type FontWeight = keyof typeof fonts;

// The type scale (CLAUDE.md): the ONLY text sizes in the app, each with its
// line height, in dp. Use AppText's `variant` prop, or spread one into a
// style (`...typeScale.body`) where AppText can't be used (TextInput). A test
// fails if any screen or component writes its own fontSize.
//   display  big numbers, the Saved screen heading
//   title    screen and card titles
//   body     default text, buttons, inputs (also section headings, in black)
//   small    captions, timestamps, chips
//   tiny     not used now (it was the tab bar's labels, gone 2026-12-31)
// Font scaling stays on: these grow with the phone's font size setting.
export const typeScale = {
  display: { fontSize: 36, lineHeight: 40 },
  title: { fontSize: 24, lineHeight: 31 },
  body: { fontSize: 16, lineHeight: 26 },
  small: { fontSize: 13, lineHeight: 20 },
  tiny: { fontSize: 12, lineHeight: 16 },
} as const;

// 'display' | 'title' | 'body' | 'small' | 'tiny' — AppText's `variant` prop.
export type TypeVariant = keyof typeof typeScale;

// Minimum size (dp) of anything tappable, for accessibility (CLAUDE.md: ≥ 44).
export const touchTarget = 44;

// =============================================================================
// Buttons
// =============================================================================

// The chunky button look: solid colour + a darker 5px bottom border.
// When pressed, the button moves down 3px and the border shrinks to 2px, so it
// looks like it's being pushed in. The total height stays 5px either way, so
// nothing below the button jumps.
export const chunky = {
  borderBottom: 5, // resting bottom border (dp)
  borderBottomPressed: 2, // bottom border while pressed
  pressShift: 3, // how far the button moves down while pressed
} as const;

// The colour styles a ChunkyButton can have.
// Design principle: one solid primary button per screen (normally 'olive');
// other actions use 'outline' or a lighter style.
export type ButtonVariant =
  | 'olive'
  | 'oliveLight'
  | 'terracotta'
  | 'teal'
  | 'berry'
  | 'mustard'
  | 'outline';

// The three colours that make up one button style.
type ButtonColors = {
  bg: ColorName; // the button's face
  shadow: ColorName; // the darker bottom border
  text: ColorName; // label and icon colour
};

// Lookup table: variant -> its colours. `Record<ButtonVariant, ButtonColors>`
// forces us to fill in all three colours for EVERY variant, so adding a new
// variant without its colours is a compile error. Lookup is O(1).
// Every text/bg pair here is checked in lib/__tests__/contrast.test.ts.
export const buttonVariants: Record<ButtonVariant, ButtonColors> = {
  olive: { bg: 'olive', shadow: 'oliveShadow', text: 'white' },
  oliveLight: { bg: 'oliveLight', shadow: 'olive', text: 'ink' },
  terracotta: { bg: 'terracotta', shadow: 'terracottaShadow', text: 'ink' },
  teal: { bg: 'teal', shadow: 'tealShadow', text: 'white' },
  berry: { bg: 'berry', shadow: 'berryShadow', text: 'white' },
  mustard: { bg: 'mustard', shadow: 'mustardShadow', text: 'ink' },
  outline: { bg: 'card', shadow: 'border', text: 'ink' },
};

// =============================================================================
// Tones (chips and other "selected" states)
// =============================================================================

// A tone is a colour family. A selected Chip uses its tone's pale tint as the
// background, the tone colour as the border, and the tone's dark text colour.
// 'brick' is the warning tone: only for red flags (Blood, Black), never decoration.
export type Tone = 'olive' | 'terracotta' | 'teal' | 'berry' | 'mustard' | 'brick';

type ToneColors = {
  tint: ColorName; // selected background
  border: ColorName; // selected border
  text: ColorName; // selected label
};

export const tones: Record<Tone, ToneColors> = {
  olive: { tint: 'oliveTint', border: 'olive', text: 'olive' },
  terracotta: { tint: 'terracottaTint', border: 'terracotta', text: 'terracottaText' },
  teal: { tint: 'tealTint', border: 'teal', text: 'tealShadow' },
  berry: { tint: 'berryTint', border: 'berry', text: 'berryText' },
  mustard: { tint: 'mustardTint', border: 'mustard', text: 'mustardText' },
  brick: { tint: 'brickTint', border: 'brick', text: 'brickText' },
};
