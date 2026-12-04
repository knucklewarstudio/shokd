import { Link } from 'react-router-dom';
import { BookOpen, Home, LogOut, Play, RotateCcw } from 'lucide-react';
import AudioSettingsPanel from '@/components/settings/AudioSettingsPanel';

const ACTION =
  'flex items-center justify-center gap-2 rounded-full border border-border px-3 py-2.5 font-mono text-[9px] uppercase tracking-[0.15em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground';

/** In-match pause screen: resume, audio levels, and the match controls. */
export default function PauseMenu({ onResume, onOpenRules, onRestart, onSetup, restartLabel = 'Restart', online = false }) {
  return (
    <div className="fixed inset-0 z-[90] flex items-start justify-center overflow-y-auto bg-background/85 px-4 py-10 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-2xl">
        <p className="font-mono text-[9px] uppercase tracking-[0.3em] text-muted-foreground">
          {online ? 'Match menu' : 'Match paused'}
        </p>
        <h2 className="mt-1.5 font-display text-xl font-bold tracking-tight text-foreground">Pause</h2>

        <button
          type="button"
          onClick={onResume}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-primary px-4 py-3 font-heading text-[13px] font-medium text-primary-foreground transition-all hover:brightness-110"
        >
          <Play className="h-4 w-4" />
          Resume
        </button>

        <div className="mt-5 rounded-xl border border-border/70 bg-background/60 p-4">
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">Audio</p>
          <div className="mt-3">
            <AudioSettingsPanel />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={onOpenRules} className={ACTION}>
            <BookOpen className="h-3.5 w-3.5" />
            Rules
          </button>
          <button type="button" onClick={onRestart} className={ACTION}>
            {online ? <LogOut className="h-3.5 w-3.5" /> : <RotateCcw className="h-3.5 w-3.5" />}
            {restartLabel}
          </button>
          <button type="button" onClick={onSetup} className={ACTION}>
            Change mode
          </button>
          <Link to="/" className={ACTION}>
            <Home className="h-3.5 w-3.5" />
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}