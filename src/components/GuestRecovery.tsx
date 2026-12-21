import { Pressable, Text } from 'react-native';
import { useAccount } from '@/src/context/AccountContext';
import { useLanguage } from '@/src/context/LanguageContext';
import { useAppTheme } from '@/src/theme/appTheme';

export function GuestRecovery() {
  const { t } = useLanguage();
  const { signOut } = useAccount();
  const theme = useAppTheme();
  return (
    <Pressable accessibilityRole="button" onPress={signOut} style={{ padding: 14 }}>
      <Text style={{ color: theme.primary }}>{t('auth.signIn')}</Text>
    </Pressable>
  );
}
