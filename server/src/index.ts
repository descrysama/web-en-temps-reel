// Point d'entrée du serveur Buzzer.
// Chaque technique temps réel vit dans son propre module sous src/realtime/.

import Fastify from 'fastify';
import { longPollingRoutes } from './realtime/longPolling.js';
import { pollingRoutes } from './realtime/polling.js';
import { sseRoutes } from './realtime/sse.js';
import { attachWebSocket } from './realtime/websocket.js';
import { convokeMatch } from './store.js';

const PORT = Number(process.env.PORT ?? 3001);
const HOST = process.env.HOST ?? '0.0.0.0';

const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? 'info' } });

await app.register(pollingRoutes); //     polling court : /api/standings, /api/matches
await app.register(longPollingRoutes); // long polling  : /api/teams/:teamId/convocations
await app.register(sseRoutes); //         SSE           : /api/live
attachWebSocket(app.server); //           WebSocket     : /ws

// Route « organisation » (sans authentification pour l'instant) : convoquer un match.
app.post<{ Params: { matchId: string } }>('/api/admin/matches/:matchId/convoke', async (request, reply) => {
  try {
    return convokeMatch(request.params.matchId);
  } catch (error) {
    return reply.code(404).send({ message: (error as Error).message });
  }
});

app.get('/api/health', async () => ({ ok: true }));

await app.listen({ port: PORT, host: HOST });
