import type {SIGNATURES} from './plans/signatures';

/** Un mot de la voix et la seconde où il commence. */
export type Mot = {mot: string; t: number};

export type Commun = {
  debut: number; // en secondes
  fin: number;
  mention?: string; // petit texte en haut : « Exemple inventé », « Démonstration »
};

/** Le geste est ce qui rend la phrase unique : un fichier par geste dans src/gestes. */
export type PlanPhrase = Commun & {
  type: 'phrase';
  texte: string; // un retour à la ligne = une ligne à l'écran, 3 au maximum
  motFort: string; // celui sur lequel porte le geste
  ecart?: {ecart: number; max?: number}; // l'écart entre les lignes, si les jambages se touchent, et la taille à ne pas dépasser
  geste: 'vague' | 'boucle' | 'echo' | 'different' | 'barre' | 'ecrit' | 'voyage' | 'jette' | 'efface' | 'bande';
  feuille?: string; // `jette` : ce qui est écrit sur la feuille qu'on froisse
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
  demande?: string; // la même que dans la fiche d'avant : elle fait le voyage, et au dos il y a la première réponse
  // `dit` : le mot de la voix qui fait arriver la réponse. `fort` : les mots surlignés, sur une seule ligne.
  avant: {nom: string; texte: string; dit: string};
  apres: {nom: string; texte: string; dit: string; fort: string};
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
  resultat?: {titre: string; texte: string; forts: string[]}; // plan 4 ; `forts` : les mots du titre qui viennent des réponses
};

/** La même bulle revient dans chaque nouvelle discussion, sous les autres. À la fin, elles n'en font plus qu'une. */
export type PlanRepete = Commun & {
  type: 'pile';
  geste: 'repete';
  titre: string;
  bulle: string;
  arrivees: string[]; // le mot de la voix qui fait arriver chaque bulle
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

/** Sept plans qui se suivent : un mur de 40 messages tombe, les pareils puis les inutiles changent de couleur, l'agent range, il t'en reste 5, tu valides, c'est parti. */
export type PlanTri = Commun & {
  type: 'pile';
  geste: 'tri';
  titre: string;
  cartes?: {pareil: string; reponse: string; inutile: string; toi: string[]; bouton: string}; // plan 1
};

/** Trois feuilles se punaisent au tableau, l'une après l'autre. Puis on recule : à toi de choisir. */
export type PlanChoix = Commun & {
  type: 'pile';
  geste: 'choix';
  titre: string;
  feuilles: {nom: string; texte: string; dit: string}[]; // trois ; `dit` : le mot de la voix qui la fait arriver
};

/** Ton message à plat, relu comme une copie, puis signé. */
export type PlanCorrige = Commun & {
  type: 'pile';
  geste: 'corrige';
  titre: string;
  // De haut en bas ; l'IA les prend en remontant. `dit` : le mot de la voix qui souligne, puis celui qui pose la remarque.
  blocs: {mots: string; note: string; dit: [string, string]}[];
};

/** Ce que l'IA devine tombe sur le fil et rebondit, sous l'enseigne ; un panneau tournant donne ses réponses. Puis la vérité, des mots en plus sur l'enseigne, et elle trouve. */
export type PlanDevine = Commun & {
  type: 'pile';
  geste: 'devine';
  enseigne: [string, string]; // ses deux lignes ; `ajout` se glisse entre elles
  question: string;
  // `dit` : le mot de la voix qui fait tomber l'objet et tourner le panneau.
  chutes: {objet: 'bouton' | 'mousqueton' | 'micro'; texte: string; dit: string}[];
  verite: string;
  ajout: string;
  trouve: {texte: string; dit: string};
};

export type PlanPile = PlanQuestions | PlanRepete | PlanTaches | PlanTri | PlanChoix | PlanCorrige | PlanDevine;

/** Deux plans : on ouvre la fiche, on l'écrit, on la ferme ; puis une demande arrive et elle s'ouvre toute seule. */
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
  fil: keyof typeof SIGNATURES; // ce que le fil dessine pour finir
};

export type Plan = PlanPhrase | PlanPrompt | PlanComparaison | PlanDiaporama | PlanPile | PlanFiche | PlanFin;

export type Contenu = {
  numero: number;
  plans: Plan[];
  voix: [number, string, number?][]; // la seconde où chaque phrase commence, ce que dit la voix off, et au besoin la lecture à garder (GRAINES, dans scripts/voix.py)
  prompt?: string;
  legende: string;
  couverture: number; // la seconde de la vidéo qui sert de couverture
};
