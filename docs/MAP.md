# MAP · Buzzer (web-en-temps-reel)

Buzzer fait vivre un tournoi de basket 3x3 amateur en direct : les marqueurs saisissent le score sur leur téléphone, joueurs et spectateurs suivent les 4 terrains en temps réel.
Projet du module « Web temps réel » : chaque fonctionnalité utilise la technique temps réel adaptée (polling court, long polling, SSE, WebSocket).

## Stack

| Brique | Choix |
|---|---|
| Langage | TypeScript partout (strict) |
| Monorepo | npm workspaces : `shared`, `server`, `client` |
| Serveur | Node.js + Fastify 5, exécuté avec `tsx` (pas d'étape de build) |
| WebSocket | `ws` (bas niveau, branché sur le serveur HTTP de Fastify) |
| SSE / long polling | Faits main dans Fastify (aucune lib) |
| ETag | `@fastify/etag` (uniquement sur les routes de polling) |
| Client | Vite 8 + React 19, API natives du navigateur (`fetch`, `EventSource`, `WebSocket`) |
| Données | En mémoire (`server/src/store.ts`) ; SQLite prévu, voir « À compléter » |

Node requis : `^20.19.0 || >=22.12.0` (contrainte de Vite).

## Arborescence

```
.
├─ package.json            scripts racine : dev, simulate, typecheck, build
├─ tsconfig.base.json      options TS communes
├─ AGENTS.md / CLAUDE.md   consignes pour les assistants IA
├─ docs/
│  ├─ MAP.md               ce fichier
│  └─ maquettes/           wireframes des 6 fonctionnalités : SVG (modifiable) + PNG (présentation)
├─ shared/src/index.ts     types et helpers partagés (messages réseau, chrono)
├─ server/
│  ├─ src/index.ts         bootstrap Fastify + route admin de convocation
│  ├─ src/store.ts         état du tournoi en mémoire + bus d'événements
│  ├─ src/realtime/
│  │  ├─ polling.ts        polling court + ETag
│  │  ├─ longPolling.ts    long polling (convocations)
│  │  ├─ sse.ts            SSE (score live)
│  │  └─ websocket.ts      WebSocket (table de marque + tribune)
│  └─ scripts/simulate.ts  simulateur de match (orga + marqueur)
└─ client/
   ├─ vite.config.ts       proxy /api et /ws vers le serveur (port 3001)
   └─ src/
      ├─ App.tsx           page de démo : un panneau par technique
      ├─ components/       LiveScores, Standings, Convocations, MatchRoom
      └─ realtime/         un hook par technique (usePolling, useConvocations,
                           useLiveMatches, useMatchSocket) + useNow
```

## Lancer

```bash
npm install
npm run dev        # serveur :3001 + client :5173 (ouvrir http://localhost:5173)
npm run simulate   # dans un 2e terminal : joue un match sur m1 (ou: npm run simulate -- m3)
npm run typecheck  # vérifie les types serveur + client
```

## Architecture

Le **bus** (`store.ts`, un `EventEmitter` typé) est le point central : chaque modification de l'état y est émise (`match`, `convocation`), et chaque module temps réel s'y abonne pour prévenir ses propres clients. Les modules ne se connaissent pas entre eux.

Flux type : le marqueur envoie `score` en WebSocket → `applyScorerAction` met à jour le match et émet `match` sur le bus → le module SSE pousse l'état aux spectateurs, le module WebSocket le pousse au salon du match, et le classement (polling) change au prochain appel.

## Fonctionnalités et techniques

| # | Fonctionnalité | Technique | Serveur | Client | État |
|---|---|---|---|---|---|
| 1 | Table de marque | WebSocket | `realtime/websocket.ts` | `useMatchSocket` + `MatchRoom` | Squelette OK |
| 2 | Score live | SSE | `realtime/sse.ts` | `useLiveMatches` + `LiveScores` | Squelette OK |
| 3 | Tribune live | WebSocket | `realtime/websocket.ts` | `useMatchSocket` + `MatchRoom` | Squelette OK |
| 4 | Classement des poules | Polling court | `realtime/polling.ts` | `usePolling` + `Standings` | Squelette OK |
| 5 | Convocation | Long polling | `realtime/longPolling.ts` | `useConvocations` + `Convocations` | Squelette OK |
| 6 | Validation du score | Long polling | — | — | À faire |

## API

| Méthode | Route | Technique | Rôle |
|---|---|---|---|
| GET | `/api/standings` | Polling court | Classement ; ETag → 304 si inchangé |
| GET | `/api/matches` | Polling court | Équipes + matchs (listes déroulantes) |
| GET | `/api/teams/:teamId/convocations?after=<id>` | Long polling | Tenue 25 s max ; 200 + convocations, ou 204 au timeout |
| GET | `/api/live?courts=1,2&lastEventId=<id>` | SSE | Flux `event: match` (+ `event: reset` avant un état complet) ; rattrapage via `Last-Event-ID` |
| WS | `/ws` | WebSocket | Messages JSON définis dans `shared` (`ClientMessage` / `ServerMessage`) |
| POST | `/api/admin/matches/:matchId/convoke` | HTTP simple | Convoque les 2 équipes d'un match (sans auth pour l'instant) |
| GET | `/api/health` | — | Santé du serveur |

### Messages WebSocket

Client → serveur : `join {matchId, role}`, `score {seq, matchId, side, points}`, `foul {seq, matchId, side}`, `clock {seq, matchId, action}`, `reaction {matchId, emoji}`, `chat {matchId, author, text}`.
Serveur → client : `ack {seq, version}`, `error {seq?, message}`, `match {match}`, `reactions {matchId, counts}` (agrégées toutes les 500 ms), `chat {…, at}`.
Les actions du marqueur (`score`, `foul`, `clock`) sont refusées si le client n'a pas rejoint le salon avec `role: 'scorer'`.

## Optimisations en place

| Technique | Optimisation | Critère |
|---|---|---|
| Polling court | ETag + 304 ; 30 s si l'onglet est visible, 2 min sinon, rafraîchissement au retour sur l'onglet | Débit / fréquence |
| Long polling | Timeout 25 s (sous les proxys) ; curseur `after` ; backoff 1→30 s côté client | Fréquence |
| SSE | Une connexion filtrée par terrains ; `id` + Last-Event-ID (historique de 500 événements) ; heartbeat 15 s | Débit / fiabilité |
| WebSocket | Chrono horodaté (start/stop) ; réactions agrégées toutes les 500 ms ; salons par match ; ping/pong 30 s | Fréquence / débit |

## Conventions

- Une technique = un module serveur (`server/src/realtime/`) + un hook client (`client/src/realtime/`).
- Toute forme de message réseau est typée dans `shared/src/index.ts`, nulle part ailleurs.
- Pas de Socket.IO ni de lib qui masque la technique utilisée.
- Imports relatifs côté serveur avec l'extension `.js` (ESM) ; côté client sans extension (Vite).
- Commentaires en français, en tête de chaque module : pourquoi cette technique, quelles optimisations.
- Le contenu grisé + bandeau orange = état « connexion perdue » (cohérent avec les maquettes).

## À compléter

- Fonctionnalité 6 (validation du score par le capitaine adverse) : route long polling `GET /api/matches/:id/validation?version=` + écrans.
- Fin de match au chrono (aujourd'hui seule la règle des 21 points termine un match).
- Persistance SQLite (équipes, matchs, convocations) au lieu de l'état en mémoire.
- Authentification minimale : rôles marqueur / organisation (aujourd'hui le rôle est déclaré par le client).
- Renvoi sûr des actions du marqueur non acquittées après une coupure : dédoublonnage serveur par `(client, seq)`.
- Écrans définitifs d'après `docs/maquettes/` (la page actuelle est une page de démo technique).
- Partie UDP (après le cours) : candidat naturel = flux où la perte est tolérée et seule la dernière valeur compte.
- Tests automatisés.
