// WEBSOCKET côté client : une connexion par onglet, partagée par la table de marque et la tribune.
//  - Chaque action du marqueur porte un `seq` ; elle reste « en attente » jusqu'à l'ack du serveur.
//  - Actions faites pendant une coupure : mises en file et envoyées à la reconnexion.
//  - Reconnexion automatique avec backoff (1 s, 2 s, 4 s… 15 s max).

import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ClientMessage,
  MatchId,
  MatchState,
  Reaction,
  Role,
  ScorerAction,
  ServerMessage,
} from '@buzzer/shared';

const MAX_RETRY_DELAY_MS = 15_000;
const MAX_CHAT_LINES = 50;

export type SocketStatus = 'connecting' | 'open' | 'closed';

/** Action du marqueur sans son seq (ajouté par le hook). */
export type ScorerInput =
  | { type: 'score'; side: 'home' | 'away'; points: 1 | 2 }
  | { type: 'foul'; side: 'home' | 'away' }
  | { type: 'clock'; action: 'start' | 'stop' };

interface PendingAction {
  action: ScorerAction;
  sent: boolean;
}

export interface ChatLine {
  author: string;
  text: string;
  at: number;
}

export function useMatchSocket(matchId: MatchId | null, role: Role) {
  const [status, setStatus] = useState<SocketStatus>('connecting');
  const [match, setMatch] = useState<MatchState | null>(null);
  const [pending, setPending] = useState<Map<number, PendingAction>>(new Map());
  const [reactions, setReactions] = useState<Partial<Record<Reaction, number>>>({});
  const [chat, setChat] = useState<ChatLine[]>([]);
  const [lastError, setLastError] = useState<string | null>(null);

  const socketRef = useRef<WebSocket | null>(null);
  const pendingRef = useRef(pending);
  pendingRef.current = pending;
  const seqRef = useRef(0);

  useEffect(() => {
    if (!matchId) return;
    let stopped = false;
    let retryDelay = 1000;
    let retryTimer: number | undefined;
    setMatch(null);
    setChat([]);
    setReactions({});

    const raw = (socket: WebSocket, message: ClientMessage) => socket.send(JSON.stringify(message));

    function connect() {
      const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
      const socket = new WebSocket(`${protocol}://${window.location.host}/ws`);
      socketRef.current = socket;
      setStatus('connecting');

      socket.onopen = () => {
        retryDelay = 1000;
        setStatus('open');
        raw(socket, { type: 'join', matchId: matchId!, role });
        // Envoi des actions faites pendant la coupure (jamais envoyées : pas de risque de doublon).
        const next = new Map(pendingRef.current);
        for (const [seq, entry] of next) {
          if (!entry.sent) {
            raw(socket, entry.action);
            next.set(seq, { ...entry, sent: true });
          }
        }
        setPending(next);
      };

      socket.onmessage = (event) => {
        const message = JSON.parse(event.data as string) as ServerMessage;
        switch (message.type) {
          case 'match':
            setMatch((current) => (current && current.version > message.match.version ? current : message.match));
            break;
          case 'ack':
            setPending((current) => {
              const next = new Map(current);
              next.delete(message.seq);
              return next;
            });
            break;
          case 'error':
            setLastError(message.message);
            if (message.seq !== undefined) {
              setPending((current) => {
                const next = new Map(current);
                next.delete(message.seq!);
                return next;
              });
            }
            break;
          case 'reactions':
            // Le serveur envoie les réactions des 500 dernières ms : on cumule pour afficher le total.
            setReactions((totals) => {
              const next = { ...totals };
              for (const [emoji, count] of Object.entries(message.counts) as [Reaction, number][]) {
                next[emoji] = (next[emoji] ?? 0) + count;
              }
              return next;
            });
            break;
          case 'chat':
            setChat((lines) => [...lines, message].slice(-MAX_CHAT_LINES));
            break;
        }
      };

      socket.onclose = () => {
        if (stopped) return;
        setStatus('closed');
        // Actions envoyées mais pas acquittées : on ne sait pas si le serveur les a appliquées.
        // On les retire ; l'état renvoyé à la reconnexion (join) fait foi. Voir docs/MAP.md (À compléter).
        setPending((current) => new Map([...current].filter(([, entry]) => !entry.sent)));
        retryTimer = window.setTimeout(connect, retryDelay);
        retryDelay = Math.min(retryDelay * 2, MAX_RETRY_DELAY_MS);
      };
    }

    connect();
    return () => {
      stopped = true;
      window.clearTimeout(retryTimer);
      socketRef.current?.close();
    };
  }, [matchId, role]);

  const sendScorerAction = useCallback(
    (input: ScorerInput) => {
      if (!matchId) return;
      const action = { ...input, seq: ++seqRef.current, matchId } as ScorerAction;
      const socket = socketRef.current;
      const canSend = socket?.readyState === WebSocket.OPEN;
      if (canSend) socket.send(JSON.stringify(action));
      setPending((current) => new Map(current).set(action.seq, { action, sent: canSend }));
    },
    [matchId],
  );

  const sendReaction = useCallback(
    (emoji: Reaction) => {
      const socket = socketRef.current;
      // Réactions : perte tolérée, on n'envoie que si la connexion est ouverte.
      if (matchId && socket?.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'reaction', matchId, emoji } satisfies ClientMessage));
      }
    },
    [matchId],
  );

  const sendChat = useCallback(
    (author: string, text: string) => {
      const socket = socketRef.current;
      if (matchId && socket?.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'chat', matchId, author, text } satisfies ClientMessage));
      }
    },
    [matchId],
  );

  return { status, match, pending, reactions, chat, lastError, sendScorerAction, sendReaction, sendChat };
}
