import type {Contenu} from '../src/types';

const prompt = `Crée-moi un skill pour [ma tâche].
Pose-moi d'abord 5 questions maximum.
Mets dedans : quand l'utiliser, les étapes,
mes règles, un bon et un mauvais exemple.
Teste-le sur une vraie demande,
sans puis avec, et montre-moi la différence.`;

const demande = 'Réponds à cet avis : « Couleur ratée, beaucoup trop foncée. »';

export default {
  numero: 3,
  plans: [
    {type: 'phrase', geste: 'echo', debut: 0, fin: 3, texte: "Arrête de tout\nréexpliquer\nà l'IA", motFort: 'réexpliquer'},
    {type: 'pile', geste: 'repete', debut: 3, fin: 7, titre: 'Tu répètes tout', bulle: 'Mon style : simple.\nMes règles : 4 phrases.\nMon exemple : […]', arrivees: ['chaque', 'ton', 'tes', 'tes']},
    {type: 'fiche', debut: 7, fin: 11, titre: "Un skill,\nc'est une fiche", nom: 'Répondre aux avis\ndu salon de coiffure', lignes: ['Ton simple et chaleureux', '4 phrases maximum', 'Retouche gratuite sous 7 jours'], mention: 'Exemple inventé'},
    {type: 'fiche', debut: 11, fin: 15, titre: "L'IA l'ouvre\ntoute seule", demande, mention: 'Exemple inventé'},
    {
      type: 'comparaison',
      debut: 15,
      fin: 20,
      titre: 'Même demande',
      demande,
      // Extraits des vraies réponses, gardées dans tests-prompts/video-3.md. Coupées, jamais retouchées.
      avant: {nom: 'Sans skill', texte: '[…] chercher la meilleure\nfaçon de la corriger. […]', dit: 'sans'},
      apres: {nom: 'Avec skill', texte: '[…] une retouche gratuite\nsous 7 jours […]', dit: 'avec', fort: 'retouche gratuite'},
      mention: 'Exemple inventé',
    },
    {type: 'fin', debut: 20, fin: 25, fil: 'trombone', titre: 'Mets pause', texte: prompt, note: 'Envoie ça à ton IA, puis ajoute\nle skill dans ses réglages.'},
  ],
  // La voix off : quand chaque phrase commence, et ce qu'elle dit. scripts/voix.py l'enregistre.
  voix: [
    [0.05, "Arrête de tout réexpliquer à l'IA."],
    [3.1, 'À chaque discussion, tu répètes ton style, tes règles, tes exemples.'],
    [7.1, "Un skill, c'est une fiche."],
    [9.05, "Tu l'écris une fois."],
    [11.1, "Quand la tâche revient, l'IA l'ouvre et suit tes règles."],
    [15.1, 'Voilà la même demande,'],
    [16.5, 'sans skill,'],
    [17.6, 'puis avec.'],
    [20.2, 'Mets pause. Ce prompt écrit ton premier skill.'],
  ],
  prompt,
  legende: `Un skill, c'est une tâche que tu n'expliques plus jamais.

C'est une fiche de consignes pour ton IA : quand l'utiliser, les étapes, tes règles, un bon et un mauvais exemple. Tu l'écris une fois. Quand la tâche revient, l'IA l'ouvre toute seule et suit tes règles.

À copier pour créer le premier :

${prompt}

Ensuite, ajoute-le dans les réglages de ton IA, si elle accepte les skills.

Tu ferais lequel en premier ?

#ia #intelligenceartificielle #skill #prompt #entrepreneur`,
  couverture: 1.03,
} satisfies Contenu;
