import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {describe, test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {lireJournal} from '../agent.mjs';
import {VENDREDI, autreVideo, contenu, deposer, fabriquer, fauxBuffer, installer, lancer, neuf} from './outils.mjs';

describe('les dix cas', () => {
	test('1. vidéo correcte, mode test : rien n’est envoyé ni déplacé, l’agent écrit ce qu’il aurait fait', async () => {
		const racine = installer({mode: 'test'});
		deposer(racine, '01-prompt-vague');
		const {dits, buffer} = await lancer(racine);
		assert.deepEqual(buffer.appels, []);
		assert.deepEqual(contenu(racine, 'a-poster'), ['01-prompt-vague']);
		assert.match(dits, /MODE TEST/);
		assert.match(dits, /aurais programmée vendredi 26 mars à 18:30 sur @uhq\.ia/);
		assert.match(dits, /Ton prompt est trop vague\. #ia #prompt #agentia/);
		assert.equal(fs.existsSync(path.join(racine, 'journal.csv')), false);
		assert.equal(lireJournal(path.join(racine, 'journal-test.csv'))[0].prevue, '2027-03-26 18:30');
	});

	test('1 bis. vidéo correcte, mode réel : programmée, relue, rangée et notée', async () => {
		const racine = installer();
		deposer(racine, '01-prompt-vague');
		const {buffer, journal} = await lancer(racine);
		assert.equal(buffer.posts.length, 1);
		assert.equal(buffer.posts[0].date.toISOString(), '2027-03-26T17:30:00.000Z');
		assert.equal(buffer.posts[0].texte, 'Ton prompt est trop vague. #ia #prompt #agentia');
		assert.deepEqual(contenu(racine, 'a-poster'), []);
		assert.deepEqual(contenu(racine, 'programme'), ['01-prompt-vague']);
		assert.equal(journal.length, 1);
		assert.match(journal[0].empreinte, /^[0-9a-f]{64}$/);
		assert.deepEqual({...journal[0], empreinte: ''}, {date: '2027-03-26 09:00', nom: '01-prompt-vague', empreinte: '', id: 'post-1', prevue: '2027-03-26 18:30', etat: 'programme', lien: '', erreur: ''});
	});

	test('2. vidéo horizontale : a-corriger, avec la raison', async () => {
		const racine = installer();
		deposer(racine, '02-horizontale', {video: fabriquer(path.join(neuf(), 'h.mp4'), {taille: '1920x1080'})});
		const {buffer, journal, alertes} = await lancer(racine);
		assert.deepEqual(buffer.posts, []);
		assert.deepEqual(contenu(racine, 'a-poster'), []);
		assert.match(fs.readFileSync(path.join(racine, 'a-corriger/02-horizontale/raison.txt'), 'utf8'), /1920 × 1080/);
		assert.equal(journal[0].etat, 'a-corriger');
		assert.match(journal[0].erreur, /1920 × 1080/);
		assert.equal(alertes.length, 1);
	});

	test('3. fichier abîmé : a-corriger, avec la raison', async () => {
		const racine = installer();
		const dossier = deposer(racine, '03-abimee');
		fs.truncateSync(path.join(dossier, 'video.mp4'), 40_000);
		const {buffer} = await lancer(racine);
		assert.deepEqual(buffer.posts, []);
		assert.match(fs.readFileSync(path.join(racine, 'a-corriger/03-abimee/raison.txt'), 'utf8'), /abîmé/);
	});

	test('4. vidéo sans légende, sans IA : elle attend sur place, et je suis prévenu une seule fois', async () => {
		const racine = installer();
		deposer(racine, '04-sans-legende', {legende: null});
		deposer(racine, '05-suivante');
		const premier = await lancer(racine);
		assert.deepEqual(contenu(racine, 'a-poster'), ['04-sans-legende']);
		assert.match(premier.alertes[0], /04-sans-legende.*légende/);
		assert.equal(premier.buffer.posts.length, 1, 'la suivante n’est pas bloquée');
		const second = await lancer(racine, {buffer: premier.buffer});
		assert.deepEqual(second.alertes, []);
		fs.writeFileSync(path.join(racine, 'a-poster/04-sans-legende/legende.txt'), 'Voilà. #ia #prompt #agentia');
		await lancer(racine, {buffer: premier.buffer});
		assert.deepEqual(contenu(racine, 'programme'), ['04-sans-legende', '05-suivante']);
	});

	test('5. doublon : jamais envoyé deux fois, même sous un autre nom', async () => {
		const racine = installer(), video = autreVideo();
		deposer(racine, '01-premiere', {video});
		deposer(racine, '02-la-meme', {video});
		const {buffer} = await lancer(racine);
		assert.equal(buffer.posts.length, 1);
		assert.match(fs.readFileSync(path.join(racine, 'a-corriger/02-la-meme/raison.txt'), 'utf8'), /01-premiere/);
		deposer(racine, '01-premiere', {video});
		await lancer(racine, {buffer, quand: '2027-04-20T08:00Z'});
		assert.equal(buffer.posts.length, 1);
		assert.deepEqual(contenu(racine, 'a-corriger'), ['01-premiere', '02-la-meme']);
	});

	test('6. copie en cours : l’agent n’y touche pas, puis la prend quand elle est finie', async () => {
		const racine = installer(), entiere = fs.readFileSync(autreVideo());
		const fichier = path.join(deposer(racine, '01-lente'), 'video.mp4');
		fs.writeFileSync(fichier, entiere.subarray(0, 50_000));
		const {buffer, dits} = await lancer(racine, {horloge: () => new Date(), attendre: async () => fs.appendFileSync(fichier, entiere.subarray(50_000, 60_000))});
		assert.deepEqual(contenu(racine, 'a-poster'), ['01-lente']);
		assert.match(dits, /copie/i);
		fs.appendFileSync(fichier, entiere.subarray(60_000));
		await lancer(racine, {buffer});
		assert.deepEqual(contenu(racine, 'programme'), ['01-lente']);
		assert.equal(buffer.posts.length, 1);
	});

	for (const moment of ['deposer', 'programmer']) {
		test(`7. coupure brutale juste après « ${moment} » : une seule publication à l’arrivée`, async () => {
			const racine = installer(), chezBuffer = path.join(racine, 'faux-buffer.json');
			deposer(racine, '01-coupee');
			const mort = spawnSync(process.execPath, [fileURLToPath(new URL('coupure.mjs', import.meta.url)), racine, VENDREDI, moment], {encoding: 'utf8'});
			assert.equal(mort.signal, 'SIGKILL', mort.stderr);
			assert.equal(lireJournal(path.join(racine, 'journal.csv'))[0].etat, 'envoi en cours');
			assert.deepEqual(contenu(racine, 'a-poster'), ['01-coupee']);

			const posts = JSON.parse(fs.readFileSync(chezBuffer, 'utf8')).map((p) => ({...p, date: new Date(p.date)}));
			assert.equal(posts.length, moment === 'programmer' ? 1 : 0);
			const {buffer, journal} = await lancer(racine, {buffer: fauxBuffer({posts})});
			assert.equal(buffer.posts.length, 1);
			assert.equal(buffer.appels[1], 'lister', 'il regarde chez Buffer avant tout envoi');
			assert.equal(journal.length, 1);
			assert.equal(journal[0].etat, 'programme');
			assert.equal(journal[0].id, 'post-1');
			assert.deepEqual(contenu(racine, 'programme'), ['01-coupee']);
		});
	}

	test('8. dix vidéos d’un coup : une par jour pendant 9 jours, la dixième patiente', async () => {
		const racine = installer();
		for (let i = 10; i >= 1; i--) deposer(racine, `video-${String(i).padStart(2, '0')}`);
		const {buffer, journal} = await lancer(racine);
		assert.deepEqual(journal.map((l) => l.prevue.slice(0, 10)), ['2027-03-26', '2027-03-27', '2027-03-28', '2027-03-29', '2027-03-30', '2027-03-31', '2027-04-01', '2027-04-02', '2027-04-03']);
		assert.deepEqual(journal.map((l) => l.nom), Array.from({length: 9}, (_, i) => `video-0${i + 1}`));
		assert.deepEqual(contenu(racine, 'a-poster'), ['video-10']);
		// 10. changement d'heure : 18 h 30 à Paris le 27 et le 28 mars, donc une heure plus tôt en temps universel
		assert.deepEqual(buffer.posts.slice(1, 3).map((p) => p.date.toISOString()), ['2027-03-27T17:30:00.000Z', '2027-03-28T16:30:00.000Z']);
	});

	test('9. pause activée, ou réglage de pause douteux : rien ne bouge', async () => {
		for (const pause of [true, 'true', undefined]) {
			const racine = installer({pause});
			deposer(racine, '01-prete');
			const {buffer, dits, journal} = await lancer(racine);
			assert.deepEqual(buffer.appels, []);
			assert.deepEqual(journal, []);
			assert.deepEqual(contenu(racine, 'a-poster'), ['01-prete']);
			assert.match(dits, /pause/i);
		}
	});
});
