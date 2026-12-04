const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };


let cache = null;
let loading = null;

/** Every site setting as a key/value map. */
export async function loadSiteConfig(force = false) {
  if (force) loading = null;
  if (!loading) {
    loading = db.entities.SiteConfig.filter({}, { limit: 100 })
      .then((page) => {
        cache = Object.fromEntries((page?.items || []).map((record) => [record.key, record.value]));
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
  const page = await db.entities.SiteConfig.filter({ key }, { limit: 1 });
  const record = page?.items?.[0];
  if (record) await db.entities.SiteConfig.update(record.id, { value });
  else await db.entities.SiteConfig.create({ key, value });
  cache = { ...(cache || {}), [key]: value };
  return value;
}