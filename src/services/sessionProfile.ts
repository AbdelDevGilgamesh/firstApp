import { supabase } from '@/src/lib/supabase';

let active: { user: string; profile: string } | null = null;

let pending: { user: string; request: Promise<string | null> } | null = null;

export function clearProfile() {
  active = null;
  pending = null;
}

export async function loadProfileId(): Promise<string | null> {
  if (!supabase) return null;
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session || session.user.is_anonymous) return null;
    if (active?.user === session.user.id) return active.profile;
    const user = session.user.id;
    if (pending?.user === user) return await pending.request;
    const client = supabase;
    const request = (async () => {
      const result = await client.rpc('firstapp_profile');
      if (result.error || typeof result.data !== 'string') return null;
      const latest = await client.auth.getSession();
      if (latest.data.session?.user.id !== user || latest.data.session.user.is_anonymous) return null;
      active = { user, profile: result.data };
      return active.profile;
    })();
    pending = { user, request };
    try {
      return await request;
    } finally {
      if (pending?.request === request) pending = null;
    }
  } catch {
    return null;
  }
}

export async function guestSessionLost() {
  const session = (await supabase?.auth.getSession())?.data.session;
  return !session || !!session.user.is_anonymous;
}
