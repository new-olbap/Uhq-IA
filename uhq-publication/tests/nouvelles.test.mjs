import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {after, before, beforeEach, describe, test} from 'node:test';
import {recevoir} from '../agent.mjs';
import {autreVideo, contenu, installer, lancer} from './outils.mjs';

describe('les nouvelles vidéos', () => {
	const LEGENDE = "Ne décris pas ton style à l'IA. Montre-le.\n\nTu lui montres quoi ? #ia #prompt #redaction\n";
	const NOM = '07-ne-decris-pas-ton-style-a-l-ia-montre-le';
	let serveur, adresse, fichiers, demandes;
	const lire = (...morceaux) => fs.readFileSync(path.join(...morceaux));
	const publier = (numero, autres = {}) => Object.entries({'video.mp4': lire(autreVideo()), 'legende.txt': LEGENDE, 'couverture.png': 'une image', 'prompt.txt': 'Écris un post.\n', ...autres}).forEach(([nom, octets]) => { fichiers[`/video-${numero}/${nom}`] = octets; });
	const chercher = async (racine, autres) => {
		const dits = [], alertes = [];
		await recevoir({racine, adresse, attendre: async () => {}, dire: (t) => dits.push(t), prevenir: (t) => alertes.push(t), ...autres});
		return {dits: dits.join('\n'), alertes};
	};

	before(async () => {
		// Un faux GitHub : un fichier absent donne 404, un nombre est un code d'erreur, une fonction répond elle-même.
		serveur = http.createServer((req, res) => {
			demandes.push(req.url);
			const f = fichiers[req.url];
			if (typeof f === 'function') return f(res);
			res.writeHead(typeof f === 'number' ? f : f === undefined ? 404 : 200).end(typeof f === 'number' ? '' : f);
		});
		await new Promise((ok) => serveur.listen(0, '127.0.0.1', ok));
		adresse = `http://127.0.0.1:${serveur.address().port}`;
	});
	beforeEach(() => { [fichiers, demandes] = [{}, []]; });
	after(() => { serveur.closeAllConnections(); serveur.close(); });

	test('elle arrive entière dans videos-pretes, jamais dans a-poster, avec une seule notification', async () => {
		const racine = installer();
		publier(7);
		const {alertes} = await chercher(racine);
		assert.deepEqual(contenu(racine, 'videos-pretes'), [NOM]);
		for (const nom of ['video.mp4', 'legende.txt', 'couverture.png', 'prompt.txt']) assert.deepEqual(lire(racine, 'videos-pretes', NOM, nom), Buffer.from(fichiers[`/video-7/${nom}`]), nom);
		assert.deepEqual(alertes, [`Nouvelle vidéo : « ${NOM} ». Regarde-la dans videos-pretes, puis glisse son dossier dans a-poster.`]);
		assert.deepEqual(contenu(racine, '.'), ['derniere-video.txt', 'reglages.json', 'videos-pretes']);
		assert.deepEqual((await chercher(racine)).alertes, []);
	});

	test('déplacée ou effacée par l’utilisateur, elle ne revient pas ; la suivante arrive', async () => {
		const racine = installer();
		publier(7);
		await chercher(racine);
		fs.rmSync(path.join(racine, 'videos-pretes', NOM), {recursive: true});
		await chercher(racine);
		assert.deepEqual(contenu(racine, 'videos-pretes'), []);
		publier(8, {'legende.txt': 'Encore une ! #ia #prompt #agentia'});
		await chercher(racine);
		assert.deepEqual(contenu(racine, 'videos-pretes'), ['08-encore-une-ia-prompt-agentia']);
	});

	test('rien de nouveau : aucune notification, aucun dossier', async () => {
		const racine = installer();
		assert.deepEqual((await chercher(racine)).alertes, []);
		assert.deepEqual([demandes, contenu(racine, '.')], [['/video-7/video.mp4'], ['reglages.json']]);
	});

	test('coupée dans reglages.json, ou en pause : aucune demande', async () => {
		publier(7);
		for (const reglages of [{nouvelles_videos: false}, {pause: true}]) await chercher(installer(reglages));
		assert.deepEqual(demandes, []);
	});

	test('un reglages.json d’avant l’option marche encore, un réglage mal écrit est expliqué', async () => {
		const ancien = installer({nouvelles_videos: undefined});
		publier(7);
		await chercher(ancien);
		assert.deepEqual(contenu(ancien, 'videos-pretes'), [NOM]);
		assert.match((await chercher(installer({nouvelles_videos: 'oui'}))).dits, /corrige « nouvelles_videos »\. Il faut : true ou false/);
	});

	for (const [quoi, panne, essais] of [
		['coupé en route', (res) => { res.writeHead(200, {'Content-Length': 5_000_000}).write('début'); setTimeout(() => res.destroy(), 50); }, 4],
		['abîmé', 'ceci n’est pas une vidéo', 1],
		['refusé par GitHub', 503, 4],
	]) {
		test(`téléchargement ${quoi} : rien dans videos-pretes, sans déranger ; elle arrive au passage suivant`, async () => {
			const racine = installer();
			publier(7, {'video.mp4': panne});
			const {dits, alertes} = await chercher(racine);
			assert.match(dits, /nouvelle vidéo.*prochain passage/);
			assert.deepEqual([alertes, contenu(racine, 'videos-pretes')], [[], []]);
			assert.equal(demandes.filter((url) => url.endsWith('video.mp4')).length, essais);
			publier(7);
			await chercher(racine);
			assert.deepEqual(contenu(racine, 'videos-pretes'), [NOM]);
		});
	}

	test('GitHub en panne un instant : j’attends de plus en plus longtemps, et elle arrive dans le même passage', async () => {
		const racine = installer(), attentes = [];
		publier(7, {'video.mp4': 503});
		await chercher(racine, {attendre: async (ms) => { if (attentes.push(ms / 1000) === 3) publier(7); }});
		assert.deepEqual([attentes, contenu(racine, 'videos-pretes')], [[5, 20, 60], [NOM]]);
	});

	test('légende absente ou impossible à lire : la vidéo n’arrive pas à moitié', async () => {
		for (const code of [404, 500]) {
			const racine = installer();
			publier(7, {'legende.txt': code});
			await chercher(racine);
			assert.deepEqual([code, contenu(racine, 'videos-pretes')], [code, []]);
		}
	});

	test('deux passages en même temps : un seul la reçoit', async () => {
		const racine = installer();
		publier(7);
		const [un, deux] = await Promise.all([chercher(racine), chercher(racine)]);
		assert.deepEqual([un.alertes.length + deux.alertes.length, demandes.length, contenu(racine, 'videos-pretes')], [1, 4, [NOM]]);
	});

	test('juste après le passage, comme chaque heure : le verrou est déjà rendu', async () => {
		const racine = installer({mode: 'test'});
		publier(7);
		await lancer(racine);
		await chercher(racine);
		assert.deepEqual([contenu(racine, 'videos-pretes'), contenu(racine, 'a-poster')], [[NOM], []]);
	});

	test('sans prompt.txt, elle arrive quand même', async () => {
		const racine = installer();
		publier(7);
		delete fichiers['/video-7/prompt.txt'];
		await chercher(racine);
		assert.deepEqual(contenu(racine, `videos-pretes/${NOM}`), ['couverture.png', 'legende.txt', 'video.mp4']);
	});

	test('une légende bizarre ne peut pas sortir du dossier videos-pretes', async () => {
		const racine = installer();
		publier(7, {'legende.txt': '..\\..\\../../CON: ? * "Été" 🙂'});
		publier(8, {'legende.txt': '🙂'});
		await chercher(racine);
		await chercher(racine);
		assert.deepEqual(contenu(racine, 'videos-pretes'), ['07-con-ete', '08-video']);
	});

	test('coupure juste après le rangement : pas de deuxième dossier', async () => {
		const racine = installer();
		publier(7);
		await chercher(racine);
		fs.rmSync(path.join(racine, 'derniere-video.txt'));
		await chercher(racine);
		assert.deepEqual([contenu(racine, 'videos-pretes'), contenu(racine, '.')], [[NOM], ['derniere-video.txt', 'reglages.json', 'videos-pretes']]);
	});
});
