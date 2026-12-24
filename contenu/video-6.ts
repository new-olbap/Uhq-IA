import type {Contenu} from '../src/types';

// Les règles d'abord, les phrases à la fin : dans l'ordre du brief, l'IA prenait les règles pour des phrases (tests-prompts/video-6.md).
const prompt = `Crée une page animée verticale, 1080 × 1920.
Un seul mouvement : chaque mot monte
et passe de flou à net.
Une forme de chaque plan devient le suivant.
Fond noir, texte blanc, une seule couleur vive.
Chaque phrase reste lisible 1 seconde.
Mes phrases : [une idée par ligne]`;

export default {
  numero: 6,
  plans: [
    {type: 'prompt', geste: 'voyage', debut: 0, fin: 3, fond: 'encre', texte: prompt, titre: "Cette vidéo\nvient d'un prompt"},
    {type: 'phrase', geste: 'voyage', debut: 3, fin: 7, fond: 'encre', texte: '1 idée\npar phrase', motFort: '1 idée'},
    {type: 'phrase', geste: 'voyage', debut: 7, fin: 11, fond: 'encre', texte: '1 seul\nmouvement\ndu début à la fin', motFort: 'mouvement'},
    // « Trois. Chaque mot arrive quand tu le dis. » : à recaler sur la vraie voix.
    {type: 'phrase', geste: 'voyage', debut: 11, fin: 15, fond: 'encre', texte: 'Chaque mot\narrive quand\ntu le dis', motFort: 'tu le dis', mots: [0.5, 0.85, 1.25, 1.7, 2.1, 2.3, 2.5]},
    {type: 'comparaison', geste: 'voyage', debut: 15, fin: 18, fond: 'encre', raccord: 'coupe', diapos: ['Sans ces règles,', 'c’est un\ndiaporama.']},
    {type: 'fin', debut: 18, fin: 23, fond: 'papier', titre: 'Mets pause', texte: prompt, note: 'Change la dernière ligne,\nenvoie tout à ton IA, ouvre la page\net enregistre ton écran.'},
  ],
  prompt,
  legende: 'Change le texte, garde les règles. Montre-moi ce que ça donne.',
  couverture: 1.2,
} satisfies Contenu;
