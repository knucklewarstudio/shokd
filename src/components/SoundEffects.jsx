import { useEffect } from 'react';
import { playSfx, preloadSfx } from '@/game/sfx';

const TARGETS = 'button, a, [role="button"], [data-sfx]';

/** One click sound for every button, link and toggle in the app. */
export default function SoundEffects() {
  useEffect(() => {
    preloadSfx();

    function handle(event) {
      const target = event.target instanceof Element ? event.target.closest(TARGETS) : null;
      if (!target) return;
      // Grid nodes carry their own game sounds, and disabled controls stay quiet.
      if (target.closest('[data-node]')) return;
      if (target.disabled || target.getAttribute('aria-disabled') === 'true') return;
      playSfx('click');
    }

    document.addEventListener('pointerdown', handle, true);
    return () => document.removeEventListener('pointerdown', handle, true);
  }, []);

  return null;
}