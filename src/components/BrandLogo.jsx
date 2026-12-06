const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

const LOGO_URL =
  'https://db.app/api/apps/6b04f369028ba01e337d2ab5/files/mp/public/6b04f369028ba01e337d2ab5/c9bbea02a121f3993c75f7c2e98c4675_shokd-logo.png';

// The artwork sits on a black field, so screening it blends the glow into any
// dark surface instead of showing a black box around the mark.
export default function BrandLogo({ className = '', alt = 'SHOKD' }) {
  return <img src={LOGO_URL} alt={alt} className={`select-none mix-blend-screen ${className}`} />;
}