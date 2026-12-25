import type {Contenu} from '../src/types';

const prompt = `Écris un message à mon client.
Client : sa commande a 2 jours de retard.
But : qu'il patiente jusqu'à vendredi.
Ton : simple et honnête.
Limite : 4 phrases, aucune promesse
que je ne t'ai pas donnée.`;

export default {
  numero: 1,
  plans: [
    {type: 'phrase', debut: 0, fin: 3, texte: 'Ton prompt\nest trop\nvague', motFort: 'vague', geste: 'vague'},
    {type: 'prompt', debut: 3, fin: 7, texte: 'Écris un message à mon client.', questions: ['qui ?', 'pourquoi ?', 'quel ton ?']},
    {type: 'prompt', debut: 7, fin: 10, titre: '1. À qui ?', texte: 'Client : sa commande a 2 jours de retard.', mention: 'Exemple inventé'},
    {type: 'prompt', debut: 10, fin: 13, titre: '2. Pourquoi ?', texte: "But : qu'il patiente jusqu'à vendredi.", mention: 'Exemple inventé'},
    {
      type: 'prompt',
      debut: 13,
      fin: 16,
      titre: '3. Quel ton ?\nQuelle limite ?',
      texte: "Ton : simple et honnête.\nLimite : 4 phrases, aucune promesse\nque je ne t'ai pas donnée.",
      mention: 'Exemple inventé',
    },
    {
      type: 'comparaison',
      debut: 16,
      fin: 19,
      titre: 'Même IA,\nautre réponse',
      // Extraits des vraies réponses, gardées dans tests-prompts/video-1.md. Coupées, jamais retouchées.
      avant: {nom: 'Demande vague', texte: '[…] Objet : Meilleurs vœux\npour 2027 […]', dit: 'même'},
      apres: {
        nom: 'Demande précise',
        texte: '[…] Votre commande\na 2 jours de retard, […]',
        dit: 'plus',
        fort: '2 jours de retard',
      },
      mention: 'Exemple inventé',
    },
    {type: 'fin', debut: 19, fin: 23, fil: 'cadre', titre: 'Mets pause', texte: prompt, note: 'Remplace par ton cas.', mention: 'Exemple inventé'},
  ],
  // La voix off : quand chaque phrase commence, et ce qu'elle dit. scripts/voix.py l'enregistre.
  voix: [
    [0.05, 'Ton prompt est trop vague. Regarde.'],
    [3.1, "Écris un message à mon client. L'IA doit deviner tout le reste."],
    [7.1, 'Un. Dis à qui tu parles.'],
    [10.1, 'Deux. Dis ce que tu veux obtenir.'],
    [13.1, 'Trois. Donne une limite.'],
    [16.1, 'Même IA. Plus du tout la même réponse.'],
    [19.2, 'Mets pause, et copie le prompt.'],
  ],
  prompt,
  legende: `L'IA ne lit pas dans tes pensées. Donne-lui ces 4 lignes.

Un prompt, c'est ce que tu demandes à l'IA. S'il est vague, elle devine le reste. Alors dis-lui à qui tu parles, ce que tu veux obtenir, sur quel ton, et avec quelle limite.

À copier, puis à adapter à ton cas :

${prompt}

Tu l'essaies sur quel message en premier ?

#prompt #ia #intelligenceartificielle #entrepreneur`,
  couverture: 1.47,
} satisfies Contenu;
