type Temps = {debut: number; fin: number}; // en secondes

export type PlanPhrase = Temps & {
  type: 'phrase';
  texte: string; // un retour à la ligne = une ligne à l'écran, 3 au maximum
  motFort: string; // en corail, il devient le premier élément du plan suivant
  flou?: boolean; // le mot fort reste flou exprès
};

export type PlanPrompt = Temps & {
  type: 'prompt';
  texte: string; // ce qui s'écrit dans le champ
  questions: string[]; // ce que l'IA doit deviner, flou, autour du champ
};

export type Plan = PlanPhrase | PlanPrompt;

export type Contenu = {
  numero: number;
  plans: Plan[];
  prompt: string;
  legende: string;
};
