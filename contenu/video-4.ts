import type {Contenu} from '../src/types';

export default {
  numero: 4,
  plans: [
    {type: 'phrase', geste: 'different', debut: 0, fin: 3, fond: 'encre', raccord: 'coupe', texte: 'Agent\n≠\nchatbot', motFort: '≠'},
    {type: 'pile', geste: 'taches', debut: 3, fin: 5, fond: 'papier', titre: 'Le chatbot\nrépond', reponse: 'Pour répondre à tes clients, tu dois :', taches: ['Lire', 'Trier', 'Préparer', 'Envoyer']},
    {type: 'pile', geste: 'taches', debut: 5, fin: 7, fond: 'papier', titre: "C'est toi\nqui fais tout"},
    {type: 'pile', geste: 'taches', debut: 7, fin: 12, fond: 'papier', titre: "L'agent,\nlui, avance"},
    {type: 'pile', geste: 'taches', debut: 12, fin: 16, fond: 'papier', raccord: 'plongee', titre: "Il s'arrête.\nTu valides.", bouton: 'Valider'},
    {type: 'phrase', geste: 'barre', debut: 16, fin: 20, fond: 'corail', raccord: 'coupe', texte: 'Quelle IA\nchoisir ?', motFort: 'choisir ?'},
    {type: 'fin', debut: 20, fin: 24, fond: 'papier', titre: 'Quelle tâche\ntu ne veux plus\njamais refaire ?', note: 'Dis-moi ta tâche en commentaire.'},
  ],
  legende: 'Dis-moi ta tâche en commentaire, je te dis franchement si un agent peut la faire.',
  couverture: 1,
} satisfies Contenu;
