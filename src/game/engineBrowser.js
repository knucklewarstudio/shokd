import { setEngineSfxPlayer } from './engine.js';
import { playSfx } from './sfx.js';

// Keep the game rules module browser-independent so the same rules execute in
// Supabase Edge Functions. The browser opts into sound effects at app startup.
setEngineSfxPlayer(playSfx);
