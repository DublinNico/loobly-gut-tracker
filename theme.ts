// Loobly design tokens — "Bean pantry" palette.
// Every colour, radius, spacing value and font in the app comes from here.

export const colors = {
  // Neutrals
  bg: '#FAFAF7', // page background (off-white)
  card: '#FFFFFF',
  white: '#FFFFFF',
  ink: '#3B2A20', // main text (cocoa)
  muted: '#6B5B4E', // secondary text
  border: '#EADFD0',
  track: '#F1E8DA', // empty part of progress bars

  // Olive — primary actions, healthy stools, Gus
  olive: '#4E7A22',
  oliveShadow: '#36561A',
  oliveTint: '#EEF4E4',
  oliveLight: '#7FAE45', // use ink text on this

  // Terracotta — food, constipated
  terracotta: '#E07A4F', // use ink text on this
  terracottaShadow: '#B5562D',
  terracottaTint: '#FBE6DC',
  terracottaText: '#8F3B17', // text on terracottaTint

  // Slate teal — water, loose stools, sleep
  teal: '#3E7C8C',
  tealShadow: '#2B5966',
  tealTint: '#E2EFF1',
  tealLight: '#5E9AA8',

  // Berry — mood, XP, Medicines tab
  berry: '#A24C70',
  berryShadow: '#7A3553',
  berryTint: '#F7E6ED',
  berryText: '#6E2C49', // text on berryTint

  // Brick — warnings (blood)
  brick: '#B83A2E',
  brickTint: '#FBE3E0',
  brickText: '#8A2318', // text on brickTint

  // Mustard — heartburn/reflux, badges, stars
  mustard: '#E9B44C', // use ink text on this
  mustardShadow: '#B8862A',
  mustardTint: '#FBF0D6',
  mustardText: '#6E4F0C', // text on mustardTint
} as const;

export type ColorName = keyof typeof colors;

export const radii = { sm: 14, md: 16, lg: 18 } as const;

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

// Names must match the keys passed to useFonts() in app/_layout.tsx.
export const fonts = {
  bold: 'Nunito_700Bold',
  extraBold: 'Nunito_800ExtraBold',
  black: 'Nunito_900Black',
} as const;

export type FontWeight = keyof typeof fonts;

// Minimum size (dp) for anything tappable.
export const touchTarget = 44;
