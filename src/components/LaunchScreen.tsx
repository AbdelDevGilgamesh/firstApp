import Constants from 'expo-constants';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { useLanguage } from '@/src/context/LanguageContext';
import { checkRelease, type Release } from '@/src/services/appRelease';

export function LaunchScreen({ ready }: { ready: boolean }) {
  const { t } = useLanguage();
  const [release, setRelease] = useState<Release | null>();
  const [failed, setFailed] = useState(false);
  const installed = Constants.expoConfig?.version;
  const os = Platform.OS;
  const enabled = (os === 'android' || os === 'ios') && !!installed &&
    !!process.env.EXPO_PUBLIC_SUPABASE_URL && !!process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

  useEffect(() => {
    if (os === 'web') return;
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      controller.abort();
      setRelease(null);
    }, 2500);
    const request = enabled ? checkRelease(os, installed, controller.signal) : Promise.resolve(null);
    // Keep the mark visible briefly even on fast devices, including Expo Go.
    const minimum = setTimeout(() => {
      void request.then(result => {
        if (controller.signal.aborted) return;
        clearTimeout(timeout);
        setRelease(result);
      });
    }, 700);
    return () => {
      clearTimeout(timeout);
      clearTimeout(minimum);
      controller.abort();
    };
  }, [enabled, installed, os]);

  if (os === 'web' || (ready && release === null)) return null;
  const url = release?.storeUrl;
  return (
    <View style={styles.cover} accessibilityViewIsModal>
      <Image source={require('../../assets/brand/mark.png')} resizeMode="contain"
        style={styles.logo} onLoadEnd={() => void SplashScreen.hideAsync()} />
      {release && ready ? (
        <View style={styles.notice}>
          <Text style={styles.text}>{t('launch.available', { version: release.version })}</Text>
          {url && !failed && (
            <Pressable accessibilityRole="link" style={styles.update}
              onPress={() => Linking.openURL(url).catch(() => setFailed(true))}>
              <Text style={styles.action}>{t('launch.update')}</Text>
            </Pressable>
          )}
          {failed && <Text style={styles.text}>{t('launch.failed')}</Text>}
          <Pressable accessibilityRole="button" style={styles.skip} onPress={() => setRelease(null)}>
            <Text style={styles.text}>{t('launch.continue')}</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.status}>
          <ActivityIndicator color="#FFE48B" />
          {enabled && release === undefined && <Text style={styles.text}>{t('launch.check')}</Text>}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFillObject, zIndex: 100, backgroundColor: '#093D36',
    alignItems: 'center', justifyContent: 'center', padding: 24 },
  logo: { width: 160, height: 160 },
  status: { position: 'absolute', top: '66%', gap: 12, alignItems: 'center' },
  text: { color: '#F6FFFA', fontSize: 16, fontWeight: '600', textAlign: 'center' },
  notice: { gap: 14, alignItems: 'center', marginTop: 16 },
  update: { backgroundColor: '#FFE48B', borderRadius: 16, paddingHorizontal: 24, paddingVertical: 14 },
  action: { color: '#093D36', fontSize: 16, fontWeight: '800' },
  skip: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 16 },
});
