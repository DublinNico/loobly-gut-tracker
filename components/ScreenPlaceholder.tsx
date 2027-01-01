import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { ColourTop } from '@/components/ColourTop';
import { useTheme } from '@/hooks/useTheme';
import { screenEdge, spacing, type ColorName } from '@/theme';

type ScreenPlaceholderProps = {
  title: string;
  message: string;
  /** The screen's top colour. */
  color: ColorName;
};

/** Temporary screen body for a tab that isn't built yet: its title and a line on its colour. */
export function ScreenPlaceholder({ title, message, color }: ScreenPlaceholderProps) {
  const { colors } = useTheme();
  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors[color] }]} edges={['top']}>
      <ScrollView style={{ backgroundColor: colors.page }}>
        <ColourTop color={color} style={styles.top}>
          <AppText weight="black" variant="picked" accessibilityRole="header">
            {title}
          </AppText>
          <AppText weight="extraBold">{message}</AppText>
        </ColourTop>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { paddingHorizontal: screenEdge, paddingTop: spacing.md, paddingBottom: spacing.xl },
});
