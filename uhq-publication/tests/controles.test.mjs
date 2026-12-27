import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {after, describe, test} from 'node:test';
import {controlerVideo, momentDeCouverture} from '../agent.mjs';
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

	test('plus lourde que ce que Buffer accepte en une fois', () => {
		const lourde = fabriquer(path.join(dossier, 'lourde.mp4')), taille = 100_000_001;
		const vide = Buffer.alloc(8); // une boîte MP4 « free », remplie de zéros
		vide.writeUInt32BE(taille - fs.statSync(lourde).size);
		vide.write('free', 4);
		fs.appendFileSync(lourde, vide);
		fs.truncateSync(lourde, taille);
		const problemes = controlerVideo(lourde);
		assert.equal(problemes.length, 1, problemes.join(' | '));
		assert.match(problemes[0], /100 Mo/);
	});

	test('vidéo filmée avec un téléphone : c’est le sens affiché qui compte', () => {
		const tourner = (nom, taille) => {
			const droite = fabriquer(path.join(dossier, `${nom}-droite.mp4`), {taille}), tournee = path.join(dossier, `${nom}-tournee.mp4`);
			execFileSync('ffmpeg', ['-v', 'error', '-display_rotation', '90', '-i', droite, '-c', 'copy', tournee]);
			return controlerVideo(tournee);
		};
		assert.deepEqual(tourner('telephone', '1920x1080'), []);
		assert.match(tourner('couchee', '1080x1920').join(), /1920 × 1080.*verticale/);
	});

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

describe('la couverture', () => {
	const image = (nom, ...args) => {
		const fichier = path.join(dossier, nom);
		execFileSync('ffmpeg', ['-v', 'error', '-y', ...args, '-frames:v', '1', fichier]);
		return fichier;
	};

	test('retrouve dans la vidéo le moment de couverture.png', () => {
		const video = fabriquer(path.join(dossier, 'couverte.mp4'));
		assert.equal(momentDeCouverture(video, image('a.png', '-ss', '4.2', '-i', video)), 4200);
		assert.equal(momentDeCouverture(video, image('b.png', '-i', video)), 0);
	});

	test('image étrangère à la vidéo, ou illisible : aucun moment', () => {
		const video = fabriquer(path.join(dossier, 'couverte-2.mp4'));
		assert.equal(momentDeCouverture(video, image('c.png', '-f', 'lavfi', '-i', 'mandelbrot=s=1080x1920')), undefined);
		fs.writeFileSync(path.join(dossier, 'd.png'), 'pas une image');
		assert.equal(momentDeCouverture(video, path.join(dossier, 'd.png')), undefined);
	});
});
