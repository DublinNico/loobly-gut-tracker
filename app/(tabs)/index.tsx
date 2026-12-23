// =============================================================================
// app/(tabs)/index.tsx — Today tab (TEMPORARY: component gallery)
// -----------------------------------------------------------------------------
// Stage 1 (issue #2) needs a demo screen that shows every component variant
// in Nunito, so we can test them on a real phone. The real Today dashboard
// replaces this whole file in Stage 4.
//
// Note: this gallery breaks the "one primary button per screen" rule on
// purpose, because its job is to show every variant side by side.
// =============================================================================

import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { ChunkyButton } from '@/components/ChunkyButton';
import { Mascot, type MascotMood } from '@/components/Mascot';
import { ProgressBar } from '@/components/ProgressBar';
import { spacing, type ButtonVariant, type Tone } from '@/theme';

// Data for the gallery. Keeping it in arrays means the JSX below can loop
// over them with .map() instead of repeating the same lines.
const VARIANTS: ButtonVariant[] = ['olive', 'oliveLight', 'terracotta', 'teal', 'berry', 'mustard', 'outline'];
const TONES: Tone[] = ['olive', 'terracotta', 'teal', 'berry', 'mustard'];
const MOODS: MascotMood[] = ['happy', 'waving', 'cheering', 'thinking'];
const SYMPTOMS = ['Urgent', 'Straining', 'Pain', 'Felt complete', 'Blood', 'Mucus'];

export default function TodayScreen() {
  // Which chips are switched on. A Set holds each label at most once and can
  // check "is this one on?" quickly (O(1)). Starts with one chip selected.
  const [selected, setSelected] = useState<Set<string>>(new Set(['Felt complete']));
  // How many times "+ Water" was tapped, to show a button doing something.
  const [glasses, setGlasses] = useState(0);

  // Switch one chip on or off. React state must not be changed in place, so
  // we copy the Set, change the copy, and hand the copy back to React.
  function toggleChip(label: string, next: boolean) {
    setSelected((previous) => {
      const copy = new Set(previous);
      if (next) copy.add(label);
      else copy.delete(label);
      return copy;
    });
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Only the content scrolls; the tab bar below stays pinned. */}
      <ScrollView contentContainerStyle={styles.content}>
        {/* ---- Gus and title ---- */}
        <View style={styles.hero}>
          <Mascot mood="happy" size={72} />
          <View style={styles.heroText}>
            <AppText weight="black" style={styles.title}>
              Component gallery
            </AppText>
            <AppText color="muted">
              Stage 1 preview. The real Today screen arrives in Stage 4.
            </AppText>
          </View>
        </View>

        {/* ---- Buttons: every colour variant ---- */}
        <Section title="Buttons">
          <ChunkyButton label="Save" size="lg" onPress={() => {}} />
          {VARIANTS.map((variant) => (
            <ChunkyButton key={variant} label={variant} variant={variant} onPress={() => {}} />
          ))}
          <ChunkyButton label="Disabled" disabled onPress={() => {}} />
          <ChunkyButton
            label="A much longer label that has to wrap onto a second line"
            variant="outline"
            onPress={() => {}}
          />
        </Section>

        {/* ---- Buttons with icons, in rows like the Today wireframe ---- */}
        <Section title="Buttons with icons">
          <View style={styles.row}>
            <ChunkyButton
              label="Stool"
              variant="oliveLight"
              icon={{ ios: 'plus.circle', android: 'add_circle', web: 'add_circle' }}
              onPress={() => {}}
              style={styles.flex}
            />
            <ChunkyButton
              label="Meal"
              variant="terracotta"
              icon={{ ios: 'fork.knife', android: 'restaurant', web: 'restaurant' }}
              onPress={() => {}}
              style={styles.flex}
            />
          </View>
          <View style={styles.row}>
            <ChunkyButton
              label="Heartburn"
              variant="mustard"
              icon={{ ios: 'flame', android: 'local_fire_department', web: 'local_fire_department' }}
              onPress={() => {}}
              style={styles.flex}
            />
            <ChunkyButton
              label="Mood"
              variant="berry"
              icon={{ ios: 'face.smiling', android: 'mood', web: 'mood' }}
              onPress={() => {}}
              style={styles.flex}
            />
          </View>
          <ChunkyButton
            label={`+ Water (${glasses} tapped)`}
            variant="teal"
            icon={{ ios: 'drop', android: 'water_drop', web: 'water_drop' }}
            onPress={() => setGlasses((n) => n + 1)}
          />
        </Section>

        {/* ---- Chips: tap to switch on and off ---- */}
        <Section title="Chips">
          <View style={styles.wrap}>
            {SYMPTOMS.map((label) => (
              <Chip
                key={label}
                label={label}
                selected={selected.has(label)}
                onToggle={(next) => toggleChip(label, next)}
                tone="berry"
              />
            ))}
          </View>
          <AppText color="muted">Every tone, selected:</AppText>
          <View style={styles.wrap}>
            {TONES.map((tone) => (
              <Chip key={tone} label={tone} selected tone={tone} onToggle={() => {}} />
            ))}
          </View>
        </Section>

        {/* ---- Card holding progress bars, like "Daily goals" ---- */}
        <Section title="Card with progress bars">
          <Card>
            <AppText weight="extraBold" style={styles.cardTitle}>
              Daily goals
            </AppText>
            <Goal label="Log a stool" value={1} max={1} unit="" color="oliveLight" />
            <Goal label="Log 3 meals" value={2} max={3} unit="" color="terracotta" />
            <Goal label="Drink 2L water" value={1.2} max={2} unit="L" color="teal" />
            <Goal label="Mood check-in" value={0} max={1} unit="" color="berry" />
          </Card>
          <Card onPress={() => {}} accessibilityLabel="Tappable card example">
            <AppText>This card is tappable: it dims while you hold it.</AppText>
          </Card>
        </Section>

        {/* ---- Every Gus mood ---- */}
        <Section title="Gus">
          <View style={styles.wrap}>
            {MOODS.map((mood) => (
              <View key={mood} style={styles.gusItem}>
                <Mascot mood={mood} size={84} />
                <AppText color="muted">{mood}</AppText>
              </View>
            ))}
          </View>
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}

// ---- Small helpers used only by this gallery ----------------------------------

/** A titled group. Big gap between sections, small gap inside one. */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText weight="black" style={styles.sectionTitle}>
        {title}
      </AppText>
      {children}
    </View>
  );
}

/** One goal row: label + "value/max" on top, bar underneath. */
function Goal(props: { label: string; value: number; max: number; unit: string; color: 'oliveLight' | 'terracotta' | 'teal' | 'berry' }) {
  const { label, value, max, unit, color } = props;
  return (
    <View style={styles.goal}>
      <View style={styles.goalTop}>
        <AppText weight="extraBold">{label}</AppText>
        <AppText weight="extraBold" color="muted">
          {value}/{max}
          {unit}
        </AppText>
      </View>
      <ProgressBar value={value} max={max} color={color} accessibilityLabel={`${label}, ${value} of ${max}${unit}`} />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.lg, paddingBottom: spacing.xl },
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroText: { flex: 1, gap: spacing.xs },
  title: { fontSize: 26 },
  section: { gap: spacing.sm },
  sectionTitle: { fontSize: 20 },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  cardTitle: { fontSize: 18 },
  goal: { gap: spacing.xs },
  goalTop: { flexDirection: 'row', justifyContent: 'space-between' },
  gusItem: { alignItems: 'center', gap: spacing.xs },
});
