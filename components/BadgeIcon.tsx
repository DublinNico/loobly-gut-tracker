// =============================================================================
// components/BadgeIcon.tsx: a badge's medal (Stage 10, FR-21 #25)
// -----------------------------------------------------------------------------
// Earned: a yellow medal with a picture of what it's for. Locked: a grey one with a
// padlock, so the colour is never the only sign. Decorative: the words beside it
// say the same, so screen readers skip it.
// =============================================================================
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { useTheme } from '@/hooks/useTheme';
import type { BadgeKind } from '@/lib/badges';

/** The picture inside an earned medal, drawn in a 24 x 24 box. */
const PICTURE: Record<BadgeKind, string> = {
  logs: 'M8 10.2l2.8 2.8 5.2-5.6', // a tick
  kinds: 'M9 7h.01M15 7h.01M9 13h.01M15 13h.01M12 10h.01', // five dots, one per kind of log
  streak: 'M12 5.5c.5 2 3.2 3 3.2 5.8a3.2 3.2 0 0 1-6.4 0c0-1.5 1-2.4 1.6-3 0 1 .5 1.5 1 1.5 0-2-.4-3 .6-4.3z', // a flame
  xp: 'M12 5.6l1.4 2.9 3.1.4-2.3 2.2.6 3.1-2.8-1.5-2.8 1.5.6-3.1-2.3-2.2 3.1-.4z', // a star
};

export function BadgeIcon({ kind, earned, size = 44 }: { kind: BadgeKind; earned: boolean; size?: number }) {
  const { colors } = useTheme();
  const edge = earned ? colors.text : colors.muted;
  const ink = earned ? colors.onColour : colors.text;
  const line = { stroke: edge, strokeWidth: 1.4, strokeLinejoin: 'round' } as const;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden testID={`badge-${earned ? 'earned' : 'locked'}`}>
      {/* The two ribbon ends, behind the medal. */}
      <Path d="M7.5 15.5L6 22.5l6-2.6 6 2.6-1.5-7z" fill={earned ? colors.hard : colors.quiet} {...line} />
      <Circle cx={12} cy={10} r={8.6} fill={earned ? colors.yellow : colors.quiet} {...line} />
      {earned ? (
        <Path d={PICTURE[kind]} fill="none" stroke={ink} strokeWidth={kind === 'kinds' ? 2.8 : 1.8} strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <>
          <Path d="M9.8 9V7.8a2.2 2.2 0 0 1 4.4 0V9" fill="none" stroke={ink} strokeWidth={1.6} strokeLinecap="round" />
          <Rect x={8.4} y={9} width={7.2} height={5.4} rx={1.4} fill={ink} />
        </>
      )}
    </Svg>
  );
}
