import type {Contenu} from '../src/types';

// Les règles d'abord, les phrases à la fin : dans l'ordre du brief, l'IA prenait les règles pour des phrases (tests-prompts/video-6.md).
const prompt = `Crée une page animée en 3D, 1080 × 1920.
Un seul mouvement : chaque mot monte
et passe de flou à net.
Une forme de chaque plan devient le suivant.
Fond bleu, texte blanc, une couleur vive.
Chaque phrase reste lisible 1 seconde.
Mes phrases : [une idée par ligne]`;

// Le début du prompt, en grand : il se lit d'un coup d'œil, et ses lettres font le reste de la vidéo.
const debut = `Crée une page
animée en 3D […]
chaque mot monte
et passe de flou
à net. […]`;

export default {
  numero: 6,
  plans: [
    {type: 'prompt', geste: 'voyage', debut: 0, fin: 3, texte: debut, titre: "Cette vidéo\nvient d'un prompt"},
    {type: 'phrase', geste: 'voyage', debut: 3, fin: 7, texte: '1 idée\npar phrase', motFort: '1 idée'},
    {type: 'phrase', geste: 'voyage', debut: 7, fin: 11, texte: '1 seul\nmouvement\ndu début à la fin', motFort: 'mouvement', ecart: {ecart: 1}},
    {type: 'phrase', geste: 'voyage', debut: 11, fin: 15, texte: 'Chaque mot\narrive quand\ntu le dis', motFort: 'tu le dis'},
    {type: 'comparaison', geste: 'voyage', debut: 15, fin: 18, diapos: ['Sans ces règles,', 'c’est un\ndiaporama.']},
    {type: 'fin', debut: 18, fin: 23, fil: 'entoure', titre: 'Mets pause', texte: prompt, note: 'Change la dernière ligne,\nenvoie tout à ton IA, ouvre la page\net enregistre ton écran.'},
  ],
  // La voix off : quand chaque phrase commence, et ce qu'elle dit. scripts/voix.py l'enregistre.
  voix: [
    [0.3, 'Cette vidéo a commencé par un prompt.'], // le temps de voir le prompt entier avant qu'il s'envole
    [3.1, 'Un. Une seule idée par phrase.'],
    [7.1, 'Deux. Un seul mouvement, du début à la fin.'],
    [11.1, 'Trois. Chaque mot arrive quand tu le dis.'],
    [15.1, 'Enlève ces règles, et ça devient un diaporama.'],
    [18.2, 'Mets pause, et change juste le texte.'],
  ],
  prompt,
  legende: `Change le texte, garde les règles. Montre-moi ce que ça donne.

Cette vidéo a commencé par un prompt : une demande écrite à une IA. Mes 3 règles : une seule idée par phrase, un seul mouvement du début à la fin, et chaque mot arrive quand tu le dis.

À copier, avec tes phrases à la dernière ligne :

${prompt}

L'IA te donne une page. Ouvre-la, puis enregistre ton écran. Ce sera plus simple que cette vidéo, mais les règles sont les mêmes.

#motiondesign #prompt #ia #intelligenceartificielle #animation`,
  couverture: 1.53,
} satisfies Contenu;
