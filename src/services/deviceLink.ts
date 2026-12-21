import { supabase } from '@/src/lib/supabase';

export async function pairDevice(action: 'status' | 'generate' | 'join' | 'disconnect', player = '', code = '') {
  if (!supabase) throw new Error('Unavailable');
  const result = await supabase.rpc('cq_pair', { action, player: player.trim(), code: code.replace(/[\s-]/g, '').toUpperCase() });
  if (result.error || typeof result.data !== 'string') throw new Error('Unavailable');
  return result.data;
}

export async function readLinkedProfile() {
  if (!supabase) throw new Error('Unavailable');
  const result = await supabase.rpc('cq_linked_profile');
  if (result.error) throw new Error('Unavailable');
  return typeof result.data === 'string' ? result.data : null;
}
