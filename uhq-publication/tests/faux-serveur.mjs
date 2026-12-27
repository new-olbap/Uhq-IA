import http from 'node:http';

export const CLE = 'cle-de-test-0123456789';

/** Un faux Buffer sur cet ordinateur, qui répond comme sa documentation officielle (developers.buffer.com, lue le 27 décembre 2026). */
export async function fauxServeur({organisations = [{id: 'org-1', canaux: [{id: 'canal-1', name: 'uhq.ia', service: 'tiktok'}]}], repondre = () => {}} = {}) {
	const demandes = [], publications = [], fichiers = [];
	const faire = {
		account: () => ({account: {organizations: organisations.map(({id}) => ({id}))}}),
		channels: ({o}) => ({channels: organisations.find(({id}) => id === o).canaux.map((c) => ({organizationId: o, externalLink: null, isDisconnected: false, isLocked: false, isQueuePaused: false, ...c}))}),
		posts: ({c}) => ({posts: {edges: publications.filter((p) => p.channelId === c).map((node) => ({node}))}}),
		createPost: ({input}) => {
			publications.push({id: `post-${publications.length + 1}`, channelId: input.channelId, text: input.text, dueAt: input.dueAt, status: 'scheduled', createdAt: new Date().toISOString(), sentAt: null, via: 'api', externalLink: null, error: null, metadata: input.metadata.tiktok});
			return {createPost: {__typename: 'PostActionSuccess', post: {id: publications.at(-1).id}}};
		},
	};
	const serveur = http.createServer(async (req, res) => {
		const corps = Buffer.concat(await Array.fromAsync(req));
		const fichier = req.url === '/uploads';
		const {query, variables} = fichier ? {} : JSON.parse(corps);
		const nom = fichier ? 'uploads' : query.match(/account|channels|posts|createPost/)[0];
		demandes.push({nom, cle: req.headers.authorization, entetes: req.headers, variables});
		const envoyer = (statut, texte) => res.writeHead(statut, {'Content-Type': 'application/json'}).end(typeof texte === 'string' ? texte : JSON.stringify(texte));
		const panne = repondre(nom, demandes.filter((d) => d.nom === nom).length);
		if (panne) return envoyer(panne[0], panne[1]);
		if (!fichier) return envoyer(200, {data: faire[nom](variables)});
		fichiers.push(corps);
		envoyer(201, {id: `video-${fichiers.length}`, type: 'video', status: 'ready'});
	});
	await new Promise((ok) => serveur.listen(0, '127.0.0.1', ok));
	const adresse = `http://127.0.0.1:${serveur.address().port}`;
	return {api: adresse, depot: adresse, demandes, publications, fichiers, fermer: () => { serveur.closeAllConnections(); serveur.close(); }};
}
