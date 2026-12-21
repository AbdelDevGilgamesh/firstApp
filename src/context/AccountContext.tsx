import { savePlayerName, startPlayer } from '@/src/services/player';
import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useLayoutEffect, useState, type PropsWithChildren, type ReactNode } from 'react';
import { AppState, Linking, Platform, Pressable, Text, View } from 'react-native';

import { AccountScreen } from '@/src/components/AccountScreen';
import { supabase } from '@/src/lib/supabase';
import { handleCallback } from '@/src/services/accountAuth';
import { prepareAccount } from '@/src/services/accountProfile';
import { selectAccount, storageFor } from '@/src/services/accountStorage';
import { readLinkedProfile } from '@/src/services/deviceLink';
import { clearProfile, setLinkedProfileForSession } from '@/src/services/sessionProfile';
import { useLanguage } from './LanguageContext';

type Account = { nameEditor: ReactNode; linked: boolean; reloadAccount: () => void; name: string; device: boolean; editName: () => void; onboarding: boolean; complete: () => void; signOut: () => Promise<void> };
const AccountContext = createContext<Account | null>(null);

export function useAccount() {
  const account = useContext(AccountContext);
  if (!account) throw new Error('Account required');
  return account;
}

export function AccountGate({ children, onLoadingChange }: PropsWithChildren<{ onLoadingChange: (loading: boolean) => void }>) {
  const { t } = useLanguage();
  const [session, setSession] = useState<Session | null>();
  const [status, setStatus] = useState<'loading' | 'setup' | 'ready' | 'error'>('loading');
  const [attempt, retry] = useState(0);
  const [notice, setNotice] = useState('');
  const user = session?.user;
  const id = user?.id;
  const [linked, setLinked] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [editing, setEditing] = useState(false);
  const device = !!user?.is_anonymous;

  useEffect(() => {
    if (!supabase) { setSession(null); return; }
    const client = supabase;
    let alive = true;
    let current: string | null = null;
    function receive(next: Session | null) {
      if (!alive) return;
      const nextId = next?.user.id ?? null;
      if (nextId !== current) {
        clearProfile();
        setName('');
        setLinked(null);
        setEditing(false);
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
      // Never silently switch an already linked device to its local player on a network error.
      const store = storageFor(id);
      const target = await readLinkedProfile().catch(async error => {
        if (attempt > 0 || await store.getItem('linkedDevice')) throw error;
        return null;
      });
      if (!live) return;
      if (target) await store.setItem('linkedDevice', '1');
      else await store.removeItem('linkedDevice');
      if (!live) return;
      setLinkedProfileForSession(id, target);
      const { name, complete } = await prepareAccount(id, target, user?.user_metadata?.caloris_name);
      if (!live) return;
      setLinked(target);
      selectAccount(target ? id + '/' + target : id);
      setName(name);
      setStatus(complete ? 'ready' : 'setup');
    })().catch(() => { if (live) setStatus('error'); });
    return () => { live = false; };
  }, [id, attempt, user?.user_metadata?.caloris_name]);

  function reloadAccount() {
    clearProfile();
    setStatus('loading');
    retry(x => x + 1);
  }

  useEffect(() => {
    if (!linked || !id) return;
    let live = true;
    const check = () => {
      void readLinkedProfile().then(next => {
        if (live && next !== linked) reloadAccount();
      }).catch(() => {});
    };
    const listener = AppState.addEventListener('change', state => { if (state === 'active') check(); });
    const timer = setInterval(check, 60000);
    return () => { live = false; listener.remove(); clearInterval(timer); };
  }, [linked, id]);

  async function signOut() {
    if (device) { setEditing(true); return; }
    try {
      const result = await supabase?.auth.signOut({ scope: 'local' });
      if (result?.error) throw result.error;
    } catch { setStatus('error'); }
  }

  // Keep the launch scene mounted until the next screen can actually render.
  const loading = session === undefined || (!!id && status === 'loading');
  useLayoutEffect(() => { onLoadingChange(loading); }, [loading, onLoadingChange]);

  if (loading) return null;
  if (!id) return <AccountScreen notice={notice} onStart={startPlayer} />;
  if (id && (status === 'ready' || status === 'setup') && !name) {
    return <AccountScreen key={id} initialName={name} onStart={async value => {
      setName(await savePlayerName(id, value));
    }} />;
  }
  if (status === 'error') return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18, backgroundColor: '#002338' }}>
        <Text style={{ color: 'white' }}>{t('auth.profileError')}</Text>
        <Pressable onPress={() => retry(x => x + 1)}><Text style={{ color: '#FFE48B', padding: 12 }}>{t('scanProduct.tryAgain')}</Text></Pressable>
        {!device && <Pressable onPress={signOut}><Text style={{ color: 'white', padding: 12 }}>{t('auth.signOut')}</Text></Pressable>}
    </View>
  );
  return (
    <AccountContext.Provider key={id} value={{
      nameEditor: editing && !linked && (
        <AccountScreen initialName={name} onCancel={() => setEditing(false)} onStart={async value => {
          setName(await savePlayerName(id, value));
          setEditing(false);
        }} />
      ),
      name, device, linked: !!linked, reloadAccount, editName: () => setEditing(true), onboarding: status === 'setup', complete: () => setStatus('ready'), signOut,
    }}>
      {children}
    </AccountContext.Provider>
  );
}
