import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

/** Counts the turn clock down and ends the turn when it runs out. */
export default function TurnTimer({ seconds, turnKey, active, onExpire }) {
  const [left, setLeft] = useState(seconds);
  const fired = useRef(false);

  useEffect(() => {
    fired.current = false;
    setLeft(seconds);
  }, [seconds, turnKey]);

  useEffect(() => {
    if (!seconds || !active) return undefined;
    const id = setInterval(() => setLeft((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(id);
  }, [seconds, active, turnKey]);

  useEffect(() => {
    if (!seconds || !active || left > 0 || fired.current) return;
    fired.current = true;
    onExpire?.();
  }, [left, seconds, active, onExpire]);

  if (!seconds) return null;

  const urgent = left <= 10;

  return (
    <span
      className={cn(
        'rounded-full border px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.18em] tabular-nums transition-colors',
        urgent ? 'border-destructive/50 text-destructive' : 'border-border text-muted-foreground'
      )}
      title="Turn clock"
    >
      {left}s
    </span>
  );
}