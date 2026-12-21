import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLanguage } from '@/src/context/LanguageContext';
import { supabase } from '@/src/lib/supabase';
import { redirectUrl, socialSignIn, upgradeGuest } from '@/src/services/accountAuth';

type Props = { guest?: string; notice?: string; finish?: () => Promise<void> };

export function AccountScreen({ guest, notice, finish }: Props) {
  const { t } = useLanguage();
  const [creating, setCreating] = useState(!!guest);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, reveal] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const upgrading = creating && guest && !finish;
  const action = finish ? 'auth.setPassword' : upgrading ? 'auth.verify' : creating ? 'auth.create' : 'auth.signIn';

  async function run(task: () => Promise<void>) {
    if (busy) return;
    setMessage('');
    setBusy(true);
    try { await task(); }
    catch (error) {
      const key = error instanceof Error ? error.message : '';
      setMessage(key.startsWith('auth.') ? key : 'auth.failed');
    } finally { setBusy(false); }
  }

  async function submit() {
    if (!supabase) throw new Error('auth.config');
    const address = email.trim();
    if (!finish && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) throw new Error('auth.emailError');
    if (upgrading && guest) {
      await upgradeGuest(guest, address);
      setVerifying(true);
      setMessage('auth.confirm');
      return;
    }
    if (!password || ((finish || creating) && password.length < 8)) throw new Error('auth.passwordError');
    if (finish) {
      const result = await supabase.auth.updateUser({ password });
      if (result.error) throw new Error('auth.failed');
      await finish();
      return;
    }
    if (creating) {
      const { data, error } = await supabase.auth.signUp({
        email: address, password, options: { emailRedirectTo: redirectUrl() },
      });
      if (error) throw new Error('auth.failed');
      if (!data.session) {
        setCreating(false);
        setPassword('');
        setMessage('auth.confirm');
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: address, password });
      if (error) throw new Error(error.code === 'email_not_confirmed' ? 'auth.confirm' : 'auth.invalid');
    }
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Image source={require('../../assets/brand/trail.jpg')} style={styles.trail} resizeMode="stretch" />
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.brand}>
          <Image source={require('../../assets/brand/mark.png')} style={{ width: 86, height: 86 }} />
          <View><Text style={styles.name}>Caloris</Text><Text style={styles.quest}>QUEST</Text></View>
        </View>
        <View style={styles.panel}>
          <Text accessibilityRole="header" style={styles.title}>{t(finish ? 'auth.setPassword' : creating ? 'auth.create' : 'auth.welcome')}</Text>
          {guest && !finish && <Text style={styles.copy}>{t(creating ? 'auth.keep' : 'auth.separate')}</Text>}
          {!finish && <>
            <View style={styles.socialRow}>
              {(['google', 'facebook'] as const).map(provider => (
                <Pressable key={provider} disabled={busy} accessibilityRole="button"
                  onPress={() => run(() => socialSignIn(provider))}
                  style={({ pressed }) => [styles.social, pressed && styles.pressed]}>
                  <Ionicons name={provider === 'google' ? 'logo-google' : 'logo-facebook'} size={20}
                    color={provider === 'google' ? '#263B42' : '#1769DD'} />
                  <Text style={styles.socialLabel}>{provider === 'google' ? 'Google' : 'Facebook'}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.divider}><View style={styles.line} /><Text style={styles.copy}>{t('auth.or')}</Text><View style={styles.line} /></View>
            <TextInput autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email"
              style={styles.input} value={email} onChangeText={value => { setEmail(value); setVerifying(false); }} accessibilityLabel={t('auth.email')}
              placeholder={t('auth.email')} placeholderTextColor="#60716A" editable={!busy} />
          </>}
          {!upgrading && <View style={styles.password}>
            <TextInput style={[styles.input, { flex: 1, borderWidth: 0 }]} secureTextEntry={!visible}
              autoCapitalize="none" autoCorrect={false} autoComplete={creating || finish ? 'new-password' : 'current-password'}
              value={password} onChangeText={setPassword} editable={!busy} accessibilityLabel={t('auth.password')}
              placeholder={t(creating || finish ? 'auth.newPassword' : 'auth.password')} placeholderTextColor="#60716A"
              onSubmitEditing={() => run(submit)} />
            <Pressable accessibilityRole="button" accessibilityLabel={t(visible ? 'auth.hide' : 'auth.show')}
              onPress={() => reveal(!visible)} style={{ padding: 12 }}>
              <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} color="#47685D" size={20} />
            </Pressable>
          </View>}
          {!!(message || notice || !supabase) && <Text accessibilityLiveRegion="polite"
            style={[styles.copy, { color: message === 'auth.confirm' ? '#12634B' : '#A13724' }]}>
            {t(message || notice || 'auth.config')}
          </Text>}
          <Pressable accessibilityRole="button" disabled={busy || !supabase} onPress={() => run(submit)}
            style={({ pressed }) => [styles.primary, (pressed || busy) && styles.pressed]}>
            <Text style={styles.primaryText}>{busy ? '…' : t(action)}</Text>
            <Ionicons name="arrow-forward" size={18} color="white" />
          </Pressable>
          {upgrading && verifying && <Pressable accessibilityRole="button" disabled={busy} style={styles.switch}
            onPress={() => run(async () => {
              const result = await supabase!.auth.refreshSession();
              if (result.error || result.data.session?.user.is_anonymous) setMessage('auth.confirm');
            })}>
            <Text style={styles.link}>{t('launch.continue')}</Text>
          </Pressable>}
          {!finish && <Pressable accessibilityRole="button" disabled={busy} style={styles.switch}
            onPress={() => { setCreating(!creating); setPassword(''); setMessage(''); reveal(false); }}>
            <Text style={styles.link}>{t(creating ? 'auth.existing' : 'auth.create')}</Text>
          </Pressable>}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#002338' },
  trail: { position: 'absolute', width: '100%', height: '100%' },
  page: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, paddingTop: 52, paddingBottom: 72, gap: 20 },
  brand: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  name: { fontSize: 36, color: '#FFFAE9', fontWeight: '900', letterSpacing: -1 },
  quest: { fontSize: 16, color: '#FFDC76', fontWeight: '900', textAlign: 'center', letterSpacing: 5 },
  panel: { width: '100%', maxWidth: 400, padding: 18, gap: 12, borderRadius: 24, backgroundColor: '#FFFDF7', borderBottomWidth: 5, borderColor: '#DAD9C8' },
  title: { fontSize: 23, fontWeight: '900', color: '#132D29', textAlign: 'center', marginBottom: 4 },
  socialRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  social: { flexGrow: 1, flexBasis: 114, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, backgroundColor: 'white', borderWidth: 1, borderBottomWidth: 3, borderColor: '#DCE2DE', borderRadius: 14, minHeight: 48 },
  socialLabel: { color: '#142D28', fontSize: 14, fontWeight: '700' },
  pressed: { opacity: 0.75 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  line: { height: 1, backgroundColor: '#DBE3DD', flex: 1 },
  copy: { fontSize: 13, lineHeight: 18, color: '#50685F', textAlign: 'center', flexShrink: 1 },
  input: { borderRadius: 13, paddingHorizontal: 14, minHeight: 50, borderWidth: 1, borderColor: '#CEDAD4', backgroundColor: 'white', color: '#162D27', fontSize: 16, minWidth: 0 },
  password: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 13, borderColor: '#CEDAD4', backgroundColor: 'white' },
  primary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 52, gap: 8, borderRadius: 15, borderBottomWidth: 4, borderColor: '#07483B', backgroundColor: '#10775B' },
  primaryText: { color: 'white', fontWeight: '800', fontSize: 16, flexShrink: 1, textAlign: 'center' },
  switch: { minHeight: 44, justifyContent: 'center' },
  link: { fontSize: 14, fontWeight: '800', color: '#116B52', textAlign: 'center' },
});
