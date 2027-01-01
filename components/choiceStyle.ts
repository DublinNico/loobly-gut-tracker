// =============================================================================
// components/choiceStyle.ts: how a chip looks, picked or not
// -----------------------------------------------------------------------------
// A 2px outline; picked = a tint and a strong outline. `warning` (Blood and Black
// only) picks in brick instead. Settings' rows share it. Choices with a picture
// are components/PictureTile.tsx.
// =============================================================================
import type { ViewStyle } from 'react-native';

import { edge, type Palette } from '@/theme';

export function choiceStyle(colors: Palette, selected: boolean, { warning = false } = {}): ViewStyle {
  return {
    borderWidth: edge.chip,
    backgroundColor: selected ? (warning ? colors.brickTint : colors.selected) : colors.page,
    borderColor: selected ? (warning ? colors.brick : colors.selectedEdge) : colors.chipEdge,
  };
}
