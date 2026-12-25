import type {Contenu} from '../src/types';

const pile = {type: 'pile', geste: 'tri', mention: 'Démonstration'} as const;

export default {
  numero: 5,
  plans: [
    // 30 + 5 + 5 = 40 : les cartes sont comptées dans src/gestes/tri.ts.
    {...pile, debut: 0, fin: 3, titre: '40\nmessages\nce matin', cartes: {pareil: 'Ouvert ?', reponse: 'Oui, de 9 h à 18 h.', inutile: 'Pub', toi: ['Litige', 'Remise', 'Devis', 'Retard', 'Plainte'], bouton: 'Valider'}},
    {...pile, debut: 3, fin: 5.2, titre: '30 demandent\nla même chose'},
    {...pile, debut: 5.2, fin: 7, titre: '5 ne servent\nà rien'},
    {...pile, debut: 7, fin: 12, titre: "L'agent IA range\net prépare"},
    {...pile, debut: 12, fin: 17, titre: '5 ont besoin\nde toi'},
    {...pile, debut: 17, fin: 19, titre: 'Tu relis,\ntu valides'},
    {...pile, debut: 19, fin: 21, titre: "C'est parti"},
    {type: 'fin', debut: 21, fin: 25, fil: 'enveloppe', titre: 'Ta tâche\nla plus\nrépétitive ?', note: 'Écris-moi.', mention: 'Démonstration'},
  ],
  // La voix off : quand chaque phrase commence, et ce qu'elle dit. scripts/voix.py l'enregistre.
  voix: [
    [0.05, "Quarante messages ce matin. T'en lis combien ?"],
    [3.1, 'Trente demandent la même chose.'],
    [5.15, 'Cinq ne servent à rien.'],
    [7.1, "L'agent les range,"],
    [8.75, 'et prépare les réponses qui se ressemblent.'],
    [12.1, 'Il en reste cinq.'],
    [13.8, 'Ceux-là, ils ont besoin de toi.'],
    [17.1, 'Tu relis, tu valides,'],
    [18.95, "c'est parti."],
    [21.2, "Ta tâche la plus répétitive, c'est quoi ? Écris-moi."],
  ],
  legende: `Je crée des agents IA sur mesure. Raconte-moi la tâche qui te saoule.

Voilà un agent au travail : 40 messages arrivent, 30 demandent la même chose, 5 ne servent à rien, 5 ont besoin de toi. Il range, il prépare les réponses qui se ressemblent, et rien ne part avant que tu valides.

C'est une démonstration, avec des messages inventés.

Écris-moi, en commentaire ou en message.

#agentia #automatisation #ia #intelligenceartificielle #entrepreneur`,
  couverture: 2.63,
} satisfies Contenu;
