import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useLanguage } from '@/src/context/LanguageContext';
import { supabase } from '@/src/lib/supabase';
import { enabledProviders, socialSignIn, type Provider } from '@/src/services/accountAuth';
import { normalizeName } from '@/src/services/player';

type Props = {
  initialName?: string;
  notice?: string;
  onStart: (name: string) => Promise<void>;
  onCancel?: () => void;
};

export function AccountScreen({ initialName, notice, onStart, onCancel }: Props) {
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
  const unchanged = !!onCancel && normalized === normalizeName(initialName);
  const disabled = busy || !supabase || unchanged;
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
    if (!supabase || inFlight.current || (!provider && unchanged)) return;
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
    <View style={[styles.panel, onCancel && styles.editor]}>
      <Text accessibilityRole="header" style={[styles.title, onCancel && styles.editorTitle]}>{t(onCancel ? 'auth.rename' : 'auth.choose')}</Text>
      <View style={[styles.field, focused && styles.focused]}>
        <TextInput autoFocus={!!onCancel} autoCapitalize="words" autoCorrect={false} autoComplete="off" maxLength={24}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} returnKeyType="go"
          style={styles.input} value={name} onChangeText={value => { setName(value); setMessage(''); }}
          accessibilityLabel={t('auth.player')} placeholder={t('auth.player')} placeholderTextColor="#617872"
          editable={!busy} onSubmitEditing={() => run()} />
        {!!normalized && !onCancel && <Ionicons name="checkmark-circle" size={21} color="#157659" />}
      </View>
      {!!(message || notice || !supabase) && <Text accessibilityLiveRegion="polite" style={styles.error}>
        {t(message || notice || 'auth.config')}
      </Text>}
      <View style={onCancel ? styles.actions : undefined}>
        {onCancel && <Pressable accessibilityRole="button" onPress={onCancel} disabled={busy} style={styles.cancel}>
          <Text style={styles.cancelText}>{t('common.cancel')}</Text>
        </Pressable>}
        <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled }} onPress={() => run()}
          style={({ pressed }) => [styles.primary, onCancel && styles.save, pressed && !onCancel && styles.pressed, pressed && onCancel && { opacity: 0.8 }, (unchanged || !supabase) && styles.inactive]}>
          {busy ? <ActivityIndicator color={onCancel ? "white" : "#422807"} /> : <>
            <Text style={[styles.primaryText, onCancel && styles.saveLabel, unchanged && styles.inactiveText]}>{t(onCancel ? 'auth.saveName' : firstVisit ? 'auth.start' : 'launch.continue')}</Text>
            {!onCancel && <Ionicons name="arrow-forward" size={20} color="#422807" />}
          </>}
        </Pressable>
      </View>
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

  if (onCancel) {
    return (
      <Modal transparent animationType="fade" onRequestClose={() => { if (!busy) onCancel(); }}>
        <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.dialog} showsVerticalScrollIndicator={false}>
            {form}
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    );
  }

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
  editor: { backgroundColor: '#103B40', padding: 20, borderRadius: 20, gap: 16, borderWidth: 0, borderBottomWidth: 0 },
  editorTitle: { textAlign: 'auto', fontSize: 20 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  save: { flex: 1.3, minHeight: 46, padding: 9, backgroundColor: '#8AF1CD', borderRadius: 12, borderBottomWidth: 0 },
  saveLabel: { color: '#073F39', fontSize: 15, textAlign: 'center' },
  inactive: { backgroundColor: '#2A5458' },
  inactiveText: { color: '#C5DDDB' },
  cancelText: { color: '#E3FFF8', fontSize: 15, fontWeight: '800' },
  cancel: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  socialRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  social: { flexGrow: 1, flexBasis: 110, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6,
    backgroundColor: 'white', borderWidth: 1, borderBottomWidth: 3, borderColor: '#DCE2DE', borderRadius: 14, minHeight: 48 },
  socialLabel: { color: '#142D28', fontSize: 14, fontWeight: '700' },
});
