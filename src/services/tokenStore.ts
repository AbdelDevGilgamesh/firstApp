import AsyncStorage from '@react-native-async-storage/async-storage';
import { isRunningInExpoGo } from 'expo';
import { Linking, NativeModules, Platform } from 'react-native';
import type { PurchasesStoreProduct } from 'react-native-purchases';
import { supabase } from '@/src/lib/supabase';
import { isLinkedProfile, loadProfileId } from './sessionProfile';
import { loadPurchases } from './purchaseSdk';
import { activePlan, catalog, matchProduct, type Item } from './tokenCatalog';

const android = Platform.OS === 'android';
const environment = 'PRODUCTION';
const requestedEnvironment = process.env.EXPO_PUBLIC_RC_ENVIRONMENT?.trim();
// RevenueCat public SDK key for com.calorisquest.app. A blank override disables billing.
const playKey = process.env.EXPO_PUBLIC_RC_ANDROID_KEY ?? 'goog_xMZqNTeINgCXoRqivXAkKWjjhvV';
const apiKey = (android ? playKey
  : Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_RC_IOS_KEY : '')?.trim();
export const playProducts = android;
const store = android ? 'PLAY_STORE' : 'APP_STORE';
function link(value?: string) {
  try {
    const url = new URL(value ?? '');
    if (url.protocol === 'https:' && !url.username && !url.password && url.hostname)
      return url.href;
  } catch { /* Invalid or missing URL. */ }
}
export const terms = link(process.env.EXPO_PUBLIC_TERMS_URL);
export const privacy = link(process.env.EXPO_PUBLIC_PRIVACY_URL);
export const needsNativeStore = isRunningInExpoGo() || !(android || Platform.OS === 'ios') || !NativeModules.RNPurchases;
export const hasStore = !!(supabase && !needsNativeStore && apiKey?.startsWith(android ? 'goog_' : 'appl_')
  && (!requestedEnvironment || requestedEnvironment === environment));
export type LedgerState = { customer: string | null; latest: string | null };
export type Order = { customer: string; item: Item; receipt: string | null };
export type Shop = {
  pending?: Order;
  customer: string;
  products: PurchasesStoreProduct[];
  active: string | undefined;
  management: string | null;
};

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
  if (!supabase || !order.receipt) return null;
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
  const { data, error } = await supabase.functions.invoke('store-purchases?store=' + store, { method: 'GET' });
  if (error || !data?.ready || data.environment !== environment) throw new Error('Live billing is offline');
  const { customer } = await storeLedger();
  if (!customer || (expected && customer !== expected)) throw new Error('Account changed');
  const sdk = loadPurchases();
  const appUserID = customer;
  if (!await sdk.isConfigured()) sdk.configure({ apiKey, appUserID });
  else {
    const current = await sdk.getAppUserID();
    // A JS reload can leave the native SDK configured with the previous store's key.
    if (current.startsWith('rc-test-')) throw new Error('Restart after switching stores');
    if (current !== appUserID) await sdk.logIn(appUserID);
  }
  if (await sdk.getAppUserID() !== appUserID) throw new Error('Account unavailable');
  return { sdk, customer };
}

export function openShop(restore = false) {
  return exclusive(async (): Promise<Shop> => {
    const { sdk, customer } = await connect();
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
    if (!product || !terms || !privacy) throw new Error('Unavailable');
    const { sdk, customer } = await connect(shop.customer);
    if (item.monthly && activePlan((await sdk.getCustomerInfo()).activeSubscriptions)) return 'active';
    const ledger = await storeLedger();
    if (customer !== ledger.customer) throw new Error('Account changed');
    const existing = await savedOrder(customer);
    if (existing) return existing;
    if (!visible()) throw new Error('Checkout closed');
    try {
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
      if (error.code === sdk.PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) return { customer, item, receipt: null };
      throw e;
    }
  });
}

export function manage(shop?: Shop) {
  const fallback = android ? 'https://play.google.com/store/account/subscriptions'
    : 'https://apps.apple.com/account/subscriptions';
  return Linking.openURL(link(shop?.management ?? '') ?? fallback);
}
