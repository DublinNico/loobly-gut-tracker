// =============================================================================
// components/DayLog.tsx: one day's entries, with Edit and Delete
// -----------------------------------------------------------------------------
// Used by Today ("Today's log") and by History for any day (Stage 9a, FR-29).
// The screen reads the entries; this draws them, opens the right form for Edit,
// and asks before Delete (a soft delete: the row is kept, hidden everywhere).
// =============================================================================

import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Fragment, useRef, useState, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { TextLink } from '@/components/TextLink';
import { TimelineItem, type TimelineItemProps } from '@/components/TimelineItem';
import {
  softDeleteCheckIn,
  softDeleteMeal,
  softDeleteReflux,
  softDeleteStool,
  type DayEntries,
  type DayEntry,
} from '@/db/db';
import { useLanguage } from '@/hooks/useLanguage';
import type { TextKey } from '@/lib/i18n/translate';

/** The log screen that edits each kind of entry. */
const EDIT_SCREEN = {
  stool: '/log-stool',
  meal: '/log-meal',
  reflux: '/log-reflux',
  checkin: '/check-in',
} as const satisfies Record<DayEntry['kind'], string>;

/** How Delete hides each kind of entry (soft delete). */
const SOFT_DELETE = {
  stool: softDeleteStool,
  meal: softDeleteMeal,
  reflux: softDeleteReflux,
  checkin: softDeleteCheckIn,
} as const satisfies Record<DayEntry['kind'], unknown>;

/** The list: still loading, loaded (maybe without one kind), or the read failed. */
export type DayListState = { status: 'loading' } | ({ status: 'loaded' } & DayEntries) | { status: 'failed' };

type DayLogProps = {
  list: DayListState;
  /** Which messages to use: "Couldn't load today's meals", or "this day's". */
  whose: 'today' | 'day';
  /** Shown when the day has no entries; null = say nothing. */
  emptyText: string | null;
  /** Read the day again: after a delete, and for Try again. */
  reload: () => Promise<void>;
  /** Draws an entry another way than a row ("See those meals" has cards). */
  renderItem?: (row: TimelineItemProps & { disabled: boolean }) => ReactNode;
};

export function DayLog({ list, whose, emptyText, reload, renderItem }: DayLogProps) {
  const { t } = useLanguage();
  const db = useSQLiteContext();
  // The entry waiting for "Delete this entry?", or null when the dialog is closed.
  const [pendingDelete, setPendingDelete] = useState<DayEntry | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<TextKey | null>(null);
  // Instant guard against a double tap (state only updates on the next render).
  const deletingRef = useRef(false);

  /** "Delete": soft delete (the row is kept, hidden everywhere), then reload. */
  async function confirmDelete() {
    const item = pendingDelete;
    setPendingDelete(null);
    if (!item || deletingRef.current) return;
    deletingRef.current = true;
    setDeleting(true);
    setError(null);
    try {
      await SOFT_DELETE[item.kind](db, item.entry.id);
      await reload();
    } catch {
      setError('common.deleteFailed');
    } finally {
      deletingRef.current = false;
      setDeleting(false);
    }
  }

  // What couldn't be read, each with its own Try again.
  const failed: ('log' | 'meals' | 'heartburn' | 'checkIn')[] = [];
  if (list.status === 'failed') failed.push('log');
  if (list.status === 'loaded') {
    if (list.mealsFailed) failed.push('meals');
    if (list.refluxFailed) failed.push('heartburn');
    if (list.checkInsFailed) failed.push('checkIn');
  }
  const entries = list.status === 'loaded' ? list.entries : [];

  return (
    <>
      {error ? (
        <AppText color="brickText" accessibilityLiveRegion="polite">
          {t(error)}
        </AppText>
      ) : null}
      {failed.map((what) => (
        <LoadError key={what} text={t(whose === 'today' ? `loadFailedToday.${what}` : `loadFailedDay.${what}`)} onRetry={reload} />
      ))}
      {list.status === 'loaded' && entries.length === 0 && failed.length === 0 && emptyText ? (
        <AppText color="muted">{emptyText}</AppText>
      ) : null}
      {entries.map((item) => {
        const row = {
          item,
          disabled: deleting,
          onEdit: () => router.push({ pathname: EDIT_SCREEN[item.kind], params: { editId: item.entry.id } }),
          onDelete: () => setPendingDelete(item),
        };
        return <Fragment key={`${item.kind}-${item.entry.id}`}>{renderItem ? renderItem(row) : <TimelineItem {...row} />}</Fragment>;
      })}
      <ConfirmDialog
        visible={pendingDelete !== null}
        title={t('entry.deleteTitle')}
        message={t('entry.deleteMessage')}
        cancelLabel={t('common.keepIt')}
        confirmLabel={t('common.delete')}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </>
  );
}

/** "Couldn't load ..." with Try again under it. */
export function LoadError({ text, onRetry }: { text: string; onRetry: () => void }) {
  const { t } = useLanguage();
  return (
    <>
      <AppText color="brickText">{text}</AppText>
      <TextLink label={t('common.tryAgain')} onPress={onRetry} style={styles.retry} />
    </>
  );
}

const styles = StyleSheet.create({ retry: { alignSelf: 'flex-start', paddingHorizontal: 0 } });
