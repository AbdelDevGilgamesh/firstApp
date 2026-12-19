import { supabase } from '@/src/lib/supabase';
import { loadProfileId } from './sessionProfile';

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
    tester: session.data.session?.user.app_metadata?.firstapp_tester === true,
  };
}

export async function changeWallet(action: string, key: string) {
  if (!supabase || !(await loadProfileId())) return null;
  // Reuse the key if the server committed but its first response was lost.
  for (let attempt = 0; attempt < 2; attempt++) {
    const { data, error, status } = await supabase.rpc('firstapp_token', {
      p_action: action, p_key: key,
    });
    if (!error && Number.isInteger(data?.balance) && data?.transaction?.id) return data;
    if (status > 0 && status < 500) break;
  }
  return null;
}
