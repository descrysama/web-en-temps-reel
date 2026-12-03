// POLLING COURT : classement des poules et liste des matchs.
//
// Pourquoi : le classement ne change qu'à la fin d'un match (toutes les 3-5 min),
// tout le monde voit la même chose et un délai de 60 s est acceptable.
// Optimisation (débit) : ETag. Le client renvoie l'ETag reçu dans If-None-Match ;
// si rien n'a changé, le serveur répond 304 sans corps.

import etag from '@fastify/etag';
import type { FastifyInstance } from 'fastify';
import type { MatchesResponse, StandingsResponse } from '@buzzer/shared';
import { computeStandings, listMatches, listTeams } from '../store.js';

export async function pollingRoutes(app: FastifyInstance): Promise<void> {
  // Enregistré dans ce plugin seulement : l'ETag ne s'applique qu'aux routes de polling.
  await app.register(etag);

  app.addHook('onSend', async (_request, reply) => {
    // no-cache = « tu peux garder la réponse, mais revalide-la à chaque fois » (avec l'ETag).
    reply.header('Cache-Control', 'no-cache');
  });

  app.get('/api/standings', async (): Promise<StandingsResponse> => ({
    standings: computeStandings(),
  }));

  app.get('/api/matches', async (): Promise<MatchesResponse> => ({
    teams: listTeams(),
    matches: listMatches(),
  }));
}
