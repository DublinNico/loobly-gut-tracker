// =============================================================================
// components/BristolOption.tsx: one of the seven stool types on Log stool
// -----------------------------------------------------------------------------
// A picture tile with its number. The name and its range show large above the
// row once it's picked; TalkBack hears them on every tile: "Type 4: Smooth and
// soft, Healthy, radio button, checked".
// =============================================================================
import { BristolIcon } from '@/components/BristolIcon';
import { PictureTile } from '@/components/PictureTile';
import { bristolInfo, ZONE_LABEL } from '@/lib/bristol';
import type { BristolType } from '@/lib/stool';

const HEIGHT = 58;

type BristolOptionProps = {
  type: BristolType;
  width: number;
  selected: boolean;
  /** Called with this tile's type when tapped. */
  onSelect: (type: BristolType) => void;
};

export function BristolOption({ type, width, selected, onSelect }: BristolOptionProps) {
  const { label, zone } = bristolInfo(type);
  return (
    <PictureTile
      width={width}
      height={HEIGHT}
      caption={String(type)}
      accessibilityLabel={`Type ${type}: ${label}, ${ZONE_LABEL[zone]}`}
      selected={selected}
      onSelect={() => onSelect(type)}>
      <BristolIcon type={type} size={38} onTile={!selected} />
    </PictureTile>
  );
}
