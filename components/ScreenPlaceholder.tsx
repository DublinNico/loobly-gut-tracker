import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { useTabBar } from '@/hooks/useTabBar';
import { makeStyles } from '@/hooks/useTheme';
import { screenEdge, spacing } from '@/theme';

type ScreenPlaceholderProps = {
  title: string;
  message: string;
};

/** Temporary screen body used by the tabs until each one is built. */
export function ScreenPlaceholder({ title, message }: ScreenPlaceholderProps) {
  const styles = useStyles();
  const { space } = useTabBar();
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: space + spacing.md }]}>
        <AppText weight="black" variant="screen" accessibilityRole="header">
          {title}
        </AppText>
        <Card>
          <AppText color="muted">{message}</AppText>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.page },
  content: { paddingHorizontal: screenEdge, paddingTop: spacing.md, gap: spacing.gap },
}));
