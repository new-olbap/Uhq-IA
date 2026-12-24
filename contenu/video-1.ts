import type {Contenu} from '../src/types';

export default {
  numero: 1,
  plans: [
    {type: 'phrase', debut: 0, fin: 3, texte: 'Ton prompt\nest trop\nvague', motFort: 'vague', flou: true},
    {
      type: 'prompt',
      debut: 3,
      fin: 7,
      texte: 'Écris un message à mon client.',
      questions: ['qui ?', 'pourquoi ?', 'quel ton ?'],
    },
  ],
  prompt: `Écris un message à mon client.
Client : sa commande a 2 jours de retard.
But : qu'il patiente jusqu'à vendredi.
Ton : simple et honnête.
Limite : 4 phrases, aucune promesse
que je ne t'ai pas donnée.`,
  legende: "L'IA ne lit pas dans tes pensées. Donne-lui ces 4 lignes.",
} satisfies Contenu;
