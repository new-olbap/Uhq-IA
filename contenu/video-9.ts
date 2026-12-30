import type {Contenu} from '../src/types';

const prompt = `Voici mon message à un client :
« Je me permets de revenir vers vous
pour mon devis. N'hésitez pas ! »
Ne le réécris pas.
Dis-moi ce qui ne va pas : 3 défauts.
Cite mes mots, et dis pourquoi.`;

const mention = 'Exemple inventé';

export default {
  numero: 9,
  plans: [
    {type: 'phrase', geste: 'efface', debut: 0, fin: 3.6, texte: "N'écris plus\nça à ton IA\u00a0:\nAméliore", motFort: 'Améliore'},
    {
      type: 'prompt',
      debut: 3.6,
      fin: 7.6,
      deja: 'Voici mon message\nà un client\u00a0:',
      texte: "«\u00a0Je me permets\nde revenir vers vous\npour mon devis.\nN'hésitez pas\u00a0!\u00a0»",
      mention,
    },
    {type: 'prompt', debut: 7.6, fin: 9.5, titre: 'Interdis-lui\nde réécrire', texte: 'Ne le réécris pas.', mention},
    {type: 'prompt', debut: 9.5, fin: 12.4, titre: 'Demande\n3 défauts', texte: 'Dis-moi ce qui ne va pas\u00a0:\n3 défauts. Cite mes mots,\net dis pourquoi.', mention},
    // Les remarques sont la vraie réponse, gardée dans tests-prompts/video-9.md (essai 1). Coupées, jamais retouchées. Elle commence par la fin du message.
    {
      type: 'pile',
      geste: 'corrige',
      debut: 12.4,
      fin: 20.7,
      titre: 'Ça reste\nton message',
      blocs: [
        {mots: '«\u00a0Je me permets\nde revenir vers vous', note: "Tu t'excuses presque\nd'écrire, […]", dit: ['Je', "t'excuses"]},
        {mots: 'pour mon devis.', note: "C'est trop vague.\nSans date, numéro […]", dit: ['Mon', 'Lequel']},
        {mots: "N'hésitez pas\u00a0!\u00a0»", note: "La phrase n'est pas finie\u00a0:\nne pas hésiter à quoi\u00a0? […]", dit: ["N'hésitez", 'quoi']},
      ],
      mention,
    },
    {type: 'fin', debut: 20.7, fin: 25, fil: 'fleche', titre: 'Mets pause', texte: prompt, note: 'Ajoute ces 3 lignes à ton message.', mention},
  ],
  // La voix off : quand chaque phrase commence, et ce qu'elle dit. scripts/voix.py l'enregistre.
  voix: [
    [0.05, "N'écris plus ça à ton IA : améliore."],
    [2.5, 'Elle réécrit tout.'],
    [3.7, "Je me permets de revenir vers vous pour mon devis. N'hésitez pas !"],
    [7.7, 'Interdis-lui de réécrire.'],
    [9.6, 'Demande trois défauts, et pourquoi.'],
    [12.8, "N'hésitez pas ? À quoi ?"],
    [14.8, 'Mon devis ? Lequel ?'],
    [16.6, "Je me permets ? Tu t'excuses."],
    [18.5, 'Tu corriges, et ça reste ton message.'],
    [20.8, 'Mets pause, et ajoute ça à ton message.'],
  ],
  prompt,
  legende: `Toi aussi, tu écris « Je me permets de revenir vers vous » ?

Quand tu demandes « améliore », l'IA te rend un texte propre, mais il ne reste plus une phrase à toi. Interdis-lui de réécrire et demande-lui 3 défauts : c'est toi qui corriges, et tu sais quoi éviter la prochaine fois.

À copier, avec ton message entre les guillemets :

${prompt}

Les 3 remarques de la vidéo sont les vraies réponses de l'IA.

#prompt #ia #intelligenceartificielle #redaction #entrepreneur`,
  couverture: 1.5,
} satisfies Contenu;
