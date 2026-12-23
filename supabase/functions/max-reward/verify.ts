import { timingSafeEqual } from 'node:crypto';

const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
const names = ['AD_UNIT_ID', 'AMOUNT', 'CURRENCY', 'CUSTOM_DATA', 'EVENT_ID', 'EVENT_TOKEN_ALL'];
const encoder = new TextEncoder();

export function configured(unit: unknown, units: string, key: string) {
  return !!key && typeof unit === 'string' && /^[\da-f]{16}$/i.test(unit)
    && units.split(',').map(s => s.trim()).includes(unit);
}

// MAX EVENT_TOKEN_ALL hashes URL-decoded macro values in alphabetical order, then the Event Key.
export async function verify(params: URLSearchParams, units: string, key: string) {
  if (Array.from(params).length !== names.length || names.some(n => params.getAll(n).length !== 1)) return null;
  const [unit, amount, currency, ticket, event, token] = names.map(n => params.get(n)!);
  if (!configured(unit, units, key) || amount !== '5' || currency !== 'tokens'
    || !uuid.test(ticket) || !uuid.test(event) || !/^[\da-f]{64}$/i.test(token)) return null;
  const hash = await crypto.subtle.digest('SHA-256', encoder.encode(unit + amount + currency + ticket + event + key));
  const expected = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
  if (!timingSafeEqual(encoder.encode(expected), encoder.encode(token.toLowerCase()))) return null;
  return { p_ticket: ticket, p_event: event };
}
