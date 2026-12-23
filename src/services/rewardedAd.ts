import type { RewardedAd } from 'react-native-applovin-max';

type Ads = typeof RewardedAd;

// MAX exposes one set of rewarded listeners for the whole process.
let active = false;
export async function presentRewardedAd(ads: Ads, unit: string, reserve: () => Promise<string | null>,
  visible: () => boolean, timeout = 30000): Promise<'pending' | 'skipped' | 'blocked'> {
  if (active) throw new Error('Reward in progress');
  active = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    if (!await ads.isAdReady(unit)) {
      await new Promise<void>((resolve, reject) => {
        timer = setTimeout(() => reject(new Error('Ad load timeout')), timeout);
        ads.addAdLoadedEventListener(info => { if (info.adUnitId === unit) resolve(); });
        ads.addAdLoadFailedEventListener(info => { if (info.adUnitId === unit) reject(new Error('No ad')); });
        ads.loadAd(unit);
      });
      clearTimeout(timer);
    }
    if (!visible()) throw new Error('Screen closed');
    const ticket = await reserve();
    if (!ticket) return 'blocked';
    if (!await ads.isAdReady(unit) || !visible()) throw new Error('Ad unavailable');
    return await new Promise<'pending' | 'skipped'>((resolve, reject) => {
      let completed = false;
      timer = setTimeout(() => reject(new Error('Ad display timeout')), 5 * 60000);
      ads.addAdReceivedRewardEventListener(info => {
        if (info.adUnitId === unit) completed = true; // Only a hint to wait for server confirmation.
      });
      ads.addAdFailedToDisplayEventListener(info => {
        if (info.adUnitId === unit) reject(new Error('Ad failed to display'));
      });
      ads.addAdHiddenEventListener(info => {
        if (info.adUnitId === unit) resolve(completed ? 'pending' : 'skipped');
      });
      ads.showAd(unit, 'daily_treasure', ticket);
    });
  } finally {
    clearTimeout(timer);
    active = false;
    ads.removeAdLoadedEventListener();
    ads.removeAdLoadFailedEventListener();
    ads.removeAdReceivedRewardEventListener();
    ads.removeAdFailedToDisplayEventListener();
    ads.removeAdHiddenEventListener();
  }
}
