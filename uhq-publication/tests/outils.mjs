import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {lireJournal, passage} from '../agent.mjs';

const crees = [];
process.on('exit', () => crees.forEach((dossier) => fs.rmSync(dossier, {recursive: true, force: true, maxRetries: 3})));

/** Un dossier d'essai, effacé à la fin des tests. */
export function neuf() {
	crees.push(fs.mkdtempSync(path.join(os.tmpdir(), 'uhq-test-')));
	return crees.at(-1);
}

/** Fabrique une vraie petite vidéo. Sans option : verticale, 6 s, H.264 et AAC, avec du son. */
export function fabriquer(fichier, {taille = '1080x1920', duree = 6, son = 'sine=frequency=440', filtre = 'null', options = []} = {}) {
	fs.mkdirSync(path.dirname(fichier), {recursive: true});
	const entrees = ['-f', 'lavfi', '-i', `testsrc2=s=${taille}:r=10:d=${duree}`, ...(son ? ['-f', 'lavfi', '-i', `${son}:sample_rate=48000`] : [])];
	execFileSync('ffmpeg', ['-v', 'error', '-y', ...entrees, '-vf', filtre, '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', ...(son ? ['-shortest'] : []), ...options, fichier]);
	return fichier;
}

export const REGLAGES = JSON.parse(fs.readFileSync(new URL('../reglages.json', import.meta.url), 'utf8'));
let base, numero = 0;

/** La même petite vidéo correcte, avec une autre empreinte à chaque appel. */
export function autreVideo() {
	base ??= fabriquer(path.join(neuf(), 'base.mp4'));
	const fichier = path.join(path.dirname(base), `${++numero}.mp4`);
	execFileSync('ffmpeg', ['-v', 'error', '-i', base, '-c', 'copy', '-metadata', `comment=${process.pid}-${numero}`, fichier]);
	return fichier;
}

export function installer(reglages = {}) {
	const racine = neuf();
	fs.writeFileSync(path.join(racine, 'reglages.json'), JSON.stringify({...REGLAGES, mode: 'reel', ...reglages}));
	return racine;
}

export function deposer(racine, nom, {video = autreVideo(), legende = 'Ton prompt est trop vague. #ia #prompt #agentia', accord = true} = {}) {
	const dossier = path.join(racine, 'a-poster', nom);
	fs.mkdirSync(dossier, {recursive: true});
	if (video) fs.copyFileSync(video, path.join(dossier, 'video.mp4'));
	if (legende !== null) fs.writeFileSync(path.join(dossier, 'legende.txt'), legende);
	if (accord) fs.writeFileSync(path.join(dossier, 'accord.txt'), '');
	return dossier;
}

export const contenu = (racine, dossier) => (fs.existsSync(path.join(racine, dossier)) ? fs.readdirSync(path.join(racine, dossier)).sort() : []);

/** Un faux Buffer en mémoire. `panne(nom, numéro d'appel)` peut lever une erreur avant ou après l'action. */
export function fauxBuffer({posts = [], compte = 'uhq.ia', avant = () => {}, apres = () => {}} = {}) {
	const appels = [];
	const action = (nom, faire) => async (...args) => {
		appels.push(nom);
		const fois = appels.filter((a) => a === nom).length;
		avant(nom, fois);
		const resultat = faire(...args);
		apres(nom, fois);
		return resultat;
	};
	const buffer = {
		posts, appels,
		canal: action('canal', (nom) => {
			if (nom !== compte) throw new Error(`Je ne trouve pas le compte TikTok @${nom} dans Buffer (j'ai trouvé : @${compte}).`);
			return {id: 'canal-1'};
		}),
		lister: action('lister', () => posts.map((p) => ({...p}))),
		deposer: action('deposer', () => 'video-1'),
		programmer: action('programmer', (canal, {texte, date}) => {
			posts.push({id: `post-${posts.length + 1}`, date, texte, etat: 'attente', lien: '', erreur: '', etiquettes: true, parApi: true, creee: buffer.heure});
			return posts.at(-1).id;
		}),
	};
	return buffer;
}

export const VENDREDI = '2027-03-26T08:00Z'; // deux jours avant le passage à l'heure d'été

/** Un passage, à l'heure voulue et sans vraie attente. */
export async function lancer(racine, {buffer = fauxBuffer(), quand = VENDREDI, ...autres} = {}) {
	const dits = [], alertes = [], attentes = [];
	buffer.heure = new Date(quand);
	await passage({racine, buffer, horloge: () => new Date(quand), attendre: async (ms) => attentes.push(ms / 1000), dire: (t) => dits.push(t), prevenir: (t) => alertes.push(t), ...autres});
	let journal = null;
	try { journal = lireJournal(path.join(racine, 'journal.csv')); } catch {}
	return {dits: dits.join('\n'), alertes, attentes, buffer, journal};
}

/** Un passage tué net, comme une coupure de courant, juste après l'étape demandée. Renvoie ce que Buffer a reçu. */
export function couper(racine, moment) {
	const mort = spawnSync(process.execPath, [fileURLToPath(new URL('coupure.mjs', import.meta.url)), racine, VENDREDI, moment], {encoding: 'utf8'});
	assert.deepEqual([mort.status === 0, mort.stderr], [false, ''], 'tué net, sans erreur du programme');
	return JSON.parse(fs.readFileSync(path.join(racine, 'faux-buffer.json'), 'utf8')).map((p) => ({...p, date: new Date(p.date), creee: new Date(p.creee)}));
}
