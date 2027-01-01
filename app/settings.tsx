// =============================================================================
// app/settings.tsx: Settings
// -----------------------------------------------------------------------------
// Nothing opens it yet: Today has a light/dark switch instead of the gear. It
// gets its way in again when there is more to set. Only Appearance for now; each later
// stage adds its own section (reminders, goals, export).
// The choice shows straight away and is kept on the phone (hooks/useTheme.tsx).
// =============================================================================
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { choiceStyle } from '@/components/choiceStyle';
import { LogBody, LogHeader, Section } from '@/components/LogScreenParts';
import { makeStyles, useTheme } from '@/hooks/useTheme';
import { APPEARANCE_CHOICES, APPEARANCE_LABEL, APPEARANCE_NOT_SAVED } from '@/lib/appearance';
import { radii, rowHeight, spacing } from '@/theme';

export default function SettingsScreen() {
  const styles = useStyles();
  const { colors, choice, setChoice } = useTheme();
  const [failed, setFailed] = useState(false);
  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <LogHeader title="Settings" closeLabel="Close settings" onClose={() => router.back()} />
      <ScrollView>
        <LogBody>
          <Section title="Appearance">
            <View style={styles.rows} accessibilityRole="radiogroup" accessibilityLabel="Appearance">
              {APPEARANCE_CHOICES.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => setFailed(!setChoice(c))}
                  accessibilityRole="radio"
                  accessibilityLabel={APPEARANCE_LABEL[c]}
                  accessibilityState={{ checked: choice === c }}
                  style={[styles.row, choiceStyle(colors, choice === c)]}>
                  <AppText weight="extraBold">{APPEARANCE_LABEL[c]}</AppText>
                </Pressable>
              ))}
            </View>
            {failed ? (
              <AppText color="brickText" accessibilityLiveRegion="polite">
                {APPEARANCE_NOT_SAVED}
              </AppText>
            ) : null}
          </Section>
        </LogBody>
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.page },
  rows: { gap: spacing.sm },
  row: { minHeight: rowHeight, justifyContent: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radii.chip },
}));
