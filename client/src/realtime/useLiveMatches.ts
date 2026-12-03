// SSE côté client : score live des terrains suivis.
// Une seule connexion EventSource pour tous les terrains suivis (le navigateur limite à 6
// connexions par domaine en HTTP/1.1). EventSource se reconnecte seul après une coupure
// réseau et renvoie Last-Event-ID ; mais après une réponse HTTP en erreur (ex. serveur
// redémarré), il abandonne : on recrée alors la connexion nous-mêmes en passant le dernier id.

import { useEffect, useState } from 'react';
import { SSE_MATCH_EVENT, SSE_RESET_EVENT, type MatchId, type MatchState } from '@buzzer/shared';

const MANUAL_RETRY_MS = 3000;

export type SseStatus = 'connecting' | 'open' | 'reconnecting';

export function useLiveMatches(courts: number[]) {
  const [matches, setMatches] = useState<Record<MatchId, MatchState>>({});
  const [status, setStatus] = useState<SseStatus>('connecting');
  const [receivedAt, setReceivedAt] = useState<number | null>(null);
  const courtsKey = courts.join(',');

  useEffect(() => {
    let source: EventSource | null = null;
    let retryTimer: number | undefined;
    let lastEventId = '';

    function connect() {
      const params = new URLSearchParams({ courts: courtsKey });
      if (lastEventId) params.set('lastEventId', lastEventId);
      source = new EventSource(`/api/live?${params}`);
      setStatus('connecting');

      source.onopen = () => setStatus('open');

      source.onerror = () => {
        setStatus('reconnecting');
        if (source?.readyState === EventSource.CLOSED) {
          source.close();
          retryTimer = window.setTimeout(connect, MANUAL_RETRY_MS);
        }
        // Sinon (readyState CONNECTING) le navigateur se reconnecte tout seul.
      };

      // Le serveur n'a pas pu rejouer l'historique (ex. il a redémarré) : il renvoie tout.
      source.addEventListener(SSE_RESET_EVENT, () => setMatches({}));

      source.addEventListener(SSE_MATCH_EVENT, (event) => {
        const { data, lastEventId: id } = event as MessageEvent<string>;
        lastEventId = id;
        const match = JSON.parse(data) as MatchState;
        // On ignore un état plus ancien que celui qu'on a déjà (rattrapage, doublons).
        setMatches((previous) =>
          (previous[match.id]?.version ?? 0) >= match.version ? previous : { ...previous, [match.id]: match },
        );
        setReceivedAt(Date.now());
      });
    }

    if (courtsKey) connect();
    return () => {
      window.clearTimeout(retryTimer);
      source?.close();
    };
  }, [courtsKey]);

  return { matches, status, receivedAt };
}
