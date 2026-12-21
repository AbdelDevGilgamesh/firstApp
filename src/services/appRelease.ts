export type Release = { version: string; storeUrl: string | null };

const versionPattern = /^[0-9]{1,6}\.[0-9]{1,6}\.[0-9]{1,6}$/;

export function isNewerRelease(candidate: string, installed: string) {
  if (!versionPattern.test(candidate) || !versionPattern.test(installed)) return false;
  const current = installed.split('.').map(Number);
  for (const [i, part] of candidate.split('.').entries()) {
    if (Number(part) !== current[i]) return Number(part) > current[i];
  }
  return false;
}

export async function checkRelease(platform: 'ios' | 'android', installed: string, signal: AbortSignal): Promise<Release | null> {
  const host = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!host || !key) return null;

  // Public release metadata is independent of guest sign-in and wallet recovery.
  try {
    const response = await fetch(
      host.replace(/\/$/, '') + '/rest/v1/app_releases?select=version,store_url&platform=eq.' + platform,
      { headers: { apikey: key }, signal },
    );
    if (!response.ok) return null;
    const rows = await response.json();
    const row = Array.isArray(rows) ? rows[0] : null;
    if (typeof row?.version !== 'string' || !isNewerRelease(row.version, installed)) return null;
    const prefix = platform === 'ios' ? 'https://apps.apple.com/' : 'https://play.google.com/store/apps/details?id=';
    const storeUrl = typeof row.store_url === 'string' && row.store_url.startsWith(prefix) ? row.store_url : null;
    return { version: row.version, storeUrl };
  } catch {
    return null;
  }
}
