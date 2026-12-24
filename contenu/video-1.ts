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
    {type: 'phrase', debut: 0, fin: 3, fond: 'papier', raccord: 'maree', texte: 'Ton prompt\nest trop\nvague', motFort: 'vague', geste: 'vague'},
    {type: 'prompt', debut: 3, fin: 7, fond: 'encre', texte: 'Écris un message à mon client.', questions: ['qui ?', 'pourquoi ?', 'quel ton ?']},
    {type: 'prompt', debut: 7, fin: 10, fond: 'encre', titre: '1. À qui ?', texte: 'Client : sa commande a 2 jours de retard.', mention: 'Exemple inventé'},
    {type: 'prompt', debut: 10, fin: 13, fond: 'encre', titre: '2. Pourquoi ?', texte: "But : qu'il patiente jusqu'à vendredi.", mention: 'Exemple inventé'},
    {
      type: 'prompt',
      debut: 13,
      fin: 16,
      fond: 'encre',
      titre: '3. Quel ton ?\nQuelle limite ?',
      texte: "Ton : simple et honnête.\nLimite : 4 phrases, aucune promesse\nque je ne t'ai pas donnée.",
      raccord: 'carte',
      mention: 'Exemple inventé',
    },
    {
      type: 'comparaison',
      debut: 16,
      fin: 19,
      fond: 'encre',
      raccord: 'plongee',
      titre: 'Même IA',
      // Extraits des vraies réponses, gardées dans tests-prompts/video-1.md. Coupées, jamais retouchées.
      avant: {nom: 'Demande vague', texte: "[…] un message de fin d'année, en voici un prêt à adapter : Meilleurs vœux pour 2027 […]"},
      apres: {
        nom: 'Demande précise',
        texte: "Bonjour,\nVotre commande a 2 jours de retard, et je vous présente mes excuses pour ce contretemps. […] Pouvez-vous patienter jusqu'à vendredi ?",
        fort: '2 jours de retard',
      },
      mention: 'Exemple inventé',
    },
    {type: 'fin', debut: 19, fin: 23, fond: 'papier', titre: 'Mets pause', texte: prompt, mention: 'Exemple inventé'},
  ],
  prompt,
  legende: "L'IA ne lit pas dans tes pensées. Donne-lui ces 4 lignes.",
  couverture: 1.87,
} satisfies Contenu;
