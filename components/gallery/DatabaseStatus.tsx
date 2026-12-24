// =============================================================================
// components/gallery/DatabaseStatus.tsx: TEMPORARY Stage 2 check on the gallery
// -----------------------------------------------------------------------------
// Shows that the database opened, which schema version it's on, how many live
// stool entries it has, and whether it's encrypted. In development it also
// has the "Add 14 days of fake data" button. Goes away with the gallery
// (Stage 4).
// =============================================================================

import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { ChunkyButton } from '@/components/ChunkyButton';
import { countLiveStools, getSchemaVersion, isEncrypted } from '@/db/db';
import { SEED_DAYS, seedDevData } from '@/db/seed';
import { spacing } from '@/theme';

type Status = { version: number; count: number; encrypted: boolean };

/** A readable message from anything that was thrown. */
const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Reads the three facts at once (Promise.all runs them side by side). */
async function readStatus(db: SQLiteDatabase): Promise<Status> {
  const [version, count, encrypted] = await Promise.all([
    getSchemaVersion(db),
    countLiveStools(db),
    isEncrypted(db),
  ]);
  return { version, count, encrypted };
}

export function DatabaseStatus() {
  // The database opened by <SQLiteProvider> in app/_layout.tsx.
  const db = useSQLiteContext();
  // null = still reading.
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  // A problem to show on the card instead of failing silently.
  const [error, setError] = useState<string | null>(null);

  // Read once when the card first appears. `cancelled` stops us updating a
  // card that has already gone away (e.g. you switched tabs mid-read).
  useEffect(() => {
    let cancelled = false;
    readStatus(db)
      .then((next) => {
        if (!cancelled) setStatus(next);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(`Couldn't read the database: ${messageOf(e)}`);
      });
    return () => {
      cancelled = true;
    };
  }, [db]);

  /** Re-reads the facts only. Never adds data, so it's safe to retry. */
  async function refresh() {
    try {
      setStatus(await readStatus(db));
      setError(null);
    } catch (e) {
      setError(`Couldn't read the database: ${messageOf(e)}`);
    }
  }

  async function addFakeData() {
    setBusy(true); // disables the button so a double tap can't add twice
    setError(null);
    try {
      await seedDevData(db);
    } catch (e) {
      setError(`Couldn't add fake data: ${messageOf(e)}`);
      setBusy(false);
      return;
    }
    // Added. If only the re-read fails, "Try again" re-reads; it won't add another batch.
    await refresh();
    setBusy(false);
  }

  const summary = status
    ? `Ready · schema v${status.version} · ${status.count} stool ${status.count === 1 ? 'entry' : 'entries'}`
    : error
      ? 'Database problem'
      : 'Opening…';
  const encryption = status && (status.encrypted ? 'Encrypted: yes' : 'Encrypted: no (Expo Go or browser)');

  return (
    <Card style={styles.card}>
      <AppText weight="extraBold">{summary}</AppText>
      {encryption && <AppText color="muted">{encryption}</AppText>}
      {error && (
        <>
          <AppText>{error}</AppText>
          <ChunkyButton label="Try again" variant="outline" onPress={refresh} />
        </>
      )}
      {/* __DEV__ is false in release builds, so this button never ships. */}
      {__DEV__ && (
        <ChunkyButton
          label={busy ? 'Adding…' : `Add ${SEED_DAYS} days of fake data`}
          variant="outline"
          disabled={busy}
          onPress={addFakeData}
        />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
});
