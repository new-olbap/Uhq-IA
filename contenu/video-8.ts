import type {Contenu} from '../src/types';

const prompt = `Écris un mot pour mes voisins :
je fais une fête samedi.
Donne-moi 3 versions très différentes :
change l'idée, pas seulement les mots.
10 mots maximum chacune.`;

const mention = 'Exemple inventé';

export default {
  numero: 8,
  plans: [
    // La feuille froissée et les trois mots sont les vraies réponses, gardées dans tests-prompts/video-8.md. Coupées, jamais retouchées.
    {
      type: 'phrase',
      geste: 'jette',
      debut: 0,
      fin: 2.2,
      texte: "Jette\nla première\nréponse de l'IA",
      motFort: 'Jette',
      feuille: "Chers voisins,\nJe fais une fête chez moi\nce samedi. Il y aura sans doute\nun peu de bruit, et je m'en excuse\nd'avance. […]",
      mention,
    },
    {type: 'prompt', debut: 2.2, fin: 5.6, texte: 'Écris un mot pour mes voisins\u00a0: je fais une fête samedi.', mention},
    {type: 'prompt', debut: 5.6, fin: 8.2, titre: 'Demande\n3 versions', texte: 'Donne-moi 3 versions très différentes\u00a0:', mention},
    {type: 'prompt', debut: 8.2, fin: 11.1, titre: "Change l'idée,\npas les mots", texte: "change l'idée, pas seulement les mots.\n10 mots maximum chacune.", mention},
    {
      type: 'pile',
      geste: 'choix',
      debut: 11.1,
      fin: 20.2,
      titre: 'Laquelle\u00a0?',
      feuilles: [
        {nom: '1. Inviter', texte: 'Samedi,\nje fais une fête.\nPassez prendre\nun verre\u00a0!', dit: 'une'},
        {nom: '2. Rassurer', texte: 'Fête samedi.\nTrop de bruit\u00a0?\nSonnez,\nje baisse le son.', dit: 'deux'},
        {nom: '3. Échanger', texte: 'Samedi,\nfête chez moi.\nDimanche,\ncroissants\nchez vous.\nMarché conclu\u00a0?', dit: 'trois'},
      ],
      mention,
    },
    {type: 'fin', debut: 20.2, fin: 24.8, fil: 'elastique', titre: 'Mets pause', texte: prompt, note: 'Ajoute ces 3 lignes à ta demande.', mention},
  ],
  // La voix off : quand chaque phrase commence, et ce qu'elle dit. scripts/voix.py l'enregistre.
  voix: [
    [0.05, "Jette la première réponse de l'IA."],
    [2.3, 'Écris un mot pour mes voisins : je fais une fête samedi.'],
    [5.7, 'Demande trois versions.'],
    [8.3, "Change l'idée, pas les mots."],
    [11.4, 'La une invite.'],
    [13.5, 'La deux rassure.'],
    [15.7, 'La trois négocie.'],
    [18.3, 'Tu prends laquelle ?'],
    [20.4, 'Mets pause, et ajoute ça à ta demande.'],
  ],
  prompt,
  legende: `1, 2 ou 3 ? Dis-moi laquelle tu colles dans ton hall.

Demande une seule réponse à l'IA, et tu reçois souvent le mot que tout le monde a déjà lu. Demande-lui 3 versions, avec 3 idées différentes : là, tu choisis.

À copier, avec ta demande à la place des deux premières lignes :

${prompt}

Les 3 mots de la vidéo sont les vraies réponses de l'IA. Attention, la 3 t'engage à payer les croissants.

#prompt #ia #intelligenceartificielle #astuce #redaction`,
  couverture: 1.5,
} satisfies Contenu;
