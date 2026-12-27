import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {describe, test} from 'node:test';
import {reprendre} from '../agent.mjs';
import {VENDREDI, autreVideo, contenu, couper, deposer, fauxBuffer, installer, lancer} from './outils.mjs';

const SOIR = '2027-03-26T19:00Z', NUIT = '2027-03-26T21:00Z';
const reseau = (message = 'Buffer ne répond pas.') => Object.assign(new Error(message), {reseau: true, injoignable: true});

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
		const {journal, alertes} = await lancer(racine, {buffer, quand: '2027-03-26T20:00Z'});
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
		await lancer(racine, {buffer, quand: SOIR});
		assert.deepEqual(contenu(racine, 'a-corriger'), ['01-video']);
		assert.equal(buffer.posts.length, 2);
		assert.match(fs.readFileSync(path.join(racine, 'a-corriger/01-video/raison.txt'), 'utf8'), /Vérifie sur TikTok/);
	});

	test('la liste de Buffer oublie un instant une publication toute neuve : elle n’est pas déclarée supprimée', async () => {
		const racine = installer(), buffer = fauxBuffer(), {lister} = buffer;
		deposer(racine, '01-video');
		deposer(racine, '02-video');
		// lectures 1 et 2 : la première vidéo ; lecture 3 : avant l'envoi de la deuxième
		buffer.lister = async () => { const posts = await lister(); return buffer.appels.filter((a) => a === 'lister').length === 3 ? [] : posts; };
		await lancer(racine, {buffer});
		assert.deepEqual(contenu(racine, 'programme'), ['01-video', '02-video']);
	});

	test('date changée à la main dans Buffer : le journal suit', async () => {
		const {racine, buffer} = await programmee();
		buffer.posts[0].date = new Date('2027-03-29T10:00Z');
		const {journal} = await lancer(racine, {buffer, quand: SOIR});
		assert.equal(journal[0].prevue, '2027-03-29 12:00');
	});

	test('plus de 3 h de retard : une seule alerte par jour, notée dans le journal', async () => {
		const {racine, buffer} = await programmee();
		assert.deepEqual((await lancer(racine, {buffer, quand: SOIR})).alertes, []);
		const premiere = await lancer(racine, {buffer, quand: NUIT});
		assert.match(premiere.alertes[0], /01-video/);
		assert.equal(premiere.journal.at(-1).etat, 'alerte');
		const avant = buffer.appels.length;
		await lancer(racine, {buffer, quand: '2027-03-26T22:00Z'});
		assert.equal(buffer.appels.length, avant, 'il ne redemande pas toutes les heures');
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

	test('publication supprimée dans Buffer, puis une nouvelle vidéo : elle prend la place libérée', async () => {
		const {racine, buffer} = await programmee(2);
		buffer.posts.shift();
		deposer(racine, '09-nouvelle');
		const {journal} = await lancer(racine, {buffer, quand: '2027-03-26T09:00Z'});
		assert.equal(journal.find((l) => l.nom === '09-nouvelle').prevue, '2027-03-26 18:30');
		assert.equal(contenu(racine, 'a-corriger').length, 1);
	});
});

describe('l’offre gratuite de Buffer : 1 000 demandes par mois', () => {
	test('dix vidéos, dix jours, un passage toutes les heures : moins d’un tiers du mois, et les dix liens sont là', async () => {
		const racine = installer(), buffer = fauxBuffer();
		for (let i = 1; i <= 10; i++) deposer(racine, `video-${String(i).padStart(2, '0')}`);
		let journal;
		for (let heure = 0; heure < 240; heure++) {
			const quand = new Date(Date.parse(VENDREDI) + heure * 3_600_000);
			for (const p of buffer.posts) {
				if (p.etat === 'publie') p.lien = `https://exemple.fr/${p.id}`; // le lien arrive au passage suivant
				else if (p.date <= quand) p.etat = 'publie';
			}
			({journal} = await lancer(racine, {buffer, quand}));
		}
		const poids = {canal: 2, lister: 1, deposer: 0, programmer: 1};
		const demandes = buffer.appels.reduce((total, nom) => total + poids[nom], 0);
		assert.ok(demandes < 1000 / 3, `${demandes} demandes en dix jours`);
		assert.equal(journal.filter((l) => l.etat === 'publie' && l.lien).length, 10);
	});

	test('rien de neuf à apprendre : Buffer n’est pas interrogé', async () => {
		const {racine, buffer} = await programmee(2);
		const avant = buffer.appels.length;
		deposer(racine, '03-sans-accord', {accord: false});
		await lancer(racine, {buffer});
		assert.equal(buffer.appels.length, avant);
	});

	test('le lien n’arrive pas : redemandé 3 heures de suite chaque soir pendant quatre jours, puis plus jamais', async () => {
		const {racine, buffer} = await programmee();
		buffer.posts[0].etat = 'publie';
		const heures = [];
		for (let h = 1; h < 24 * 7; h++) {
			const avant = buffer.appels.length;
			await lancer(racine, {buffer, quand: new Date(Date.parse(VENDREDI) + h * 3_600_000)});
			if (buffer.appels.length > avant) heures.push(h);
		}
		assert.deepEqual(heures, [10, 11, 12, 34, 35, 36, 58, 59, 60, 82, 83, 84]);
	});

	test('Buffer déjà plein de publications ajoutées à la main : rien n’est envoyé', async () => {
		const racine = installer();
		deposer(racine, '01-video');
		const posts = Array.from({length: 9}, (_, i) => ({id: `main-${i}`, date: new Date(Date.parse(VENDREDI) + (i + 1) * 86_400_000), texte: 'À la main', etat: 'attente', lien: '', erreur: ''}));
		const {buffer} = await lancer(racine, {buffer: fauxBuffer({posts})});
		assert.equal(buffer.posts.length, 9);
		assert.deepEqual(contenu(racine, 'a-poster'), ['01-video']);
	});
});

describe('un envoi coupé avant la fin', () => {
	for (const [quoi, changer] of [['supprimée dans Buffer', (posts) => posts.pop()], ['échouée chez Buffer', (posts) => { posts[0].etat = 'erreur'; }]]) {
		for (const [moment, quand] of [['avant son heure', '2027-03-26T09:00Z'], ['après son heure', SOIR]]) {
			test(`relecture impossible, puis publication ${quoi} ${moment} : a-corriger, jamais renvoyée toute seule, et la suivante part`, async () => {
				const racine = installer();
				let coupe = false;
				const buffer = fauxBuffer({
					avant: (nom) => { if (coupe && nom === 'lister') throw reseau(); },
					apres: (nom, fois) => { if (nom === 'programmer' && fois === 1) coupe = true; },
				});
				deposer(racine, '01-video');
				await lancer(racine, {buffer});
				assert.deepEqual(contenu(racine, 'a-poster'), ['01-video']);
				coupe = false;
				changer(buffer.posts);
				deposer(racine, '02-video');
				await lancer(racine, {buffer, quand});
				assert.ok(contenu(racine, 'a-corriger/01-video').includes('video.mp4'));
				assert.deepEqual(contenu(racine, 'programme'), ['02-video']);
				assert.deepEqual(contenu(racine, 'a-poster'), []);
				assert.equal(buffer.appels.filter((a) => a === 'programmer').length, 2);
			});
		}
	}

	for (const [quoi, changements, range] of [
		['déplacée à un autre jour', {date: new Date('2027-03-29T10:00Z')}, 'programme'],
		['publiée tout de suite', {date: new Date('2027-03-26T08:20Z'), etat: 'publie', lien: 'https://exemple.fr/1'}, 'publie'],
	]) {
		test(`coupure de courant juste après l’envoi, puis publication ${quoi} dans Buffer : retrouvée, jamais renvoyée`, async () => {
			const racine = installer();
			deposer(racine, '01-video');
			const [post] = couper(racine, 'programmer');
			const ancienne = {...post, id: 'ancienne', date: new Date('2027-01-10T17:30Z'), creee: new Date('2027-01-08T10:00Z'), etat: 'publie'};
			const {buffer, journal} = await lancer(racine, {buffer: fauxBuffer({posts: [ancienne, {...post, ...changements}]}), quand: '2027-03-26T09:00Z'});
			assert.equal(buffer.posts.length, 2);
			assert.equal(journal[0].id, 'post-1');
			assert.deepEqual(contenu(racine, range), ['01-video']);
		});
	}

	test('coupure juste après l’envoi, puis passage relancé aussitôt, avec une liste de Buffer en retard : pas de deuxième envoi', async () => {
		const racine = installer();
		deposer(racine, '01-video');
		const posts = couper(racine, 'programmer'), buffer = fauxBuffer();
		const {alertes} = await lancer(racine, {buffer});
		assert.equal(buffer.appels.includes('programmer'), false);
		assert.deepEqual(alertes, []);
		buffer.posts.push(...posts);
		await lancer(racine, {buffer, quand: '2027-03-26T09:00Z'});
		assert.equal(buffer.posts.length, 1);
		assert.deepEqual(contenu(racine, 'programme'), ['01-video']);
	});

	test('coupure avant que Buffer reçoive l’envoi : il ne confond ni avec une autre vidéo, ni avec une publication ajoutée à la main', async () => {
		const {racine, buffer} = await programmee();
		deposer(racine, '02-video');
		couper(racine, 'programmer'); // ce que ce Buffer-là a reçu est perdu
		buffer.posts.push({...buffer.posts[0], id: 'a-la-main', parApi: false, date: new Date('2027-03-29T10:00Z')});
		const {journal} = await lancer(racine, {buffer, quand: '2027-03-26T09:00Z'});
		assert.equal(journal[1].id, 'post-3');
		assert.deepEqual(contenu(racine, 'programme'), ['01-video', '02-video']);
	});

	test('dossier programme effacé et publication supprimée, puis une autre vidéo sous le même nom : elle part normalement', async () => {
		const {racine, buffer} = await programmee();
		fs.rmSync(path.join(racine, 'programme/01-video'), {recursive: true});
		buffer.posts.pop();
		deposer(racine, '01-video');
		await lancer(racine, {buffer, quand: '2027-03-26T09:00Z'});
		assert.deepEqual(contenu(racine, 'programme'), ['01-video']);
		assert.deepEqual(contenu(racine, 'a-corriger/01-video'), ['raison.txt']);
	});

	test('réponse perdue et liste de Buffer en retard : il ne renvoie pas, et la retrouve plus tard', async () => {
		const racine = installer();
		deposer(racine, '01-video');
		let cachee;
		const buffer = fauxBuffer({apres: (nom) => { if (nom === 'programmer') { cachee = buffer.posts.pop(); throw reseau(); } }});
		const {attentes, alertes} = await lancer(racine, {buffer});
		assert.deepEqual(attentes, [5, 20, 60]);
		assert.match(alertes[0], /01-video/);
		buffer.posts.push(cachee);
		const {journal} = await lancer(racine, {buffer, quand: '2027-03-26T11:00Z'});
		assert.equal(buffer.appels.filter((a) => a === 'programmer').length, 1);
		assert.equal(journal[0].id, 'post-1');
		assert.deepEqual(contenu(racine, 'programme'), ['01-video']);
		assert.equal(fs.existsSync(path.join(racine, 'probleme-buffer.txt')), false);
	});

	test('vidéo supprimée dans Buffer, remise dans a-poster, puis envoi coupé : c’est bien la nouvelle publication qu’il cherche', async () => {
		const {racine, buffer} = await programmee();
		buffer.posts.pop();
		await lancer(racine, {buffer, quand: SOIR});
		fs.renameSync(path.join(racine, 'a-corriger/01-video'), path.join(racine, 'a-poster/01-video'));
		fs.writeFileSync(path.join(racine, 'a-poster/01-video/accord.txt'), ''); // le refus a annulé le premier accord
		const [post] = couper(racine, 'programmer');
		const {journal, buffer: apres} = await lancer(racine, {buffer: fauxBuffer({posts: [{...post, id: 'nouvelle'}]}), quand: '2027-03-26T10:00Z'});
		assert.equal(apres.posts.length, 1);
		assert.equal(journal[0].id, 'nouvelle');
		assert.deepEqual(contenu(racine, 'programme'), ['01-video']);
	});

	test('pause demandée pendant une attente : pas de nouvel essai, et aucune alerte', async () => {
		const racine = installer(), reglages = path.join(racine, 'reglages.json');
		deposer(racine, '01-video');
		const {buffer, alertes} = await lancer(racine, {
			buffer: fauxBuffer({avant: (nom) => { if (nom === 'programmer') throw reseau(); }}),
			attendre: async () => fs.writeFileSync(reglages, fs.readFileSync(reglages, 'utf8').replace('"pause":false', '"pause":true')),
		});
		assert.equal(buffer.appels.filter((a) => a === 'programmer').length, 1);
		assert.deepEqual(alertes, []);
	});
});

describe('Buffer dit non', () => {
	const pleinALaMain = Array.from({length: 9}, (_, i) => ({id: `main-${i}`, date: new Date(Date.parse(VENDREDI) + (i + 1) * 86_400_000), texte: 'À la main', etat: 'attente', lien: '', erreur: ''}));
	for (const [quoi, bloque, posts = [], sorte = {}] of [
		['compte déconnecté', 'canal'], ['limite atteinte', 'programmer'], ['erreur interne qui dure', 'programmer', [], {reseau: true}], ['plein de publications ajoutées à la main', '', pleinALaMain],
	]) {
		test(`${quoi} : il le laisse tranquille 3 h, sauf si je lance « reprendre »`, async () => {
			const racine = installer(), probleme = path.join(racine, 'probleme-buffer.txt');
			let repare = false;
			const buffer = fauxBuffer({posts: [...posts], avant: (nom) => { if (!repare && nom === bloque) throw Object.assign(new Error('Buffer dit non.'), sorte); }});
			const demandes = async (quand) => {
				const avant = buffer.appels.length;
				const {alertes} = await lancer(racine, {buffer, quand});
				if (buffer.appels.length === avant) assert.deepEqual(alertes, []);
				return buffer.appels.length - avant;
			};
			deposer(racine, '01-video');
			assert.ok(await demandes('2027-03-26T08:00Z'));
			assert.match(fs.readFileSync(probleme, 'utf8'), /3 heures.*reprendre/);
			assert.equal(await demandes('2027-03-26T09:00Z'), 0);
			assert.equal(await demandes('2027-03-26T10:00Z'), 0);
			assert.ok(await demandes('2027-03-26T11:00Z'), 'il réessaie tout seul 3 h plus tard');
			assert.equal(await demandes('2027-03-26T12:00Z'), 0);

			repare = true;
			buffer.posts.length = 0;
			reprendre({racine, dire() {}});
			assert.ok(await demandes('2027-03-26T12:30Z'));
			assert.deepEqual(contenu(racine, 'programme'), ['01-video']);
			assert.equal(fs.existsSync(probleme), false);
		});
	}

	test('pendant ce temps, une nouvelle vidéo est quand même contrôlée', async () => {
		const racine = installer();
		const buffer = fauxBuffer({avant: () => { throw new Error('Buffer dit non.'); }});
		deposer(racine, '01-video');
		await lancer(racine, {buffer});
		deposer(racine, '02-a-completer', {legende: '[À COMPLÉTER]'});
		await lancer(racine, {buffer, quand: '2027-03-26T09:00Z'});
		assert.deepEqual(contenu(racine, 'a-corriger'), ['02-a-completer']);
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
		await lancer(racine, {buffer, quand: '2027-03-26T09:00Z'});
		assert.equal(buffer.appels.length, 8, 'internet coupé : il réessaie dès le passage suivant');
	});

	test('petite coupure : l’essai suivant suffit, sans alerte', async () => {
		const racine = installer();
		deposer(racine, '01-video');
		const {alertes, buffer} = await lancer(racine, {buffer: fauxBuffer({avant: (nom, fois) => { if (fois === 1 && nom !== 'programmer') throw reseau(); }})});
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

	test('Buffer cache la publication pendant des heures, puis la montre après un deuxième envoi : alerte et pause tout de suite', async () => {
		const racine = installer();
		deposer(racine, '01-video');
		deposer(racine, '02-video');
		const buffer = fauxBuffer({apres: (nom, fois) => {
			if (nom === 'programmer' && fois === 1) { buffer.posts.pop(); throw reseau(); }
			if (nom === 'programmer' && fois === 2) buffer.posts.unshift({...buffer.posts[0], id: 'post-perdu'});
		}});
		await lancer(racine, {buffer});
		const {alertes} = await lancer(racine, {buffer, quand: '2027-03-26T11:00Z'});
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

	for (const [quoi, abimer] of [
		['légende', (p) => { p.texte = 'autre chose'; }], ['date', (p) => { p.date = new Date('2027-04-01T10:00Z'); }],
		['étiquettes TikTok', (p) => { p.etiquettes = false; }], ['état', (p) => { Object.assign(p, {etat: 'erreur', erreur: 'en attente de validation'}); }],
	]) {
		test(`${quoi} : différence à la relecture : alerte, et pause automatique`, async () => {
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
		const avant = buffer.appels.length;
		await lancer(racine, {buffer});
		assert.equal(buffer.posts.length, 1);
		assert.deepEqual(buffer.appels.slice(avant), ['canal', 'lister'], 'une seule lecture suffit');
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
