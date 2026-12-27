import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {describe, test} from 'node:test';
import {etat, pause, reprendre} from '../agent.mjs';
import {contenu, deposer, fauxBuffer, installer, lancer} from './outils.mjs';

const reglages = (racine) => fs.readFileSync(path.join(racine, 'reglages.json'), 'utf8');
const dit = async (commande, options) => {
	const lignes = [];
	await commande({...options, dire: (t) => lignes.push(t)});
	return lignes.join('\n');
};

async function installee() {
	const racine = installer();
	for (const nom of ['01-video', '02-video', '03-video']) deposer(racine, nom);
	const {buffer} = await lancer(racine);
	return {racine, buffer};
}

describe('les commandes', () => {
	test('etat : programmé, publié avec le lien, à corriger et en attente, avec les raisons', async () => {
		const {racine, buffer} = await installee();
		Object.assign(buffer.posts[0], {etat: 'publie', lien: 'https://exemple.fr/1'});
		deposer(racine, '04-coupee', {legende: '[À COMPLÉTER]'});
		deposer(racine, '05-sans-legende', {legende: null});
		await lancer(racine, {buffer, quand: '2027-03-26T19:00Z'});
		const texte = await dit(etat, {racine});
		assert.match(texte, /Programmées : 2\n {2}samedi 27 mars à 18:30 {2}02-video\n {2}dimanche 28 mars à 18:30 {2}03-video/);
		assert.match(texte, /Publiées : 1\n {2}vendredi 26 mars à 18:30 {2}01-video {2}https:\/\/exemple\.fr\/1/);
		assert.match(texte, /À corriger : 1\n {2}04-coupee : La légende contient encore/);
		assert.match(texte, /a-poster : 1\n {2}05-sans-legende : Il manque la légende/);
	});

	for (const [quoi, sorte, probleme, programmees, attente] of [
		['dit non', {}, /PROBLÈME : Limite atteinte\..*3 heures/, /Programmées : 0/, /a-poster : 1\n {2}01-video : Limite atteinte\./],
		['n’a pas répondu', {reseau: true}, /PROBLÈME : Buffer ne me montre pas.*01-video.*3 heures/, /Programmées : 1\n.*01-video {2}\(envoi coupé, à vérifier chez Buffer\)/, /a-poster : 0/],
	]) {
		test(`etat : Buffer ${quoi} pendant l’envoi`, async () => {
			const racine = installer();
			deposer(racine, '01-video');
			await lancer(racine, {buffer: fauxBuffer({avant: (nom) => { if (nom === 'programmer') throw Object.assign(new Error('Limite atteinte.'), sorte); }})});
			const texte = await dit(etat, {racine});
			assert.match(texte, probleme);
			assert.match(texte, programmees);
			assert.match(texte, attente);
		});
	}

	test('etat en mode test : montre ce qui aurait été programmé', async () => {
		const racine = installer({mode: 'test'});
		deposer(racine, '01-video');
		await lancer(racine);
		const texte = await dit(etat, {racine});
		assert.match(texte, /MODE TEST/);
		assert.match(texte, /Programmées : 1\n {2}vendredi 26 mars à 18:30 {2}01-video/);
		assert.match(texte, /a-poster : 0/);
	});

	test('pause : change seulement cette ligne des réglages, et liste ce que Buffer publiera quand même', async () => {
		const {racine, buffer} = await installee();
		const avant = fs.readFileSync(new URL('../reglages.json', import.meta.url), 'utf8').replace('"test"', '"reel"');
		fs.writeFileSync(path.join(racine, 'reglages.json'), avant);
		buffer.posts[2].id = 'ajoutee-a-la-main';
		const texte = await dit(pause, {racine, buffer});
		assert.equal(reglages(racine), avant.replace('"pause": false', '"pause": true'));
		assert.match(texte, /partiront quand même : 3/);
		assert.match(texte, /vendredi 26 mars à 18:30 {2}01-video/);
		assert.match(texte, /dimanche 28 mars à 18:30 {2}Ton prompt est trop vague/);
		assert.match(await dit(etat, {racine}), /EN PAUSE/);
		await dit(reprendre, {racine});
		assert.equal(reglages(racine), avant);
	});

	test('pause sans réseau : la pause est posée quand même, la liste vient du journal', async () => {
		const {racine} = await installee();
		const buffer = fauxBuffer({avant: () => { throw new Error('coupé'); }});
		const texte = await dit(pause, {racine, buffer});
		assert.equal(JSON.parse(reglages(racine)).pause, true);
		assert.match(texte, /partiront quand même : 3/);
		assert.match(texte, /journal/);
	});

	test('pause avec des réglages mal écrits : un message clair, et le fichier n’est pas touché', async () => {
		const racine = installer();
		fs.writeFileSync(path.join(racine, 'reglages.json'), '{"pause": false,}');
		await assert.rejects(dit(pause, {racine}), /reglages\.json est mal écrit/);
		assert.equal(reglages(racine), '{"pause": false,}');
	});

	test('au clavier : depuis n’importe quel dossier, chaque commande agit sur le dossier de l’agent', () => {
		const racine = installer({mode: 'test'});
		fs.copyFileSync(new URL('../agent.mjs', import.meta.url), path.join(racine, 'agent.mjs'));
		deposer(racine, '01-video');
		const taper = (...mots) => {
			const {status, stdout, stderr} = spawnSync(process.execPath, [path.join(racine, 'agent.mjs'), ...mots], {cwd: '/', encoding: 'utf8'});
			assert.equal(stderr, '');
			return {status, stdout};
		};
		assert.match(taper('etat').stdout, /Automatique : pas encore activé.*demarrer\.\nProgrammées : 0/);
		assert.match(taper('pause').stdout, /En pause/);
		assert.match(taper('passage').stdout, /En pause/);
		assert.match(fs.readFileSync(path.join(racine, 'dernier-passage.txt'), 'utf8'), /^Passage du \S+ \d+ \S+ à \d\d:\d\d\nEn pause/);
		assert.match(taper('etat').stdout, /Dernier passage : \S+ \d+ \S+ à \d\d:\d\d/);
		assert.match(taper('reprendre').stdout, /repris/i);
		const inconnue = taper('publie-tout');
		assert.equal(inconnue.status, 1);
		assert.match(inconnue.stdout, /etat, pause, reprendre/);
		assert.deepEqual(contenu(racine, 'a-poster'), ['01-video']);
	});

	test('passage de chaque heure : une alerte est écrite dans dernier-passage.txt, même si la notification ne s’affiche pas', {skip: process.platform === 'win32'}, () => {
		const racine = installer({heures: ['18h30']});
		fs.copyFileSync(new URL('../agent.mjs', import.meta.url), path.join(racine, 'agent.mjs'));
		spawnSync(process.execPath, [path.join(racine, 'agent.mjs'), 'passage']);
		assert.match(fs.readFileSync(path.join(racine, 'dernier-passage.txt'), 'utf8'), /corrige « heures ».*\n.*notification/s);
	});
});
