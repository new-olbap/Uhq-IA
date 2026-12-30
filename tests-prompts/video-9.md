# Vidéo 9 : test du prompt « N'écris plus ce mot à l'IA : améliore »

Réponses brutes, non retouchées. Conversations neuves, sans accès au brief ni au projet en cours. Chacune avait des outils et n'en a utilisé aucun. Le 30/12/2026.

À retenir : avec « Améliore », le message est propre, mais il ne reste aucune phrase d'origine, et il y a des crochets à remplir. Trois essais sur trois. Avec « Dis-moi ce qui ne va pas », l'IA montre les mots en cause et dit pourquoi : c'est toi qui corriges, et tu sais quoi éviter la prochaine fois. Trois essais sur trois, les trois mêmes défauts dans le même ordre ; la vidéo montre le premier, coupé. Elle le dit elle-même : si le client n'a reçu qu'un devis, le défaut 2 compte moins.

## Avec « Améliore »

~~~~text
Améliore mon message à un client :
« Je me permets de revenir vers vous pour mon devis. N'hésitez pas ! »
~~~~

## Réponse, essai 1

~~~~text
Voici une version améliorée :

« Bonjour [Nom],

Avez-vous pu consulter le devis que je vous ai envoyé le [date] pour [projet] ?

Si vous avez une question ou souhaitez ajuster un point, répondez-moi simplement ici. S'il vous convient, dites-le-moi et nous fixerons ensemble la suite.

Bonne journée,
[Votre nom] »

Ce qui change :
- Le message pose une vraie question. L'original n'en contenait pas, donc le client n'avait rien de précis à quoi répondre.
- « N'hésitez pas ! » restait en suspens (à faire quoi ?). La phrase dit maintenant ce que le client peut faire.
- La date et le projet lui permettent de retrouver le devis tout de suite.

Version courte, pour un SMS :

« Bonjour [Nom], avez-vous pu consulter mon devis du [date] ? Si vous avez une question ou un point à ajuster, dites-le-moi. Bonne journée, [Votre nom] »

J'ai supposé que le devis a déjà été envoyé et que vous attendez une réponse. Il reste à compléter les crochets et, si votre devis a une date de validité, à l'ajouter : c'est une bonne raison de relancer.
~~~~

## Réponse, essai 2

~~~~text
Voici une version prête à envoyer, une fois les crochets complétés :

> Bonjour [Nom],
>
> Avez-vous pu regarder mon devis du [date] pour [projet] ?
>
> S'il vous convient, il suffit de me le renvoyer signé. Si un point vous pose question ou est à revoir, dites-moi lequel.
>
> Bonne journée,
> [Votre nom]

Le message d'origine ne précisait ni le devis concerné ni ce que vous attendiez du client, et « N'hésitez pas ! » restait en suspens (à quoi ?). Cette version pose une question directe et dit au client quoi faire, qu'il soit d'accord ou non.

À vérifier : j'ai supposé que le client valide en renvoyant le devis signé. Si un accord par mail vous suffit, remplacez par « il suffit de me le confirmer par retour de mail ».
~~~~

## Réponse, essai 3

~~~~text
Voici une version prête à envoyer, une fois les crochets remplis :

> Bonjour [Prénom],
>
> Avez-vous pu regarder le devis que je vous ai envoyé le [date] pour [projet] ?
>
> S'il vous convient, il vous suffit de me le renvoyer signé et je m'occupe de la suite. Si vous avez une question ou si vous souhaitez modifier un point, répondez à ce message ou appelez-moi.
>
> Bonne journée,
> [Votre nom]

Le client sait maintenant de quel devis il s'agit et ce que vous attendez de lui. Dans l'original, « N'hésitez pas ! » ne disait pas à quoi.

J'ai supposé que votre devis se valide par signature. Si ce n'est pas le cas, remplacez « me le renvoyer signé » par « me le confirmer par mail ».
~~~~

## Le prompt de la vidéo

~~~~text
Voici mon message à un client :
« Je me permets de revenir vers vous
pour mon devis. N'hésitez pas ! »
Ne le réécris pas.
Dis-moi ce qui ne va pas : 3 défauts.
Cite mes mots, et dis pourquoi.
~~~~

## Réponse, essai 1

~~~~text
Trois défauts, du plus gênant au moins gênant :

1. **« N'hésitez pas ! »** La phrase n'est pas finie : ne pas hésiter à quoi ? Signer, appeler, poser une question ? Comme tu ne demandes rien de précis, le client peut lire ton message et ne rien faire, alors qu'une relance sert à obtenir une réponse.

2. **« pour mon devis »** C'est trop vague. Sans date, numéro ni prestation, le client doit chercher lui-même de quel devis tu parles, et il risque de remettre ça à plus tard.

3. **« Je me permets de revenir vers vous »** Tu t'excuses presque d'écrire, alors que relancer un devis est normal. Cela te met en position de faiblesse, et cette formule toute faite occupe plus de la moitié du message sans rien apprendre au client.

Je n'ai pas vu vos échanges précédents : si ce client n'a reçu qu'un seul devis de toi, et récemment, le défaut 2 est moins grave.
~~~~

## Réponse, essai 2

~~~~text
Trois défauts, du plus grave au moins grave :

1. **« N'hésitez pas ! »** : la phrase est inachevée. Ne pas hésiter à quoi : signer, appeler, poser une question ? Le client ne sait ni ce que tu attends de lui, ni pour quand. Il peut donc très bien ne rien faire.

2. **« pour mon devis »** : c'est trop vague. Rien ne dit de quel devis il s'agit (date, objet, numéro), donc le client doit chercher lui-même. « Mon » est en plus ambigu : on peut comprendre que c'est toi qui attends un devis de sa part.

3. **« Je me permets de revenir vers vous »** : tu as l'air de t'excuser d'écrire, alors que relancer un client pour un devis est normal. Cela affaiblit ta position. Et cette formule toute faite occupe le début du message sans rien apprendre au client.

Je n'ai pas vu tes échanges précédents : si le client vient de recevoir un seul devis de ta part, le défaut 2 compte moins.
~~~~

## Réponse, essai 3

~~~~text
Trois défauts, du plus gênant au moins gênant :

1. **« N'hésitez pas ! »** : la phrase s'arrête avant de dire à quoi. Le client ne sait pas si tu attends un accord, une question ou un appel, ni pour quand. Comme tu ne lui demandes rien de précis, il peut ne pas répondre.

2. **« pour mon devis »** : tu ne dis pas lequel. Sans date, numéro ni objet, le client doit chercher de quoi tu parles, et il risque de remettre ta relance à plus tard.

3. **« Je me permets de revenir vers vous »** : tu t'excuses presque d'écrire, alors que relancer un devis est normal. Cette formule toute faite occupe le début du message, la partie la plus lue, sans rien apprendre au client.

Je n'ai pas vu l'objet du mail ni vos échanges précédents : s'ils identifient déjà le devis, le défaut 2 compte moins.
~~~~
