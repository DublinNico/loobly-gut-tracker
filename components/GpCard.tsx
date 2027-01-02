// =============================================================================
// components/GpCard.tsx: the gentle "worth a chat with your GP" card
// -----------------------------------------------------------------------------
// Shown after a red flag (blood or black stool, FR-17). CLAUDE.md rules:
// never diagnose, stay calm, no animation, and never pair it with a sound.
// It can't be dismissed: it's information, and it's only on the Saved screen.
// =============================================================================

import { View } from 'react-native';

import { AppText } from '@/components/AppText';
import { useLanguage } from '@/hooks/useLanguage';
import { makeStyles } from '@/hooks/useTheme';
import type { RefluxNote } from '@/lib/reflux';
import { edge, radii, spacing } from '@/theme';

type GpCardProps = {
  /** Which card. Its words are in the language files, under `safety`. */
  note?: 'blood' | RefluxNote;
};

export function GpCard({ note = 'blood' }: GpCardProps) {
  const { t } = useLanguage();
  const title = t(`safety.${note}.title`);
  const message = t(`safety.${note}.message`);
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
