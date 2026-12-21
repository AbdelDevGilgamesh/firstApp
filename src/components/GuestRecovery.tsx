import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTokens } from '@/src/context/TokenContext';
import { useLanguage } from '@/src/context/LanguageContext';
import { useAppTheme } from '@/src/theme/appTheme';

export function GuestRecovery() {
  const { t } = useLanguage();
  const theme = useAppTheme();
  const { retryWallet, createGuest, recoveryFailed } = useTokens();
  const [confirming, setConfirming] = useState(false);
  return (
    <View style={[styles.panel, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
      <Text style={[styles.title, { color: theme.text }]}>{t('guest.expired')}</Text>
      <Text style={[styles.body, { color: theme.mutedText }]}>{t('guest.explain')}</Text>
      {recoveryFailed && <Text accessibilityLiveRegion="polite" style={{ color: theme.danger }}>{t('guest.failed')}</Text>}
      <Pressable accessibilityRole="button" onPress={confirming ? createGuest : () => setConfirming(true)}
        style={({ pressed }) => [styles.button, { backgroundColor: theme.actionFill, opacity: pressed ? 0.8 : 1 }]}>
        <Text style={styles.label}>{t(confirming ? 'guest.confirm' : 'guest.new')}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" style={styles.button}
        onPress={confirming ? () => setConfirming(false) : retryWallet}>
        <Text style={[styles.label, { color: theme.primary }]}>{t(confirming ? 'common.cancel' : 'scanProduct.tryAgain')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { padding: 16, borderRadius: 18, gap: 10, borderWidth: 1 },
  title: { fontSize: 18, fontWeight: '800' },
  body: { lineHeight: 21, fontSize: 14 },
  button: { minHeight: 44, padding: 10, justifyContent: 'center', alignItems: 'center', borderRadius: 12 },
  label: { fontWeight: '700', color: '#fff', textAlign: 'center' },
});
