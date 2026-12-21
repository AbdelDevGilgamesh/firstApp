import { supabase } from '@/src/lib/supabase';
import { storageFor } from './accountStorage';
import { loadProfileId } from './sessionProfile';

export function normalizeName(input: unknown) {
  if (typeof input !== 'string') return '';
  const name = input.trim().replace(/ +/g, ' ');
  return /^[\p{L}\p{N}][\p{L}\p{M}\p{N} _.-]{1,23}$/u.test(name) ? name : '';
}

export async function startPlayer(name: string) {
  if (!supabase || !normalizeName(name)) throw new Error('auth.nameError');
  const current = await supabase.auth.getSession();
  if (current.error || current.data.session) throw new Error('auth.failed');
  // Only create a session after an explicit tap. Never look up an identity by name.
  const { data, error } = await supabase.auth.signInAnonymously({
    options: { data: { caloris_name: normalizeName(name) } },
  });
  if (error || !data.session) {
    throw new Error(error?.code === 'anonymous_provider_disabled' ? 'auth.unavailable' : 'auth.failed');
  }
}

export async function savePlayerName(userId: string, input: string) {
  const name = normalizeName(input);
  if (!name || !supabase) throw new Error('auth.nameError');
  const profile = await loadProfileId();
  if (!profile) throw new Error('auth.failed');
  const { data, error } = await supabase.from('profiles').update({ display_name: name })
    .eq('id', profile).eq('auth_owner', userId).select('id').single();
  if (error || !data) throw new Error('auth.failed');
  await storageFor(userId).setItem('playerName', name);
  return name;
}
