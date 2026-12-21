import Constants from 'expo-constants';
import * as SplashScreen from 'expo-splash-screen';
import { useReducedMotion } from 'react-native-reanimated';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { useLanguage } from '@/src/context/LanguageContext';
import { checkRelease, type Release } from '@/src/services/appRelease';

function LoadingTrail({ label }: { label: string }) {
  const reducedMotion = useReducedMotion();
  const position = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) return;
    const sweep = (toValue: number) => Animated.timing(position, {
      toValue, duration: 1150, easing: Easing.inOut(Easing.sin),
      isInteraction: false, useNativeDriver: Platform.OS !== 'web',
    });
    const animation = Animated.loop(Animated.sequence([sweep(1), sweep(-1)]));
    animation.start();
    return () => animation.stop();
  }, [position, reducedMotion]);

  const translateX = position.interpolate({ inputRange: [-1, 1], outputRange: [-64, 64] });
  return (
    <View style={styles.status} accessible accessibilityRole="progressbar"
      accessibilityLabel={label} accessibilityLiveRegion="polite">
      <Text style={styles.text}>{label}</Text>
      <View style={styles.track}>
        <Animated.View style={[styles.beam, !reducedMotion && { transform: [{ translateX }] }]}>
          <View style={styles.glow} />
        </Animated.View>
      </View>
    </View>
  );
}

export function LaunchScreen({ ready, accountLoading }: { ready: boolean; accountLoading: boolean }) {
  const { height, width } = useWindowDimensions();
  const { t } = useLanguage();
  const [release, setRelease] = useState<Release | null>();
  const [failed, setFailed] = useState(false);
  const installed = Constants.expoConfig?.version;
  const os = Platform.OS;
  // Static web rendering has no viewport. Measure after hydration before sizing the artwork.
  const [hasViewport, setHasViewport] = useState(os !== 'web');
  const enabled = (os === 'android' || os === 'ios') && !!installed &&
    !!process.env.EXPO_PUBLIC_SUPABASE_URL && !!process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

  useEffect(() => {
    if (os === 'web') { setHasViewport(true); return; }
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

  if (!hasViewport || (ready && !accountLoading && (os === 'web' || release === null))) return null;
  const url = release?.storeUrl;
  const compact = height < 670 || (release && ready);
  const size = Math.min(compact ? 128 : 184, width * 0.48, height * 0.23);
  return (
    <View style={styles.cover} accessibilityViewIsModal>
      <Image source={require('../../assets/brand/trail.jpg')} resizeMode="stretch"
        accessible={false} style={styles.trail} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: release ? 32 : height * 0.24 }]}
        showsVerticalScrollIndicator={false}>
        <Image source={require('../../assets/brand/mark.png')} resizeMode="contain" accessible={false}
          style={{ width: size, height: size }} onLoadEnd={() => void SplashScreen.hideAsync()} />
        <View accessible accessibilityLabel="Caloris Quest" style={styles.wordmark}>
          <Text allowFontScaling={false} style={[styles.title, { fontSize: compact ? 40 : 48 }]}>Caloris</Text>
          <View style={styles.ribbon}>
            <View style={styles.rule} />
            <Text allowFontScaling={false} style={styles.quest}>QUEST</Text>
            <View style={styles.rule} />
          </View>
        </View>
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
          <LoadingTrail label={t(enabled && release === undefined ? 'launch.check' : 'launch.loading')} />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFillObject, zIndex: 100, backgroundColor: '#002338' },
  trail: { position: 'absolute', width: '100%', height: '100%' },
  content: { flexGrow: 1, paddingTop: 42, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' },
  wordmark: { alignItems: 'center', marginTop: -4 },
  title: { color: '#FFFAE9', fontWeight: '900', letterSpacing: -1.5,
    textShadowOffset: { width: 0, height: 4 }, textShadowColor: '#061F36', textShadowRadius: 1 },
  ribbon: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rule: { height: 2, width: 28, borderRadius: 2, backgroundColor: '#E9AD42' },
  quest: { color: '#FFDC76', fontSize: 19, fontWeight: '900', letterSpacing: 5, paddingStart: 5 },
  status: { marginTop: 24, gap: 11, alignItems: 'center', maxWidth: '100%',
    backgroundColor: '#002338DB', borderRadius: 20, paddingHorizontal: 20, paddingVertical: 14 },
  track: { width: 192, maxWidth: '100%', height: 8, borderRadius: 5, overflow: 'hidden',
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#245365' },
  beam: { width: 64, height: 8, borderRadius: 5, backgroundColor: '#FFAD32', alignItems: 'center' },
  glow: { width: 58, height: 4, borderRadius: 4, backgroundColor: '#FFE985' },
  text: { color: '#F6FFFA', fontSize: 14, fontWeight: '600', textAlign: 'center', flexShrink: 1 },
  notice: { gap: 12, alignItems: 'center', marginTop: 20, padding: 18, borderRadius: 22,
    width: '100%', maxWidth: 340, backgroundColor: '#002338EF', borderColor: '#397265', borderWidth: 1 },
  update: { backgroundColor: '#FFE48B', borderRadius: 16, paddingHorizontal: 24, paddingVertical: 14,
    borderBottomWidth: 4, borderBottomColor: '#D88A29' },
  action: { color: '#093D36', fontSize: 16, fontWeight: '800' },
  skip: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 16 },
});
