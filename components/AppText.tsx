import { Text, type TextProps } from 'react-native';

import { colors, fonts, type ColorName, type FontWeight } from '@/theme';

type AppTextProps = TextProps & {
  weight?: FontWeight;
  color?: ColorName;
};

/** Text that always uses Nunito and a theme colour. Use instead of <Text>. */
export function AppText({ weight = 'bold', color = 'ink', style, ...rest }: AppTextProps) {
  return <Text style={[{ fontFamily: fonts[weight], color: colors[color] }, style]} {...rest} />;
}
