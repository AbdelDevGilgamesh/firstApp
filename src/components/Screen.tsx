import { PropsWithChildren } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppTheme } from '@/src/theme/appTheme';

type ScreenProps = PropsWithChildren<{
  scroll?: boolean;
  tint?: string;
}>;

export function Screen({ children, scroll = true, tint }: ScreenProps) {
  const theme = useAppTheme();

  const backdrop = tint ? (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, {
      backgroundColor: tint,
      opacity: theme.isDark ? 0.12 : 0.08,
    }]} />
  ) : null;

  const { width } = useWindowDimensions();
  const paddingHorizontal = width < 380 ? theme.spacing.lg : theme.spacing.screenHorizontal;

  if (!scroll) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={['top']}>
        {backdrop}
        <View style={[styles.content, { paddingHorizontal }]}>
          {children}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={['top']}>
      {backdrop}
      <ScrollView
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          {
            gap: theme.spacing.lg,
            paddingHorizontal,
          },
        ]}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F7F7F2',
  },
  content: {
    flex: 1,
    paddingTop: 16,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 16,
    paddingBottom: 24,
  },
});
