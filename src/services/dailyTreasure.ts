import { loadMaxSdk } from './maxSdk';
import Constants from 'expo-constants';
import { Platform, TurboModuleRegistry } from 'react-native';
import { supabase } from '@/src/lib/supabase';
import { loadProfileId } from './sessionProfile';
import { presentRewardedAd } from './rewardedAd';

const key = process.env.EXPO_PUBLIC_MAX_SDK_KEY?.trim();
const unit = (Platform.OS === 'android' ? process.env.EXPO_PUBLIC_MAX_ANDROID_REWARDED_ID
  : Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_MAX_IOS_REWARDED_ID : '')?.trim();
export const hasMax = !!(supabase && key && unit && Constants.appOwnership !== 'expo'
  && TurboModuleRegistry.get('AppLovinMAX'));

export type Treasure = {
  eligible: true;
  count: number;
  pending: boolean;
  ticket: string | null;
  latestTx: string | null;
  resetsIn: number;
};

async function state(profile: string, action: 'status' | 'start' | 'cancel', ticket: string | null = null) {
  if (!supabase) throw new Error('Wallet unavailable');
  const { data, error } = await supabase.rpc('cq_ad_state', {
    p_profile: profile, p_action: action, p_ticket: ticket,
  });
  if (error || !data) throw new Error('Reward unavailable');
  return data.eligible ? data as Treasure : null;
}

export async function treasureStatus() {
  const profile = await loadProfileId();
  if (!profile) throw new Error('Wallet unavailable');
  return state(profile, 'status');
}

let initialized: Promise<unknown> | undefined;
export async function watchTreasure(visible: () => boolean) {
  if (!hasMax || !supabase || !key || !unit) throw new Error('Ads unavailable');
  const profile = await loadProfileId();
  if (!profile) throw new Error('Wallet unavailable');
  const status = await state(profile, 'status');
  if (!status || status.pending || status.count >= 3) return 'blocked';
  const { data, error } = await supabase.functions.invoke('max-reward', { body: { unit } });
  if (error || !data?.ready || !visible()) throw new Error('Ads unavailable');
  // The native module is absent in Expo Go, web and older APKs. Never initialize on startup.
  const { AppLovinMAX, Privacy, RewardedAd } = loadMaxSdk();
  if (!initialized) {
    Privacy.setHasUserConsent(false);
    Privacy.setDoNotSell(true);
    initialized = AppLovinMAX.initialize(key).catch(error => { initialized = undefined; throw error; });
  }
  await initialized;
  if (!visible()) throw new Error('Screen closed');
  let ticket: string | null = null;
  let pending = false;
  try {
    const outcome = await presentRewardedAd(RewardedAd, unit, async () => {
      ticket = (await state(profile, 'start'))?.ticket ?? null;
      return ticket;
    }, visible);
    pending = outcome === 'pending';
    return outcome;
  } finally {
    if (ticket && !pending) await state(profile, 'cancel', ticket).catch(() => null);
  }
}
