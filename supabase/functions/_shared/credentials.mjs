// Edge runtime only. Do not log values or forward a caller's Authorization header.
export function serviceKey(read) {
  const custom = read('ASHTRA_SUPABASE_SECRET_KEY')?.trim();
  if (custom) return custom;
  const keys = read('SUPABASE_SECRET_KEYS');
  if (keys) {
    try {
      const primary = JSON.parse(keys)?.default;
      if (typeof primary === 'string' && primary.startsWith('sb_secret_')) return primary;
    } catch { /* Older projects can still supply the legacy key. */ }
  }
  return read('SUPABASE_SERVICE_ROLE_KEY')?.trim() || '';
}

export function databaseHeaders(key) {
  if (!key) throw new Error('Missing database credential');
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  if (key.startsWith('eyJ')) headers.Authorization = 'Bearer ' + key;
  return headers;
}
