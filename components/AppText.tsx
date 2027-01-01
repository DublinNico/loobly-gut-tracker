import { Text, useWindowDimensions, type TextProps } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { largeTextStep } from '@/lib/layout';
import { fonts, typeScale, type ColorName, type FontWeight, type TypeVariant } from '@/theme';

type AppTextProps = TextProps & {
  weight?: FontWeight;
  color?: ColorName;
  /** A step of the type scale (size + line height). Defaults to 'body'. */
  variant?: TypeVariant;
};

/**
 * Text that always uses Nunito, a theme colour (for the mode in use) and a
 * type-scale size. Use instead of <Text>. Font scaling is left on (the phone's
 * font size setting); the biggest sizes step down the scale when that is very
 * large, so a long word never breaks in the middle (lib/layout.ts).
 */
export function AppText({ weight = 'bold', color = 'text', variant = 'body', style, ...rest }: AppTextProps) {
  const { colors } = useTheme();
  const step = largeTextStep(variant, useWindowDimensions().fontScale);
  return <Text style={[{ fontFamily: fonts[weight], color: colors[color], ...typeScale[step] }, style]} {...rest} />;
}
