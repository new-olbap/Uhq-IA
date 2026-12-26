# Agent de publication UHQ IA

Tu déposes un dossier dans `a-poster`. L'agent contrôle la vidéo, la programme dans Buffer et te prévient.

**Aujourd'hui, l'agent est en mode test : il n'envoie rien.**

## Déposer une vidéo

Crée un dossier dans `a-poster`, par exemple `01-prompt-vague`, avec :

- `video.mp4` : obligatoire, 1080 × 1920, 5 à 60 secondes, H.264 et AAC, moins de 100 Mo ;
- `legende.txt` : obligatoire tant que la partie IA est coupée ;
- `prompt.txt` : facultatif ;
- `couverture.png` : facultatif. TikTok refuse les images de couverture. L'agent cherche donc l'instant de la vidéo qui ressemble à ton image.

L'agent attend 2 minutes sans changement avant de toucher un dossier.

## Les commandes

À lancer depuis ce dossier :

| Commande | Effet |
|---|---|
| `python agent.py etat` | ce qui est programmé, publié ou bloqué |
| `python agent.py pause` | plus aucun envoi, et la liste de ce qui partira quand même |
| `python agent.py reprendre` | fin de la pause |
| `python agent.py accord 01-prompt-vague` | montre la vidéo, la légende, le compte et l'heure, puis attend ton « oui » |
| `python agent.py passage` | un passage tout de suite |

## Les réglages (`reglages.json`)

| Réglage | Sens |
|---|---|
| `mode_test` | `true` : l'agent écrit ce qu'il aurait fait, sans rien envoyer |
| `automatique` | `false` : chaque vidéo attend ta commande `accord` |
| `jours`, `heure`, `heure_limite` | le calendrier, à l'heure de Paris |
| `etiquette_ia` | étiquette TikTok « fait avec l'IA » |
| `etiquette_promo_ma_marque` | étiquette TikTok « contenu promotionnel » |
| `ia_active` | `true` : une IA regarde 6 images et écrit les légendes manquantes (payant) |

Quand `ia_active` vaut `false`, personne ne regarde les images : chaque vidéo attend ton accord, même si `automatique` vaut `true`.

## Si quelque chose bloque

- Une vidéo dans `a-corriger` : lis `raison.txt`, corrige, puis remets le dossier dans `a-poster`.
- `journal.csv` : tu peux l'ouvrir, mais ferme-le sans l'enregistrer. Excel peut changer les dates.
- Ta clé Buffer va dans `.env` (copie de `.env.exemple`). Ne la montre à personne.

## Installation

Il faut Python 3.11 ou plus récent et ffmpeg. Sous Windows, ajoute `python -m pip install tzdata` (les fuseaux horaires).
Pour la partie IA seulement : `python -m pip install anthropic`.

Tests : `python test_agent.py -v`
