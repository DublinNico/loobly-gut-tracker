// =============================================================================
// components/IntroNameScreen.tsx: screen 2 of the first-launch intro (FR-26)
// -----------------------------------------------------------------------------
// docs/animations.md 2: Gus shrinks up from where screen 1 left him (the
// middle of the screen, at screen 1's size), the "Loobly" name pops in,
// then "Get to know your gut" rises in. `still` (Reduce Motion): all shown at
// once, nothing moves. app/intro.tsx runs the timeline around it.
// =============================================================================

import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { AppText } from '@/components/AppText';
import { ASPECT, Mascot } from '@/components/Mascot';
import { Wordmark } from '@/components/Wordmark';
import { useLanguage } from '@/hooks/useLanguage';
import { spacing } from '@/theme';

/** Gus's size on screen 1 (app/intro.tsx draws him at this size). */
export const INTRO_GUS_SIZE = 150;
const GUS_SIZE = INTRO_GUS_SIZE;
const pop = Easing.bezier(0.3, 1.3, 0.5, 1);
const bouncy = Easing.bezier(0.3, 1.6, 0.5, 1);
const out = Easing.out(Easing.cubic);

/** Screen 2's Gus is smaller; he starts at screen 1's size so the swap can't be seen. */
const NAME_GUS_SIZE = GUS_SIZE * 0.8;
const START_SCALE = GUS_SIZE / NAME_GUS_SIZE; // 1.25
/** First guess at how far above the centre screen 2's Gus sits (measured once laid out). */
const START_Y_GUESS = 74;

/**
 * How far to push screen 2's Gus down so he starts in the middle of the
 * screen, where screen 1 left him. He sits at the top of a column that's
 * centred on the screen, so: half the column, minus half of himself.
 */
export function nameGusStartY(columnHeight: number): number {
  return columnHeight / 2 - (NAME_GUS_SIZE * ASPECT) / 2;
}

/** Screen 2: Gus shrinks up, the name pops in, the tagline rises in. */
export function NameScreen({ still }: { still: boolean }) {
  const { t } = useLanguage();
  // Where screen 1 left Gus: the middle of the screen. Screen 2's Gus is at
  // the top of the column, so he starts pushed down by half the column minus
  // half of himself (measured on layout; text size can change the column).
  const [startY, setStartY] = useState<number | null>(null);
  // Starting values (skipped when still).
  const gusY = useSharedValue(still ? 0 : START_Y_GUESS);
  const gusScale = useSharedValue(still ? 1 : START_SCALE);
  const nameScale = useSharedValue(still ? 1 : 0.4);
  const nameFade = useSharedValue(still ? 1 : 0);
  const tagY = useSharedValue(still ? 0 : 8);
  const tagFade = useSharedValue(still ? 1 : 0);

  // Been still at any point (opened still, or Reduce Motion turned on since):
  // it stays still, even if the setting goes off again. Set during render
  // (not in an effect), so the effect below already sees it.
  const [wentStill, setWentStill] = useState(still);
  if (still && !wentStill) setWentStill(true);
  useEffect(() => {
    if (still) {
      // Reduce Motion on (from the start, or turned on now): everything in its
      // place at once. Setting a value also stops any animation running.
      gusY.value = 0;
      gusScale.value = 1;
      nameScale.value = 1;
      nameFade.value = 1;
      tagY.value = 0;
      tagFade.value = 1;
      return;
    }
    if (wentStill || startY === null) return;
    gusY.value = startY;
    gusY.value = withTiming(0, { duration: 600, easing: pop });
    gusScale.value = withTiming(1, { duration: 600, easing: pop });
    nameScale.value = withDelay(250, withTiming(1, { duration: 550, easing: bouncy }));
    nameFade.value = withDelay(250, withTiming(1, { duration: 550, easing: out }));
    tagY.value = withDelay(600, withTiming(0, { duration: 400, easing: out }));
    tagFade.value = withDelay(600, withTiming(1, { duration: 400, easing: out }));
  }, [still, wentStill, startY, gusY, gusScale, nameScale, nameFade, tagY, tagFade]);

  const gusStyle = useAnimatedStyle(() => ({ transform: [{ translateY: gusY.value }, { scale: gusScale.value }] }));
  const nameStyle = useAnimatedStyle(() => ({ opacity: nameFade.value, transform: [{ scale: nameScale.value }] }));
  const tagStyle = useAnimatedStyle(() => ({ opacity: tagFade.value, transform: [{ translateY: tagY.value }] }));

  return (
    <View
      style={styles.name}
      testID="intro-name-screen"
      onLayout={(e) => {
        if (startY === null) setStartY(nameGusStartY(e.nativeEvent.layout.height));
      }}>
      <Animated.View style={gusStyle} testID="intro-name-gus">
        {/* Still here: only the shrink moves him (the idle drop-in would repeat screen 1). */}
        <Mascot mood="waving" size={NAME_GUS_SIZE} />
      </Animated.View>
      <Animated.View style={nameStyle}>
        <Wordmark width={220} />
      </Animated.View>
      <Animated.View style={tagStyle}>
        <AppText weight="black" variant="heading" color="onColour" style={styles.tagline}>
          {t('intro.tagline')}
        </AppText>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  name: { alignItems: 'center', gap: spacing.md },
  tagline: { textAlign: 'center' },
});
