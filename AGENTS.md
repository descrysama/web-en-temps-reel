# Consignes pour les assistants IA (Claude, Copilot, Cursor, Codex…)

Projet de cours : l'IA est encouragée, mais **l'enjeu est que l'équipe comprenne le code**. Écris du code simple, lisible et commenté.

1. **Avant toute tâche, lis `docs/MAP.md`** : architecture, API, conventions et liste « À compléter ». Ne réexplore pas ce qui y est décrit ; vérifie le code réel en cas de doute.
2. **Respecte l'architecture** :
   - une technique temps réel = un module serveur dans `server/src/realtime/` + un hook client dans `client/src/realtime/` ;
   - tous les changements d'état passent par `server/src/store.ts` et sont émis sur le `bus` ;
   - toute forme de message réseau est typée dans `shared/src/index.ts`.
3. **Pas de Socket.IO** ni de bibliothèque qui masque la technique utilisée (polling court, long polling, SSE ou WebSocket doivent rester visibles dans le code).
4. **Commente en français le « pourquoi »** : en tête de module, quelle technique, pourquoi elle est adaptée, quelles optimisations (débit ou fréquence). C'est ce qui est évalué à l'oral.
5. **Vérifie avant de terminer** : `npm run typecheck` doit passer ; teste le comportement avec `npm run dev` (+ `npm run simulate`).
6. **Après un changement significatif** (module, API, message réseau, dépendance, convention), mets à jour `docs/MAP.md` : corrige ce qui est faux, coche/complète « À compléter ». Pas d'historique, pas de secret.
7. Les maquettes de référence sont dans `docs/maquettes/` : l'état « connexion perdue » (bandeau orange + contenu grisé) et la perception des mises à jour (flash, badge, « mis à jour il y a X s ») doivent y correspondre.
