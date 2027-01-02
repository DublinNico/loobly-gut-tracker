// =============================================================================
// components/LogScreenParts.tsx: what every log screen has in common
// -----------------------------------------------------------------------------
//   LogHeader   the question on the left, a round X on the right   <- pinned
//   ColourTop   Picked (the big picture) and the picture tiles      <- scrolls
//   LogBody     the rest of the form, on the page's colour          <- scrolls
//   Section     a heading with its rows or chips under it
//   LogFooter   an error (if any), the main button, and a link      <- pinned
//
// The header and footer sit OUTSIDE the ScrollView, so X and Save are always on
// screen. The header paints the strip behind the status bar too, so the screen
// itself only leaves room at the bottom (SafeAreaView edges={['bottom']}).
// =============================================================================
import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { RoundButton } from '@/components/RoundButton';
import { useLanguage } from '@/hooks/useLanguage';
import { useTheme } from '@/hooks/useTheme';
import type { TextKey } from '@/lib/i18n/translate';
import { pictureSize, wordStep } from '@/lib/layout';
import { screenEdge, spacing, type ColorName } from '@/theme';

type LogHeaderProps = {
  title: string;
  onClose: () => void;
  closeLabel?: string;
  /** The screen's top colour; the page's own if it has none (Settings). */
  color?: ColorName;
};

const CLOSE_SIZE = 48;

export function LogHeader({ title, onClose, closeLabel, color = 'page' }: LogHeaderProps) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const top = useSafeAreaInsets().top;
  return (
    <View style={[styles.header, { paddingTop: top + spacing.gap, backgroundColor: colors[color] }]} testID="log-header">
      <AppText weight="black" variant="question" accessibilityRole="header" style={styles.title}>
        {title}
      </AppText>
      <RoundButton icon="close" label={closeLabel ?? t('common.closeWithoutSaving')} size={CLOSE_SIZE} look={color === 'page' ? 'soft' : 'page'} onPress={onClose} />
    </View>
  );
}

/** A drawing smaller than this says nothing. */
const PICTURE_MIN = 96;

/**
 * How high the big picture may be on this phone: `max` by design, less on a short
 * one, so the choices and Save stay in view. `rest` = what everything else takes,
 * without the phone's own bars.
 */
export function useLogPictureHeight({ max, rest }: { max: number; rest: number }): number {
  const { height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  return pictureSize({ windowHeight: height, rest: rest + top + bottom, max, min: PICTURE_MIN });
}

type PickedProps = {
  /** The picture's room, in dp. Fixed, so nothing moves when another choice is picked. */
  height: number;
  /** The picked choice, or a question while nothing is picked. */
  title: string;
  /** One sentence under it. */
  message?: string;
  children: ReactNode;
};

/** On the coloured top: the big picture, and what was picked in big words. */
export function Picked({ height, title, message, children }: PickedProps) {
  const { width, fontScale } = useWindowDimensions();
  return (
    <View style={styles.picked}>
      <View style={[styles.picture, { height }]} aria-hidden>
        {children}
      </View>
      {/* Not a live region: TalkBack has just read the same words on the tile. */}
      <AppText weight="black" variant={wordStep('picked', title, width - 2 * screenEdge, fontScale)} style={styles.center}>
        {title}
      </AppText>
      {message ? (
        <AppText weight="extraBold" variant="link" style={styles.center}>
          {message}
        </AppText>
      ) : null}
    </View>
  );
}

/** The form under the coloured top. */
export function LogBody({ children, onLayout }: { children: ReactNode; onLayout?: (e: LayoutChangeEvent) => void }) {
  return (
    <View style={styles.body} onLayout={onLayout}>
      {children}
    </View>
  );
}

/** A group: small gaps inside it, a big gap before the next one. */
export function Section({
  title,
  aside,
  onLayout,
  children,
}: {
  title?: string;
  /** Shown at the end of the heading's line, e.g. the picked severity. */
  aside?: ReactNode;
  onLayout?: (e: LayoutChangeEvent) => void;
  children: ReactNode;
}) {
  return (
    <View style={styles.section} onLayout={onLayout}>
      {title ? (
        <View style={styles.heading}>
          <AppText weight="black" variant="heading" accessibilityRole="header">
            {title}
          </AppText>
          {aside}
        </View>
      ) : null}
      {children}
    </View>
  );
}

type LogFooterProps = {
  error?: TextKey | null;
  /** The one main button, then the link under it (a TextLink). */
  children: ReactNode;
};

export function LogFooter({ error, children }: LogFooterProps) {
  const { t } = useLanguage();
  return (
    <View style={styles.footer}>
      {error ? (
        <AppText color="brickText" accessibilityLiveRegion="polite" style={styles.error}>
          {t(error)}
        </AppText>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gap,
    paddingLeft: screenEdge,
    paddingRight: screenEdge - spacing.xs,
    paddingBottom: spacing.gap,
  },
  title: { flex: 1 },
  body: { paddingHorizontal: screenEdge, paddingTop: spacing.lg, paddingBottom: spacing.lg, gap: spacing.lg },
  section: { gap: spacing.gap },
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: spacing.sm },
  footer: { gap: spacing.sm, paddingHorizontal: screenEdge, paddingTop: spacing.gap, paddingBottom: spacing.sm },
  error: { textAlign: 'center' },
  picked: { alignItems: 'center', paddingHorizontal: screenEdge, gap: spacing.xs },
  picture: { alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
});
