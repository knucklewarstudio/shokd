# Shokd audio assets

All recovered audio assets live directly in this directory and are referenced by the app through `import.meta.env.BASE_URL`, so the same paths work on GitHub Pages and Base44.

## Music

- `Shokd Lobby.wav` — main menu and lobby music
- `Shokd in game .wav` — active-match music

The tournament music slot currently falls back to the lobby track because no separate tournament master is present.

## Sound effects

- `Attack.wav`
- `Defeat.wav`
- `ETB.wav`
- `Error.wav`
- `Movement .wav`
- `Overloaded .wav`
- `Supercharge .wav`
- `Turn end.wav`
- `Turn start.wav`
- `UI click.wav`
- `Victory .wav`

Some original filenames contain a trailing space before `.wav`. Keep those filenames unchanged unless the code references are updated at the same time.
