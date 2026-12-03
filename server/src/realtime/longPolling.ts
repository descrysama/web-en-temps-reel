// LONG POLLING : convocations (« Votre match commence sur le terrain 3 »).
//
// Pourquoi : événement rare (1 toutes les 30-40 min par équipe), heure imprévisible,
// doit arriver en moins de 10 s. Le serveur garde la requête ouverte jusqu'à
// ce qu'une convocation arrive, ou jusqu'au timeout.
// Optimisations :
//  - timeout de 25 s (sous le timeout des proxys, 30-60 s) : ~2 requêtes/min au lieu de 12 ;
//  - curseur `?after=<id>` : on ne perd rien entre deux requêtes.

import type { FastifyInstance } from 'fastify';
import type { Convocation } from '@buzzer/shared';
import { bus, convocationsAfter } from '../store.js';

const LONG_POLL_TIMEOUT_MS = 25_000;

export async function longPollingRoutes(app: FastifyInstance): Promise<void> {
  app.get<{ Params: { teamId: string }; Querystring: { after?: string } }>(
    '/api/teams/:teamId/convocations',
    async (request, reply) => {
      const { teamId } = request.params;
      const after = Number(request.query.after ?? 0);

      // 1. Des convocations ont été manquées depuis le curseur : on répond tout de suite.
      const missed = convocationsAfter(teamId, after);
      if (missed.length > 0) return missed;

      // 2. Sinon on attend : la requête reste ouverte jusqu'à un événement ou au timeout.
      const result = await new Promise<Convocation[] | null>((resolve) => {
        const onConvocation = (c: Convocation) => {
          if (c.teamId === teamId && c.id > after) done([c]);
        };
        // Le client a fermé la connexion (onglet fermé, réseau coupé) : on libère tout.
        const onClose = () => done(null);
        const timer = setTimeout(() => done(null), LONG_POLL_TIMEOUT_MS);

        function done(value: Convocation[] | null) {
          clearTimeout(timer);
          bus.off('convocation', onConvocation);
          reply.raw.off('close', onClose);
          resolve(value);
        }

        bus.on('convocation', onConvocation);
        reply.raw.on('close', onClose);
      });

      // Timeout sans événement : 204 No Content, le client relance immédiatement une requête.
      if (result === null) return reply.code(204).send();
      return result;
    },
  );
}
