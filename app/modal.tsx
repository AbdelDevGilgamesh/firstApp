import { GameTitle } from '@/src/components/GameKit';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import EditScreenInfo from '@/components/EditScreenInfo';
import { Screen } from '@/src/components/Screen';
import { useLanguage } from '@/src/context/LanguageContext';
import { useAppTheme } from '@/src/theme/appTheme';

export default function ModalScreen() {
  const theme = useAppTheme();
  const { t } = useLanguage();
  return (
    <Screen>
      <Stack.Screen options={{ title: t('settings.title') }} />
      <GameTitle icon="construct-outline" tone="violet">{t('settings.developerTestMode')}</GameTitle>
      <EditScreenInfo path="app/modal.tsx" />
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
    </Screen>
  );
}
