import { createHmac, timingSafeEqual } from 'node:crypto';

export type Config = {
  signingKey: string;
  authorization: string;
  environment: string;
  android: string;
  ios: string;
};

function hasHeaderSecret(config: Config) {
  return /^Bearer [a-fA-F0-9]{64}$/.test(config.authorization);
}

export function appFor(store: string, config: Config) {
  if (!(config.signingKey || hasHeaderSecret(config)) || !['PRODUCTION', 'SANDBOX'].includes(config.environment)) return '';
  return store === 'PLAY_STORE' ? config.android : store === 'APP_STORE' ? config.ios : '';
}

export function verifyWebhook(raw: Uint8Array, headers: Headers, config: Config) {
  // Only server settings select the method. A missing or invalid signature cannot downgrade HMAC.
  if (config.signingKey) {
    return authentic(raw, headers.get('X-RevenueCat-Webhook-Signature') ?? '', config.signingKey);
  }
  if (!hasHeaderSecret(config)) return false;
  const encoder = new TextEncoder();
  const expected = encoder.encode(config.authorization);
  const supplied = encoder.encode(headers.get('Authorization') ?? '');
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}

export function authentic(raw: Uint8Array, signature: string, secret: string, now = Date.now()) {
  if (!secret || !signature) return false;
  const parts = signature.split(',').map(p => p.trim());
  const stamp = parts.find(p => /^t=\d{10}$/.test(p))?.slice(2);
  if (!stamp || Math.abs(now / 1000 - Number(stamp)) > 300) return false;
  const expected = createHmac('sha256', secret).update(stamp + '.').update(raw).digest('hex');
  const encode = new TextEncoder();
  return parts.some(p => /^v1=[0-9a-f]{64}$/i.test(p)
    && timingSafeEqual(encode.encode(expected), encode.encode(p.slice(3).toLowerCase())));
}

export function purchaseEvent(e: Record<string, unknown>, config: Config) {
  const app = appFor(String(e.store), config);
  if (!app || e.app_id !== app || e.environment !== config.environment || e.is_family_share !== false) return null;
  const product = String(e.product_id);
  const sub = /^cq_monthly_(300|600)$/.test(product.split(':')[0]);
  const suffix = sub && e.store === 'PLAY_STORE' ? ':monthly' : '';
  if (!['cq_pack_300', 'cq_pack_600', 'cq_monthly_300', 'cq_monthly_600'].some(p => product === p + suffix)) return null;

  let action: 'paid' | 'refund' | 'reverse';
  if (e.type === 'CANCELLATION') {
    // Disabling renewal leaves all previously paid tokens intact.
    if (sub && !(typeof e.price === 'number' && e.price < 0)) return null;
    action = 'refund';
  } else if (e.type === 'REFUND_REVERSED') {
    action = 'reverse';
  } else {
    if (sub ? !['INITIAL_PURCHASE', 'RENEWAL'].includes(String(e.type)) : e.type !== 'NON_RENEWING_PURCHASE') return null;
    if (e.period_type === 'TRIAL' || typeof e.price !== 'number' || !Number.isFinite(e.price) || e.price <= 0) return null;
    action = 'paid';
  }
  if (typeof e.app_user_id !== 'string' || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(e.app_user_id)
    || ![e.transaction_id, e.id].every(x => typeof x === 'string' && x.trim().length && x.length <= 255)
    || !Number.isSafeInteger(e.event_timestamp_ms)) throw new Error('Invalid store identity');
  return { p_customer: e.app_user_id, p_store: e.store, p_env: e.environment, p_product: product.split(':')[0],
    p_receipt: e.transaction_id, p_event: e.id, p_action: action, p_stamp: e.event_timestamp_ms };
}
