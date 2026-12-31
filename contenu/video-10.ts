import type {Contenu} from '../src/types';

const prompt = `Tu ne me connais pas.
Voici mon slogan :
« Ici, les chutes finissent bien. »
Qu'est-ce que je vends, d'après toi ?
Donne 3 réponses,
la plus probable d'abord.`;

const mention = 'Exemple inventé';

export default {
  numero: 10,
  plans: [
    {type: 'phrase', geste: 'bande', debut: 0, fin: 3.2, texte: 'Ton IA\nen sait\ntrop', motFort: 'IA', ecart: {ecart: 0.3, max: 2.9}},
    {type: 'prompt', debut: 3.2, fin: 9.4, titre: 'Nouvelle\nconversation', texte: 'Tu ne me connais pas.\nVoici mon slogan\u00a0:\n«\u00a0Ici, les chutes\nfinissent bien.\u00a0»', mention},
    {type: 'prompt', debut: 9.4, fin: 11.9, titre: 'Demande-lui\nce que tu vends', texte: "Qu'est-ce que je vends, d'après toi\u00a0?\nDonne 3 réponses,\nla plus probable d'abord.", mention},
    // Le slogan et les réponses sont les vrais textes de l'IA, gardés dans tests-prompts/video-10.md (essai 1). Coupés, jamais retouchés.
    {
      type: 'pile',
      geste: 'devine',
      debut: 11.9,
      fin: 21,
      enseigne: ['«\u00a0Ici, les chutes', 'finissent bien.\u00a0»'],
      question: "Qu'est-ce que\nje vends\u00a0?",
      chutes: [
        {objet: 'bouton', texte: 'Des objets fabriqués\nà partir de chutes\nde tissu […]', dit: 'chutes'},
        {objet: 'mousqueton', texte: "Des séances\nd'escalade […]", dit: "l'escalade"},
        {objet: 'micro', texte: "Des spectacles\nd'humour, […]", dit: "l'humour"},
      ],
      verite: 'Raté. Je répare\ndes téléphones.',
      ajout: 'de téléphone',
      trouve: {texte: 'La réparation\nde téléphones, […]', dit: 'elle'},
      mention,
    },
    {type: 'fin', debut: 21, fin: 25, fil: 'oeil', titre: 'Mets pause', texte: prompt, note: 'Remplace le slogan par le tien.', mention},
  ],
  // La voix off : quand chaque phrase commence, et ce qu'elle dit. scripts/voix.py l'enregistre.
  voix: [
    [0.05, 'Ton IA en sait trop.'],
    [1.5, "Teste ton slogan à l'aveugle."],
    [3.3, 'Ouvre une nouvelle conversation.'],
    [4.9, 'Tu ne me connais pas. Voici mon slogan : ici, les chutes finissent bien.'],
    [9.5, 'Demande-lui ce que tu vends.'],
    [12.15, 'Des chutes de tissu ?'],
    [13.6, "De l'escalade ?"],
    [14.95, "De l'humour ?"],
    [16.3, 'Raté. Je répare des téléphones.'],
    [18.4, 'Deux mots de plus, et elle trouve.'],
    [21.1, 'Mets pause, et fais le test.'],
  ],
  prompt,
  legende: `Tu aurais deviné, toi ?

L'IA qui a écrit ton slogan sait déjà ce que tu vends. Tes clients, non. Ouvre une nouvelle conversation, qui ne sait rien de toi, et demande-lui ce qu'elle comprend. Si elle se trompe, change un mot et recommence.

À copier, avec ton slogan entre les guillemets :

${prompt}

Si ton IA garde des souvenirs de toi, ouvre plutôt une discussion temporaire.
Les réponses de la vidéo sont les vraies réponses de l'IA.

#prompt #ia #intelligenceartificielle #slogan #entrepreneur`,
  couverture: 2.57,
} satisfies Contenu;
