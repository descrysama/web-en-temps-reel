// Simulateur de match : joue le rôle de l'organisation puis du marqueur.
// Usage (serveur lancé) : npm run simulate -- [matchId]   (m1 par défaut)
//
// 1. convoque les deux équipes (long polling côté joueurs) ;
// 2. se connecte en WebSocket comme marqueur et lance le chrono ;
// 3. envoie des paniers au hasard jusqu'à 21 points (SSE + classement côté spectateurs).

import WebSocket from 'ws';
import { WINNING_SCORE, type ClientMessage, type MatchState, type ServerMessage } from '@buzzer/shared';

const BASE_URL = process.env.BUZZER_URL ?? 'http://localhost:3001';
const matchId = process.argv[2] ?? 'm1';
const ACTION_INTERVAL_MS = 800;

const convoke = await fetch(`${BASE_URL}/api/admin/matches/${matchId}/convoke`, { method: 'POST' });
if (!convoke.ok) {
  console.error(`Convocation impossible (${convoke.status}) : le serveur tourne-t-il ? Le match existe-t-il ?`);
  process.exit(1);
}
console.log(`📣 Équipes convoquées pour ${matchId}`);

const socket = new WebSocket(`${BASE_URL.replace(/^http/, 'ws')}/ws`);
let seq = 0;
let match: MatchState | null = null;

const send = (message: ClientMessage) => socket.send(JSON.stringify(message));

socket.on('open', () => {
  send({ type: 'join', matchId, role: 'scorer' });
  send({ type: 'clock', seq: ++seq, matchId, action: 'start' });

  const timer = setInterval(() => {
    if (!match || match.status === 'finished') {
      if (match) console.log(`🏁 Fin du match : ${match.score.home} - ${match.score.away}`);
      clearInterval(timer);
      socket.close();
      return;
    }
    if (Math.random() < 0.1) {
      send({ type: 'foul', seq: ++seq, matchId, side: Math.random() < 0.5 ? 'home' : 'away' });
    } else {
      send({
        type: 'score',
        seq: ++seq,
        matchId,
        side: Math.random() < 0.5 ? 'home' : 'away',
        points: Math.random() < 0.3 ? 2 : 1,
      });
    }
  }, ACTION_INTERVAL_MS);
});

socket.on('message', (raw) => {
  const message = JSON.parse(raw.toString()) as ServerMessage;
  if (message.type === 'match') {
    match = message.match;
    console.log(`🏀 ${match.score.home} - ${match.score.away} (premier à ${WINNING_SCORE})`);
  } else if (message.type === 'error') {
    console.warn(`⚠️ ${message.message}`);
  }
});

socket.on('error', (error) => {
  console.error('Erreur WebSocket :', error.message);
  process.exit(1);
});
