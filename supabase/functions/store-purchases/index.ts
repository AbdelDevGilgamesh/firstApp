import { appFor, verifyWebhook, purchaseEvent } from './verify.ts';

Deno.serve(async request => {
  const config = {
    signingKey: Deno.env.get('RC_WEBHOOK_SIGNING_KEY') ?? '',
    authorization: Deno.env.get('RC_WEBHOOK_AUTHORIZATION') ?? '',
    environment: Deno.env.get('RC_STORE_ENVIRONMENT') ?? '',
    android: Deno.env.get('RC_ANDROID_APP_ID') ?? '',
    ios: Deno.env.get('RC_IOS_APP_ID') ?? '',
  };
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const url = Deno.env.get('SUPABASE_URL');
  if (!service || !url) return new Response(null, { status: 503 });
  // Sandbox orders must never mint tokens in the live wallet.
  if (url.includes('thnldutpuaeaszxcejlw.') && config.environment === 'SANDBOX')
    return new Response(null, { status: 503 });
  if (request.method === 'GET') {
    const store = new URL(request.url).searchParams.get('store') ?? '';
    return Response.json({ ready: !!appFor(store, config), environment: config.environment },
      { headers: { 'Cache-Control': 'no-store' } });
  }
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  const raw = new Uint8Array(await request.arrayBuffer());
  if (!verifyWebhook(raw, request.headers, config)) return new Response(null, { status: 401 });
  let args;
  try {
    args = purchaseEvent(JSON.parse(new TextDecoder().decode(raw)).event, config);
  } catch { return new Response(null, { status: 400 }); }
  if (!args) return new Response('Ignored');
  try {
    const result = await fetch(url + '/rest/v1/rpc/cq_store_apply', {
      method: 'POST', body: JSON.stringify(args),
      headers: { apikey: service, Authorization: 'Bearer ' + service, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    if (result.ok) return new Response('OK');
  } catch { /* Return a retryable error. Never log payment details. */ }
  return new Response(null, { status: 503 });
});
