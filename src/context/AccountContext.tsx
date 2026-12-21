import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, Text, View } from 'react-native';

import { AccountScreen } from '@/src/components/AccountScreen';
import { supabase } from '@/src/lib/supabase';
import { handleCallback, upgradeKey } from '@/src/services/accountAuth';
import { prepareAccount } from '@/src/services/accountProfile';
import { selectAccount } from '@/src/services/accountStorage';
import { clearProfile } from '@/src/services/sessionProfile';
import { useLanguage } from './LanguageContext';

type Account = { email: string; onboarding: boolean; complete: () => void; signOut: () => Promise<void> };
const AccountContext = createContext<Account | null>(null);

export function useAccount() {
  const account = useContext(AccountContext);
  if (!account) throw new Error('Account required');
  return account;
}

export function AccountGate({ children }: PropsWithChildren) {
  const { t } = useLanguage();
  const [session, setSession] = useState<Session | null>();
  const [status, setStatus] = useState<'loading' | 'setup' | 'ready' | 'password' | 'error'>('loading');
  const [attempt, retry] = useState(0);
  const [notice, setNotice] = useState('');
  const user = session?.user;
  const id = user && !user.is_anonymous ? user.id : null;

  useEffect(() => {
    if (!supabase) { setSession(null); return; }
    const client = supabase;
    let alive = true;
    let current: string | null = null;
    function receive(next: Session | null) {
      if (!alive) return;
      const nextId = next && !next.user.is_anonymous ? next.user.id : null;
      if (nextId !== current) {
        clearProfile();
        selectAccount(null);
        setStatus('loading');
        setNotice('');
        current = nextId;
      }
      setSession(next);
    }
    const { data } = client.auth.onAuthStateChange((_event, next) => receive(next));
    const callback = (url: string | null) => handleCallback(url).catch(() => {
      if (alive) setNotice('auth.failed');
    });
    const listener = Linking.addEventListener('url', event => void callback(event.url));
    void (async () => {
      try {
        await callback(Platform.OS === 'web' ? window.location.href : await Linking.getInitialURL());
        receive((await client.auth.getSession()).data.session);
      } catch { if (alive) setSession(previous => previous ?? null); }
    })();
    return () => { alive = false; data.subscription.unsubscribe(); listener.remove(); };
  }, []);

  useEffect(() => {
    if (!id) return;
    let live = true;
    setStatus('loading');
    void (async () => {
      if (await AsyncStorage.getItem(upgradeKey) === id) {
        if (live) setStatus('password');
        return;
      }
      const complete = await prepareAccount(id);
      if (!live) return;
      selectAccount(id);
      setStatus(complete ? 'ready' : 'setup');
    })().catch(() => { if (live) setStatus('error'); });
    return () => { live = false; };
  }, [id, attempt]);

  async function signOut() {
    try {
      const result = await supabase?.auth.signOut({ scope: 'local' });
      if (result?.error) throw result.error;
    } catch { setStatus('error'); }
  }

  if (session !== undefined && !id) return <AccountScreen guest={user?.id} notice={notice} />;
  if (status === 'password' && id) return <AccountScreen key={id} finish={async () => {
    await AsyncStorage.removeItem(upgradeKey);
    retry(x => x + 1);
  }} />;
  if (!id || status === 'loading' || status === 'error') return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18, backgroundColor: '#002338' }}>
      {status === 'error' ? <>
        <Text style={{ color: 'white' }}>{t('auth.profileError')}</Text>
        <Pressable onPress={() => retry(x => x + 1)}><Text style={{ color: '#FFE48B', padding: 12 }}>{t('scanProduct.tryAgain')}</Text></Pressable>
        <Pressable onPress={signOut}><Text style={{ color: 'white', padding: 12 }}>{t('auth.signOut')}</Text></Pressable>
      </> : <ActivityIndicator color="#FFE48B" />}
    </View>
  );
  return (
    <AccountContext.Provider key={id} value={{
      email: user?.email ?? '', onboarding: status === 'setup', complete: () => setStatus('ready'), signOut,
    }}>
      {children}
    </AccountContext.Provider>
  );
}
