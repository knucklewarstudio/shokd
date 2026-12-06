const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useEffect, useState } from 'react';

import { getSetting, loadSiteConfig } from '@/game/siteConfig';

const FLAKES = Array.from({ length: 26 }, (_, index) => ({
  left: `${(index * 37) % 100}%`,
  size: 3 + (index % 4),
  delay: `${(index % 13) * 0.9}s`,
  duration: `${9 + (index % 7)}s`,
  drift: `${index % 2 ? 4 : -4}vw`,
}));

/** Paints the site-wide holiday look whenever the admin switch is on. */
export default function HolidayTheme() {
  const [on, setOn] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadSiteConfig().then(() => {
      if (!cancelled) setOn(getSetting('holiday_theme') === 'on');
    });
    const unsubscribe = db.entities.SiteConfig.subscribe((event) => {
      const record = event.data;
      if (record?.key !== 'holiday_theme') return;
      setOn(record.value === 'on');
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('holiday', on);
    return () => document.documentElement.classList.remove('holiday');
  }, [on]);

  if (!on) return null;

  return (
    <div aria-hidden="true" className="holiday-snow pointer-events-none fixed inset-0 z-[70] overflow-hidden">
      {FLAKES.map((flake, index) => (
        <span
          key={index}
          style={{
            left: flake.left,
            width: `${flake.size}px`,
            height: `${flake.size}px`,
            animationDelay: flake.delay,
            animationDuration: flake.duration,
            '--drift': flake.drift,
          }}
        />
      ))}
    </div>
  );
}