# Uhq-IA

Les vidéos TikTok de @uhq.ia. Un seul modèle, et un petit fichier de contenu par vidéo.

| Dossier | Ce qu'il contient |
|---|---|
| `contenu/` | Un fichier par vidéo : les plans, la voix, le prompt, la description TikTok, le moment de la couverture |
| `src/` | Le modèle : le studio 3D, les couleurs, les plans, les gestes |
| `public/` | Le logo, les polices, les bruitages et les voix |
| `livraison/` | Pour chaque vidéo : la vidéo finie, sa couverture, sa description TikTok (`legende.txt`) et son prompt. Et le texte de tous les plans des six premières, à corriger |
| `tests-prompts/` | Les vraies réponses obtenues avec chaque prompt |

## Fabriquer une vidéo

Une seule commande installe tout, sur un Linux neuf (Ubuntu) avec 10 Go de disque et 11 Go de mémoire libres. Elle prend quelques minutes :

```bash
bash scripts/preparer.sh
```

Ensuite, dans l'ordre. Remplace partout `N` par le numéro de la vidéo.

1. **L'idée.** Une seule chose à apprendre, utile tout de suite, et pas déjà montrée dans `contenu/`.
2. **Le prompt, essayé pour de vrai.** Envoie-le à une IA dans une conversation neuve, qui n'a rien lu de ce projet. Garde ses réponses brutes dans `tests-prompts/video-N.md`, comme pour les autres vidéos. Si la différence ne saute pas aux yeux, change d'idée.
3. **Le contenu.** Copie le fichier de `contenu/` le plus proche, change-le, et ajoute-le dans `src/index.tsx`. Les images suivent la voix : chaque mot d'une accroche ou de la première demande doit être dit. Sinon, le calcul s'arrête et donne le mot qui manque. Avant « : », « ? », « ! », et à l'intérieur des guillemets, mets une espace insécable (`\u00a0`) : sinon le signe compte pour un mot à dire.
4. **La voix** (3 minutes par lecture, quatre lectures au plus) :

   ```bash
   travail/python/bin/python scripts/voix.py N
   ```

5. **L'essai**, en petit, dans `travail/`. On peut n'en calculer qu'un morceau, ici les trois premières secondes :

   ```bash
   node scripts/rendre.mjs N '{"echelle":0.4,"prises":8}' 0-89
   ```

6. **La vidéo finie**, dans `livraison/video-N/`. Sans carte graphique, compte une minute de calcul par seconde de vidéo :

   ```bash
   node scripts/rendre.mjs N
   ```

   Les contrôles qui se mesurent se font tout seuls : `scripts/controler.mjs` refuse la vidéo si l'un d'eux échoue.
7. **Le regard.** Ouvre les planches que le contrôle laisse dans `travail/`, image par image. Rien de coupé ni de caché, aucune faute, tout se lit à la taille d'un téléphone, et on comprend sans le son. Au moindre doute, corrige et recommence.
8. **L'envoi.** Enregistre et pousse sur la même branche. L'agent de `uhq-publication/` va y chercher la vidéo, et la range dans `videos-pretes`. Il ne la publie pas : c'est toi qui la regardes et la mets dans `a-poster`. Il ne prend chaque numéro qu'une fois : une vidéo corrigée après l'envoi reçoit un nouveau numéro.

### Les règles de toutes les vidéos

- De 19 à 25 secondes, en vertical. Trois lignes au plus par titre. Les textes tiennent entre 80 et 940 pixels en largeur, et entre 200 et 1500 en hauteur : le reste est caché par TikTok.
- L'accroche se lit dès la première image et bouge dès la deuxième. Ensuite, quelque chose change toutes les 2 secondes, et ce qu'on lit reste net au moins 1 seconde.
- Une seule chose en vert à la fois : celle à regarder.
- Une accroche et un dessin de fin différents de la vidéo d'avant. Une nouvelle accroche est un fichier de `src/gestes/`, un nouveau dessin une fonction de `src/plans/signatures.ts`.
- Bruitages discrets, pas de musique, logo seulement à la fin.
- « Exemple inventé » s'affiche (`mention`) dès qu'un client, un chiffre ou un message est inventé.
- Les réponses de l'IA sont coupées avec […], jamais retouchées.
- Jamais de résultat, d'avis, de client ou de temps gagné inventés. Jamais de vraie donnée, ni d'entreprise citée sans son accord. Jamais de copie d'une vidéo, d'une interface ou d'une marque.
- Ni dégradé violet, ni robot, ni emoji, ni particules.

## Changer les couleurs

Elles sont toutes dans `src/ambiance.ts`. Si le fond n'est plus bleu, change aussi la ligne « Fond bleu » dans le prompt de `contenu/video-6.ts`.

## La voix off

`scripts/voix.py` dit les phrases de `contenu/video-N.ts` et relève le moment de chaque mot. Les images suivent ces moments. C'est une voix d'homme de synthèse : `scripts/voix.wav` en donne trois secondes, et le modèle VoxCPM2 dit tous les textes avec elle (licence Apache 2.0, usage professionnel compris). Un second modèle écoute le résultat : il cale les mots et fait relire une phrase mal dite. Si une phrase est juste mais sonne mal, mets au bout de sa ligne le numéro d'une autre lecture, de 61 à 64 : `[3.1, 'Le chatbot te répond.', 63]`.

Cette voix n'est l'enregistrement de personne. Elle vient d'une description donnée à VoxCPM2 : « Energetic young French male content creator, clear friendly voice, natural intonation, a bit of enthusiasm ».

Les versions exactes de tous les outils sont dans `scripts/voix-conda.txt` et `scripts/voix-pip.txt` : avec elles, le même texte redonne exactement le même son.

Les bruitages sont fabriqués par `scripts/sons.py`.
