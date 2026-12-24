# Uhq-IA

Les vidéos TikTok de @uhq.ia. Un seul modèle, et un petit fichier de contenu par vidéo.

| Dossier | Ce qu'il contient |
|---|---|
| `contenu/` | Un fichier par vidéo : les plans, le prompt, la légende, le moment de la couverture |
| `src/` | Le modèle : le trait, les plans, les gestes |
| `livraison/` | Les vidéos finies, et les textes à enregistrer |
| `tests-prompts/` | Les vraies réponses obtenues avec chaque prompt |

Pour faire une nouvelle vidéo : copie un fichier de `contenu/`, change-le, ajoute son nom dans `src/index.tsx`, puis lance :

```bash
npm ci
```

```bash
node scripts/rendre.mjs 7
```

Un rendu final prend environ une demi-minute par seconde de vidéo. Les bruitages sont fabriqués par `scripts/sons.py`.
