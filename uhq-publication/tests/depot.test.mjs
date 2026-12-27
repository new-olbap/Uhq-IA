import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {describe, test} from 'node:test';
import {contenu, deposer, fauxBuffer, installer, lancer} from './outils.mjs';

const lire = (racine, ...ou) => fs.readFileSync(path.join(racine, ...ou), 'utf8');

describe('le dépôt', () => {
	for (const [nom, legende, attendu] of [
		['légende à compléter', 'Mon astuce [à completer] #ia', /À COMPLÉTER/],
		['légende trop longue', 'a'.repeat(2201), /2201 caractères/],
		['accents abîmés avant l’enregistrement', 'LÃ©gende #ia', /accents/],
	]) {
		test(`${nom} : a-corriger`, async () => {
			const racine = installer();
			deposer(racine, '01-video', {legende});
			const {buffer} = await lancer(racine);
			assert.deepEqual(buffer.posts, []);
			assert.match(lire(racine, 'a-corriger/01-video/raison.txt'), attendu);
		});
	}

	test('la légende part telle quelle, sans les caractères cachés de Windows', async () => {
		const racine = installer();
		deposer(racine, '01-video', {legende: '\uFEFFPremière ligne\r\n\r\nDeuxième ligne #ia\r\n'});
		const {buffer} = await lancer(racine);
		assert.equal(buffer.posts[0].texte, 'Première ligne\n\nDeuxième ligne #ia');
	});

	for (const [nom, octets] of [['un vieux Bloc-notes', Buffer.from('L\x92\xe9t\xe9 #ia', 'latin1')], ['Word, en texte Unicode', Buffer.from('\uFEFFL’été #ia', 'utf16le')]]) {
		test(`légende enregistrée par ${nom} : les accents sont bons`, async () => {
			const racine = installer();
			deposer(racine, '01-video', {legende: octets});
			const {buffer} = await lancer(racine);
			assert.equal(buffer.posts[0]?.texte, 'L’été #ia');
		});
	}

	test('Windows cache les extensions : « video.mp4.mp4 » et « Légende.txt.txt » sont compris', async () => {
		const racine = installer();
		const ici = deposer(racine, '01-video');
		fs.renameSync(path.join(ici, 'video.mp4'), path.join(ici, 'video.mp4.mp4'));
		fs.renameSync(path.join(ici, 'legende.txt'), path.join(ici, 'Légende.txt.txt'));
		const {buffer} = await lancer(racine);
		assert.equal(buffer.posts.length, 1);
		assert.deepEqual(contenu(racine, 'programme/01-video'), ['accord.txt', 'legende.txt', 'video.mp4']);
	});

	test('une seule vidéo sous un autre nom : c’est elle ; deux vidéos : je ne choisis pas à sa place', async () => {
		const racine = installer();
		const seule = deposer(racine, '01-seule'), deux = deposer(racine, '02-deux');
		fs.renameSync(path.join(seule, 'video.mp4'), path.join(seule, 'Ma vidéo finale.MP4'));
		fs.renameSync(path.join(deux, 'video.mp4'), path.join(deux, 'essai 1.mp4'));
		fs.copyFileSync(path.join(deux, 'essai 1.mp4'), path.join(deux, 'essai 2.mp4'));
		const {buffer, alertes} = await lancer(racine);
		assert.equal(buffer.posts.length, 1);
		assert.deepEqual(contenu(racine, 'programme'), ['01-seule']);
		assert.match(alertes.join('\n'), /02-deux.*video\.mp4/);
	});

	test('sans l’IA, elle attend mon accord ; je suis prévenu une fois, puis elle part', async () => {
		const racine = installer();
		deposer(racine, '01-video', {accord: false});
		const {alertes, buffer} = await lancer(racine);
		assert.deepEqual(buffer.posts, []);
		assert.match(alertes[0], /01-video.*accord/);
		assert.deepEqual((await lancer(racine, {buffer})).alertes, []);
		const ici = path.join(racine, 'a-poster/01-video');
		fs.renameSync(path.join(ici, 'attend-ton-accord.txt'), path.join(ici, 'accord.txt'));
		await lancer(racine, {buffer});
		assert.deepEqual(contenu(racine, 'programme'), ['01-video']);
	});

	test('l’accord ne vaut que pour la vidéo regardée', async () => {
		const racine = installer();
		const ici = deposer(racine, '01-video', {accord: false});
		const {buffer} = await lancer(racine);
		fs.renameSync(path.join(ici, 'attend-ton-accord.txt'), path.join(ici, 'accord.txt'));
		fs.copyFileSync(path.join(deposer(installer(), 'autre'), 'video.mp4'), path.join(ici, 'video.mp4'));
		await lancer(racine, {buffer});
		assert.deepEqual(buffer.posts, []);
	});

	test('dossier sans vidéo : il attend sur place ; dossier vide : ignoré ; fichier seul : je suis prévenu', async () => {
		const racine = installer();
		deposer(racine, '01-sans-video', {video: null});
		fs.mkdirSync(path.join(racine, 'a-poster/02-vide'));
		fs.writeFileSync(path.join(racine, 'a-poster/ma-video.mp4'), '');
		const {alertes} = await lancer(racine);
		assert.equal(alertes.length, 2);
		assert.match(alertes.join('\n'), /ma-video\.mp4.*dossier/);
		assert.match(alertes.join('\n'), /01-sans-video.*video\.mp4/);
		assert.deepEqual(contenu(racine, 'a-poster'), ['01-sans-video', '02-vide', 'ma-video.mp4']);
		assert.deepEqual((await lancer(racine)).alertes, []);
	});

	test('un raccourci vers une vidéo rangée ailleurs n’est pas publié', async () => {
		const racine = installer();
		const ici = deposer(racine, '01-video');
		fs.renameSync(path.join(ici, 'video.mp4'), path.join(racine, 'ailleurs.mp4'));
		fs.symlinkSync(path.join(racine, 'ailleurs.mp4'), path.join(ici, 'video.mp4'));
		const {buffer} = await lancer(racine);
		assert.deepEqual(buffer.posts, []);
	});

	test('pause demandée pendant un passage : le prochain envoi n’a pas lieu', async () => {
		const racine = installer();
		deposer(racine, '01-video');
		deposer(racine, '02-video');
		const reglages = path.join(racine, 'reglages.json');
		const {buffer} = await lancer(racine, {buffer: fauxBuffer({apres: (nom) => { if (nom === 'programmer') fs.writeFileSync(reglages, lire(reglages).replace('"pause":false', '"pause":true')); }})});
		assert.equal(buffer.posts.length, 1);
		assert.equal(buffer.appels.filter((nom) => nom === 'deposer').length, 1, 'le fichier suivant ne part pas chez Buffer');
		assert.deepEqual(contenu(racine, 'a-poster'), ['02-video']);
	});

	test('pause demandée pendant que la vidéo part chez Buffer : elle n’est pas programmée', async () => {
		const racine = installer();
		deposer(racine, '01-video');
		const reglages = path.join(racine, 'reglages.json');
		const {buffer, journal, alertes} = await lancer(racine, {buffer: fauxBuffer({apres: (nom) => { if (nom === 'deposer') fs.writeFileSync(reglages, lire(reglages).replace('"pause":false', '"pause":true')); }})});
		assert.deepEqual(buffer.posts, []);
		assert.deepEqual(contenu(racine, 'a-poster'), ['01-video']);
		assert.deepEqual([journal, alertes], [[], []]);
	});
});

describe('les réglages et le journal', () => {
	for (const [nom, texte, attendu] of [
		['virgule en trop', '{"pause": false,}', /reglages\.json.*mal écrit/],
		['heure mal écrite', {heures: ['18h30']}, /heures.*18:30/],
		['jour inconnu', {jours: ['Lundi']}, /jours/],
		['mode inconnu', {mode: 'réel'}, /mode/],
		['nombre en texte', {en_attente_max: '9'}, /en_attente_max/],
	]) {
		test(`réglages, ${nom} : rien n’est envoyé, et le message dit quoi corriger`, async () => {
			const racine = installer(typeof texte === 'string' ? {} : texte);
			if (typeof texte === 'string') fs.writeFileSync(path.join(racine, 'reglages.json'), texte);
			deposer(racine, '01-video');
			const {buffer, alertes} = await lancer(racine);
			assert.deepEqual(buffer.appels, []);
			assert.equal(alertes.length, 1);
			assert.match(alertes[0], attendu);
		});
	}

	test('réglages mal écrits : je suis prévenu une fois par jour, pas toutes les heures', async () => {
		const racine = installer();
		fs.writeFileSync(path.join(racine, 'reglages.json'), '{');
		const alertes = [];
		for (const heure of ['08', '09', '10']) alertes.push(...(await lancer(racine, {quand: `2027-03-26T${heure}:00Z`})).alertes);
		alertes.push(...(await lancer(racine, {quand: '2027-03-27T08:00Z'})).alertes);
		assert.equal(alertes.length, 2, alertes.join('\n'));
	});

	test('fichiers tenus une seconde par l’antivirus : je réessaie, rien n’est signalé', async (t) => {
		const racine = installer(), vrai = fs.renameSync, refus = {};
		deposer(racine, '01-video');
		t.mock.method(fs, 'renameSync', (de, vers) => {
			refus[vers] = (refus[vers] ?? 0) + 1;
			if (refus[vers] < 4) throw Object.assign(new Error('fichier occupé'), {code: ['EPERM', 'EBUSY', 'EACCES'][refus[vers] - 1]});
			vrai(de, vers);
		});
		const {alertes, buffer} = await lancer(racine);
		assert.equal(buffer.posts.length, 1);
		assert.deepEqual(contenu(racine, 'programme'), ['01-video']);
		assert.deepEqual(alertes, []);
	});

	test('journal enregistré par Excel, dates à la française : encore compris', async () => {
		const racine = installer(), fichier = path.join(racine, 'journal.csv');
		deposer(racine, '01-video');
		const {buffer} = await lancer(racine);
		fs.writeFileSync(fichier, lire(fichier).replaceAll(/(\d{4})-(\d\d)-(\d\d) /g, '$3/$2/$1 '));
		deposer(racine, '02-video');
		const {journal} = await lancer(racine, {buffer});
		assert.deepEqual(journal.map((l) => l.prevue), ['2027-03-26 18:30', '2027-03-27 18:30']);
	});

	for (const [nom, abimer] of [['date illisible', (t) => t.replace('2027-03-26 18:30', '#####')], ['colonnes mélangées', (t) => t.replace('empreinte', 'autre')], ['journal vidé', () => '']]) {
		test(`journal abîmé (${nom}) : arrêt, rien n’est envoyé et le journal n’est pas écrasé`, async () => {
			const racine = installer(), fichier = path.join(racine, 'journal.csv');
			deposer(racine, '01-video');
			const {buffer} = await lancer(racine);
			fs.writeFileSync(fichier, abimer(lire(fichier)));
			deposer(racine, '02-video');
			const {alertes} = await lancer(racine, {buffer});
			assert.equal(buffer.posts.length, 1);
			assert.match(alertes[0], /journal\.csv/);
			assert.equal(lire(fichier).includes('02-video'), false);
		});
	}

	test('journal impossible à écrire (ouvert dans Excel) : rien n’est envoyé', async () => {
		const racine = installer();
		deposer(racine, '01-video');
		fs.mkdirSync(path.join(racine, 'journal.csv.tmp'));
		const {buffer, alertes} = await lancer(racine);
		assert.deepEqual(buffer.posts, []);
		assert.match(alertes[0], /journal\.csv.*Excel/);
	});
});

describe('la couverture', () => {
	test('couverture étrangère à la vidéo : la vidéo part quand même, et le journal le dit', async () => {
		const racine = installer();
		const ici = deposer(racine, '01-video');
		fs.writeFileSync(path.join(ici, 'couverture.png'), 'pas une image');
		const {buffer, journal} = await lancer(racine);
		assert.equal(buffer.posts.length, 1);
		assert.match(journal[0].erreur, /couverture\.png/);
	});
});
