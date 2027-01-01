// =============================================================================
// components/RoundButton.tsx: a small round icon button (close, −, settings)
// -----------------------------------------------------------------------------
// 44dp to tap. `look`: 'card' on the page, 'soft' on a card, 'none' for just
// the icon. `drawn` makes the circle smaller than the 44dp you can tap.
// =============================================================================
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '@/hooks/useTheme';
import { edge, radii, touchTarget } from '@/theme';

type RoundButtonProps = {
  icon: 'close' | 'minus' | 'plus' | 'gear' | 'back' | 'forward';
  /** What TalkBack says. */
  label: string;
  onPress: () => void;
  look?: 'card' | 'soft' | 'none';
  /** The circle's size as drawn. */
  drawn?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

const PATH = {
  close: 'M6 6l12 12M18 6L6 18',
  minus: 'M6 12h12',
  plus: 'M6 12h12M12 6v12',
  back: 'M15 5l-7 7 7 7',
  forward: 'M9 5l7 7-7 7',
} as const;

export function RoundButton({ icon, label, onPress, look = 'card', drawn = touchTarget, disabled = false, style }: RoundButtonProps) {
  const { colors } = useTheme();
  const face = { card: colors.card, soft: colors.roundButton, none: 'transparent' }[look];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={[styles.tap, disabled && styles.off, style]}>
      {({ pressed }) => (
        <View
          style={[
            styles.circle,
            { width: drawn, height: drawn, backgroundColor: pressed ? colors.secondPressed : face },
            look === 'card' && { borderWidth: edge.card, borderColor: colors.cardEdge },
          ]}>
          <RoundIcon icon={icon} />
        </View>
      )}
    </Pressable>
  );
}

/** The drawing alone: also used by a tile's +, where the whole tile is the button. */
export function RoundIcon({ icon }: { icon: RoundButtonProps['icon'] }): ReactNode {
  const { colors } = useTheme();
  const stroke = { stroke: colors.text, strokeWidth: 2.6, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" aria-hidden>
      {icon === 'gear' ? (
        <>
          <Circle cx={12} cy={12} r={3.2} {...stroke} strokeWidth={2.2} />
          <Path
            d="M12 2.8v3M12 18.2v3M21.2 12h-3M5.8 12h-3M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1M18.5 18.5l-2.1-2.1M7.6 7.6L5.5 5.5"
            {...stroke}
          />
          <Circle cx={12} cy={12} r={6.8} {...stroke} strokeWidth={2.2} />
        </>
      ) : (
        <Path d={PATH[icon]} {...stroke} />
      )}
    </Svg>
  );
}

const styles = StyleSheet.create({
  tap: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  circle: { borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.3 },
});
