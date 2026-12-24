export type Fond = 'papier' | 'encre' | 'corail';

export type Commun = {
  debut: number; // en secondes
  fin: number;
  fond: Fond; // la couleur du monde
  // Comment on quitte la scène. Sans rien, le trait file simplement vers la suivante.
  // maree : l'eau monte. plongee : la caméra entre dans la forme qui reste. coupe : le trait ouvre l'écran en deux.
  // carte : la forme qui reste devient une carte de la scène suivante.
  raccord?: 'maree' | 'plongee' | 'coupe' | 'carte';
  mention?: string; // petit texte en bas : « Exemple inventé », « Démonstration »
};

/** Le geste est ce que fait le trait autour de la phrase : un fichier par geste dans src/gestes. */
export type PlanPhrase = Commun & {
  type: 'phrase';
  texte: string; // un retour à la ligne = une ligne à l'écran, 3 au maximum
  motFort: string; // celui que le trait désigne, seul sur sa ligne
  geste: 'vague' | 'boucle' | 'ressort' | 'different' | 'barre' | 'voyage';
  mots?: number[]; // quand la voix dit chaque mot, en secondes depuis le début du plan ; sans lui ils s'enchaînent
};

export type PlanPrompt = Commun & {
  type: 'prompt';
  geste?: 'voyage'; // le prompt éclate et ses lettres forment la phrase qui suit
  deja?: string; // ce qui est dans le champ avant que la frappe commence, en plus pâle
  texte: string; // ce qui s'écrit dans le champ, à la suite des plans d'avant
  titre?: string; // en grand au-dessus du champ
  questions?: string[]; // floues, elles tournent autour ; une disparaît à chaque plan qui suit
  entoure?: string; // les mots que le trait entoure à la fin
};

export type PlanComparaison = Commun & {
  type: 'comparaison';
  titre?: string;
  avant: {nom: string; texte: string};
  apres: {nom: string; texte: string; fort: string}; // `fort` : les mots que le trait souligne, sur une seule ligne
};

/** Tout se fige et devient gris : le même message, en diapositives. */
export type PlanDiaporama = Commun & {
  type: 'comparaison';
  geste: 'voyage';
  diapos: string[];
};

/** Quatre plans qui se suivent : une longue réponse, tranchée en 3 questions, 3 réponses s'y collent, tout fusionne. */
export type PlanQuestions = Commun & {
  type: 'pile';
  geste: 'questions';
  titre: string;
  longue?: string; // plan 1
  questions?: {titre: string; texte: string; reponse: string}[]; // plan 2
  resultat?: {titre: string; texte: string}; // plan 4
};

/** Des discussions s'empilent, de plus en plus vite, toujours avec la même bulle. Les bulles s'alignent à la fin. */
export type PlanRepete = Commun & {
  type: 'pile';
  geste: 'repete';
  titre: string;
  bulle: string;
  arrivees: number[]; // en secondes depuis le début du plan
};

/** Quatre plans qui se suivent : le chatbot répond, tout retombe sur « toi », les tâches avancent seules, elles s'arrêtent devant le bouton. */
export type PlanTaches = Commun & {
  type: 'pile';
  geste: 'taches';
  titre: string;
  reponse?: string; // plan 1
  taches?: string[]; // plan 1 : quatre, un mot chacune ; la dernière attend le bouton
  bouton?: string; // plan 4
};

/** Sept plans qui se suivent : 40 messages tombent, le trait les lit, raye les pubs, range les pareils, te laisse le reste, tu valides, c'est parti. */
export type PlanTri = Commun & {
  type: 'pile';
  geste: 'tri';
  titre: string; // plan 1 : le compteur sur la première ligne, deux lignes à côté
  cartes?: {pareil: string; reponse: string; inutile: string; toi: string[]; bouton: string}; // plan 1
};

export type PlanPile = PlanQuestions | PlanRepete | PlanTaches | PlanTri;

/** Deux plans : la fiche s'écrit et se ferme, puis une demande arrive et elle s'ouvre toute seule. */
export type PlanFiche = Commun & {
  type: 'fiche';
  titre: string;
  nom?: string; // plan 1 : sur la couverture
  lignes?: string[]; // plan 1 : dedans
  demande?: string; // plan 2
};

export type PlanFin = Commun & {
  type: 'fin';
  titre: string;
  texte?: string; // le prompt entier, fixe et net
  note?: string; // une précision sous le prompt
};

export type Plan = PlanPhrase | PlanPrompt | PlanComparaison | PlanDiaporama | PlanPile | PlanFiche | PlanFin;

export type Contenu = {
  numero: number;
  plans: Plan[];
  prompt?: string;
  legende: string;
  couverture: number; // la seconde de la vidéo qui sert de couverture
};
