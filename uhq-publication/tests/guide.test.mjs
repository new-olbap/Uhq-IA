import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {describe, test} from 'node:test';
import {guide} from '../guide.mjs';
import {contenu, deposer, fauxBuffer, installer} from './outils.mjs';

const VENDREDI = '2027-03-26T08:00Z', VENDREDI_SOIR = '2027-03-26T18:00Z';

/** Joue le guide avec des réponses préparées : [question attendue, réponse] ou [question attendue, ce que l'utilisateur fait avant Entrée]. */
async function jouer(racine, suite, {buffer = fauxBuffer(), quand = VENDREDI, tache = {active: false}, claude = {}} = {}) {
	const dits = [], ouverts = [], attendues = [...suite];
	buffer.heure = new Date(quand);
	const systeme = {
		demander: async (question) => {
			dits.push(question);
			if (!attendues.length) return undefined; // la fenêtre est fermée
			const [attendue, reponse] = attendues.shift();
			assert.match(question, attendue);
			return typeof reponse === 'function' ? (await reponse(), '') : reponse;
		},
		ouvrir: (cible) => ouverts.push(path.basename(cible)),
		effacer: () => {},
		automatique: () => tache.active,
		activer: () => { tache.active = true; tache.fois = (tache.fois ?? 0) + 1; },
		essayerPassage: async () => { tache.essais = (tache.essais ?? 0) + 1; },
		claude: (...mots) => { claude.appels = [...(claude.appels ?? []), mots.join(' ')]; return claude.repondre?.(mots.join(' ')) ?? true; },
		installerClaude: () => { claude.appels = [...(claude.appels ?? []), 'installation']; claude.installe = true; },
	};
	await guide({racine, buffer, systeme, horloge: () => new Date(quand), attendre: async () => {}, dire: (t) => dits.push(t)});
	assert.deepEqual(attendues, [], `questions jamais posées. Dit :\n${dits.join('\n')}`);
	return {dits: dits.join('\n'), ouverts, buffer, tache, claude};
}

const reglage = (racine, nom) => JSON.parse(fs.readFileSync(path.join(racine, 'reglages.json'), 'utf8'))[nom];
const collerCle = (racine) => fs.writeFileSync(path.join(racine, '.env'), 'BUFFER_API_KEY=une-cle-de-test-123\n');
/** Un dossier où la clé est déjà en place. */
function pret(reglages) {
	const racine = installer(reglages);
	collerCle(racine);
	return racine;
}
const ENTREE = [/Entrée/, ''];

/** Première vidéo programmée, puis publiée par Buffer. */
async function premierePubliee() {
	const racine = pret();
	deposer(racine, '01-video', {accord: false});
	const {buffer} = await jouer(racine, [[/oui/, 'oui']]);
	Object.assign(buffer.posts[0], {etat: 'publie', lien: 'https://exemple.fr/1'});
	return {racine, buffer};
}

describe('le guide', () => {
	test('premier lancement : compte, TikTok, clé, dépôt, puis première vidéo programmée après « oui »', async () => {
		const racine = installer({mode: 'test'});
		const {dits, ouverts, buffer, tache} = await jouer(racine, [
			ENTREE, ENTREE, ENTREE, ENTREE, ENTREE, ENTREE,
			ENTREE, [/Entrée/, () => collerCle(racine)],
			ENTREE, [/Entrée/, () => deposer(racine, '01-video', {accord: false})],
			[/oui.*non/, 'oui'],
		]);
		assert.deepEqual(ouverts, ['signup', 'channels', 'api', '.env', 'a-poster', 'video.mp4']);
		for (const mot of ['account:read', 'posts:read', 'posts:write', 'assets:write', '@uhq.ia', '01-video', 'vendredi 26 mars à 18:30', 'Ton prompt est trop vague. #ia', 'contenu promotionnel']) assert.ok(dits.includes(mot), mot);
		assert.equal(buffer.posts.length, 1);
		assert.match(dits, /relance demarrer/i);
		assert.equal(reglage(racine, 'mode'), 'reel');
		assert.equal(tache.active, false, 'pas d’automatique avant la vérification');
	});

	test('le fichier de la clé est créé vide, et une clé déjà collée n’est jamais effacée', async () => {
		const racine = installer();
		await jouer(racine, []);
		assert.match(fs.readFileSync(path.join(racine, '.env'), 'utf8'), /^BUFFER_API_KEY=\r?$/m);
		collerCle(racine);
		await jouer(racine, []);
		assert.match(fs.readFileSync(path.join(racine, '.env'), 'utf8'), /une-cle-de-test-123/);
	});

	test('Buffer refuse la clé : la raison est dite, le fichier s’ouvre, puis on réessaie', async () => {
		const racine = pret();
		let refus = 1;
		const buffer = fauxBuffer({avant: (nom) => { if (nom === 'canal' && refus-- > 0) throw new Error('Buffer refuse ta clé.'); }});
		const {dits, ouverts} = await jouer(racine, [ENTREE], {buffer});
		assert.match(dits, /Buffer refuse ta clé/);
		assert.equal(ouverts[0], '.env');
		assert.doesNotMatch(dits, /1 sur 4/);
	});

	test('mauvais compte TikTok relié : le guide dit comment relier le bon', async () => {
		let refus = 1;
		const buffer = fauxBuffer({avant: (nom) => { if (nom === 'canal' && refus-- > 0) throw new Error('Je ne trouve pas le compte TikTok @uhq.ia dans Buffer, seulement @autre.'); }});
		const {dits, ouverts} = await jouer(pret(), [ENTREE], {buffer});
		assert.match(dits, /connecte-toi sur tiktok\.com avec @uhq\.ia/);
		assert.equal(ouverts[0], 'channels');
	});

	test('fenêtre fermée ou réponse vide à la question : rien ne part ; seul « oui » compte', async () => {
		const racine = pret();
		deposer(racine, '01-video', {accord: false});
		const {buffer} = await jouer(racine, [[/oui/, ''], [/oui/, 'ok'], [/oui/, 'o']]);
		assert.equal(buffer.appels.includes('deposer'), false);
		assert.deepEqual(contenu(racine, 'a-poster'), ['01-video']);
		await jouer(racine, [[/oui/, ' OUI ']], {buffer});
		assert.equal(buffer.posts.length, 1);
	});

	test('plusieurs vidéos déposées la première fois : une seule part', async () => {
		const racine = pret();
		for (const nom of ['01-video', '02-video']) deposer(racine, nom);
		const {buffer} = await jouer(racine, [[/oui/, 'oui']]);
		assert.equal(buffer.posts.length, 1);
		const {dits} = await jouer(racine, [], {buffer, quand: '2027-03-26T09:00Z'});
		assert.equal(buffer.posts.length, 1);
		assert.match(dits, /vendredi 26 mars à 18:30/);
	});

	test('réseau coupé pendant le premier envoi : rien de faux n’est promis, puis elle est proposée de nouveau', async () => {
		const racine = pret();
		let coupe = true;
		const buffer = fauxBuffer({avant: (nom) => { if (coupe && nom === 'programmer') throw Object.assign(new Error('Pas de connexion.'), {reseau: true, injoignable: true}); }});
		deposer(racine, '01-video', {accord: false});
		const premier = await jouer(racine, [[/oui/, 'oui']], {buffer});
		assert.doesNotMatch(premier.dits, /publiera tout seul|toutes les 3 heures/);
		assert.match(premier.dits, /demarrer dans 10 minutes/);
		coupe = false;
		const second = await jouer(racine, [[/oui/, 'oui']], {buffer, quand: '2027-03-26T08:20Z'});
		assert.equal(buffer.posts.length, 1);
		assert.doesNotMatch(second.dits, /Les autres attendent/);
		assert.match(second.dits, /publiera tout seul/);
	});

	test('en pause : le guide dit seulement de reprendre', async () => {
		for (const pause of [true, undefined]) { // undefined : la ligne a été effacée de reglages.json
			const racine = pret({pause});
			deposer(racine, '01-video', {accord: false});
			const {dits, ouverts, tache} = await jouer(racine, []);
			assert.match(dits, /reprendre, puis relance demarrer/);
			assert.doesNotMatch(dits, /Rien n'est programmé|10 minutes/);
			assert.deepEqual([ouverts, tache.active], [[], false]);
		}
	});

	test('un dossier vide dans a-poster : l’écran du dépôt s’affiche quand même', async () => {
		const racine = pret();
		fs.mkdirSync(path.join(racine, 'a-poster/Nouveau dossier'), {recursive: true});
		const {buffer, ouverts} = await jouer(racine, [ENTREE, [/Entrée/, () => { deposer(racine, '01-video', {accord: false}); }], [/oui/, 'oui']]);
		assert.deepEqual(ouverts, ['a-poster', 'video.mp4']);
		assert.equal(buffer.posts.length, 1);
	});

	test('première vidéo en ligne : elle s’ouvre, « oui » active l’automatique', async () => {
		const {racine, buffer} = await premierePubliee();
		const {ouverts, tache, dits} = await jouer(racine, [[/Tape oui/, 'oui']], {buffer, quand: VENDREDI_SOIR});
		assert.deepEqual(ouverts, ['1']);
		assert.deepEqual([tache.fois, tache.essais], [1, 1]);
		assert.match(dits, /pause/);
	});

	test('première vidéo en ligne, mais « non » : l’automatique reste coupé, et une autre vidéo sert de nouvel essai', async () => {
		const {racine, buffer} = await premierePubliee();
		const {tache} = await jouer(racine, [[/Tape oui/, 'non']], {buffer, quand: VENDREDI_SOIR});
		assert.equal(tache.active, false);
		deposer(racine, '02-video', {accord: false});
		await jouer(racine, [[/Tape oui pour la programmer/, 'oui']], {buffer, tache, quand: VENDREDI_SOIR});
		assert.equal(buffer.posts.length, 2);
		assert.equal(tache.active, false);
		Object.assign(buffer.posts[1], {etat: 'publie', lien: 'https://exemple.fr/2'});
		const {ouverts} = await jouer(racine, [[/Tape oui si tout est bon/, 'oui']], {buffer, tache, quand: '2027-03-27T18:00Z'});
		assert.deepEqual([ouverts, tache.active], [['2'], true]);
	});

	test('automatique activé : chaque vidéo qui attend est proposée, et la tâche suit le dossier s’il a bougé', async () => {
		const {racine, buffer} = await premierePubliee();
		const tache = {active: true};
		for (const nom of ['02-video', '03-video', '04-video']) deposer(racine, nom, {accord: false});
		const {dits} = await jouer(racine, [[/oui/, 'oui'], [/oui/, 'non'], [/oui/, 'oui']], {buffer, tache, quand: VENDREDI_SOIR});
		assert.deepEqual(contenu(racine, 'programme'), ['02-video', '04-video']);
		assert.deepEqual(contenu(racine, 'a-corriger'), ['03-video']);
		assert.deepEqual([tache.fois, tache.essais], [1, undefined]); // un passage est peut-être en cours : rien à essayer
		assert.match(dits, /Programmées : 2/);
	});
});

describe('le guide active l’IA', () => {
	const actif = async (suite, claude) => {
		const {racine, buffer} = await premierePubliee();
		return {racine, ...await jouer(racine, suite, {buffer, tache: {active: true}, claude, quand: VENDREDI_SOIR})};
	};

	test('le coût est dit avant ; sans réponse, rien ne change et Claude n’est jamais lancé', async () => {
		const {racine, dits, claude} = await actif([]);
		assert.match(dits, /0 €.*abonnement.*limites/s);
		assert.equal(reglage(racine, 'regard_ia'), false);
		assert.equal(claude.appels, undefined);
	});

	test('Claude Code est là et connecté : « ia » suffit', async () => {
		const {racine} = await actif([[/ia/, 'ia']]);
		assert.equal(reglage(racine, 'regard_ia'), true);
	});

	test('Claude Code manque : il est installé seulement après « oui », puis connecté', async () => {
		const absent = {repondre: (mots) => (mots === '--version' ? Boolean(absent.installe) : mots === 'auth status' ? absent.appels.includes('auth login') : true)};
		const {racine} = await actif([[/ia/, 'ia'], [/oui/, 'oui']], absent);
		assert.ok(absent.appels.indexOf('installation') < absent.appels.indexOf('auth login'));
		assert.equal(reglage(racine, 'regard_ia'), true);
		const refus = {repondre: () => false};
		const {racine: autre} = await actif([[/ia/, 'ia'], [/oui/, 'non']], refus);
		assert.equal(refus.appels.includes('installation'), false);
		assert.equal(reglage(autre, 'regard_ia'), false);
	});
});
