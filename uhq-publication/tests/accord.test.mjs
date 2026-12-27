import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {describe, test} from 'node:test';
import {Arret} from '../agent.mjs';
import {contenu, deposer, fauxBuffer, installer, lancer} from './outils.mjs';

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
