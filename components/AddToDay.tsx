// =============================================================================
// components/AddToDay.tsx: "+ Add to this day" in History, and its pop-up
// -----------------------------------------------------------------------------
// Stage 9b (FR-29 #63). For something forgotten: the pop-up has the same four
// coloured tiles as Today, and each opens its log screen for the chosen day.
// Mood opens that day's check-in if there already is one (one per day).
// =============================================================================

import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { ChunkyButton } from '@/components/ChunkyButton';
import { LogTile, type TileIcon } from '@/components/LogTile';
import { dayLabel } from '@/lib/calendar';
import { colors, radii, scrim, spacing, type ButtonVariant } from '@/theme';

/** Two rows of two, in Today's order. */
const ROWS = [
  [
    { label: 'Stool', icon: 'stool', variant: 'oliveLight', spoken: 'Add a stool', screen: '/log-stool' },
    { label: 'Meal', icon: 'meal', variant: 'terracotta', spoken: 'Add a meal', screen: '/log-meal' },
  ],
  [
    { label: 'Heartburn', icon: 'heartburn', variant: 'mustard', spoken: 'Add heartburn', screen: '/log-reflux' },
    { label: 'Mood', icon: 'mood', variant: 'berry', spoken: 'Mood check-in', screen: '/check-in' },
  ],
] as const satisfies readonly (readonly {
  label: string;
  icon: TileIcon;
  variant: ButtonVariant;
  spoken: string;
  screen: string;
}[])[];

export function AddToDay({ day, today }: { day: string; today: string }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const name = dayLabel(day, today);

  return (
    <>
      <ChunkyButton label="+ Add to this day" variant="outline" onPress={() => setOpen(true)} accessibilityLabel={`Add to this day, ${name}`} />
      <Modal visible={open} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
        <View style={styles.scrim}>
          <View style={styles.card} accessibilityViewIsModal>
            {/* Scrolls only if a very large font makes it taller than the phone. */}
            <ScrollView contentContainerStyle={styles.content} style={styles.scroll}>
              <AppText weight="black" variant="title" accessibilityRole="header">
                What did you forget?
              </AppText>
              <AppText color="muted">{`It will be added to ${name === 'Today' || name === 'Yesterday' ? name.toLowerCase() : name}.`}</AppText>
              {ROWS.map((row) => (
                <View key={row[0].label} style={styles.row}>
                  {row.map((tile) => (
                    <LogTile
                      key={tile.label}
                      label={tile.label}
                      icon={tile.icon}
                      variant={tile.variant}
                      accessibilityLabel={tile.spoken}
                      style={styles.tile}
                      onPress={() => {
                        close();
                        router.push({ pathname: tile.screen, params: { day } });
                      }}
                    />
                  ))}
                </View>
              ))}
              <ChunkyButton label="Cancel" variant="outline" onPress={close} />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: scrim, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  card: { width: '100%', maxWidth: 360, maxHeight: '100%', backgroundColor: colors.card, borderRadius: radii.lg, overflow: 'hidden' },
  scroll: { flexGrow: 0 },
  content: { padding: spacing.lg, gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.sm },
  tile: { flex: 1 },
});
