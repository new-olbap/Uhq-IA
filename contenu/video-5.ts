import type {Contenu} from '../src/types';

const pile = {type: 'pile', geste: 'tri', fond: 'encre', mention: 'Démonstration'} as const;

export default {
  numero: 5,
  plans: [
    // 30 + 5 + 5 = 40 : les cartes sont comptées dans src/gestes/Tri.tsx, le compteur et le « ×30 » les suivent.
    {...pile, debut: 0, fin: 3, titre: '40\nmessages\nce matin', cartes: {pareil: 'Ouvert ?', reponse: 'Oui, de 9 h à 18 h.', inutile: 'Pub', toi: ['Litige', 'Remise', 'Devis', 'Retard', 'Plainte'], bouton: 'Valider'}},
    {...pile, debut: 3, fin: 5.2, titre: '30 demandent\nla même chose'},
    {...pile, debut: 5.2, fin: 7, titre: '5 ne servent\nà rien'},
    {...pile, debut: 7, fin: 12, titre: "L'agent IA range\net prépare"},
    {...pile, debut: 12, fin: 17, titre: '5 ont besoin\nde toi'},
    {...pile, debut: 17, fin: 19, titre: 'Tu relis,\ntu valides'},
    {...pile, debut: 19, fin: 21, titre: "C'est parti", raccord: 'plongee'},
    {type: 'fin', debut: 21, fin: 25, fond: 'papier', titre: 'Ta tâche\nla plus\nrépétitive ?', note: 'Écris-moi.', mention: 'Démonstration'},
  ],
  legende: 'Je crée des agents IA sur mesure. Raconte-moi la tâche qui te saoule.',
  couverture: 2.2,
} satisfies Contenu;
