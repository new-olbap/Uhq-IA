// Lancé par couper() : un passage tué net, comme une coupure de courant, juste après l'étape demandée.
import fs from 'node:fs';
import path from 'node:path';
import {passage} from '../agent.mjs';
import {fauxBuffer} from './outils.mjs';

const [racine, quand, moment] = process.argv.slice(2);
const buffer = fauxBuffer({
	apres: (nom) => {
		fs.writeFileSync(path.join(racine, 'faux-buffer.json'), JSON.stringify(buffer.posts));
		if (nom === moment) process.kill(process.pid, 'SIGKILL');
	},
});
buffer.heure = new Date(quand);
await passage({racine, buffer, horloge: () => new Date(quand), attendre: async () => {}, dire: () => {}, prevenir: () => {}});
