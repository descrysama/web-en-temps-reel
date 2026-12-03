# Maquettes (wireframes basse fidélité)

Une maquette par fonctionnalité. Chacune montre :

- les **zones mises à jour en direct** (cadre orange pointillé) ;
- l'**état « connexion perdue »** (bandeau orange, contenu grisé = dernier état connu) ;
- la **façon dont l'utilisateur perçoit la mise à jour** (flash, badge, « mis à jour il y a 20 s », vibration…) ;
- des **annotations numérotées** qui expliquent chaque zone.

| # | Fonctionnalité | Technique | Fichier |
|---|---|---|---|
| 1 | Table de marque | WebSocket | [1-table-de-marque.svg](1-table-de-marque.svg) |
| 2 | Score live | SSE | [2-score-live.svg](2-score-live.svg) |
| 3 | Tribune live (réactions + chat) | WebSocket | [3-tribune-live.svg](3-tribune-live.svg) |
| 4 | Classement des poules | Polling court | [4-classement.svg](4-classement.svg) |
| 5 | Convocation sur le terrain | Long polling | [5-convocation.svg](5-convocation.svg) |
| 6 | Validation du score final | Long polling | [6-validation-score.svg](6-validation-score.svg) |

## Utiliser les fichiers

- **Voir** : ouvrir le SVG dans un navigateur (ou directement sur GitHub).
- **Modifier** : glisser-déposer le SVG dans Figma, il devient un calque éditable.
- **Exporter en PDF** pour le livrable : ouvrir le SVG dans le navigateur, puis Ctrl+P → « Enregistrer en PDF » (orientation paysage).

## Aperçu

![Table de marque](1-table-de-marque.svg)
![Score live](2-score-live.svg)
![Tribune live](3-tribune-live.svg)
![Classement](4-classement.svg)
![Convocation](5-convocation.svg)
![Validation du score](6-validation-score.svg)
