// SSE (Server-Sent Events) : score live pour les spectateurs.
//
// Pourquoi : l'info va uniquement du serveur vers le client (5-10 événements/min/match),
// délai acceptable 2-3 s. EventSource gère la reconnexion automatiquement.
// Optimisations :
//  - une seule connexion par client, filtrée sur les terrains suivis (?courts=1,3)
//    car le navigateur limite à 6 connexions par domaine en HTTP/1.1 (débit) ;
//  - chaque événement a un `id:` ; à la reconnexion le navigateur renvoie Last-Event-ID
//    et on rejoue uniquement ce qui a été manqué ;
//  - commentaire « heartbeat » toutes les 15 s pour que les proxys ne coupent pas le flux.

import { EventEmitter } from 'node:events';
import type { FastifyInstance } from 'fastify';
import { SSE_MATCH_EVENT, SSE_RESET_EVENT, type MatchState } from '@buzzer/shared';
import { bus, listMatches } from '../store.js';

const HEARTBEAT_MS = 15_000;
const HISTORY_SIZE = 500;

interface LiveEntry {
  id: number;
  match: MatchState;
}

// Historique circulaire des derniers événements, pour le rattrapage via Last-Event-ID.
const history: LiveEntry[] = [];
let lastId = 0;
const live = new EventEmitter<{ entry: [LiveEntry] }>();
live.setMaxListeners(0);

bus.on('match', (match) => {
  const entry: LiveEntry = { id: ++lastId, match: structuredClone(match) };
  history.push(entry);
  if (history.length > HISTORY_SIZE) history.shift();
  live.emit('entry', entry);
});

function parseCourts(raw: string | undefined): Set<number> | null {
  if (!raw) return null; // pas de filtre = tous les terrains
  return new Set(raw.split(',').map(Number).filter(Number.isFinite));
}

export async function sseRoutes(app: FastifyInstance): Promise<void> {
  app.get<{ Querystring: { courts?: string; lastEventId?: string } }>('/api/live', (request, reply) => {
    const courts = parseCourts(request.query.courts);
    const follows = (m: MatchState) => courts === null || courts.has(m.court);
    // Header envoyé automatiquement par EventSource à la reconnexion ; le paramètre ?lastEventId=
    // sert quand le client recrée lui-même un EventSource (après une erreur HTTP, le navigateur abandonne).
    const lastEventId = Number(request.headers['last-event-id'] ?? request.query.lastEventId ?? 0);

    // On prend la main sur la réponse brute : Fastify ne doit pas la fermer.
    reply.hijack();
    const res = reply.raw;
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no', // désactive la mise en tampon si un proxy nginx est devant
    });
    res.write('retry: 3000\n\n'); // délai de reconnexion conseillé au navigateur

    const send = (entry: LiveEntry) => {
      res.write(`id: ${entry.id}\nevent: ${SSE_MATCH_EVENT}\ndata: ${JSON.stringify(entry.match)}\n\n`);
    };

    // 1. Rattrapage : on rejoue ce qui a été manqué si l'historique le permet,
    //    sinon on envoie l'état actuel des matchs suivis.
    //    (lastEventId > lastId arrive si le serveur a redémarré : on renvoie l'état complet.)
    const canReplay =
      lastEventId > 0 && lastEventId <= lastId && history.length > 0 && history[0]!.id <= lastEventId + 1;
    if (canReplay) {
      history.filter((e) => e.id > lastEventId && follows(e.match)).forEach(send);
    } else {
      res.write(`event: ${SSE_RESET_EVENT}\ndata: {}\n\n`);
      listMatches()
        .filter(follows)
        .forEach((match) => send({ id: lastId, match }));
    }

    // 2. Direct : chaque nouvel état d'un match suivi est poussé au client.
    const onEntry = (entry: LiveEntry) => {
      if (follows(entry.match)) send(entry);
    };
    live.on('entry', onEntry);

    const heartbeat = setInterval(() => res.write(': heartbeat\n\n'), HEARTBEAT_MS);

    res.on('close', () => {
      clearInterval(heartbeat);
      live.off('entry', onEntry);
    });
  });
}
