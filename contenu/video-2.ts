import type {Contenu} from '../src/types';

const prompt = `Avant de répondre,
pose-moi les questions
qui te manquent :
3 maximum, en une seule fois.
Attends mes réponses.
N'invente rien.`;

export default {
  numero: 2,
  plans: [
    {type: 'phrase', geste: 'boucle', debut: 0, fin: 3, texte: 'Ajoute\ncette phrase\nà tous tes prompts', motFort: 'cette phrase', ecart: {ecart: 0.95}},
    {type: 'prompt', debut: 3, fin: 7, deja: 'Écris une annonce\npour vendre mon vélo.', texte: 'Avant de répondre,\npose-moi les questions\nqui te manquent.', entoure: 'pose-moi les questions'},
    // Extraits des vraies réponses, gardées dans tests-prompts/video-2.md. Coupées, jamais retouchées.
    {
      type: 'pile',
      geste: 'questions',
      debut: 7,
      fin: 8.7,
      titre: "Au lieu d'une\nlongue réponse",
      longue: `Voici une annonce prête à compléter, il suffit de remplacer les éléments entre crochets :
Vélo [type : ville / VTT / route / électrique] [marque et modèle] – Taille [S/M/L] – [prix]\u00a0€
Bonjour,
Je vends mon vélo [marque et modèle], acheté en [année] et en [bon / très bon] état.
Caractéristiques
- Taille du cadre : [taille], convient pour une personne de [1,65 m à 1,78 m]
- Roues : [26 / 27,5 / 28 / 29] pouces
- Vitesses : [nombre]
- Freins : [à disque / à patins]
- Couleur : [couleur]
État et entretien
- Dernière révision : [date]
- Pièces changées récemment : [pneus, chaîne, plaquettes…]
- Défauts à signaler : [rayures, usure… ou «\u00a0aucun\u00a0»]
Inclus dans la vente : [antivol, éclairage, porte-bagages, facture…]
Raison de la vente : [déménagement, changement de vélo, manque d'utilisation…]
Prix : [prix]\u00a0€ [ferme / à débattre]
Vélo visible et essayable à [ville / quartier]. Remise en main propre de préférence.`,
    },
    {
      type: 'pile',
      geste: 'questions',
      debut: 8.7,
      fin: 11,
      titre: "L'IA\nte demande",
      questions: [
        {titre: '1. Le vélo', texte: 'quel type…, taille… ?', reponse: 'VTT, taille M.'},
        {titre: '2. Son état', texte: 'quels sont les défauts… ?', reponse: 'Bon état, freins neufs.'},
        {titre: '3. La vente', texte: 'quel prix…, dans quelle ville… ?', reponse: '150 €, à Lyon.'},
      ],
    },
    {type: 'pile', geste: 'questions', debut: 11, fin: 13, titre: 'Tu réponds\nen 3 mots', mention: 'Exemple inventé'},
    {
      type: 'pile',
      geste: 'questions',
      debut: 13,
      fin: 15,
      titre: 'Le résultat\nte ressemble',
      resultat: {
        titre: 'VTT taille M,\nfreins neufs – 150 €',
        texte: 'Bonjour,\nJe vends mon VTT, taille M, en bon état. Les freins sont neufs.\nPrix : 150 €\nVélo à récupérer à Lyon. […]',
        forts: ['VTT taille M', 'freins neufs', '150 €'],
      },
      mention: 'Exemple inventé',
    },
    {type: 'fin', debut: 15, fin: 19, fil: 'signet', titre: 'Enregistre', texte: prompt},
  ],
  // La voix off : quand chaque phrase commence, et ce qu'elle dit. scripts/voix.py l'enregistre.
  voix: [
    [0.05, 'Ajoute cette phrase à tous tes prompts.'],
    [3.1, 'Avant de répondre, pose-moi les questions qui te manquent.'],
    [7.1, "Au lieu d'inventer, l'IA te demande ce qu'elle ne sait pas."],
    [11.05, 'Tu réponds en trois mots.'], // tôt, pour laisser le temps de lire les réponses
    [12.9, 'Le résultat te ressemble.'],
    [15.2, 'Enregistre, et essaie sur ton prochain prompt.'],
  ],
  prompt,
  legende: `Une phrase à garder dans tes notes.

Colle-la à la fin de ce que tu demandes à l'IA (ton prompt). Au lieu de deviner, elle te pose d'abord ses questions. Tu réponds en 3 mots, et le résultat te ressemble.

À copier :

${prompt}

Tu l'essaies sur quoi en premier ?

#prompt #ia #intelligenceartificielle #astuces`,
  couverture: 1.8,
} satisfies Contenu;
