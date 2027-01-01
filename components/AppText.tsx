import { Text, type TextProps } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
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
 * font size setting).
 */
export function AppText({ weight = 'bold', color = 'text', variant = 'body', style, ...rest }: AppTextProps) {
  const { colors } = useTheme();
  return <Text style={[{ fontFamily: fonts[weight], color: colors[color], ...typeScale[variant] }, style]} {...rest} />;
}
