# 🏀 Buzzer · tournoi 3x3 en direct

Projet du module **Web temps réel**. Buzzer fait vivre un tournoi de basket 3x3 amateur : les marqueurs saisissent le score sur leur téléphone, joueurs et spectateurs suivent les 4 terrains en temps réel.

Chaque fonctionnalité utilise la technique temps réel adaptée à son besoin :

| Fonctionnalité | Technique |
|---|---|
| Table de marque | WebSocket |
| Score live | SSE |
| Tribune live (réactions + chat) | WebSocket |
| Classement des poules | Polling court |
| Convocation sur le terrain | Long polling |
| Validation du score final | Long polling |

## Démarrer

Prérequis : Node.js `20.19+` ou `22.12+`.

```bash
npm install
npm run dev
```

Ouvre http://localhost:5173 : la page de démo affiche un panneau par technique.
Dans un second terminal, `npm run simulate` joue un match complet (convocation, chrono, paniers jusqu'à 21) pour voir tout bouger.

| Script | Rôle |
|---|---|
| `npm run dev` | Serveur (port 3001) + client Vite (port 5173) |
| `npm run simulate -- m2` | Simule un match (m1 par défaut) |
| `npm run typecheck` | Vérification TypeScript serveur + client |
| `npm run build` | Build de production du client |

## Documentation

- [`docs/MAP.md`](docs/MAP.md) : architecture, API, conventions, ce qui reste à faire.
- [`docs/maquettes/`](docs/maquettes/) : wireframes des 6 fonctionnalités.
- [`AGENTS.md`](AGENTS.md) : consignes pour coder avec une IA sur ce projet.
