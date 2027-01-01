// =============================================================================
// components/GpCard.tsx: the gentle "worth a chat with your GP" card
// -----------------------------------------------------------------------------
// Shown after a red flag (blood or black stool, FR-17). CLAUDE.md rules:
// never diagnose, stay calm, no animation, and never pair it with a sound.
// It can't be dismissed: it's information, and it's only on the Saved screen.
// =============================================================================

import { View } from 'react-native';

import { AppText } from '@/components/AppText';
import { makeStyles } from '@/hooks/useTheme';
import { edge, radii, spacing } from '@/theme';

type GpCardProps = {
  /** The heading. */
  title?: string;
  /** The explanation, in plain words. */
  message?: string;
};

export const GP_CARD_TITLE = 'Worth a chat with your GP';
export const GP_CARD_BLOOD_MESSAGE =
  "Blood or a black colour can have simple causes, but it's worth mentioning to your GP, especially if it happens again.";

export function GpCard({ title = GP_CARD_TITLE, message = GP_CARD_BLOOD_MESSAGE }: GpCardProps) {
  const styles = useStyles();
  return (
    // accessible: TalkBack reads the card as one item, heading then message.
    <View style={styles.card} accessible accessibilityLabel={`${title}. ${message}`} testID="gp-card">
      <AppText weight="black" variant="heading" color="brickText">
        {title}
      </AppText>
      <AppText color="brickText">{message}</AppText>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    width: '100%',
    gap: spacing.xs,
    padding: spacing.md + spacing.xs,
    borderRadius: radii.card,
    borderWidth: edge.chip,
    borderColor: colors.brick,
    backgroundColor: colors.brickTint,
  },
}));
