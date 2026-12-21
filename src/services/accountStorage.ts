import AsyncStorage from '@react-native-async-storage/async-storage';

let owner: string | null = null;

export function selectAccount(userId: string | null) {
  owner = userId;
}

export function storageFor(userId: string) {
  const scoped = (key: string) => `caloris:${userId}:${key}`;
  return {
    getItem: (key: string) => AsyncStorage.getItem(scoped(key)),
    setItem: (key: string, value: string) => AsyncStorage.setItem(scoped(key), value),
    removeItem: (key: string) => AsyncStorage.removeItem(scoped(key)),
  };
}

// Only a verified upgrade of the original guest can inherit its device cache.
export async function importOwnGuestData(userId: string) {
  if (await AsyncStorage.getItem('firstapp.auth-owner.v1') !== userId) return;
  const store = storageFor(userId);
  if (await store.getItem('imported')) return;
  const keys = (await AsyncStorage.getAllKeys()).filter(key =>
    key.startsWith('calorie-tracker.') || key.startsWith('loggingStreak.') || key === 'nutritionProfile');
  for (const [key, value] of await AsyncStorage.multiGet(keys)) {
    if (value != null && await store.getItem(key) === null) await store.setItem(key, value);
  }
  await store.setItem('imported', '1');
}

function current() {
  if (!owner) throw new Error('No signed-in account');
  return storageFor(owner);
}

export default {
  getItem: (key: string) => current().getItem(key),
  setItem: (key: string, value: string) => current().setItem(key, value),
  removeItem: (key: string) => current().removeItem(key),
};
