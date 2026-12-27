import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {describe, test} from 'node:test';
import {autreVideo, contenu, deposer, fauxBuffer, installer, lancer} from './outils.mjs';

const SOIR = '2027-03-26T19:00Z', NUIT = '2027-03-26T21:00Z';
const reseau = (message = 'Buffer ne répond pas.') => Object.assign(new Error(message), {reseau: true});

/** Une vidéo programmée le vendredi, prête à être suivie. */
async function programmee(nombre = 1) {
	const racine = installer();
	for (let i = 1; i <= nombre; i++) deposer(racine, `0${i}-video`);
	const {buffer} = await lancer(racine);
	return {racine, buffer};
}

describe('après l’envoi', () => {
	test('publiée : le lien est noté, le dossier rangé dans publie, et je suis prévenu', async () => {
		const {racine, buffer} = await programmee(3);
		Object.assign(buffer.posts[0], {etat: 'publie', lien: 'https://exemple.fr/1'});
		const {alertes, journal} = await lancer(racine, {buffer, quand: SOIR});
		assert.deepEqual(contenu(racine, 'publie'), ['01-video']);
		assert.deepEqual(contenu(racine, 'programme'), ['02-video', '03-video']);
		assert.equal(journal[0].etat, 'publie');
		assert.equal(journal[0].lien, 'https://exemple.fr/1');
		assert.deepEqual(alertes, ['« 01-video » est en ligne : https://exemple.fr/1']);
	});

	test('le lien arrive plus tard : il est ajouté au journal', async () => {
		const {racine, buffer} = await programmee(3);
		buffer.posts[0].etat = 'publie';
		await lancer(racine, {buffer, quand: SOIR});
		buffer.posts[0].lien = 'https://exemple.fr/1';
		const {journal, alertes} = await lancer(racine, {buffer, quand: NUIT});
		assert.equal(journal[0].lien, 'https://exemple.fr/1');
		assert.deepEqual(alertes, []);
	});

	test('échec chez Buffer : a-corriger avec la raison, et je suis prévenu', async () => {
		const {racine, buffer} = await programmee(3);
		Object.assign(buffer.posts[0], {etat: 'erreur', erreur: 'connexion TikTok expirée'});
		const {alertes, journal} = await lancer(racine, {buffer, quand: SOIR});
		assert.equal(journal[0].etat, 'a-corriger');
		assert.match(fs.readFileSync(path.join(racine, 'a-corriger/01-video/raison.txt'), 'utf8'), /connexion TikTok expirée/);
		assert.match(alertes[0], /01-video.*connexion TikTok expirée/);
	});

	test('publication supprimée à la main dans Buffer : a-corriger, et jamais renvoyée toute seule', async () => {
		const {racine, buffer} = await programmee(3);
		buffer.posts.shift();
		await lancer(racine, {buffer});
		assert.deepEqual(contenu(racine, 'a-corriger'), ['01-video']);
		assert.equal(buffer.posts.length, 2);
		assert.match(fs.readFileSync(path.join(racine, 'a-corriger/01-video/raison.txt'), 'utf8'), /Vérifie sur TikTok/);
	});

	test('date changée à la main dans Buffer : le journal suit', async () => {
		const {racine, buffer} = await programmee();
		buffer.posts[0].date = new Date('2027-03-29T10:00Z');
		const {journal} = await lancer(racine, {buffer});
		assert.equal(journal[0].prevue, '2027-03-29 12:00');
	});

	test('plus de 3 h de retard : une seule alerte par jour, notée dans le journal', async () => {
		const {racine, buffer} = await programmee();
		assert.deepEqual((await lancer(racine, {buffer, quand: SOIR})).alertes, []);
		const premiere = await lancer(racine, {buffer, quand: NUIT});
		assert.match(premiere.alertes[0], /01-video/);
		assert.equal(premiere.journal.at(-1).etat, 'alerte');
		assert.deepEqual((await lancer(racine, {buffer, quand: '2027-03-27T09:00Z'})).alertes, []);
		assert.equal((await lancer(racine, {buffer, quand: '2027-03-27T21:30Z'})).alertes.length, 1);
	});

	test('stock bas : « Il te reste 1 vidéo. », seulement quand une vidéo vient de sortir', async () => {
		const {racine, buffer} = await programmee(2);
		assert.deepEqual((await lancer(racine, {buffer, quand: SOIR})).alertes, []);
		Object.assign(buffer.posts[0], {etat: 'publie', lien: 'https://exemple.fr/1'});
		const {alertes, journal} = await lancer(racine, {buffer, quand: SOIR});
		assert.equal(alertes[1], 'Il te reste 1 vidéo.');
		assert.equal(journal.at(-1).erreur, 'Il te reste 1 vidéo.');
		assert.deepEqual((await lancer(racine, {buffer, quand: NUIT})).alertes, []);
	});
});

describe('les pannes', () => {
	test('réseau coupé : trois nouveaux essais, de plus en plus espacés, puis arrêt et alerte', async () => {
		const racine = installer();
		deposer(racine, '01-video');
		const {attentes, alertes, buffer, journal} = await lancer(racine, {buffer: fauxBuffer({avant: () => { throw reseau(); }})});
		assert.deepEqual(attentes, [5, 20, 60]);
		assert.equal(buffer.appels.length, 4);
		assert.equal(alertes.length, 1);
		assert.match(alertes[0], /Buffer ne répond pas/);
		assert.equal(journal.at(-1).etat, 'alerte');
		assert.deepEqual(contenu(racine, 'a-poster'), ['01-video']);
	});

	test('petite coupure : l’essai suivant suffit, sans alerte', async () => {
		const racine = installer();
		deposer(racine, '01-video');
		const {alertes, buffer} = await lancer(racine, {buffer: fauxBuffer({avant: (nom, fois) => { if (fois === 1) throw reseau(); }})});
		assert.deepEqual(alertes, []);
		assert.equal(buffer.posts.length, 1);
	});

	test('réponse perdue pendant l’envoi : il cherche la publication avant de renvoyer', async () => {
		const racine = installer();
		deposer(racine, '01-video');
		const {buffer, alertes, journal} = await lancer(racine, {buffer: fauxBuffer({apres: (nom, fois) => { if (nom === 'programmer' && fois === 1) throw reseau(); }})});
		assert.equal(buffer.posts.length, 1);
		assert.equal(buffer.appels.filter((a) => a === 'programmer').length, 1);
		assert.equal(journal[0].id, 'post-1');
		assert.deepEqual(alertes, []);
		assert.deepEqual(contenu(racine, 'programme'), ['01-video']);
	});

	test('Buffer affiche la publication en retard et un deuxième essai la crée deux fois : alerte et pause tout de suite', async () => {
		const racine = installer();
		deposer(racine, '01-video');
		deposer(racine, '02-video');
		let cachee;
		const buffer = fauxBuffer({
			avant: (nom) => { if (nom === 'deposer') cachee = undefined; },
			apres: (nom, fois) => {
				if (nom === 'programmer' && fois === 1) { cachee = buffer.posts.pop(); throw reseau(); }
				if (nom === 'programmer' && fois === 2) buffer.posts.unshift({...buffer.posts[0], id: 'post-perdu'});
			},
		});
		const {alertes} = await lancer(racine, {buffer});
		assert.ok(cachee);
		assert.equal(buffer.posts.length, 2);
		assert.match(alertes[0], /01-video.*deux fois.*pause/);
		assert.equal(JSON.parse(fs.readFileSync(path.join(racine, 'reglages.json'), 'utf8')).pause, true);
		assert.ok(contenu(racine, 'a-poster').includes('02-video'));
	});

	test('un message de Buffer sur plusieurs lignes n’est pas répété à chaque passage', async () => {
		const racine = installer();
		deposer(racine, '01-video');
		const buffer = fauxBuffer({avant: () => { throw reseau('Panne  chez Buffer.\nRéessaie plus tard.'); }});
		assert.equal((await lancer(racine, {buffer})).alertes.length, 1);
		assert.deepEqual((await lancer(racine, {buffer})).alertes, []);
	});

	test('un autre compte dans Buffer : rien n’est envoyé', async () => {
		const racine = installer();
		deposer(racine, '01-video');
		const {buffer, alertes} = await lancer(racine, {buffer: fauxBuffer({compte: 'un-autre'})});
		assert.deepEqual(buffer.posts, []);
		assert.equal(buffer.appels.includes('deposer'), false);
		assert.match(alertes[0], /@uhq\.ia/);
	});

	test('le compte est revérifié avant chaque envoi', async () => {
		const racine = installer();
		deposer(racine, '01-video');
		deposer(racine, '02-video');
		const buffer = fauxBuffer({avant: (nom, fois) => { if (nom === 'canal' && buffer.posts.length === 1 && buffer.appels.at(-2) === 'lister') throw new Error('Je ne trouve plus @uhq.ia.'); }});
		await lancer(racine, {buffer});
		assert.equal(buffer.posts.length, 1);
		assert.deepEqual(contenu(racine, 'a-poster'), ['02-video']);
	});

	for (const [quoi, abimer] of [['légende', (p) => { p.texte = 'autre chose'; }], ['date', (p) => { p.date = new Date('2027-04-01T10:00Z'); }]]) {
		test(`${quoi} différente à la relecture : alerte, et pause automatique`, async () => {
			const racine = installer();
			deposer(racine, '01-video');
			deposer(racine, '02-video');
			const buffer = fauxBuffer({apres: (nom) => { if (nom === 'programmer') abimer(buffer.posts[0]); }});
			const {alertes} = await lancer(racine, {buffer});
			assert.equal(buffer.posts.length, 1);
			assert.match(alertes[0], /01-video.*pause/);
			assert.equal(JSON.parse(fs.readFileSync(path.join(racine, 'reglages.json'), 'utf8')).pause, true);
		});
	}

	test('Buffer refuse une vidéo : a-corriger, et la suivante part quand même', async () => {
		const racine = installer();
		deposer(racine, '01-video');
		deposer(racine, '02-video');
		const refus = Object.assign(new Error('format non accepté'), {refus: true});
		const {buffer, alertes} = await lancer(racine, {buffer: fauxBuffer({avant: (nom, fois) => { if (nom === 'programmer' && fois === 1) throw refus; }})});
		assert.deepEqual(contenu(racine, 'a-corriger'), ['01-video']);
		assert.deepEqual(contenu(racine, 'programme'), ['02-video']);
		assert.equal(buffer.posts.length, 1);
		assert.match(alertes[0], /format non accepté/);
	});

	test('mode test : Buffer n’est jamais appelé, même avec des vidéos déjà programmées', async () => {
		const {racine} = await programmee();
		fs.writeFileSync(path.join(racine, 'reglages.json'), fs.readFileSync(path.join(racine, 'reglages.json'), 'utf8').replace('"reel"', '"test"'));
		deposer(racine, '02-video');
		const avant = fs.readFileSync(path.join(racine, 'journal.csv'), 'utf8');
		const {buffer, dits} = await lancer(racine);
		assert.deepEqual(buffer.appels, []);
		assert.match(dits, /samedi 27 mars à 18:30/);
		assert.equal(fs.readFileSync(path.join(racine, 'journal.csv'), 'utf8'), avant);
	});

	test('rangement coupé après l’envoi : il finit de ranger, sans renvoyer', async () => {
		const {racine, buffer} = await programmee();
		fs.renameSync(path.join(racine, 'programme/01-video'), path.join(racine, 'a-poster/01-video'));
		await lancer(racine, {buffer});
		assert.equal(buffer.posts.length, 1);
		assert.deepEqual(contenu(racine, 'programme'), ['01-video']);
		assert.deepEqual(contenu(racine, 'a-poster'), []);
	});

	test('même vidéo redéposée sous un autre nom après avoir effacé l’ancien dossier : refusée, pas renvoyée', async () => {
		const {racine, buffer} = await programmee();
		fs.mkdirSync(path.join(racine, 'poubelle'));
		fs.renameSync(path.join(racine, 'programme/01-video'), path.join(racine, 'poubelle/01-video'));
		deposer(racine, '09-la-meme', {video: path.join(racine, 'poubelle/01-video/video.mp4')});
		await lancer(racine, {buffer});
		assert.equal(buffer.posts.length, 1);
		assert.match(fs.readFileSync(path.join(racine, 'a-corriger/09-la-meme/raison.txt'), 'utf8'), /même vidéo que « 01-video »/);
	});

	test('deux passages en même temps : un seul travaille', async () => {
		const racine = installer();
		deposer(racine, '01-video');
		const buffer = fauxBuffer();
		const [a, b] = await Promise.all([lancer(racine, {buffer}), lancer(racine, {buffer})]);
		assert.equal(buffer.posts.length, 1);
		assert.match(a.dits + b.dits, /déjà en cours/);
	});

	test('même nom qu’une ancienne vidéo : rien n’est écrasé', async () => {
		const {racine, buffer} = await programmee();
		deposer(racine, '01-video', {video: autreVideo()});
		const {journal} = await lancer(racine, {buffer});
		assert.deepEqual(contenu(racine, 'programme'), ['01-video', '01-video-2']);
		assert.deepEqual(journal.map((l) => l.nom), ['01-video', '01-video-2']);
	});
});
