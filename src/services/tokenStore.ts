import AsyncStorage from '@react-native-async-storage/async-storage';
import { testStoreBalance } from './testStoreBalance';
import { isRunningInExpoGo } from 'expo';
import { Linking, NativeModules, Platform } from 'react-native';
import type { CustomerInfo, PurchasesPackage, PurchasesStoreProduct } from 'react-native-purchases';
import { supabase } from '@/src/lib/supabase';
import { isLinkedProfile, loadProfileId } from './sessionProfile';
import { loadPurchases } from './purchaseSdk';
import { activePlan, catalog, matchProduct, type Item } from './tokenCatalog';

const android = Platform.OS === 'android';
const expoGo = isRunningInExpoGo();
const environment = process.env.EXPO_PUBLIC_RC_ENVIRONMENT;
export const testStore = __DEV__ && environment === 'TEST_STORE';
const apiKey = (testStore ? process.env.EXPO_PUBLIC_RC_TEST_KEY
  : android ? process.env.EXPO_PUBLIC_RC_ANDROID_KEY
  : Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_RC_IOS_KEY : '')?.trim();
export const playProducts = android && !testStore;
const store = android ? 'PLAY_STORE' : 'APP_STORE';
const link = (url?: string) => url?.startsWith('https://') ? url : undefined;
export const terms = link(process.env.EXPO_PUBLIC_TERMS_URL);
export const privacy = link(process.env.EXPO_PUBLIC_PRIVACY_URL);
const configured = testStore ? apiKey?.startsWith('test_') :
  apiKey?.startsWith(android ? 'goog_' : 'appl_') && ['SANDBOX','PRODUCTION'].includes(environment ?? '');
// In Expo Go the SDK uses its JS Test Store adapter instead of RNPurchases.
export const hasStore = !!(supabase && configured && (android || Platform.OS === 'ios')
  && (expoGo ? testStore : NativeModules.RNPurchases));
export const sandbox = environment === 'SANDBOX';
export type LedgerState = { customer: string | null; latest: string | null };
export type Order = { customer: string; item: Item; receipt: string | null };
export type Shop = {
  pending?: Order;
  testBalance?: number;
  customer: string;
  products: PurchasesStoreProduct[];
  testPackages?: PurchasesPackage[];
  active: string | undefined;
  management: string | null;
};

async function preview(customer: string, info: CustomerInfo) {
  const key = 'rc.test.periods.' + customer;
  const saved = await AsyncStorage.getItem(key).catch(() => null);
  const result = testStoreBalance(info, saved);
  if (result.periods !== saved) await AsyncStorage.setItem(key, result.periods).catch(() => {});
  return result.balance;
}

const orderKey = (customer: string) => ['rc.pending', environment, store, customer].join('.');

async function savedOrder(customer: string): Promise<Order | undefined> {
  const raw = await AsyncStorage.getItem(orderKey(customer));
  if (!raw) return;
  let value;
  try { value = JSON.parse(raw); } catch { return; }
  const item = catalog.find(i => i.id === value?.product);
  if (item && typeof value.receipt === 'string' && value.receipt) return { customer, item, receipt: value.receipt };
}

export function forgetOrder(order: Order) {
  return exclusive(async () => {
    if (order.receipt && (await savedOrder(order.customer))?.receipt === order.receipt)
      await AsyncStorage.removeItem(orderKey(order.customer));
  });
}

export async function receiptStatus(order: Order): Promise<{ tx: string; refunded: boolean } | null> {
  if (!supabase || testStore || !order.receipt) return null;
  const { data, error } = await supabase.rpc('cq_store_receipt_status', {
    p_customer: order.customer, p_store: store, p_env: environment,
    p_product: order.item.id, p_receipt: order.receipt,
  });
  if (error || !data?.tx) return null;
  return data;
}

export async function storeLedger(): Promise<LedgerState> {
  const profile = await loadProfileId();
  if (!profile || !supabase) throw new Error('Wallet unavailable');
  const { data, error } = await supabase.rpc('cq_store_state', { p_profile: profile });
  if (error || !data) throw new Error('Store unavailable');
  return data;
}

// RevenueCat uses one native identity. Serialize account changes, restores and checkout.
let queue = Promise.resolve();
function exclusive<T>(fn: () => Promise<T>): Promise<T> {
  const job = queue.then(fn);
  queue = job.then(() => {}, () => {});
  return job;
}

async function connect(expected?: string) {
  const profile = await loadProfileId();
  if (!hasStore || !apiKey || !supabase || !profile || isLinkedProfile(profile)) throw new Error('Unavailable');
  if (!testStore) {
    const { data, error } = await supabase.functions.invoke('store-purchases?store=' + store, { method: 'GET' });
    if (error || !data?.ready || data.environment !== environment) throw new Error('Store is offline');
  }
  const { customer } = await storeLedger();
  if (!customer || (expected && customer !== expected)) throw new Error('Account changed');
  const sdk = loadPurchases();
  const appUserID = testStore ? 'rc-test-' + customer : customer;
  if (!await sdk.isConfigured()) sdk.configure({ apiKey, appUserID });
  else {
    const current = await sdk.getAppUserID();
    // A JS reload can leave the native SDK configured with the previous store's key.
    if (current.startsWith('rc-test-') !== testStore) throw new Error('Restart after switching stores');
    if (current !== appUserID) await sdk.logIn(appUserID);
  }
  if (await sdk.getAppUserID() !== appUserID) throw new Error('Account unavailable');
  return { sdk, customer };
}

export function refreshPreview(customer: string) {
  return exclusive(async () => {
    if (!testStore) throw new Error('Preview unavailable');
    const { sdk } = await connect(customer);
    if (!expoGo) await sdk.invalidateCustomerInfoCache();
    const info = await sdk.getCustomerInfo();
    return { testBalance: await preview(customer, info), active: activePlan(info.activeSubscriptions) };
  });
}

export function openShop(restore = false) {
  return exclusive(async (): Promise<Shop> => {
    const { sdk, customer } = await connect();
    if (testStore) {
      const offering = (await sdk.getOfferings()).all.tokens;
      const testPackages = offering?.availablePackages.filter(pkg =>
        catalog.some(item => item.id === pkg.identifier && matchProduct(item, pkg.product, false)));
      if (!testPackages?.length) throw new Error('Missing Test Store packages in tokens');
      const info = await sdk.getCustomerInfo();
      return { customer, testBalance: await preview(customer, info), testPackages, products: testPackages.map(pkg => pkg.product),
        active: activePlan(info.activeSubscriptions), management: null };
    }
    const info = restore ? await sdk.restorePurchases() : await sdk.getCustomerInfo();
    const products = await Promise.all([false, true].map(async monthly => {
      const items = catalog.filter(item => item.monthly === monthly);
      const category = monthly ? sdk.PRODUCT_CATEGORY.SUBSCRIPTION : sdk.PRODUCT_CATEGORY.NON_SUBSCRIPTION;
      const found = await sdk.getProducts(items.map(i => i.id), category).catch(() => []);
      return found.filter(product => items.some(item => matchProduct(item, product, android)));
    }));
    return { customer, pending: await savedOrder(customer), products: products.flat(), active: activePlan(info.activeSubscriptions), management: info.managementURL };
  });
}

export function checkout(shop: Shop, item: Item, visible: () => boolean) {
  return exclusive(async () => {
    const product = shop.products.find(p => matchProduct(item, p, playProducts));
    if (!product || (!testStore && (!terms || !privacy))) throw new Error('Unavailable');
    const { sdk, customer } = await connect(shop.customer);
    if (item.monthly && activePlan((await sdk.getCustomerInfo()).activeSubscriptions)) return 'active';
    const ledger = await storeLedger();
    if (customer !== ledger.customer) throw new Error('Account changed');
    if (!testStore) {
      const existing = await savedOrder(customer);
      if (existing) return existing;
    }
    if (!visible()) throw new Error('Checkout closed');
    try {
      if (testStore) {
        const pkg = shop.testPackages?.find(p => p.identifier === item.id && p.product === product);
        if (!pkg) throw new Error('Test package unavailable');
        const result = await sdk.purchasePackage(pkg);
        if (result.productIdentifier !== item.id) throw new Error('Unexpected test product');
        const info = result.customerInfo;
        const balance = await preview(customer, info);
        return { testBalance: balance, active: activePlan(info.activeSubscriptions) };
      }
      const result = await sdk.purchaseStoreProduct(product);
      const receipt = result.transaction?.transactionIdentifier || null;
      if (receipt) {
        // The server credits purchases independently, even if the app closes now.
        await AsyncStorage.setItem(orderKey(customer), JSON.stringify({ product: item.id, receipt })).catch(() => {});
      }
      return { customer, item, receipt };
    } catch (e) {
      const error = e as { code?: string; userCancelled?: boolean };
      if (error.userCancelled || error.code === sdk.PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return 'cancelled';
      if (error.code === sdk.PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) return testStore ? 'testPending' : { customer, item, receipt: null };
      throw e;
    }
  });
}

export function manage(shop?: Shop) {
  const fallback = android ? 'https://play.google.com/store/account/subscriptions'
    : 'https://apps.apple.com/account/subscriptions';
  return Linking.openURL(link(shop?.management ?? '') ?? fallback);
}
