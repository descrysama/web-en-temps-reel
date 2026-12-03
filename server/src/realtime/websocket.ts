// WEBSOCKET : table de marque + tribune live (réactions et chat).
//
// Pourquoi : échanges dans les deux sens et à basse latence (< 1 s).
//  - Table de marque : le marqueur envoie ses actions, le serveur renvoie un accusé
//    (ack) et pousse l'état consolidé (ex. quand l'arbitre corrige un panier).
//  - Tribune : réactions et chat par rafales, envoyés et reçus par tous.
// Optimisations :
//  - chrono horodaté (start/stop) au lieu d'un tick par seconde (fréquence) ;
//  - réactions agrégées côté serveur : un compteur toutes les 500 ms au lieu
//    d'un message par réaction (fréquence) ;
//  - salons par match : un client ne reçoit que le match qu'il a rejoint (débit) ;
//  - ping/pong toutes les 30 s pour détecter et fermer les connexions mortes.

import type { Server } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import {
  REACTIONS,
  type ClientMessage,
  type MatchId,
  type Reaction,
  type Role,
  type ServerMessage,
} from '@buzzer/shared';
import { applyScorerAction, bus, getMatch } from '../store.js';

const REACTION_FLUSH_MS = 500;
const PING_INTERVAL_MS = 30_000;
const MAX_CHAT_LENGTH = 280;

interface Client {
  socket: WebSocket;
  matchId: MatchId | null;
  role: Role;
  alive: boolean;
}

export function attachWebSocket(server: Server): WebSocketServer {
  const wss = new WebSocketServer({ server, path: '/ws' });

  /** Tous les clients connectés (pour le heartbeat). */
  const clients = new Set<Client>();
  /** Salons : matchId -> clients qui suivent ce match. */
  const rooms = new Map<MatchId, Set<Client>>();
  /** Réactions reçues depuis le dernier envoi, par match. */
  const pendingReactions = new Map<MatchId, Partial<Record<Reaction, number>>>();

  const send = (client: Client, message: ServerMessage) => {
    if (client.socket.readyState === WebSocket.OPEN) client.socket.send(JSON.stringify(message));
  };

  const broadcast = (matchId: MatchId, message: ServerMessage) => {
    const data = JSON.stringify(message); // sérialisé une seule fois pour tout le salon
    for (const client of rooms.get(matchId) ?? []) {
      if (client.socket.readyState === WebSocket.OPEN) client.socket.send(data);
    }
  };

  const leaveRoom = (client: Client) => {
    if (client.matchId) rooms.get(client.matchId)?.delete(client);
    client.matchId = null;
  };

  function handleMessage(client: Client, message: ClientMessage) {
    switch (message.type) {
      case 'join': {
        const match = getMatch(message.matchId);
        if (!match) return send(client, { type: 'error', message: 'Match inconnu' });
        leaveRoom(client);
        client.matchId = message.matchId;
        client.role = message.role;
        if (!rooms.has(message.matchId)) rooms.set(message.matchId, new Set());
        rooms.get(message.matchId)!.add(client);
        return send(client, { type: 'match', match });
      }

      case 'score':
      case 'foul':
      case 'clock': {
        if (client.role !== 'scorer') {
          return send(client, { type: 'error', seq: message.seq, message: 'Réservé au marqueur' });
        }
        try {
          // L'état mis à jour part sur le bus : SSE et salon WebSocket sont prévenus.
          const match = applyScorerAction(message);
          return send(client, { type: 'ack', seq: message.seq, version: match.version });
        } catch (error) {
          return send(client, { type: 'error', seq: message.seq, message: (error as Error).message });
        }
      }

      case 'reaction': {
        // On ne réagit qu'au match dont on a rejoint le salon.
        if (message.matchId !== client.matchId || !REACTIONS.includes(message.emoji)) return;
        const counts = pendingReactions.get(message.matchId) ?? {};
        counts[message.emoji] = (counts[message.emoji] ?? 0) + 1;
        pendingReactions.set(message.matchId, counts);
        return;
      }

      case 'chat': {
        if (message.matchId !== client.matchId) return;
        const text = message.text.trim().slice(0, MAX_CHAT_LENGTH);
        if (!text) return;
        const author = message.author.trim().slice(0, 30) || 'Anonyme';
        return broadcast(message.matchId, { type: 'chat', matchId: message.matchId, author, text, at: Date.now() });
      }
    }
  }

  wss.on('connection', (socket) => {
    const client: Client = { socket, matchId: null, role: 'fan', alive: true };
    clients.add(client);

    socket.on('pong', () => {
      client.alive = true;
    });

    socket.on('message', (raw) => {
      let message: ClientMessage;
      try {
        message = JSON.parse(raw.toString()) as ClientMessage;
      } catch {
        return send(client, { type: 'error', message: 'JSON invalide' });
      }
      handleMessage(client, message);
    });

    socket.on('close', () => {
      leaveRoom(client);
      clients.delete(client);
    });
  });

  // Chaque nouvel état de match est poussé au salon (marqueurs et fans de ce match).
  bus.on('match', (match) => broadcast(match.id, { type: 'match', match }));

  // Agrégation des réactions : un seul message par match toutes les 500 ms.
  const reactionTimer = setInterval(() => {
    for (const [matchId, counts] of pendingReactions) {
      broadcast(matchId, { type: 'reactions', matchId, counts });
    }
    pendingReactions.clear();
  }, REACTION_FLUSH_MS);

  // Heartbeat : un client qui n'a pas répondu au ping précédent est considéré comme mort.
  const pingTimer = setInterval(() => {
    for (const client of clients) {
      if (!client.alive) {
        client.socket.terminate(); // déclenche 'close' -> nettoyage
        continue;
      }
      client.alive = false;
      client.socket.ping();
    }
  }, PING_INTERVAL_MS);

  wss.on('close', () => {
    clearInterval(reactionTimer);
    clearInterval(pingTimer);
  });

  return wss;
}
