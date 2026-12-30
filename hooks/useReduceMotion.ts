// =============================================================================
// hooks/useReduceMotion.ts: the phone's Reduce Motion setting, as a React hook
// -----------------------------------------------------------------------------
// CLAUDE.md Motion: with Reduce Motion on, pulses, bounces and scaling are
// replaced by a simple fade or no animation. Every animated part of the app
// (Gus, the intro, the quick-log tick) asks this one hook.
// =============================================================================

import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

/**
 * true while the phone's "Remove animations" / Reduce Motion setting is on.
 * 1. Starts from Reanimated's reading, known straight away (so nothing
 *    animates for a frame by mistake). It's read once when the app starts.
 * 2. Asks the phone again when the screen opens: the setting may have changed
 *    since the app started (Reanimated's reading would then be out of date).
 * 3. Follows changes live while the screen is open.
 */
export function useReduceMotion(): boolean {
  const atStart = useReducedMotion();
  const [reduce, setReduce] = useState(atStart);
  useEffect(() => {
    let active = true;
    // A change heard while the read is still on its way is newer than the
    // read's answer, so the answer must not overwrite it.
    let heardChange = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => {
        if (active && !heardChange) setReduce(on);
      })
      .catch(() => {}); // can't tell: keep the reading from step 1
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (on) => {
      heardChange = true;
      setReduce(on);
    });
    return () => {
      active = false;
      sub.remove();
    };
  }, []);
  return reduce;
}
