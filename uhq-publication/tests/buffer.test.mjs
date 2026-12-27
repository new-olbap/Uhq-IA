import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {describe, test} from 'node:test';
import {creerBuffer} from '../agent.mjs';
import {CLE, fauxServeur} from './faux-serveur.mjs';
import {autreVideo, contenu, deposer, installer, lancer} from './outils.mjs';

const DATE = new Date('2027-03-26T17:30Z');

async function brancher(t, options, env = `# un commentaire\r\nBUFFER_API_KEY=${CLE}\r\n`) {
	const serveur = await fauxServeur(options), racine = installer();
	t.after(serveur.fermer);
	if (env !== null) fs.writeFileSync(path.join(racine, '.env'), env);
	return {serveur, racine, buffer: creerBuffer({racine, api: serveur.api, depot: serveur.depot})};
}

describe('le vrai branchement à Buffer, contre un faux serveur', () => {
	test('du dépôt à la publication : le bon fichier, la bonne date, les deux étiquettes, puis le lien', async (t) => {
		const {serveur, racine, buffer} = await brancher(t);
		const video = autreVideo();
		const dossier = deposer(racine, '01-video', {video});
		spawnSync('ffmpeg', ['-v', 'error', '-ss', '3', '-i', video, '-frames:v', '1', path.join(dossier, 'couverture.png')]);
		await lancer(racine, {buffer});

		assert.deepEqual(serveur.fichiers, [fs.readFileSync(video)]);
		const envoi = serveur.demandes.find((d) => d.nom === 'uploads').entetes;
		assert.equal(envoi['tus-resumable'], '1.0.0');
		assert.equal(envoi['content-type'], 'application/offset+octet-stream');
		assert.equal(Number(envoi['upload-length']), fs.statSync(video).size);
		assert.deepEqual(envoi['upload-metadata'].split(',').map((m) => m.split(' ')).map(([mot, valeur]) => [mot, Buffer.from(valeur, 'base64').toString()]), [['filename', 'video.mp4'], ['organizationId', 'org-1']]);

		assert.deepEqual(serveur.demandes.find((d) => d.nom === 'createPost').variables.input, {
			channelId: 'canal-1', text: 'Ton prompt est trop vague. #ia #prompt #agentia',
			schedulingType: 'automatic', mode: 'customScheduled', dueAt: '2027-03-26T17:30:00.000Z',
			assets: [{video: {id: 'video-1', metadata: {thumbnailOffset: 3000}}}],
			metadata: {tiktok: {isAiGenerated: true, isBrandOrganic: true}},
		});
		assert.ok(serveur.demandes.every((d) => d.cle === `Bearer ${CLE}`));
		assert.deepEqual(contenu(racine, 'programme'), ['01-video']);

		Object.assign(serveur.publications[0], {status: 'sent', externalLink: 'https://exemple.fr/1'});
		const {journal, alertes} = await lancer(racine, {buffer, quand: '2027-03-26T19:00Z'});
		assert.equal(journal[0].lien, 'https://exemple.fr/1');
		assert.deepEqual(contenu(racine, 'publie'), ['01-video']);
		assert.match(alertes[0], /en ligne : https:\/\/exemple\.fr\/1/);
	});

	test('trouve @uhq.ia sur TikTok, même dans la deuxième organisation, et jamais le compte Instagram du même nom', async (t) => {
		const {buffer} = await brancher(t, {organisations: [
			{id: 'org-1', canaux: [{id: 'insta', name: 'uhq.ia', service: 'instagram'}]},
			{id: 'org-2', canaux: [{id: 'autre', name: 'uhq.ia', service: 'tiktok', externalLink: 'https://www.tiktok.com/@copie'}, {id: 'le-bon', name: 'UHQ IA', service: 'tiktok', externalLink: 'https://www.tiktok.com/@uhq.ia'}]},
		]});
		const canal = await buffer.canal('uhq.ia');
		assert.equal(canal.id, 'le-bon');
		assert.equal(canal.organizationId, 'org-2');
	});

	for (const [nom, canal, attendu] of [
		['un autre compte TikTok', {name: 'autre.compte'}, /@uhq\.ia.*@autre\.compte/],
		['compte déconnecté', {isDisconnected: true}, /déconnecté/],
		['compte verrouillé', {isLocked: true}, /verrouillé/],
		['file en pause dans Buffer', {isQueuePaused: true}, /en pause dans Buffer/],
	]) {
		test(`${nom} : rien n’est envoyé, et le message dit pourquoi`, async (t) => {
			const {serveur, racine, buffer} = await brancher(t, {organisations: [{id: 'org-1', canaux: [{id: 'canal-1', name: 'uhq.ia', service: 'tiktok', ...canal}]}]});
			deposer(racine, '01-video');
			const {alertes} = await lancer(racine, {buffer});
			assert.match(alertes[0], attendu);
			assert.deepEqual([serveur.fichiers, serveur.publications], [[], []]);
		});
	}

	test('chaque état de Buffer est compris', async (t) => {
		const {serveur, buffer} = await brancher(t);
		const canal = await buffer.canal('uhq.ia');
		const etats = ['scheduled', 'sending', 'sent', 'error', 'needs_approval', 'draft'];
		const CREEE = '2027-03-20T09:00:00.000Z';
		serveur.publications.push(...etats.map((status, i) => ({id: status, channelId: 'canal-1', text: 'Texte', dueAt: status === 'draft' ? null : DATE.toISOString(), status, createdAt: CREEE, sentAt: null, via: status === 'draft' ? 'buffer' : 'api', externalLink: status === 'sent' ? 'https://exemple.fr/1' : null, error: status === 'error' ? {message: 'connexion expirée'} : null, metadata: {isAiGenerated: true, isBrandOrganic: i !== 1}})));
		const posts = await buffer.lister(canal);
		assert.deepEqual(posts.map((p) => [p.id, p.etat, p.lien]), [['scheduled', 'attente', ''], ['sending', 'attente', ''], ['sent', 'publie', 'https://exemple.fr/1'], ['error', 'erreur', ''], ['needs_approval', 'erreur', ''], ['draft', 'erreur', '']]);
		assert.deepEqual([+posts[5].date, posts[5].parApi, posts[0].parApi, +posts[0].creee], [Date.parse(CREEE), false, true, Date.parse(CREEE)]);
		assert.equal(+posts[0].date, +DATE);
		assert.equal(posts[3].erreur, 'connexion expirée');
		assert.match(posts[4].erreur, /validation/);
		assert.deepEqual(posts.map((p) => p.etiquettes), [true, false, true, true, true, true]);
	});

	const graphql = (code, message = 'Oups') => [200, {data: null, errors: [{message, extensions: {code}}]}];
	const refus = (__typename, message) => [200, {data: {createPost: {__typename, message}}}];
	for (const [nom, quoi, panne, sorte, attendu] of [
		['clé refusée', 'account', graphql('UNAUTHORIZED'), '', /refuse ta clé/],
		['clé refusée au dépôt', 'uploads', [401, 'Unauthorized'], '', /refuse ta clé/],
		['droit manquant', 'uploads', [403, {error: 'insufficient_scope', requiredScopes: ['assets:write']}], '', /droits.*assets:write/],
		['trop de demandes', 'posts', [429, {errors: [{message: 'Too many requests', extensions: {code: 'RATE_LIMIT_EXCEEDED'}}]}], '', /trop de demandes/i],
		['panne chez Buffer', 'posts', [503, '<html>'], 'reseau', /Buffer.*503/],
		['erreur interne', 'posts', graphql('UNEXPECTED'), 'reseau', /Oups/],
		['réponse illisible', 'posts', [200, '<html>'], 'reseau', /illisible/],
		['vidéo refusée au dépôt', 'uploads', [422, 'This video is damaged'], 'refus', /damaged/],
		['publication refusée', 'createPost', refus('InvalidInputError', 'Video too long'), 'refus', /Video too long/],
		['publication refusée par l’ancien système de Buffer', 'createPost', refus('RestProxyError', 'Video too long'), 'refus', /Video too long/],
		['erreur passagère à la création', 'createPost', refus('UnexpectedError', 'Try again'), 'reseau', /Try again/],
		['limite de 10 atteinte', 'createPost', refus('LimitReachedError', 'Limit reached'), '', /Limit reached/],
	]) {
		test(`${nom} : ${sorte === 'reseau' ? 'il réessaiera' : sorte === 'refus' ? 'cette vidéo est refusée' : 'arrêt avec un message clair'}, et la clé n’apparaît jamais`, async (t) => {
			const [statut, corps] = panne;
			const avecCle = JSON.parse(JSON.stringify(corps).replace(/Oups|damaged|Video too long|Try again|Limit reached/, `$& ${CLE}`));
			const {racine, buffer} = await brancher(t, {repondre: (demande) => (demande === quoi ? [statut, avecCle] : undefined)});
			const erreur = await (async () => {
				const canal = await buffer.canal('uhq.ia');
				await buffer.lister(canal);
				const video = await buffer.deposer(canal, path.join(deposer(racine, '01-video'), 'video.mp4'));
				await buffer.programmer(canal, {video, texte: 'Texte', date: DATE});
			})().then(() => assert.fail('aucune erreur'), (e) => e);
			assert.match(erreur.message, attendu);
			assert.equal(erreur.message.includes(CLE), false);
			assert.deepEqual([Boolean(erreur.reseau), Boolean(erreur.refus), Boolean(erreur.injoignable)], [sorte === 'reseau', sorte === 'refus', false]);
		});
	}

	test('pas de connexion : il réessaiera', async (t) => {
		const {serveur, buffer} = await brancher(t);
		serveur.fermer();
		await assert.rejects(buffer.canal('uhq.ia'), (e) => e.reseau && e.injoignable && /connexion/.test(e.message));
	});

	for (const [nom, env] of [['pas de fichier .env', null], ['clé vide', 'BUFFER_API_KEY=\n'], ['clé mal collée', 'BUFFER_API_KEY="abc défgh ijklmnop"\n']]) {
		test(`${nom} : aucune demande, et le message parle du fichier .env sans montrer la clé`, async (t) => {
			const {serveur, buffer} = await brancher(t, {}, env);
			await assert.rejects(buffer.canal('uhq.ia'), (e) => /\.env/.test(e.message) && !e.message.includes('défgh') && !e.reseau);
			assert.deepEqual(serveur.demandes, []);
		});
	}

	for (const [nom, env] of [['toute seule', CLE], ['une ligne trop bas', `BUFFER_API_KEY=\r\n${CLE}\r\n\r\n# un commentaire`], ['avant le nom', `${CLE}BUFFER_API_KEY=\r\n`], ['entre guillemets, avec des espaces', `BUFFER_API_KEY = "${CLE}" \r\n`]]) {
		test(`clé collée ${nom} : elle est comprise`, async (t) => {
			const {serveur, buffer} = await brancher(t, {}, env);
			await buffer.canal('uhq.ia');
			assert.equal(serveur.demandes[0].cle, `Bearer ${CLE}`);
		});
	}

	test('clé oubliée, puis collée dans .env : elle part au passage suivant, sans rien relancer', async (t) => {
		const {serveur, racine, buffer} = await brancher(t, {}, null);
		deposer(racine, '01-video');
		assert.match((await lancer(racine, {buffer})).alertes[0], /\.env/);
		fs.writeFileSync(path.join(racine, '.env'), `BUFFER_API_KEY=${CLE}`);
		await lancer(racine, {buffer, quand: '2027-03-26T09:00Z'});
		assert.equal(serveur.publications.length, 1);
	});

	test('au clavier, en mode réel et sans clé : il demande le fichier .env et n’envoie rien', () => {
		const racine = installer();
		fs.copyFileSync(new URL('../agent.mjs', import.meta.url), path.join(racine, 'agent.mjs'));
		deposer(racine, '01-video');
		for (const f of fs.readdirSync(path.join(racine, 'a-poster/01-video'))) fs.utimesSync(path.join(racine, 'a-poster/01-video', f), 1, 1);
		const {stdout} = spawnSync(process.execPath, [path.join(racine, 'agent.mjs'), 'pause'], {encoding: 'utf8'});
		assert.match(stdout, /\.env/);
	});
});
