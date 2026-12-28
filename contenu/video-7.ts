import type {Contenu} from '../src/types';

const prompt = `Écris un post pour ma boulangerie :
on ferme lundi.
Dans le même style que mon texte :
« Pluie. Café. Croissants. On t'attend. »
Garde la longueur, le rythme et le ton,
pas les phrases.`;

export default {
  numero: 7,
  plans: [
    {type: 'phrase', geste: 'ecrit', debut: 0, fin: 2.5, texte: "Fais écrire\nl'IA comme\ntoi", motFort: 'toi'},
    {type: 'prompt', debut: 2.5, fin: 6, texte: 'Écris un post pour ma boulangerie\u00a0: on ferme lundi.', mention: 'Exemple inventé'},
    {type: 'prompt', debut: 6, fin: 9.7, titre: 'Montre-lui\nun de tes textes', texte: "Dans le même style que mon texte\u00a0:\n«\u00a0Pluie. Café. Croissants. On t'attend.\u00a0»", mention: 'Exemple inventé'},
    {type: 'prompt', debut: 9.7, fin: 12.9, titre: 'Le ton, oui.\nLes phrases, non.', texte: 'Garde la longueur, le rythme et le ton,\npas les phrases.', mention: 'Exemple inventé'},
    {
      type: 'comparaison',
      debut: 12.9,
      fin: 16.8,
      titre: 'Même post,\nton style',
      // Extraits des vraies réponses, gardées dans tests-prompts/video-7.md. Coupées, jamais retouchées.
      avant: {nom: 'Sans ton texte', texte: 'Lundi, la boulangerie sera\nfermée. […] À très vite !', dit: 'post'},
      apres: {nom: 'Avec ton texte', texte: 'Lundi. Fermé. Couette.\nFais pareil.', dit: 'là', fort: 'Fais pareil.'},
      mention: 'Exemple inventé',
    },
    {type: 'fin', debut: 16.8, fin: 21.6, fil: 'souligne', titre: 'Mets pause', texte: prompt, note: 'Remplace le texte souligné.', mention: 'Exemple inventé'},
  ],
  // La voix off : quand chaque phrase commence, et ce qu'elle dit. scripts/voix.py l'enregistre.
  voix: [
    [0.05, "Fais écrire l'IA comme toi."],
    [2.6, 'Écris un post pour ma boulangerie : on ferme lundi.'],
    [6.1, 'Montre-lui un de tes textes.'],
    [9.8, 'Le ton, oui. Les phrases, non.'],
    [13, "Même post. Mais là, c'est ton style."],
    [17, 'Mets pause, et colle un de tes textes.'],
  ],
  prompt,
  legende: `Ne décris pas ton style à l'IA. Montre-le.

« Un ton sympa et direct », chacun le comprend à sa façon. Un texte que tu as déjà écrit, lui, ne laisse pas de doute. Colle-le dans ta demande et dis ce que l'IA doit garder : la longueur, le rythme et le ton. Pas les phrases.

À copier, avec un texte à toi à la place du mien :

${prompt}

Tu lui montres quel texte en premier ?

#prompt #ia #intelligenceartificielle #entrepreneur #redaction`,
  couverture: 2.1,
} satisfies Contenu;
