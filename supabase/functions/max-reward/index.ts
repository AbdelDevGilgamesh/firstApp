import { configured, verify } from './verify.ts';

Deno.serve(async request => {
  const units = Deno.env.get('MAX_REWARDED_UNITS') ?? '';
  const key = Deno.env.get('MAX_EVENT_KEY') ?? '';
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const url = Deno.env.get('SUPABASE_URL');
  if (!service || !url) return new Response(null, { status: 503 });
  // Read-only availability check before requesting an ad. No JWT is sent by MAX.
  if (request.method === 'POST') {
    const unit = await request.json().then(body => body.unit).catch(() => null);
    return Response.json({ ready: configured(unit, units, key) });
  }
  if (request.method !== 'GET') return new Response(null, { status: 405 });
  const args = await verify(new URL(request.url).searchParams, units, key);
  if (!args) return new Response(null, { status: 403 });
  try {
    const result = await fetch(url + '/rest/v1/rpc/cq_ad_credit', {
      method: 'POST', body: JSON.stringify(args),
      headers: { apikey: service, Authorization: 'Bearer ' + service, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(3700),
    });
    // Acknowledge valid retries even if the ledger already contains this event.
    if (result.ok) return new Response('OK');
  } catch { /* A transient error should trigger MAX retry. */ }
  return new Response(null, { status: 503 });
});
