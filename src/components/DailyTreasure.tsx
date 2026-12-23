import { useIsFocused } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { useLanguage } from '@/src/context/LanguageContext';
import { useTokens } from '@/src/context/TokenContext';
import { hasMax, treasureStatus, watchTreasure, type Treasure } from '@/src/services/dailyTreasure';
import { useAppTheme } from '@/src/theme/appTheme';
import { StarCoin } from './StarCoin';

function Chest({ earned, next }: { earned: boolean; next: boolean }) {
  const rim = earned ? '#11694B' : '#9E5016';
  const trim = earned ? '#69DB98' : '#FFD450';
  return (
    <Svg width={68} height={56} viewBox="0 0 72 60" accessible={false} opacity={earned || next ? 1 : 0.65}>
      <Ellipse cx="36" cy="54" rx="27" ry="4" fill="#321968" opacity={0.18} />
      <Path d="M12 29V21Q12 10 24 10H48Q60 10 60 21V29Z" fill={earned ? '#38AE7D' : '#D86B28'} stroke={rim} strokeWidth="2" />
      <Path d="M15 22Q15 13 24 13H48Q56 13 57 22" fill="none" stroke={trim} strokeWidth="5" />
      <Rect x="13" y="28" width="46" height="25" rx="5" fill={earned ? '#208956' : '#AA4221'} stroke={rim} strokeWidth="2" />
      <Path d="M21 14V49H51V14" fill="none" stroke={trim} strokeWidth="5" />
      <Rect x="10" y="25" width="52" height="7" rx="2" fill={trim} stroke={rim} strokeWidth="1.6" />
      {earned ? <>
        <Circle cx="36" cy="30" r="13" fill="#13754F" stroke="#AAFFCB" strokeWidth="2" />
        <Path d="M29 30L34 35L43 25" fill="none" stroke="white" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </> : <>
        <Rect x="28" y="23" width="16" height="16" rx="4" fill="#FFE768" stroke={rim} strokeWidth="2" />
        <Path d="M36 26L38 29L42 30L39 33L39 36L36 34L33 36L33 33L30 30L34 29Z" fill="#AC5017" />
      </>}
      {next && <Path d="M58 0L60 7L67 9L60 11L58 18L56 11L49 9L56 7ZM8 32L10 37L15 39L10 41L8 46L6 41L1 39L6 37Z" fill="#FFB501" />}
    </Svg>
  );
}

function clock(seconds: number) {
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(n => String(n).padStart(2, '0')).join(':');
}

export function DailyTreasure() {
  const theme = useAppTheme();
  const { t } = useLanguage();
  const { syncReward } = useTokens();
  const focused = useIsFocused();
  const [status, setStatus] = useState<Treasure | null>();
  const [remaining, setRemaining] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<'retry' | 'skipped' | 'paid'>();
  const running = useRef(false);
  const mounted = useRef(false);
  const checking = useRef(false);
  const reset = useRef(0);
  const lastTx = useRef<string | null | undefined>(undefined);
  const sparkle = useRef(new Animated.Value(0)).current;

  const refresh = useCallback(async () => {
    if (!hasMax || !mounted.current || running.current || checking.current) return;
    checking.current = true;
    try {
      const value = await treasureStatus();
      if (!mounted.current) return;
      if (value?.latestTx && !await syncReward(value.latestTx)) throw new Error('Wallet sync failed');
      if (!mounted.current) return;
      setStatus(value);
      if (!value) return;
      reset.current = Date.now() + value.resetsIn * 1000;
      setRemaining(value.resetsIn);
      if (value.latestTx && lastTx.current !== undefined && lastTx.current !== value.latestTx) {
        setMessage('paid');
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        void AccessibilityInfo.isReduceMotionEnabled().then(reduced => {
          if (reduced || !mounted.current) return;
          sparkle.setValue(0);
          Animated.timing(sparkle, { toValue: 1, duration: 950, useNativeDriver: true }).start();
        });
      }
      lastTx.current = value.latestTx;
    } catch {
      if (mounted.current) setMessage('retry');
    } finally {
      checking.current = false;
    }
  }, [sparkle, syncReward]);

  useEffect(() => {
    if (!hasMax || !focused) return;
    mounted.current = true;
    void refresh();
    const listener = AppState.addEventListener('change', s => { if (s === 'active') void refresh(); });
    const interval = setInterval(() => {
      if (AppState.currentState !== 'active') return;
      const left = Math.max(0, Math.ceil((reset.current - Date.now()) / 1000));
      if (status?.count === 3) setRemaining(left);
      if (reset.current && !left) {
        reset.current = 0;
        setMessage(undefined);
        void refresh();
      }
    }, 1000);
    const poll = setInterval(() => {
      if (AppState.currentState === 'active') void refresh();
    }, status?.pending ? 4000 : 60000);
    return () => {
      mounted.current = false;
      listener.remove();
      clearInterval(interval);
      clearInterval(poll);
    };
  }, [focused, refresh, status?.count, status?.pending]);

  async function watch() {
    if (running.current || !mounted.current) return;
    if (!status || status.pending || status.count === 3) {
      setMessage(undefined);
      await refresh();
      return;
    }
    running.current = true;
    setBusy(true);
    setMessage(undefined);
    try {
      const result = await watchTreasure(() => mounted.current && AppState.currentState === 'active');
      if (result === 'skipped') setMessage('skipped');
    } catch {
      setMessage('retry');
    } finally {
      running.current = false;
      await refresh();
      setBusy(false);
    }
  }

  if (status === null) return null;
  const count = status?.count ?? 0;
  const complete = count === 3;
  const disabled = !hasMax || busy || (message !== 'retry' && (complete || !status || status.pending));
  const label = !hasMax ? t('treasure.off') : busy ? t('treasure.loading')
    : message === 'retry' ? t('treasure.retry') : complete ? t('treasure.reset', { time: clock(remaining) })
    : status?.pending ? t('treasure.pending') : !status ? t('treasure.loading') : t('treasure.watch');
  return (
    <View style={s.section}>
      <View style={s.heading}>
        <Text style={[s.title, { color: theme.text }]}>{t('treasure.title')}</Text>
        <Text style={[s.progress, { color: theme.success }]}>{status ? count : '–'} / 3</Text>
      </View>
      <Text accessibilityLiveRegion="polite" style={[s.note, { color: theme.mutedText }]}>
        {message === 'paid' ? t('treasure.paid') : message === 'skipped' ? t('treasure.skipped')
          : complete ? t('treasure.done') : t('treasure.info')}
      </Text>
      <View style={s.row} accessible={false}>
        {[0, 1, 2].map(i => (
          <View key={i} style={s.slot}>
            <Chest earned={i < count} next={i === count && !!status} />
            <View style={s.reward}><StarCoin size={16} /><Text style={[s.amount, { color: i < count ? theme.success : theme.text }]}>+5</Text></View>
          </View>
        ))}
        <Animated.View pointerEvents="none" style={[s.float, {
          opacity: sparkle.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] }),
          transform: [{ translateY: sparkle.interpolate({ inputRange: [0, 1], outputRange: [0, -74] }) }],
        }]}><StarCoin size={32} /></Animated.View>
      </View>
      <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
        onPress={watch} style={({ pressed }) => [s.button, disabled && {
          backgroundColor: theme.surfaceMuted, borderBottomColor: theme.cardBorder,
        }, pressed && { transform: [{ translateY: 2 }], borderBottomWidth: 2 }]}>
        {!disabled && status && <Svg width={14} height={16}><Path d="M1 1L13 8L1 15Z" fill="white" /></Svg>}
        <Text style={[s.label, { color: disabled ? theme.mutedText : '#FFF' }]}>{label}</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  section: { gap: 7 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { fontWeight: '900', fontSize: 18, flexShrink: 1 },
  progress: { fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },
  note: { fontSize: 14, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: 5 },
  slot: { flex: 1, alignItems: 'center' },
  reward: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  amount: { fontSize: 14, fontWeight: '800' },
  float: { position: 'absolute', left: '46%', bottom: 0 },
  button: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', borderRadius: 15,
    backgroundColor: '#7041BB', borderBottomColor: '#47228C', borderBottomWidth: 4, minHeight: 49, padding: 10 },
  label: { fontSize: 15, fontWeight: '800', textAlign: 'center', flexShrink: 1 },
});
