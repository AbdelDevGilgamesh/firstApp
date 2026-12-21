import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useLanguage } from '@/src/context/LanguageContext';
import { supabase } from '@/src/lib/supabase';
import { enabledProviders, socialSignIn, type Provider } from '@/src/services/accountAuth';
import { useAppTheme } from '@/src/theme/appTheme';
import { GameTitle } from './GameKit';
import { normalizeName } from '@/src/services/player';

type Props = {
  initialName?: string;
  notice?: string;
  onStart: (name: string) => Promise<void>;
};

type EditorProps = Props & { initialName: string; onCancel: () => void };

export function AccountScreen(props: Props | EditorProps) {
  return 'onCancel' in props ? <NameEditor {...props} /> : <SignIn {...props} />;
}

function SignIn({ initialName, notice, onStart }: Props) {
  const { t } = useLanguage();
  const { height } = useWindowDimensions();
  const [name, setName] = useState(initialName ?? '');
  const [providers, setProviders] = useState<Provider[]>([]);
  const [message, setMessage] = useState('');
  const [focused, setFocused] = useState(false);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const firstVisit = initialName === undefined;
  const normalized = normalizeName(name);
  const disabled = busy || !supabase;
  const size = height < 660 ? 104 : 150;

  useEffect(() => {
    if (!firstVisit) return;
    const controller = new AbortController();
    void enabledProviders(controller.signal).then(list => {
      if (!controller.signal.aborted) setProviders(list);
    });
    return () => controller.abort();
  }, [firstVisit]);

  async function run(provider?: Provider) {
    if (!supabase || inFlight.current) return;
    if (!provider && !normalized) { setMessage('auth.nameError'); return; }
    inFlight.current = true;
    setMessage('');
    setBusy(true);
    try {
      if (provider) await socialSignIn(provider);
      else await onStart(normalized);
    } catch (error) {
      setMessage(error instanceof Error && error.message === 'auth.unavailable' ? error.message : 'auth.failed');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  const form = (
    <View style={styles.panel}>
      <Text accessibilityRole="header" style={styles.title}>{t('auth.choose')}</Text>
      <View style={[styles.field, focused && styles.focused]}>
        <TextInput autoCapitalize="words" autoCorrect={false} autoComplete="off" maxLength={24}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} returnKeyType="go"
          style={styles.input} value={name} onChangeText={value => { setName(value); setMessage(''); }}
          accessibilityLabel={t('auth.player')} placeholder={t('auth.player')} placeholderTextColor="#617872"
          editable={!busy} onSubmitEditing={() => run()} />
        {!!normalized && <Ionicons name="checkmark-circle" size={21} color="#157659" />}
      </View>
      {!!(message || notice || !supabase) && <Text accessibilityLiveRegion="polite" style={styles.error}>
        {t(message || notice || 'auth.config')}
      </Text>}
      <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled }} onPress={() => run()}
        style={({ pressed }) => [styles.primary, pressed && styles.pressed, !supabase && styles.inactive]}>
        {busy ? <ActivityIndicator color="#422807" /> : <>
          <Text style={styles.primaryText}>{t(firstVisit ? 'auth.start' : 'launch.continue')}</Text>
          <Ionicons name="arrow-forward" size={20} color="#422807" />
        </>}
      </Pressable>
      {firstVisit && <View style={styles.note}>
        <Ionicons name="phone-portrait-outline" size={16} color="#BCE3DB" />
        <Text style={styles.copy}>{t('auth.device')}</Text>
      </View>}
      {providers.length > 0 && <View style={styles.socialRow}>
        {providers.map(provider => (
          <Pressable key={provider} disabled={busy} accessibilityRole="button"
            onPress={() => run(provider)} style={styles.social}>
            <Ionicons name={provider === 'google' ? 'logo-google' : 'logo-facebook'} size={20}
              color={provider === 'google' ? '#263B42' : '#1769DD'} />
            <Text style={styles.socialLabel}>{provider === 'google' ? 'Google' : 'Facebook'}</Text>
          </Pressable>
        ))}
      </View>}
    </View>
  );

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Image source={require('../../assets/brand/trail.jpg')} style={styles.trail} resizeMode="stretch" />
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.brand}>
          <Image source={require('../../assets/brand/mark.png')} style={{ width: size, height: size }} accessible={false} />
          <Text allowFontScaling={false} style={styles.name}>Caloris</Text>
          <View style={styles.ribbon}><View style={styles.rule} /><Text allowFontScaling={false} style={styles.quest}>QUEST</Text><View style={styles.rule} /></View>
        </View>
        {form}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#002338' },
  trail: { position: 'absolute', width: '100%', height: '100%' },
  page: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, paddingTop: 48, paddingBottom: '20%', gap: 26 },
  brand: { alignItems: 'center' },
  name: { fontSize: 45, color: '#FFFAE9', fontWeight: '900', letterSpacing: -1.5,
    textShadowOffset: { width: 0, height: 4 }, textShadowColor: '#061F36', textShadowRadius: 1 },
  ribbon: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rule: { height: 2, width: 28, borderRadius: 2, backgroundColor: '#E9AD42' },
  quest: { fontSize: 18, color: '#FFDC76', fontWeight: '900', letterSpacing: 5, paddingStart: 5 },
  panel: { width: '100%', maxWidth: 388, padding: 18, gap: 13, borderRadius: 24, backgroundColor: '#063C43',
    borderWidth: 2, borderBottomWidth: 6, borderColor: '#3D9489', borderBottomColor: '#022B35' },
  title: { fontSize: 21, fontWeight: '900', color: '#F1FFF9', textAlign: 'center' },
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 2, borderColor: '#89C7BB',
    borderRadius: 14, paddingHorizontal: 13, backgroundColor: '#EDFCF7' },
  focused: { borderColor: '#FFD56A' },
  input: { flex: 1, minWidth: 0, minHeight: 50, color: '#15312E', fontSize: 16, fontWeight: '600' },
  primary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 54, gap: 10,
    borderRadius: 15, borderBottomWidth: 5, borderColor: '#CE7F1F', backgroundColor: '#FFCF59' },
  primaryText: { color: '#422807', fontWeight: '900', fontSize: 17, flexShrink: 1 },
  pressed: { transform: [{ translateY: 2 }], borderBottomWidth: 2 },
  note: { flexDirection: 'row', gap: 5, alignItems: 'center', justifyContent: 'center' },
  copy: { fontSize: 13, lineHeight: 18, color: '#BCE3DB', flexShrink: 1 },
  error: { color: '#FFC4A8', fontSize: 13, lineHeight: 18, textAlign: 'center' },
  overlay: { flex: 1, backgroundColor: 'rgba(6, 20, 30, 0.48)' },
  dialog: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  inactive: { backgroundColor: '#2A5458' },
  editor: { width: '100%', maxWidth: 388, padding: 18, borderRadius: 24, gap: 18, borderWidth: 1, borderBottomWidth: 4 },
  actions: { flexDirection: 'row', gap: 10 },
  action: { minHeight: 48, padding: 8, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  actionText: { fontSize: 15, fontWeight: '800', textAlign: 'center' },
  save: { flex: 1.35, borderBottomWidth: 4, backgroundColor: '#7344CB', borderColor: '#4F2998' },
  counter: { fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
  socialRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  social: { flexGrow: 1, flexBasis: 110, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6,
    backgroundColor: 'white', borderWidth: 1, borderBottomWidth: 3, borderColor: '#DCE2DE', borderRadius: 14, minHeight: 48 },
  socialLabel: { color: '#142D28', fontSize: 14, fontWeight: '700' },
});

function NameEditor({ initialName, onCancel, onStart }: EditorProps) {
  const theme = useAppTheme();
  const { t } = useLanguage();
  const [name, setName] = useState(initialName);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [focused, setFocused] = useState(false);
  const inFlight = useRef(false);
  const normalized = normalizeName(name);
  const invalid = !normalized && name !== initialName;
  const inactive = !supabase || !normalized || normalized === normalizeName(initialName);
  const error = !supabase ? 'auth.config' : invalid ? 'auth.nameError' : failed ? 'auth.failed' : null;

  async function save() {
    if (inactive || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setFailed(false);
    try {
      await onStart(normalized);
    } catch {
      setFailed(true);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <Modal transparent animationType="fade" onRequestClose={() => { if (!inFlight.current) onCancel(); }}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.dialog} showsVerticalScrollIndicator={false}>
          <View style={[styles.editor, {backgroundColor: theme.card, borderColor: theme.cardBorder}]}>
            <GameTitle small tone="violet" icon="pencil">{t('auth.rename')}</GameTitle>
            <View style={{gap: 6}}>
              <View style={[styles.field, {
                backgroundColor: theme.inputBackground,
                borderColor: invalid ? theme.danger : focused ? theme.purple : theme.cardBorder,
              }]}>
                <TextInput autoFocus autoCapitalize="words" autoCorrect={false} autoComplete="off" maxLength={24}
                  onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} returnKeyType="done"
                  style={[styles.input, {color: theme.text}, Platform.OS === 'web' && {outlineStyle: 'solid', outlineColor: 'transparent', outlineWidth: 0}]} selectionColor={theme.purple}
                  value={name} onChangeText={value => { setName(value); setFailed(false); }}
                  accessibilityLabel={t('auth.player')} placeholder={t('auth.player')} placeholderTextColor={theme.mutedText}
                  editable={!busy} onSubmitEditing={save} />
                <Text style={[styles.counter, {color: theme.mutedText}]}>{name.length}/24</Text>
              </View>
              {error && <Text accessibilityLiveRegion="polite" style={{color: theme.danger}}>{t(error)}</Text>}
            </View>
            <View style={styles.actions}>
              <Pressable accessibilityRole="button" onPress={onCancel} disabled={busy}
                style={({pressed}) => [styles.action, {flex: 1, backgroundColor: theme.chipBackground, opacity: pressed ? 0.7 : 1}]}>
                <Text style={[styles.actionText, {color: theme.text}]}>{t('common.cancel')}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={t('auth.saveName')} disabled={busy || inactive}
                accessibilityState={{disabled: busy || inactive, busy}} onPress={save}
                style={({pressed}) => [styles.action, styles.save, pressed && styles.pressed,
                  inactive && {backgroundColor: theme.purpleSoft, borderBottomWidth: 0}]}>
                {busy ? <ActivityIndicator color="white" /> :
                  <Text style={[styles.actionText, {color: inactive ? (theme.isDark ? '#BCAAD8' : '#75638B') : 'white'}]}>
                    {t('auth.saveName')}
                  </Text>}
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}
