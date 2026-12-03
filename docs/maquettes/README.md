# Maquettes (wireframes basse fidélité)

Une maquette par fonctionnalité. Chacune montre :

- les **zones mises à jour en direct** (cadre orange pointillé) ;
- l'**état « connexion perdue »** (bandeau orange, contenu grisé = dernier état connu) ;
- la **façon dont l'utilisateur perçoit la mise à jour** (flash, badge, « mis à jour il y a 20 s », vibration…) ;
- des **annotations numérotées** qui expliquent chaque zone.

| # | Fonctionnalité | Technique | Image (présentation) | Source modifiable |
|---|---|---|---|---|
| 1 | Table de marque | WebSocket | [1-table-de-marque.png](1-table-de-marque.png) | [SVG](1-table-de-marque.svg) |
| 2 | Score live | SSE | [2-score-live.png](2-score-live.png) | [SVG](2-score-live.svg) |
| 3 | Tribune live (réactions + chat) | WebSocket | [3-tribune-live.png](3-tribune-live.png) | [SVG](3-tribune-live.svg) |
| 4 | Classement des poules | Polling court | [4-classement.png](4-classement.png) | [SVG](4-classement.svg) |
| 5 | Convocation sur le terrain | Long polling | [5-convocation.png](5-convocation.png) | [SVG](5-convocation.svg) |
| 6 | Validation du score final | Long polling | [6-validation-score.png](6-validation-score.png) | [SVG](6-validation-score.svg) |

## Utiliser les fichiers

- **Présenter** : ouvrir les PNG (haute définition, 2x), ils s'affichent partout.
- **Voir le SVG** : l'ouvrir dans un navigateur (ou directement sur GitHub).
- **Modifier** : glisser-déposer le SVG dans Figma, il devient un calque éditable.
- **Exporter en PDF** pour le livrable : ouvrir le SVG dans le navigateur, puis Ctrl+P → « Enregistrer en PDF » (orientation paysage).
- **Après une modification d'un SVG**, régénérer son PNG (export PNG depuis Figma ou capture du navigateur) pour que les deux restent identiques.

## Aperçu

![Table de marque](1-table-de-marque.png)
![Score live](2-score-live.png)
![Tribune live](3-tribune-live.png)
![Classement](4-classement.png)
![Convocation](5-convocation.png)
![Validation du score](6-validation-score.png)
