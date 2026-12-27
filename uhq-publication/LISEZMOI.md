# Agent de publication @uhq.ia

Tu déposes une vidéo dans `a-poster`. L'agent la contrôle, choisit le prochain jour libre à 18 h 30 et la programme sur TikTok avec Buffer.

**Pour l'instant, il est en mode test : il fait tout, sauf envoyer.** Il écrit ce qu'il aurait fait.

## Déposer une vidéo

Regarde-la en entier, puis mets un dossier par vidéo dans `a-poster` :

```
a-poster/01-prompt-vague/
  video.mp4        obligatoire
  legende.txt      le texte du post
  couverture.png   facultatif
  prompt.txt       facultatif
```

Il te faut une vidéo verticale de 1080 × 1920, de 5 à 60 secondes, en H.264 avec un son AAC.

## Où regarder

| Dossier | Ce qu'il contient |
|---|---|
| `a-poster` | ce qui attend son tour, ou ton accord |
| `programme` | ce qui est chez Buffer, avec une date |
| `publie` | ce qui est en ligne |
| `a-corriger` | ce qui est refusé. La raison est dans `raison.txt` |

`journal.csv` garde une ligne par vidéo. Tu peux l'ouvrir dans Excel, mais ferme-le ensuite : l'agent n'envoie rien tant qu'il ne peut pas y écrire.

## Les commandes

```bash
node agent.mjs etat
```

```bash
node agent.mjs pause
```

```bash
node agent.mjs reprendre
```

- `etat` : ce qui est programmé, publié ou bloqué.
- `pause` : plus aucun envoi. Il liste aussi les vidéos déjà chez Buffer : celles-là sortiront quand même, sauf si tu les supprimes dans Buffer.
- `reprendre` : l'agent repart.

`node agent.mjs` tout seul fait un passage tout de suite.

## Ton accord

Tant que l'IA est coupée, chaque vidéo attend ton accord : renomme `attend-ton-accord.txt` en `accord.txt` dans son dossier.

Avec l'IA (`"regard_ia": true`), Claude regarde 6 images de la vidéo. S'il a un doute, elle va dans `a-corriger`. Sinon, elle part toute seule. Il écrit aussi la légende si elle manque.

## Les réglages (`reglages.json`)

| Réglage | Ce qu'il fait |
|---|---|
| `mode` | `"test"` : rien n'est envoyé. `"reel"` : envoi automatique |
| `jours`, `heures` | quand publier. Deux heures = deux vidéos par jour |
| `delai_minutes` | 30 : une vidéo déposée après 18 h passe au lendemain |
| `en_attente_max` | 9 : le nombre de vidéos en attente chez Buffer |
| `stock_bas` | 2 : en dessous, l'agent te prévient |
| `legende_max`, `hashtags` | pour les légendes écrites par l'IA |
| `regard_ia` | `true` ou `false` |

## Sécurité

- La clé Buffer va dans un fichier `.env`, sur ton ordinateur. Regarde `.env.exemple`.
- L'agent agit seulement sur @uhq.ia, et s'arrête si Buffer montre un autre compte.
- Il ne supprime jamais une vidéo et ne la publie jamais deux fois : il reconnaît le fichier, même renommé.

## Vérifier que tout marche

```bash
node --test
```
