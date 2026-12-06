import db from '@/api/base44Client';
import { allMaps, mapById, mapFromRecord, setCustomMaps } from './mapStore';

let loading = null;

/** Loads every active custom map so the engine and the launch menu can see it. */
export async function ensureMaps() {
  if (!loading) {
    loading = db.entities.GameMap.filter({}, { sort: '-created_date', limit: 100 })
      .then((page) => {
        const list = (page?.items || [])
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