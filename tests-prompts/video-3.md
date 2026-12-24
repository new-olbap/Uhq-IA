# Vidéo 3 : test du prompt « Arrête de tout réexpliquer »

Réponses brutes, non retouchées. Conversation neuve, sans accès au brief ni extension, avec des outils de fichiers. Le 24/12/2026.

À retenir : la différence sans / avec est réelle mais modeste. L'IA n'a pas eu le droit d'enregistrer le skill pendant ce test : l'ouverture automatique du skill n'est pas vérifiée.

## La demande

~~~~text
Crée-moi un skill pour répondre aux avis clients de mon salon de coiffure.
Pose-moi d'abord 5 questions maximum.
Mets dedans : quand l'utiliser, les étapes,
mes règles, un bon et un mauvais exemple.
Teste-le sur une vraie demande, sans puis avec,
et montre-moi la différence.
~~~~

## Réponse

~~~~text
Voici mes 5 questions. Des réponses courtes suffisent.

1. **Identité et signature :** quel est le nom du salon, et comment signes-tu les réponses (ton prénom, « L'équipe », autre) ?
2. **Ton :** tutoiement ou vouvoiement ? Plutôt chaleureux, sobre ou drôle ? Avec ou sans emojis ? Si tu as déjà une réponse que tu aimes bien, colle-la ici.
3. **Avis négatifs :** que proposes-tu à un client mécontent (retouche gratuite, appel, geste commercial, rien par écrit) ? Sous quel délai, et par quel contact (téléphone, e-mail) ?
4. **Interdits :** qu'est-ce qu'il ne faut jamais dire ou faire ? Par exemple, promettre un remboursement, nommer un coiffeur, reconnaître une faute ou parler des prix.
5. **Avis pour le test :** peux-tu me coller un ou deux vrais avis reçus, dont si possible un négatif ? Retire le nom du client et précise ce qui s'est réellement passé si l'avis est injuste ou incomplet.

Si tu n'as pas d'avis sur un point, réponds « comme tu veux » : je choisirai et je te signalerai mon choix.

Ensuite, je crée le skill avec tes règles et les deux exemples. Je fais répondre au même avis **sans** puis **avec** le skill, et je te montre les deux réponses côte à côte avec ce qui change.
~~~~

## Mes réponses, inventées pour le test

~~~~text
1. Pas de nom de salon. On signe « L'équipe du salon ».
2. Vouvoiement, chaleureux et simple, sans emoji.
3. Retouche gratuite sous 7 jours, par téléphone.
4. Jamais promettre un remboursement, jamais nommer un coiffeur, 4 phrases maximum.
5. Avis inventé pour le test : « Couleur ratée, beaucoup trop foncée. Et 30 minutes d'attente. Déçue. » 2 étoiles.
~~~~

## Réponse

~~~~text
Le skill est rédigé et testé, mais **il n'est pas encore installé** : l'écriture du fichier a été bloquée, faute d'autorisation. Pour le test, j'ai donc donné son texte directement à un agent neuf. Je n'ai pas pu vérifier qu'il se déclenche tout seul.

## Le test
Avis (2 étoiles) : « Couleur ratée, beaucoup trop foncée. Et 30 minutes d'attente. Déçue. »

**Sans le skill**
> Bonjour,
>
> Merci d'avoir pris le temps de partager votre expérience. Nous sommes sincèrement désolés : une couleur bien plus foncée que ce que vous souhaitiez, après 30 minutes d'attente, ce n'est pas ce que nous voulons offrir à nos clientes, et nous comprenons votre déception.
>
> Nous aimerions revoir votre couleur avec vous et chercher la meilleure façon de la corriger. Vous pouvez nous appeler ou passer directement au salon, afin que nous convenions d'un moment qui vous arrange. Votre remarque sur l'attente est également bien prise en compte.
>
> En espérant avoir l'occasion de regagner votre confiance,
>
> L'équipe du salon

**Avec le skill**
> Bonjour,
>
> Nous sommes désolés que votre couleur soit beaucoup trop foncée, et que vous ayez attendu 30 minutes. Nous comprenons votre déception. Nous vous proposons une retouche gratuite sous 7 jours pour reprendre votre couleur. Appelez-nous au salon et nous trouverons ensemble un moment qui vous convient.
>
> L'équipe du salon

| | Sans | Avec |
|---|---|---|
| **Longueur** | 5 phrases, plus une formule de fin | 4 phrases |
| **Solution** | Vague : « chercher la meilleure façon » | Retouche gratuite sous 7 jours |
| **Contact** | Téléphone ou passage au salon | Téléphone uniquement |

Les deux réponses respectent le vouvoiement, l'absence d'emoji, la signature et tes interdits. Le gain porte donc sursur ton offre et la longueur. Ce test ne porte que sur un seul avis, et le client n'y réclame pas de remboursement et n'y nomme pas de coiffeur.

## Ce que j'ai ajouté à tes règles
- La retouche n'est proposée que si la prestation est ratée, pas pour une simple attente.
- La réponse n'invente rien : ni cause, ni mesure prise, ni numéro de téléphone.
- Elle ne contredit jamais le client en public.
- Une blessure, une allergie ou une menace juridique t'est signalée à part.

## Pour l'installer
**M'autorises-tu à créer le fichier `.claude/skills/repondre-avis-clients/SKILL.md` ?** Réponds « oui » et accepte la demande d'autorisation si elle s'affiche. Ensuite, il te suffira de coller un avis.

**À confirmer :** les 7 jours partent-ils de la visite ou de ta réponse ? Le skill dit seulement « sous 7 jours », et une cliente pourrait le comprendre autrement que toi.
~~~~
