import type {Contenu} from '../src/types';

export default {
  numero: 4,
  plans: [
    {type: 'phrase', geste: 'different', debut: 0, fin: 3, texte: 'Agent\n≠\nchatbot', motFort: '≠', ecart: {ecart: 0.8}},
    {type: 'pile', geste: 'taches', debut: 3, fin: 5, titre: 'Le chatbot\nrépond', reponse: 'Pour répondre à tes clients, tu dois :', taches: ['Lire', 'Trier', 'Préparer', 'Envoyer']},
    {type: 'pile', geste: 'taches', debut: 5, fin: 7, titre: "C'est toi\nqui fais tout"},
    {type: 'pile', geste: 'taches', debut: 7, fin: 12, titre: "L'agent,\nlui, avance"},
    {type: 'pile', geste: 'taches', debut: 12, fin: 16, titre: "Il s'arrête.\nTu valides.", bouton: 'Valider'},
    {type: 'phrase', geste: 'barre', debut: 16, fin: 20, texte: 'Quelle IA\nchoisir ?', motFort: 'choisir ?'},
    {type: 'fin', debut: 20, fin: 24, fil: 'bulle', titre: 'Quelle tâche\ntu ne veux plus\njamais refaire ?', note: 'Dis-moi ta tâche en commentaire.'},
  ],
  // La voix off : quand chaque phrase commence, ce qu'elle dit, et la lecture la plus naturelle. scripts/voix.py l'enregistre.
  voix: [
    [0.05, "Un agent IA, c'est pas un chatbot.", 63],
    [3.1, 'Le chatbot te répond.', 63],
    [5.05, "Et après, c'est toi qui fais tout.", 64],
    [7.1, "L'agent, lui, avance :", 64],
    [8.85, 'il lit,', 62],
    [9.65, 'il trie,', 62],
    [10.45, 'il prépare.', 62],
    [12.1, "Et il s'arrête avant d'envoyer. C'est toi qui valides.", 62],
    [16.1, 'Donc la vraie question,', 62],
    [17.45, "c'est pas quelle IA choisir.", 62],
    [20.1, "C'est quelle tâche tu veux plus jamais refaire.", 63],
  ],
  legende: `Dis-moi ta tâche en commentaire, je te dis franchement si un agent peut la faire.

Un chatbot te répond, et après, c'est toi qui fais tout. Un agent IA avance tout seul : il lit, il trie, il prépare. Puis il s'arrête avant d'envoyer, et c'est toi qui valides.

La vraie question, c'est pas quelle IA choisir. C'est quelle tâche tu ne veux plus jamais refaire.

#agentia #ia #automatisation #entrepreneur`,
  couverture: 2,
} satisfies Contenu;
