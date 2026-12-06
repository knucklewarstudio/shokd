import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { toggleMusic, useAudioSettings } from '@/game/audioSettings';

const AUDIO_BASE = `${import.meta.env.BASE_URL}audio/`;
const audioFile = (filename) => `${AUDIO_BASE}${encodeURIComponent(filename)}`;

const TRACKS = {
  lobby: audioFile('Shokd Lobby.wav'),
  game: audioFile('Shokd in game .wav'),
  // No separate tournament master has been uploaded yet; use the lobby track.
  tournament: audioFile('Shokd Lobby.wav'),
};

export default function AudioManager({ track = 'lobby' }) {
  const audioRef = useRef(null);
  const { musicVolume } = useAudioSettings();
  const [playing, setPlaying] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const src = TRACKS[track] || TRACKS.lobby;
  const level = musicVolume / 100;
  const levelRef = useRef(level);
  levelRef.current = level;

  // Track changes reload the source; a level change must never restart the clip.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    audio.pause();
    audio.currentTime = 0;
    audio.src = src;
    audio.volume = levelRef.current;
    audio.load();
    setPlaying(false);
    setUnavailable(false);

    if (levelRef.current > 0) {
      audio.play()
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false));
    }
  }, [src]);

  // Browsers may block autoplay until the visitor interacts; the first tap starts the track.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return undefined;

    function startOnGesture() {
      if (levelRef.current <= 0 || !audio.paused) return;
      audio.volume = levelRef.current;
      audio.play()
        .then(() => setPlaying(true))
        .catch(() => {});
    }

    const events = ['pointerdown', 'keydown', 'touchstart'];
    events.forEach((name) => document.addEventListener(name, startOnGesture));
    return () => events.forEach((name) => document.removeEventListener(name, startOnGesture));
  }, []);

  // The sliders in Settings and the pause menu drive the running track.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = level;
    if (level > 0) {
      if (audio.paused) {
        audio.play()
          .then(() => setPlaying(true))
          .catch(() => setPlaying(false));
      }
      return;
    }
    audio.pause();
    setPlaying(false);
  }, [level]);

  // Play inside the click so browsers accept it as a user gesture.
  function handleToggle() {
    const audio = audioRef.current;
    if (!audio) return;
    const next = toggleMusic();
    setUnavailable(false);
    if (next === 0) {
      audio.pause();
      setPlaying(false);
      return;
    }
    audio.volume = next / 100;
    audio.play()
      .then(() => setPlaying(true))
      .catch(() => {
        setPlaying(false);
        setUnavailable(true);
      });
  }

  return (
    <>
      <audio
        ref={audioRef}
        src={src}
        loop
        preload="auto"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={() => {
          setPlaying(false);
          setUnavailable(true);
        }}
      />
      <button
        type="button"
        onClick={handleToggle}
        aria-label={playing ? 'Turn music off' : 'Turn music on'}
        title={unavailable ? 'Audio could not load. Check your connection and try again.' : playing ? 'Turn music off' : 'Turn music on'}
        className="fixed right-4 bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+1rem)] z-[80] inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/90 px-3 py-2 text-xs font-medium text-foreground shadow-lg backdrop-blur transition-colors hover:border-primary/50 hover:bg-background md:bottom-4"
      >
        {playing ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
        <span>{unavailable ? 'Retry music' : playing ? 'Music on' : musicVolume > 0 ? 'Tap to play' : 'Music off'}</span>
      </button>
    </>
  );
}
