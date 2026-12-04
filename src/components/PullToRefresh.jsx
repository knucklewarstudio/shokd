import { useRef, useState } from 'react';
import { ArrowDown, Loader2 } from 'lucide-react';

const TRIGGER = 64;
const MIN_SPIN = 350;

/** Pull down from the top of a screen to re-run its reload function. */
export default function PullToRefresh({ onRefresh, children, className }) {
  const startY = useRef(null);
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  function handleTouchStart(event) {
    if (refreshing || window.scrollY > 0) return;
    startY.current = event.touches[0].clientY;
  }

  function handleTouchMove(event) {
    if (startY.current == null) return;
    const delta = event.touches[0].clientY - startY.current;
    if (delta <= 0) {
      setPull(0);
      return;
    }
    setPull(Math.min(TRIGGER + 24, delta * 0.5));
  }

  async function handleTouchEnd() {
    if (startY.current == null) return;
    startY.current = null;
    const shouldRefresh = pull >= TRIGGER;
    setPull(0);
    if (!shouldRefresh) return;

    setRefreshing(true);
    const started = Date.now();
    try {
      await onRefresh?.();
    } catch {
      // The screen keeps whatever it already shows.
    } finally {
      const elapsed = Date.now() - started;
      if (elapsed < MIN_SPIN) {
        await new Promise((resolve) => window.setTimeout(resolve, MIN_SPIN - elapsed));
      }
      setRefreshing(false);
    }
  }

  const height = refreshing ? Math.round(TRIGGER * 0.6) : pull;

  return (
    <div
      className={className}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
    >
      <div className="flex items-center justify-center overflow-hidden" style={{ height }}>
        {(height > 0 || refreshing) && (
          <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
            {refreshing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ArrowDown className="h-3.5 w-3.5" />
            )}
            {refreshing ? 'Refreshing' : pull >= TRIGGER ? 'Release to refresh' : 'Pull to refresh'}
          </span>
        )}
      </div>
      {children}
    </div>
  );
}