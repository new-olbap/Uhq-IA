// Prend la place de la commande « claude » pendant les tests : note ce qu'elle reçoit et répond ce qu'on lui a préparé.
import fs from 'node:fs';
import path from 'node:path';

const ici = process.env.FAUX_CLAUDE;
const recu = JSON.parse(fs.readFileSync(0, 'utf8'));
fs.appendFileSync(path.join(ici, 'appels.jsonl'), `${JSON.stringify({args: process.argv.slice(2), recu, cle: process.env.ANTHROPIC_API_KEY ?? null})}\n`);
const reponse = JSON.parse(fs.readFileSync(path.join(ici, 'reponse.json'), 'utf8'));
if (!reponse) {
	console.error('Not logged in');
	process.exit(1);
}
console.log(JSON.stringify({type: 'system', subtype: 'init'}));
console.log(JSON.stringify({type: 'result', subtype: 'success', is_error: false, structured_output: {doutes: [], legende: '', fautes: [], ...reponse}}));
