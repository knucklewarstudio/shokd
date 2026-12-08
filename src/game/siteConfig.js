import { supabase } from '@/api/supabaseClient';
let cache = null;
let loading = null;

/** Every site setting as a key/value map. */
export async function loadSiteConfig(force = false) {
  if (force) loading = null;
  if (!loading) {
    loading = supabase.from('site_config').select('key,value').limit(100)
      .then(({ data, error }) => {
        if (error) throw error;
        cache = Object.fromEntries((data || []).map((record) => [record.key, record.value]));
        return cache;
      })
      .catch(() => {
        cache = cache || {};
        return cache;
      });
  }
  return loading;
}

export function getSetting(key) {
  return cache?.[key] ?? null;
}

export const isHolidayLive = () => getSetting('holiday_theme') === 'on';

/** Writes one setting, creating the record the first time. */
export async function saveSetting(key, value) {
  const { error } = await supabase.from('site_config').upsert({ key, value }, { onConflict: 'key' });
  if (error) throw error;
  cache = { ...(cache || {}), [key]: value };
  return value;
}