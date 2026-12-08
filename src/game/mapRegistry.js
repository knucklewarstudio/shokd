import { supabase } from '@/api/supabaseClient';
import { allMaps, mapById, mapFromRecord, setCustomMaps } from './mapStore';

let loading = null;

/** Loads every active custom map so the engine and the launch menu can see it. */
export async function ensureMaps() {
  if (!loading) {
    loading = supabase.from('game_maps').select('*').order('created_at', { ascending: false }).limit(100)
      .then(({ data, error }) => {
        if (error) throw error;
        const list = (data || [])
          .filter((record) => record.is_active !== false)
          .map(mapFromRecord)
          .filter(Boolean);
        setCustomMaps(list);
        return list;
      })
      .catch(() => {
        setCustomMaps([]);
        return [];
      });
  }
  return loading;
}

export function refreshMaps() {
  loading = null;
  return ensureMaps();
}

export { allMaps, mapById };