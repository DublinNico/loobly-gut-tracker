// =============================================================================
// components/GoalCelebration.tsx: "you hit your water goal" popup (#53)
// -----------------------------------------------------------------------------
//   (dimmed Today behind)
//   ┌──────────────────────────────┐
//   │    · confetti ·              │
//   │     cheering Gus (jumps)     │
//   │ Well done! You've hit your   │
//   │ water goal!                  │
//   │ 8 glasses today              │
//   │ [ Thanks, Gus ]              │
//   └──────────────────────────────┘
//
// Shows at most once a day (hooks/useWaterGoal.ts decides). CLAUDE.md:
// - "Stage the focus": the screen behind dims (the scrim), only the popup works.
// - "Big Gus moments are for … the daily goal": a jump and a confetti burst,
//   then a success buzz. Reduce Motion: the popup just fades in, no jump or
//   confetti. Haptics stay (they have their own setting later).
// - "Interruptible": Thanks, a tap outside or Android Back close it at once,
//   even mid-animation.
// No sound yet: the goal chime comes with the sounds stage.
// =============================================================================

import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Modal, Pressable, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { PillButton } from '@/components/PillButton';
import { Confetti } from '@/components/Confetti';
import { Mascot } from '@/components/Mascot';
import { useLanguage } from '@/hooks/useLanguage';
import { waterTodayText } from '@/lib/water';
import { makeStyles } from '@/hooks/useTheme';
import { radii, spacing } from '@/theme';

type GoalCelebrationProps = {
  visible: boolean;
  /** Today's total, for the "8 glasses today" line (left out if not known). */
  totalMl: number | null;
  onClose: () => void;
};

export function GoalCelebration({ visible, totalMl, onClose }: GoalCelebrationProps) {
  const { t } = useLanguage();
  const styles = useStyles();
  // The success buzz as it opens (Reduce Motion too: haptics have their own setting).
  useEffect(() => {
    if (visible) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, [visible]);

  return (
    <Modal
      visible={visible}
      transparent // our own dim background (the scrim)
      animationType="fade"
      onRequestClose={onClose} // Android Back
      statusBarTranslucent>
      {/* A tap on the dimmed part closes it. Not a TalkBack stop (accessible
          false): TalkBack reads the message and the Thanks button instead of
          one big "Close", and Back closes it too. */}
      <Pressable style={styles.scrim} onPress={onClose} accessible={false} testID="goal-celebration-scrim">
        {/* The card itself doesn't close on a tap (only Thanks does). */}
        <Pressable
          style={styles.card}
          onPress={() => {}}
          accessible={false}
          accessibilityViewIsModal
          testID="goal-celebration">
          <View style={styles.gus}>
            <Confetti playKey={visible ? 1 : 0} />
            {/* Jumps once (crouch, jump, squash, sprout settles); still with Reduce Motion. */}
            <Mascot mood="cheering" size={110} animation="cheer" playKey={visible ? 1 : 0} />
          </View>
          <AppText weight="black" variant="question" style={styles.center} accessibilityRole="header">
            {t('water.goalReached')}
          </AppText>
          {totalMl !== null ? (
            <AppText color="muted" style={styles.center}>
              {waterTodayText(t, totalMl)}
            </AppText>
          ) : null}
          <PillButton size="lg" label={t('water.thanks')} onPress={onClose} style={styles.button} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const useStyles = makeStyles((colors, scrim) => ({
  scrim: { flex: 1, backgroundColor: scrim, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.raised,
    borderRadius: radii.card,
    padding: spacing.lg,
    gap: spacing.sm,
    alignItems: 'center',
  },
  // The confetti bursts from behind Gus's middle.
  gus: { alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
  center: { textAlign: 'center' },
  button: { alignSelf: 'stretch', marginTop: spacing.md },
}));
