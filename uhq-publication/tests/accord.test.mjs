import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {describe, test} from 'node:test';
import {Arret, etat} from '../agent.mjs';
import {autreVideo, contenu, deposer, fauxBuffer, installer, lancer} from './outils.mjs';

describe('publier après un « oui »', () => {
	test('oui : la vidéo, la légende et l’heure sont montrées avant tout envoi, puis elle est programmée', async () => {
		const racine = installer(), buffer = fauxBuffer(), vues = [];
		deposer(racine, '01-video', {accord: false});
		const confirmer = async (v) => { vues.push({...v, dejaPartie: buffer.appels.includes('deposer')}); return true; };
		await lancer(racine, {buffer, confirmer});
		assert.equal(vues.length, 1);
		assert.deepEqual(vues[0], {nom: '01-video', video: path.join(racine, 'a-poster/01-video/video.mp4'), texte: 'Ton prompt est trop vague. #ia #prompt #agentia', quand: 'vendredi 26 mars à 18:30', couverture: undefined, remarque: '', dejaPartie: false});
		assert.equal(buffer.posts.length, 1);
		assert.deepEqual(contenu(racine, 'programme'), ['01-video']);
	});

	test('non : elle va dans a-corriger, et aucun passage suivant ne l’envoie, même avec un accord dans le dossier', async () => {
		const racine = installer(), buffer = fauxBuffer();
		deposer(racine, '01-video');
		await lancer(racine, {buffer, confirmer: async () => false});
		await lancer(racine, {buffer});
		assert.equal(buffer.appels.includes('deposer'), false);
		assert.match(fs.readFileSync(path.join(racine, 'a-corriger/01-video/raison.txt'), 'utf8'), /répondu non/);
	});

	test('non, mais la vidéo est encore ouverte : le refus tient, et elle est rangée au passage suivant', async (t) => {
		const racine = installer(), buffer = fauxBuffer(), vrai = fs.renameSync;
		deposer(racine, '01-video');
		const ouverte = t.mock.method(fs, 'renameSync', (de, vers) => {
			if (vers.includes('a-corriger')) throw Object.assign(new Error('EPERM'), {code: 'EPERM'});
			vrai(de, vers);
		});
		const {alertes} = await lancer(racine, {buffer, confirmer: async () => false});
		assert.match(alertes.join(), /Ferme la vidéo/);
		const dits = [];
		etat({racine, dire: (texte) => dits.push(texte)});
		assert.match(dits.join('\n'), /Dans a-poster : 1\n {2}01-video : refusée\. Tu as répondu non\./);

		ouverte.mock.restore();
		fs.writeFileSync(path.join(racine, 'a-poster/01-video/accord.txt'), '');
		await lancer(racine, {buffer});
		assert.equal(buffer.appels.includes('deposer'), false);
		assert.deepEqual(contenu(racine, 'a-poster'), []);
		assert.equal(fs.readFileSync(path.join(racine, 'a-corriger/01-video/raison.txt'), 'utf8'), '- Tu as répondu non.\n\nCorrige, puis remets ce dossier dans a-poster.\n');
	});

	for (const [quoi, corriger] of Object.entries({
		vidéo: (dossier) => fs.copyFileSync(autreVideo(), path.join(dossier, 'video.mp4')),
		légende: (dossier) => fs.writeFileSync(path.join(dossier, 'legende.txt'), 'Donne un rôle, un but, un format. #ia #prompt #agentia'),
	})) {
		test(`refusée mais pas encore rangée, puis ${quoi} corrigée sur place : l’ancien refus ne compte plus`, async (t) => {
			const racine = installer(), buffer = fauxBuffer(), vrai = fs.renameSync, dossier = deposer(racine, '01-video');
			const ouverte = t.mock.method(fs, 'renameSync', (de, vers) => {
				if (vers.includes('a-corriger')) throw Object.assign(new Error('EPERM'), {code: 'EPERM'});
				vrai(de, vers);
			});
			await lancer(racine, {buffer, confirmer: async () => false});
			ouverte.mock.restore();
			corriger(dossier);
			await lancer(racine, {buffer});
			const dits = [];
			etat({racine, dire: (texte) => dits.push(texte)});
			assert.match(dits.join('\n'), /01-video : Regarde la vidéo et sa légende, puis donne ton accord/);
			await lancer(racine, {buffer, confirmer: async () => true});
			assert.equal(buffer.posts.length, 1);
			assert.deepEqual(contenu(racine, 'programme'), ['01-video']);
		});
	}

	test('un fichier verrouillé dans un dossier : le « non » tient, c’est dit en français, et la vidéo suivante passe', async (t) => {
		const racine = installer(), buffer = fauxBuffer(), vrai = fs.writeFileSync;
		deposer(racine, '01-video');
		deposer(racine, '02-video');
		const verrou = t.mock.method(fs, 'writeFileSync', (fichier, ...reste) => {
			if (`${fichier}`.endsWith('raison.txt')) throw Object.assign(new Error('EPERM: operation not permitted'), {code: 'EPERM', path: fichier});
			vrai(fichier, ...reste);
		});
		const {alertes} = await lancer(racine, {buffer, confirmer: async ({nom}) => nom === '02-video'});
		assert.match(alertes.join(), /« 01-video »/);
		assert.doesNotMatch(alertes.join(), /EPERM/);
		assert.deepEqual(contenu(racine, 'programme'), ['02-video']);
		verrou.mock.restore();
		await lancer(racine, {buffer});
		assert.equal(buffer.posts.length, 1);
	});

	test('refusée, puis remise dans a-poster : l’ancien accord ne compte plus', async () => {
		const racine = installer(), buffer = fauxBuffer();
		deposer(racine, '01-video');
		await lancer(racine, {buffer, confirmer: async () => false});
		fs.renameSync(path.join(racine, 'a-corriger/01-video'), path.join(racine, 'a-poster/01-video'));
		const {alertes} = await lancer(racine, {buffer});
		assert.equal(buffer.appels.includes('deposer'), false);
		assert.match(alertes.join(), /donne ton accord/);
	});

	test('IA coupée : ce qu’elle avait accepté attend maintenant un « oui »', async () => {
		for (const regard_ia of [false, true]) {
			const racine = installer({regard_ia}), buffer = fauxBuffer(), dossier = deposer(racine, '01-video', {accord: false});
			const empreinte = createHash('sha256').update(fs.readFileSync(path.join(dossier, 'video.mp4'))).digest('hex');
			fs.writeFileSync(path.join(dossier, 'accord.txt'), `Images regardées par l'IA, aucun doute.\n\nVidéo concernée : ${empreinte}\n`);
			await lancer(racine, {buffer});
			assert.equal(buffer.posts.length, regard_ia ? 1 : 0, `regard_ia ${regard_ia}`);
		}
	});

	test('un passage automatique travaille déjà : le guide dit de revenir', async () => {
		const racine = installer();
		deposer(racine, '01-video');
		const [, {dits}] = await Promise.all([lancer(racine), lancer(racine, {confirmer: async () => assert.fail('aucune question à poser')})]);
		assert.match(dits, /demarrer dans quelques minutes/);
	});

	test('pas de réponse : rien ne part et rien ne bouge', async () => {
		const racine = installer(), buffer = fauxBuffer();
		deposer(racine, '01-video', {accord: false});
		const {dits, alertes} = await lancer(racine, {buffer, confirmer: async () => { throw new Arret('Pas de réponse.'); }});
		assert.equal(buffer.appels.includes('deposer'), false);
		assert.deepEqual(contenu(racine, 'a-poster'), ['01-video']);
		assert.match(dits, /Pas de réponse/);
		assert.deepEqual(alertes, []);
	});

	test('« oui » donné trop tard pour l’heure annoncée : elle n’est pas programmée à une autre heure sans le dire', async () => {
		const racine = installer(), buffer = fauxBuffer();
		let heure = new Date('2027-03-26T16:58Z');
		deposer(racine, '01-video');
		const {dits} = await lancer(racine, {buffer, horloge: () => heure, confirmer: async () => { heure = new Date('2027-03-26T17:02Z'); return true; }});
		assert.deepEqual(buffer.posts, []);
		assert.deepEqual(contenu(racine, 'a-poster'), ['01-video']);
		assert.match(dits, /demarrer/);
	});

	test('sans légende : pas de question, le message dit quoi faire', async () => {
		const racine = installer();
		deposer(racine, '01-video', {legende: null});
		const {alertes} = await lancer(racine, {confirmer: async () => assert.fail('aucune question à poser')});
		assert.match(alertes[0], /légende.*legende\.txt/);
	});
});
