import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { supabase } from '@/src/lib/supabase';

export const upgradeKey = 'caloris.pending-upgrade';
const callback = 'firstapp://auth-callback';

export function redirectUrl() {
  if (Platform.OS === 'web') return window.location.origin + '/';
  return Constants.executionEnvironment === 'storeClient' ? undefined : callback;
}

let lastCode = '';
let exchanging: Promise<void> | undefined;

export async function handleCallback(url: string | null) {
  if (!url || !supabase) return;
  const base = redirectUrl();
  if (!base || url.split(/[?#]/)[0].replace(/\/$/, '') !== base.replace(/\/$/, '')) return;
  const params = new URLSearchParams(url.split('?')[1]?.split('#')[0] ?? '');
  const code = params.get('code');
  if (params.has('error')) throw new Error('auth.failed');
  if (!code) return;
  if (code === lastCode) return exchanging;
  lastCode = code;
  if (Platform.OS === 'web') window.history.replaceState(null, '', '/');
  exchanging = supabase.auth.exchangeCodeForSession(code).then(({ error }) => {
    if (error) throw new Error('auth.failed');
  });
  return exchanging;
}

export async function socialSignIn(provider: 'google' | 'facebook') {
  if (!supabase) throw new Error('auth.config');
  const redirectTo = redirectUrl();
  const settings = await fetch(process.env.EXPO_PUBLIC_SUPABASE_URL + '/auth/v1/settings', {
    headers: { apikey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY! },
  });
  if (settings.ok && (await settings.json()).external?.[provider] === false) throw new Error('auth.provider');
  if (!redirectTo) throw new Error('auth.build');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider, options: { redirectTo, skipBrowserRedirect: true, scopes: 'email' },
  });
  if (error || !data.url) throw new Error('auth.failed');
  if (Platform.OS === 'web') {
    window.location.assign(data.url);
    return;
  }
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type === 'success') await handleCallback(result.url);
}

export async function upgradeGuest(userId: string, email: string) {
  if (!supabase) throw new Error('auth.config');
  await AsyncStorage.setItem(upgradeKey, userId);
  const { error } = await supabase.auth.updateUser({ email }, { emailRedirectTo: redirectUrl() });
  if (error) throw new Error('auth.failed');
}
