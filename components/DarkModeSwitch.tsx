// =============================================================================
// components/DarkModeSwitch.tsx: light or dark, at the top of Today
// -----------------------------------------------------------------------------
//   ( (sun)      )  light          (      (moon) )  dark
//
// Until the first tap the app matches the phone. A tap picks light or dark for
// good (kept on the phone by hooks/useTheme.tsx). The knob's place AND its
// picture show the mode, so it never depends on colour alone.
// =============================================================================
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { useLanguage } from '@/hooks/useLanguage';
import { makeStyles, useTheme } from '@/hooks/useTheme';
import { radii, touchTarget } from '@/theme';

export const SWITCH_WIDTH = 60;
const KNOB = 28;
const PAD = 4;
/** How far the knob slides: the track, less the knob and its padding. */
const TRAVEL = SWITCH_WIDTH - KNOB - 2 * PAD;

/** `onNotSaved`: told after each tap whether the choice could NOT be kept for next time. */
export function DarkModeSwitch({ onNotSaved }: { onNotSaved: (failed: boolean) => void }) {
  const { t } = useLanguage();
  const styles = useStyles();
  const { mode, colors, setChoice } = useTheme();
  const dark = mode === 'dark';
  // 150ms, and no slide at all with the phone's Reduce Motion (Reanimated's default).
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: withTiming(dark ? TRAVEL : 0, { duration: 150 }) }] }));
  const line = { stroke: colors.topPill, strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <Pressable
      onPress={() => onNotSaved(!setChoice(dark ? 'light' : 'dark'))}
      accessibilityRole="switch"
      accessibilityLabel={t('today.darkMode')}
      accessibilityState={{ checked: dark }}
      style={styles.target}>
      <View style={styles.track}>
        <Animated.View style={[styles.knob, slide]}>
          <Svg width={16} height={16} viewBox="0 0 24 24" aria-hidden>
            {dark ? (
              <Path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" fill={colors.topPill} />
            ) : (
              <>
                <Circle cx={12} cy={12} r={4.5} fill={colors.topPill} />
                <Path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M5 19l1.4-1.4M17.6 6.4L19 5" {...line} fill="none" />
              </>
            )}
          </Svg>
        </Animated.View>
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  target: { width: SWITCH_WIDTH, minHeight: touchTarget, justifyContent: 'center' },
  track: {
    padding: PAD,
    borderRadius: radii.pill,
    backgroundColor: colors.topPill,
  },
  knob: {
    width: KNOB,
    height: KNOB,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.text,
  },
}));
