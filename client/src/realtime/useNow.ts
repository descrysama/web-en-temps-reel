import { useEffect, useState } from 'react';

/** Heure courante rafraîchie à intervalle régulier (chronos, « mis à jour il y a X s »). */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}

export function ago(timestamp: number | null, now: number): string {
  if (timestamp === null) return 'jamais';
  const seconds = Math.max(0, Math.round((now - timestamp) / 1000));
  return seconds < 5 ? "à l'instant" : `il y a ${seconds} s`;
}
