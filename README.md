# Uhq-IA

Les vidéos TikTok de @uhq.ia. Un seul modèle, et un petit fichier de contenu par vidéo.

| Dossier | Ce qu'il contient |
|---|---|
| `contenu/` | Un fichier par vidéo : les plans, la voix, le prompt, la description TikTok, le moment de la couverture |
| `src/` | Le modèle : le studio 3D, les couleurs, les plans, les gestes |
| `public/` | Le logo, les polices, les bruitages et les voix |
| `livraison/` | Pour chaque vidéo : la vidéo finie, sa couverture, sa description TikTok (`legende.txt`) et son prompt. Et le texte de tous les plans, à corriger |
| `tests-prompts/` | Les vraies réponses obtenues avec chaque prompt |

## Fabriquer une vidéo

Pour une nouvelle vidéo : copie un fichier de `contenu/`, change-le, ajoute son nom dans `src/index.tsx`, fabrique sa voix (plus bas), puis lance :

```bash
npm ci
```

```bash
node scripts/rendre.mjs 7
```

Sans carte graphique, compte une minute de calcul par seconde de vidéo. Sous Linux, il faut d'abord Mesa :

```bash
apt-get install -y libegl1 libegl-mesa0 libgl1-mesa-dri
```

Pour un essai rapide des trois premières secondes, en petit, dans `travail/` :

```bash
node scripts/rendre.mjs 1 '{"ambiance":"citron","echelle":0.4,"prises":8}' 0-89
```

## Changer les couleurs

Elles sont toutes dans `src/ambiances.ts` : `citron` (bleu et citron vert), `menthe` et `nuit`. Celle des vidéos est choisie en haut de `src/index.tsx`. Si le fond n'est plus bleu, change aussi la ligne « Fond bleu » dans le prompt de `contenu/video-6.ts`.

## La voix off

`scripts/voix.py` dit les phrases de `contenu/video-N.ts` et relève le moment de chaque mot. Les images suivent ces moments. C'est une voix d'homme de synthèse : `scripts/voix.wav` en donne trois secondes, et le modèle VoxCPM2 dit tous les textes avec elle (licence Apache 2.0, usage professionnel compris). Un second modèle écoute le résultat : il cale les mots et fait relire une phrase mal dite. Si une phrase est juste mais sonne mal, mets au bout de sa ligne le numéro d'une autre lecture, de 61 à 64 : `[3.1, 'Le chatbot te répond.', 63]`.

Cette voix n'est l'enregistrement de personne. Elle vient d'une description donnée à VoxCPM2 : « Energetic young French male content creator, clear friendly voice, natural intonation, a bit of enthusiasm ».

Il faut Python 3.12, 5 Go de disque et 11 Go de mémoire libres. Une lecture prend environ 3 minutes.

```bash
python3 -m venv travail/venv && travail/venv/bin/pip install voxcpm==2.0.3 torch==2.9.1 torchaudio==2.9.1 transformers==4.57.3 misaki==0.9.4 phonemizer-fork==3.3.2 espeakng-loader==0.2.4
```

```bash
for m in openbmb/VoxCPM2 Cnam-LMSSC/wav2vec2-french-phonemizer; do d="travail/modeles/$(basename "$m" | tr A-Z a-z)"; travail/venv/bin/hf download "$m" --local-dir "$d"; done
```

```bash
sed -i.bak 's/bfloat16/float32/' travail/modeles/voxcpm2/config.json
```

```bash
travail/venv/bin/python scripts/voix.py 7
```

Les bruitages sont fabriqués par `scripts/sons.py`.
