export type Fond = 'papier' | 'encre' | 'corail';

type Commun = {
  debut: number; // en secondes
  fin: number;
  fond: Fond; // la couleur du monde
  // Comment on quitte la scène. Sans rien, le trait file simplement vers la suivante.
  // maree : l'eau monte. plongee : la caméra entre dans la forme qui reste. coupe : le trait ouvre l'écran en deux.
  // carte : la forme qui reste devient une carte de la scène suivante.
  raccord?: 'maree' | 'plongee' | 'coupe' | 'carte';
  mention?: string; // petit texte en bas : « Exemple inventé », « Démonstration »
};

export type PlanPhrase = Commun & {
  type: 'phrase';
  texte: string; // un retour à la ligne = une ligne à l'écran, 3 au maximum
  motFort: string; // celui que le trait désigne
  geste: 'vague'; // ce que fait le trait
};

export type PlanPrompt = Commun & {
  type: 'prompt';
  texte: string; // ce qui s'écrit dans le champ, à la suite des plans d'avant
  titre?: string; // en grand au-dessus du champ
  questions?: string[]; // floues, elles tournent autour ; une disparaît à chaque plan qui suit
  entoure?: string; // les mots que le trait entoure à la fin
};

export type PlanComparaison = Commun & {
  type: 'comparaison';
  titre?: string;
  avant: {nom: string; texte: string};
  apres: {nom: string; texte: string};
};

export type PlanFin = Commun & {
  type: 'fin';
  titre: string;
  texte?: string; // le prompt entier, fixe et net
};

export type Plan = PlanPhrase | PlanPrompt | PlanComparaison | PlanFin;

export type Contenu = {
  numero: number;
  plans: Plan[];
  prompt?: string;
  legende: string;
};
