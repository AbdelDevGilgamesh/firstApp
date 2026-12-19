import { Link, Stack } from 'expo-router';
import { View } from 'react-native';
import { EmptyState } from '@/src/components/EmptyState';
import { Screen } from '@/src/components/Screen';
import { useLanguage } from '@/src/context/LanguageContext';
import { useAppTheme } from '@/src/theme/appTheme';
import { designTypography } from '@/src/theme/designSystem';

export default function NotFoundScreen() {
  const { t } = useLanguage();
  const theme = useAppTheme();
  return (
    <Screen>
      <Stack.Screen options={{ headerShown: false }} />
      <EmptyState title={t('common.notFound')} message="404" />
      <View style={{ alignItems: 'center' }}>
        <Link href="/" style={[designTypography.bodyStrong, { color: theme.primary, padding: 16 }]}>
          {t('tabs.today')}
        </Link>
      </View>
    </Screen>
  );
}
