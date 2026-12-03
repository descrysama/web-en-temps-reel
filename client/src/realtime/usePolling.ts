// POLLING COURT côté client (classement, liste des matchs).
// Optimisations :
//  - ETag : on renvoie l'ETag reçu dans If-None-Match ; 304 = rien n'a changé, pas de corps (débit) ;
//  - intervalle adaptatif : 30 s si l'onglet est visible, 2 min sinon (fréquence),
//    et rafraîchissement immédiat quand l'utilisateur revient sur l'onglet.

import { useEffect, useRef, useState } from 'react';

const VISIBLE_INTERVAL_MS = 30_000;
const HIDDEN_INTERVAL_MS = 120_000;

export interface PollingState<T> {
  data: T | null;
  /** Dernière réponse réussie (200 ou 304) : sert au « mis à jour il y a X s ». */
  checkedAt: number | null;
  error: boolean;
}

export function usePolling<T>(url: string): PollingState<T> {
  const [state, setState] = useState<PollingState<T>>({ data: null, checkedAt: null, error: false });
  const etag = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let inFlight = false;
    let timer: number | undefined;

    async function poll() {
      if (inFlight) return;
      inFlight = true;
      window.clearTimeout(timer);
      try {
        const response = await fetch(url, {
          cache: 'no-store', // on gère l'ETag nous-mêmes, pour voir passer les 304
          headers: etag.current ? { 'If-None-Match': etag.current } : {},
        });
        if (response.status === 304) {
          if (!cancelled) setState((s) => ({ ...s, checkedAt: Date.now(), error: false }));
        } else if (response.ok) {
          etag.current = response.headers.get('ETag');
          const data = (await response.json()) as T;
          if (!cancelled) setState({ data, checkedAt: Date.now(), error: false });
        } else {
          throw new Error(`HTTP ${response.status}`);
        }
      } catch {
        if (!cancelled) setState((s) => ({ ...s, error: true }));
      } finally {
        inFlight = false;
        if (!cancelled) {
          const delay = document.visibilityState === 'visible' ? VISIBLE_INTERVAL_MS : HIDDEN_INTERVAL_MS;
          timer = window.setTimeout(poll, delay);
        }
      }
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void poll();
    };

    void poll();
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [url]);

  return state;
}
