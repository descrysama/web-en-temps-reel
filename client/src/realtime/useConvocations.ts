// LONG POLLING côté client : convocations d'une équipe.
// Boucle : une requête reste ouverte (jusqu'à 25 s côté serveur) ; dès qu'elle répond,
// on en relance une autre. Le curseur `after` garantit qu'on ne perd rien entre deux requêtes.
// En cas d'erreur : backoff exponentiel (1 s, 2 s, 4 s… 30 s max) pour ne pas inonder le serveur.

import { useEffect, useState } from 'react';
import type { Convocation } from '@buzzer/shared';

const MAX_RETRY_DELAY_MS = 30_000;

export type LongPollingStatus = 'idle' | 'waiting' | 'error';

export function useConvocations(teamId: string | null) {
  const [convocations, setConvocations] = useState<Convocation[]>([]);
  const [status, setStatus] = useState<LongPollingStatus>('idle');

  useEffect(() => {
    if (!teamId) return;
    const controller = new AbortController();
    setConvocations([]);

    void (async () => {
      let after = 0;
      let retryDelay = 1000;

      while (!controller.signal.aborted) {
        try {
          setStatus('waiting');
          const response = await fetch(`/api/teams/${teamId}/convocations?after=${after}`, {
            signal: controller.signal,
            cache: 'no-store',
          });
          if (response.status === 200) {
            const received = (await response.json()) as Convocation[];
            after = Math.max(after, ...received.map((c) => c.id));
            setConvocations((previous) => [...previous, ...received]);
          } else if (response.status !== 204) {
            throw new Error(`HTTP ${response.status}`);
          }
          // 204 = timeout sans nouvelle convocation : on relance tout de suite.
          retryDelay = 1000;
        } catch {
          if (controller.signal.aborted) return;
          setStatus('error');
          await new Promise((resolve) => setTimeout(resolve, retryDelay));
          retryDelay = Math.min(retryDelay * 2, MAX_RETRY_DELAY_MS);
        }
      }
    })();

    return () => controller.abort();
  }, [teamId]);

  return { convocations, status };
}
