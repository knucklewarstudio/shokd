# Shokd soundtrack assets

Place the two optimized MP3 files in this directory:

- `shokd-lobby.mp3` — main menu, match setup, and online lobby
- `shokd-in-game.mp3` — active matches

The application references these exact public URLs:

- `/audio/shokd-lobby.mp3`
- `/audio/shokd-in-game.mp3`

Keep the original WAV masters outside the web bundle. The app's music control remembers the player's on/off preference and switches tracks when entering or leaving a match.
