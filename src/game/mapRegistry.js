const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };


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