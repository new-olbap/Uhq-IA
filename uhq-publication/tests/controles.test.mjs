import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {after, describe, test} from 'node:test';
import {controlerVideo} from '../agent.mjs';
import {fabriquer, neuf} from './outils.mjs';

const dossier = neuf();
after(() => fs.rmSync(dossier, {recursive: true}));
const refusee = (nom, options, attendu) => test(nom, () => {
	const problemes = controlerVideo(fabriquer(path.join(dossier, `${nom}.mp4`), options));
	assert.equal(problemes.length, 1, problemes.join(' | '));
	assert.match(problemes[0], attendu);
});

describe('contrôles de la vidéo', () => {
	test('une vidéo correcte n’a aucun problème', () => {
		assert.deepEqual(controlerVideo(fabriquer(path.join(dossier, 'bonne.mp4'))), []);
	});
	refusee('horizontale', {taille: '1920x1080'}, /1920 × 1080.*verticale/);
	refusee('trop petite', {taille: '720x1280'}, /720 × 1280/);
	refusee('trop courte', {duree: 3}, /dure 3 s/);
	refusee('trop longue', {duree: 61}, /dure 61 s/);
	refusee('sans son', {son: null}, /pas de son/);
	refusee('son silencieux', {son: 'anullsrc=channel_layout=mono'}, /silencieux/);
	refusee('mauvais codec image', {options: ['-c:v', 'mpeg4']}, /mpeg4.*H\.264/);
	refusee('mauvais codec son', {options: ['-c:a', 'libmp3lame']}, /mp3.*AAC/);
	refusee('écran noir au début', {filtre: "drawbox=t=fill:color=black:enable='lt(t,1)'"}, /écran noir de 1 s/);
	refusee('image figée au milieu', {filtre: 'loop=loop=70:size=1:start=20', duree: 14}, /figée 7,1 s/);
	refusee('image figée du début à la fin', {filtre: 'tpad=stop_mode=clone:stop_duration=9,trim=start=0.9', duree: 1, son: 'sine=frequency=440:d=10'}, /figée/);

	test('un écran de fin fixe est accepté', () => {
		const video = fabriquer(path.join(dossier, 'fin.mp4'), {filtre: 'tpad=stop_mode=clone:stop_duration=6', duree: 8, son: 'sine=frequency=440:d=14'});
		assert.deepEqual(controlerVideo(video), []);
	});

	test('un fichier coupé, abîmé au milieu ou qui n’est pas une vidéo est refusé', () => {
		const entier = fs.readFileSync(fabriquer(path.join(dossier, 'entier.mp4'), {options: ['-movflags', '+faststart']}));
		const abime = Buffer.from(entier);
		crypto.randomFillSync(abime, entier.length >> 1, 100_000);
		for (const [nom, contenu] of [['coupe', entier.subarray(0, entier.length * 0.6)], ['abime', abime], ['texte', 'pas une vidéo'], ['vide', '']]) {
			const fichier = path.join(dossier, `${nom}.mp4`);
			fs.writeFileSync(fichier, contenu);
			const problemes = controlerVideo(fichier);
			assert.equal(problemes.length, 1, nom);
			assert.match(problemes[0], /abîmé/, nom);
		}
	});

	test('sans ffmpeg, l’agent s’arrête au lieu de refuser la vidéo', () => {
		const video = fabriquer(path.join(dossier, 'pour-rien.mp4'));
		const chemin = process.env.PATH;
		process.env.PATH = '';
		try { assert.throws(() => controlerVideo(video), /ffmpeg/); } finally { process.env.PATH = chemin; }
	});
});
