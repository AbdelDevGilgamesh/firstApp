import type { PurchasesStoreProduct } from 'react-native-purchases';

export const catalog = [
  { id: 'cq_pack_300', amount: 300, monthly: false, usd: '19.99' },
  { id: 'cq_pack_600', amount: 600, monthly: false, usd: '34.99' },
  { id: 'cq_monthly_300', amount: 300, monthly: true, usd: '15.00' },
  { id: 'cq_monthly_600', amount: 600, monthly: true, usd: '25.00' },
] as const;
export type Item = typeof catalog[number];

export function matchProduct(item: Item, product: PurchasesStoreProduct, android: boolean) {
  const id = item.id + (android && item.monthly ? ':monthly' : '');
  return product.identifier === id && !!product.priceString && product.price > 0 &&
    (item.monthly ? product.productCategory === 'SUBSCRIPTION' && product.subscriptionPeriod === 'P1M'
      : product.productCategory === 'NON_SUBSCRIPTION');
}

export function activePlan(ids: string[]) {
  return catalog.find(item => item.monthly && ids.some(id => id.split(':')[0] === item.id))?.id;
}
