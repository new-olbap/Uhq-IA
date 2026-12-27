// Le guide tel qu'on le voit, dans une vraie console, mais branché sur le faux Buffer. Arguments : dossier, adresse, heures d'avance.
import {creerBuffer} from '../agent.mjs';
import {creerSysteme, guide} from '../guide.mjs';

const [racine, adresse, avance] = process.argv.slice(2);
const systeme = creerSysteme(racine);
await guide({
	racine, buffer: creerBuffer({racine, api: adresse, depot: adresse}), systeme: {...systeme, ouvrir: (cible) => console.log(`OUVRE ${cible}`)},
	horloge: () => new Date(Date.now() + avance * 3_600_000), attendre: async () => {},
});
systeme.fermer();
