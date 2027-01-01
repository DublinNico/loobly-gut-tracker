// =============================================================================
// hooks/useNewDay.ts: tells a screen that's left open when the day changes
// -----------------------------------------------------------------------------
// Today and History both show "today". Left open past midnight, or opened again
// the next morning, they must move on. Focus doesn't fire then, so this does.
// Pass functions that stay the same between renders (useCallback).
// =============================================================================
import { useEffect } from 'react';
import { AppState } from 'react-native';

export function useNewDay(
  /** Midnight passed while the screen was open. */
  onMidnight: () => void,
  /** The app came back from the background. */
  onActive: () => void,
) {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const waitForMidnight = () => {
      clearTimeout(timer);
      const now = new Date();
      // Day + 1 at 00:00 local time, so a 23- or 25-hour day is right too.
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = setTimeout(() => {
        onMidnight();
        waitForMidnight();
      }, midnight.getTime() - now.getTime());
    };
    waitForMidnight();
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      onActive();
      waitForMidnight(); // timers can stand still while the phone sleeps: count again
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [onMidnight, onActive]);
}
