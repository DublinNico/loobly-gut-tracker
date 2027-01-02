// =============================================================================
// components/SeverityOption.tsx: the flames on Log heartburn (Stage 6, FR-03)
// -----------------------------------------------------------------------------
//   Flame           the drawing, at any size (also in a day's log)
//   SeverityOption  one of the five "How bad?" tiles; the flame grows with it
// TalkBack reads "3, Uncomfortable, radio button, checked".
// =============================================================================
import Svg, { Path } from 'react-native-svg';

import { PictureTile } from '@/components/PictureTile';
import { useLanguage } from '@/hooks/useLanguage';
import { severityLabel, type EpisodeSeverity } from '@/lib/reflux';
import { fixedColors } from '@/theme';

const FLAME = 'M12.5 .2C13 6 21 9 21 15A9 9 0 0 1 3 15C3 11.5 5 9 7 7C7 9.5 8 11.2 9.7 11.5C11 8.5 9.8 4.5 12.5 .2Z';
/** width / height of the flame. */
const ASPECT = 18 / 24;

/** `size` is its height. Decorative: the same in both modes. */
export function Flame({ size }: { size: number }) {
  return (
    <Svg width={size * ASPECT} height={size} viewBox="3 0 18 24" aria-hidden testID="flame">
      <Path d={FLAME} fill={fixedColors.flame} />
      <Path d={FLAME} fill={fixedColors.flameCore} transform="translate(6.4 11.6) scale(0.47)" />
    </Svg>
  );
}

/** The flame on each tile, in dp: bigger = worse. */
const TILE_FLAME: Record<EpisodeSeverity, number> = { 1: 17, 2: 24, 3: 30, 4: 36, 5: 42 };
const HEIGHT = 62;

type SeverityOptionProps = {
  severity: EpisodeSeverity;
  width: number;
  selected: boolean;
  onSelect: (severity: EpisodeSeverity) => void;
};

export function SeverityOption({ severity, width, selected, onSelect }: SeverityOptionProps) {
  const { t } = useLanguage();
  return (
    <PictureTile
      width={width}
      height={HEIGHT}
      caption={String(severity)}
      accessibilityLabel={`${severity}, ${severityLabel(t, severity)}`}
      selected={selected}
      onSelect={() => onSelect(severity)}>
      <Flame size={TILE_FLAME[severity]} />
    </PictureTile>
  );
}
