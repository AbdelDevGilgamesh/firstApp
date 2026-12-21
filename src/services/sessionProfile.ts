import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/src/lib/supabase';

let pending: Promise<string | null> | null = null;
let active: { user: string; profile: string } | null = null;

async function resolveProfile() {
  if (!supabase || (typeof window === 'undefined' && typeof document === 'undefined' && typeof navigator === 'undefined')) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  let session = data.session;
  const bound = await AsyncStorage.getItem('firstapp.auth-owner.v1');
  if (!session) {
    // A lost session must not silently replace a previously bound wallet.
    if (bound) throw new Error('Existing session unavailable');
    const result = await supabase.auth.signInAnonymously();
    if (result.error) throw result.error;
    session = result.data.session;
  }
  if (!session || (bound && session.user.id !== bound)) throw new Error('Session mismatch');
  if (active?.user === session.user.id) return active.profile;
  const result = await supabase.rpc('firstapp_profile');
  if (result.error || typeof result.data !== 'string') throw new Error('Profile unavailable');
  await AsyncStorage.setItem('firstapp.auth-owner.v1', session.user.id);
  active = { user: session.user.id, profile: result.data };
  return active.profile;
}

export function loadProfileId(): Promise<string | null> {
  if (!pending) {
    pending = resolveProfile().catch(() => {
      console.warn('Cloud sync unavailable. Check the Supabase session and deployment.');
      return null;
    }).finally(() => { pending = null; });
  }
  return pending;
}

// A failed wallet read alone is not evidence that the guest session is gone.
export async function guestSessionLost(): Promise<boolean> {
  if (!supabase) return false;
  const owner = await AsyncStorage.getItem('firstapp.auth-owner.v1');
  if (!owner) return false;
  const { data, error } = await supabase.auth.getSession();
  return !error && !data.session;
}

// Only invoked after explicit confirmation. No wallet or profile is reassigned.
export async function startNewGuest() {
  if (!supabase || pending || !(await guestSessionLost())) return false;
  if (pending) return false;
  const client = supabase;
  const task = (async () => {
    const { data, error } = await client.auth.signInAnonymously();
    if (error || !data.session?.user.is_anonymous) return null;
    active = null;
    await AsyncStorage.setItem('firstapp.auth-owner.v1', data.session.user.id);
    return resolveProfile();
  })();
  pending = task.catch(() => null);
  try {
    return Boolean(await pending);
  } finally {
    pending = null;
  }
}
