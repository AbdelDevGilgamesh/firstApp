import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { GameTitle, raised } from '@/src/components/GameKit';
import { Screen } from '@/src/components/Screen';
import { useAccount } from '@/src/context/AccountContext';
import { useLanguage } from '@/src/context/LanguageContext';
import { pairDevice } from '@/src/services/deviceLink';
import { useAppTheme } from '@/src/theme/appTheme';

export function DeviceLink({ onBack, joinOnly }: { onBack: () => void; joinOnly: boolean }) {
  const { t } = useLanguage();
  const theme = useAppTheme();
  const { name, reloadAccount } = useAccount();
  const [mode, setMode] = useState('loading');
  const [player, setPlayer] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [until, setUntil] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const text = { color: theme.text };
  const input = [styles.input, text, { backgroundColor: theme.inputBackground, borderColor: theme.cardBorder }];

  useEffect(() => {
    let live = true;
    void pairDevice('status').then(state => {
      if (live) setMode(state === 'single' && joinOnly ? 'join' : state);
    }).catch(() => { if (live) setMode('error'); });
    return () => { live = false; };
  }, [joinOnly]);

  useEffect(() => {
    if (mode !== 'code') return;
    let live = true;
    const clock = setInterval(() => setSeconds(Math.max(0, Math.ceil((until - Date.now()) / 1000))), 1000);
    const poll = setInterval(() => {
      void pairDevice('status').then(state => {
        if (live && state === 'owner') setMode(state);
      }).catch(() => {});
    }, 4000);
    return () => { live = false; clearInterval(clock); clearInterval(poll); };
  }, [mode, until]);

  async function run(action: 'join' | 'generate' | 'disconnect') {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await pairDevice(action, player, code);
      if (action === 'generate' && /^[A-F0-9]{12}$/.test(result)) {
        setCode(result);
        setUntil(Date.now() + 300000);
        setSeconds(300);
        setMode('code');
      } else if (result === 'ok') {
        reloadAccount();
      } else if (result === 'owner' || result === 'linked') {
        setMode(result);
      } else {
        setError(result === 'limited' ? 'pair.limited' : 'pair.invalid');
      }
    } catch { setError('auth.failed'); }
    finally { setBusy(false); }
  }

  function button(key: string, onPress: () => void, secondary = false, disabled = false) {
    return (
      <Pressable accessibilityRole="button" disabled={disabled || busy} onPress={onPress}
        style={({ pressed }) => [styles.button, secondary ? { backgroundColor: theme.chipBackground } : styles.primary,
          { opacity: disabled || busy || pressed ? 0.6 : 1 }]}>
        <Text style={[styles.label, secondary ? text : { color: 'white' }]}>{t(key)}</Text>
      </Pressable>
    );
  }

  return (
    <Screen>
      <Pressable accessibilityRole="button" disabled={busy} onPress={onBack} style={styles.back}>
        <Text style={[styles.label, { color: theme.primary }]}>{t('common.back')}</Text>
      </Pressable>
      <GameTitle tone="violet" icon="link">{t('pair.title')}</GameTitle>
      <View style={[styles.card, { borderColor: theme.cardBorder, backgroundColor: theme.card }]}>
        {mode === 'loading' && <ActivityIndicator color={theme.primary} />}
        {mode === 'error' && <Text style={text}>{t('auth.failed')}</Text>}
        {mode === 'single' && <>
          <Text style={[styles.name, text]}>{name}</Text>
          <Text style={[styles.body, { color: theme.mutedText }]}>{t('pair.share')}</Text>
          {button('pair.generate', () => run('generate'))}
          {button('pair.join', () => setMode('join'), true)}
        </>}
        {mode === 'code' && <>
          <Text style={[styles.name, text]}>{name}</Text>
          {seconds > 0 ? <>
            <Text selectable style={[styles.code, text]}>{code.match(/.{4}/g)?.join(' ')}</Text>
            <Text style={[styles.label, { color: theme.primary }]}>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</Text>
            <Text style={[styles.body, text]}>{t('pair.share')}</Text>
            {button('pair.cancel', () => run('disconnect'), true)}
          </> : button('pair.generate', () => run('generate'))}
        </>}
        {mode === 'join' && <>
          <Text style={[styles.body, text]}>{t('pair.enter')}</Text>
          <TextInput accessibilityLabel={t('auth.player')} placeholder={t('auth.player')} placeholderTextColor={theme.mutedText}
            autoCorrect={false} editable={!busy} value={player} onChangeText={setPlayer} maxLength={24} style={input} />
          <TextInput accessibilityLabel={t('pair.id')} placeholder={t('pair.id')} placeholderTextColor={theme.mutedText}
            autoCorrect={false} autoCapitalize="characters" editable={!busy} value={code} style={input}
            onChangeText={v => setCode(v.toUpperCase().replace(/[\s-]/g, '').slice(0, 12))} />
          {button('pair.title', () => run('join'), false, !player.trim() || !/^[A-F0-9]{12}$/.test(code))}
        </>}
        {(mode === 'linked' || mode === 'owner') && <>
          <Text style={[styles.name, text]}>{name}</Text>
          <Text style={[styles.body, text]}>{t(mode === 'linked' ? 'pair.linked' : 'pair.owner')}</Text>
          {button('pair.disconnect', () => run('disconnect'), true)}
        </>}
        {!!error && <Text accessibilityLiveRegion="polite" style={{ color: theme.danger }}>{t(error)}</Text>}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  card: { padding: 18, gap: 16, borderWidth: 1, borderBottomWidth: 3, borderRadius: 20 },
  name: { textAlign: 'center', fontSize: 21, fontWeight: '900' },
  body: { fontSize: 15, lineHeight: 22 },
  code: { fontSize: 23, fontWeight: '900', textAlign: 'center', letterSpacing: 1 },
  input: { borderWidth: 1, paddingHorizontal: 14, minHeight: 52, borderRadius: 14, fontSize: 16 },
  button: { minHeight: 50, justifyContent: 'center', padding: 10, borderRadius: 14 },
  primary: { ...raised, backgroundColor: '#6940BD' },
  label: { fontWeight: '800', textAlign: 'center', fontSize: 15 },
});
