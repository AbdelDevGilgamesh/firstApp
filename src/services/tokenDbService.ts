import { supabase } from '@/src/lib/supabase';
import { isLinkedProfile, loadProfileId } from './sessionProfile';

export async function readWallet() {
  if (!supabase) return null;
  const profile = await loadProfileId();
  if (!profile) return null;
  const [wallet, history, session] = await Promise.all([
    supabase.from('token_wallets').select('balance').eq('user_id', profile).single(),
    supabase.from('token_transactions').select('id,type,amount,reason,created_at')
      .eq('user_id', profile).order('created_at', { ascending: false }),
    supabase.auth.getSession(),
  ]);
  if (wallet.error || history.error || !wallet.data || !history.data) return null;
  return {
    balance: wallet.data.balance as number,
    transactions: history.data,
    tester: !isLinkedProfile(profile) && session.data.session?.user.app_metadata?.firstapp_tester === true,
  };
}

export async function changeWallet(action: string, key: string) {
  const profile = await loadProfileId();
  if (!supabase || !profile) return null;
  const linked = isLinkedProfile(profile);
  // Reuse the key if the server committed but its first response was lost.
  for (let attempt = 0; attempt < 2; attempt++) {
    const { data, error, status } = await supabase.rpc(linked ? 'cq_linked_token' : 'firstapp_token', {
      ...(linked ? { p_profile: profile } : {}),
      p_action: action, p_key: key,
    });
    if (!error && Number.isInteger(data?.balance) && data?.transaction?.id) return data;
    if (status > 0 && status < 500) break;
  }
  return null;
}

export async function claimStreakReward(days: number) {
  const profile = await loadProfileId();
  if (!supabase || !profile) return null;
  const { data, error } = await supabase.rpc('cq_claim_badge', { p_profile: profile, p_days: days });
  if (error || !Number.isSafeInteger(data?.balance) || data?.transaction?.type !== 'badge_reward'
    || !data.transaction.id || typeof data.credited !== 'boolean') return null;
  return data;
}
