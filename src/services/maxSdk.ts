// Resolve lazily so older native clients and Expo Go can open Settings.
export function loadMaxSdk(): typeof import('react-native-applovin-max') {
  return require('react-native-applovin-max');
}
