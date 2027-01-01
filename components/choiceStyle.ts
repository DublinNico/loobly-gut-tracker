// =============================================================================
// components/choiceStyle.ts: how anything you can pick looks
// -----------------------------------------------------------------------------
// Chips, rows, faces and numbers all share it: a card with a thin line, and when
// picked a tint with a 2px outline (never a solid fill). `warning` (Blood and
// Black only) picks in brick instead.
// The padding makes up for the thicker line, so nothing moves when it's picked.
// =============================================================================
import type { ViewStyle } from 'react-native';

import { edge, type Palette } from '@/theme';

export function choiceStyle(
  colors: Palette,
  selected: boolean,
  { warning = false, paddingHorizontal = 0, paddingVertical = 0 } = {},
): ViewStyle {
  const line = selected ? edge.selected : edge.card;
  return {
    backgroundColor: selected ? (warning ? colors.brickTint : colors.selected) : colors.card,
    borderColor: selected ? (warning ? colors.brick : colors.selectedEdge) : colors.cardEdge,
    borderWidth: line,
    paddingHorizontal: Math.max(0, paddingHorizontal - line),
    paddingVertical: Math.max(0, paddingVertical - line),
  };
}
