import type { CustomerInfo } from 'react-native-purchases';
import { catalog } from './tokenCatalog';

// This projection never enters TokenContext, the production ledger or any spending API.
// CustomerInfo contains pack history but only the latest period of each subscription.
export function testStoreBalance(info: CustomerInfo, cached: string | null) {
  const periods = new Map<string, number>();
  try {
    const saved: unknown = JSON.parse(cached ?? '[]');
    if (Array.isArray(saved)) {
      for (const key of saved) {
        if (typeof key !== 'string') continue;
        const [product, date] = key.split('/');
        const item = catalog.find(i => i.monthly && i.id === product);
        if (item && Number.isFinite(Date.parse(date))) periods.set(key, item.amount);
      }
    }
  } catch { /* Discard invalid preview data. */ }

  for (const sub of Object.values(info.subscriptionsByProductIdentifier ?? {})) {
    const item = catalog.find(i => i.monthly && i.id === sub.productIdentifier);
    if (!item || sub.store !== 'TEST_STORE' || !Number.isFinite(Date.parse(sub.purchaseDate))) continue;
    const key = item.id + '/' + new Date(sub.purchaseDate).toISOString();
    if (sub.refundedAt || sub.periodType === 'TRIAL' || sub.ownershipType === 'FAMILY_SHARED') periods.delete(key);
    else periods.set(key, item.amount);
  }
  const packs = new Map<string, number>();
  for (const tx of info.nonSubscriptionTransactions ?? []) {
    const item = catalog.find(i => !i.monthly && i.id === tx.productIdentifier);
    if (item && tx.transactionIdentifier) packs.set(tx.transactionIdentifier, item.amount);
  }
  const balance = [...packs.values(), ...periods.values()].reduce((sum, n) => sum + n, 0);
  return { balance, periods: JSON.stringify([...periods.keys()]) };
}
