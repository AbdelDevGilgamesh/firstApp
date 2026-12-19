// Keep entries not present in a partial response or an unlinked legacy profile.
export function mergeEntryHistory<T extends { id: string; supabaseId?: string; createdAt: string }>(
  stored: T[], remote: T[],
): T[] {
  const ids = new Set(remote.map(entry => entry.id));
  return [...remote, ...stored.filter(entry => !ids.has(entry.supabaseId ?? entry.id))]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
