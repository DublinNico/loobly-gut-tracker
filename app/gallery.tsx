// =============================================================================
// app/gallery.tsx: component gallery (DEVELOPMENT ONLY)
// -----------------------------------------------------------------------------
// Stage 1 (issue #2) built this demo screen to show every component variant
// in Nunito on a real phone. It was the Today tab until Stage 4; now Today
// links here in development builds only, and a release build redirects away.
// It also holds the Database card and the "fake data" button (Stage 2).
//
// Note: this gallery breaks the "one primary button per screen" rule on
// purpose, because its job is to show every variant side by side.
// =============================================================================

import { Redirect, router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { ChunkyButton } from '@/components/ChunkyButton';
import { DatabaseStatus } from '@/components/gallery/DatabaseStatus';
import { resetIntroSeen } from '@/db/db';
import { GalleryGoal, GallerySection } from '@/components/gallery/GalleryParts';
import { Mascot, type MascotMood } from '@/components/Mascot';
import { spacing, typeScale, type ButtonVariant, type Tone } from '@/theme';

// Data for the gallery. Keeping it in arrays means the JSX below can loop
// over them with .map() instead of repeating the same lines.
const VARIANTS: ButtonVariant[] = ['olive', 'oliveLight', 'terracotta', 'teal', 'berry', 'mustard', 'outline'];
const TONES: Tone[] = ['olive', 'terracotta', 'teal', 'berry', 'mustard'];
const MOODS: MascotMood[] = ['happy', 'waving', 'cheering', 'thinking'];
const SYMPTOMS = ['Urgent', 'Straining', 'Pain', 'Felt complete', 'Blood', 'Mucus'];

export default function GalleryScreen() {
  const db = useSQLiteContext();
  // Which chips are switched on. A Set holds each label at most once and can
  // check "is this one on?" quickly (O(1)). Starts with one chip selected.
  const [selected, setSelected] = useState<Set<string>>(new Set(['Felt complete']));
  // How many times "+ Glass of water" was tapped, to show a button doing something.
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

  // Not for users: a release build sends anyone who finds this route home.
  if (!__DEV__) return <Redirect href="/" />;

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
              Development only. Every component, plus the database tools.
            </AppText>
          </View>
        </View>

        {/* ---- Launch intro (FR-26): watch it again without reinstalling ---- */}
        <GallerySection title="Launch intro">
          <ChunkyButton label="Play the intro now" variant="outline" onPress={() => router.push('/intro')} />
          <ChunkyButton label="Show it on next launch" variant="outline" onPress={() => resetIntroSeen(db)} />
        </GallerySection>

        {/* ---- Database (Stage 2 check): ready, version, count, seed button ---- */}
        <GallerySection title="Database">
          <DatabaseStatus />
        </GallerySection>

        {/* ---- Buttons: every colour variant ---- */}
        <GallerySection title="Buttons">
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
        </GallerySection>

        {/* ---- Buttons with icons, in rows like the Today wireframe ---- */}
        <GallerySection title="Buttons with icons">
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
            label={`+ Glass of water (${glasses} tapped)`}
            variant="teal"
            icon={{ ios: 'drop', android: 'water_drop', web: 'water_drop' }}
            onPress={() => setGlasses((n) => n + 1)}
          />
        </GallerySection>

        {/* ---- Chips: tap to switch on and off ---- */}
        <GallerySection title="Chips">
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
        </GallerySection>

        {/* ---- Card holding progress bars, like "Daily goals" ---- */}
        <GallerySection title="Card with progress bars">
          <Card>
            <AppText weight="extraBold" style={styles.cardTitle}>
              Daily goals
            </AppText>
            <GalleryGoal label="Log a stool" value={1} max={1} color="oliveLight" />
            <GalleryGoal label="Log 3 meals" value={2} max={3} color="terracotta" />
            <GalleryGoal label="Drink 2 L water" value={1.2} max={2} shown="1.2 L / 2 L" color="teal" />
            <GalleryGoal label="Mood check-in" value={0} max={1} color="berry" />
          </Card>
          <Card onPress={() => {}} accessibilityLabel="Tappable card example">
            <AppText>This card is tappable: it dims while you hold it.</AppText>
          </Card>
        </GallerySection>

        {/* ---- Every Gus mood ---- */}
        <GallerySection title="Gus">
          <View style={styles.wrap}>
            {MOODS.map((mood) => (
              <View key={mood} style={styles.gusItem}>
                <Mascot mood={mood} size={84} />
                <AppText color="muted">{mood}</AppText>
              </View>
            ))}
          </View>
        </GallerySection>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.lg, paddingBottom: spacing.xl },
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroText: { flex: 1, gap: spacing.xs },
  title: { ...typeScale.title },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  cardTitle: { ...typeScale.body },
  gusItem: { alignItems: 'center', gap: spacing.xs },
});
