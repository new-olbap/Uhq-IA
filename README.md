# Uhq-IA

Les vidéos TikTok de @uhq.ia. Un seul modèle, et un petit fichier de contenu par vidéo.

| Dossier | Ce qu'il contient |
|---|---|
| `contenu/` | Un fichier par vidéo : les plans, la voix, le prompt, la légende, le moment de la couverture |
| `src/` | Le modèle : le studio 3D, les couleurs, les plans, les gestes |
| `public/` | Le logo, les polices, les bruitages et les voix |
| `livraison/` | Les vidéos finies, et les textes à dire si tu veux ta propre voix |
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

`scripts/voix.py` dit les phrases de `contenu/video-N.ts` et relève le moment de chaque mot. Les images suivent ces moments. La voix est une voix de synthèse, celle du modèle Kokoro : licence Apache 2.0, usage professionnel compris.

```bash
python3 -m venv travail/venv && travail/venv/bin/pip install onnxruntime==1.29.0 sherpa-onnx==2.0.4 numpy==2.5.3 misaki==0.7.4 espeakng-loader==0.2.4 phonemizer-fork==3.3.2
```

```bash
mkdir -p travail/modeles && for m in tts-models/kokoro-multi-lang-v1_0 asr-models/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8; do curl -L "https://github.com/k2-fsa/sherpa-onnx/releases/download/$m.tar.bz2" | tar -xj -C travail/modeles; done
```

```bash
travail/venv/bin/python scripts/voix.py 7
```

Les bruitages sont fabriqués par `scripts/sons.py`.
