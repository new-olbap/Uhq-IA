// Installe l'agent et accompagne la première publication. Lancé par demarrer.cmd, il reprend toujours là où il en était.
import {spawn, spawnSync} from 'node:child_process';
import {once} from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import {createInterface} from 'node:readline';
import {setTimeout as patienter} from 'node:timers/promises';
import {styleText} from 'node:util';
import {Arret, automatique, Blocage, COMPTE, creerBuffer, DERNIER, ecrireJournal, enLocal, ENVOYEE, etat, lireCle, lireJournal, lireReglages, passage, PROBLEME, regler, TACHE, windows} from './agent.mjs';

const CANAUX = 'https://publish.buffer.com/settings/channels';
const CLES = 'https://publish.buffer.com/settings/api';
const RELIER = `- D'abord, dans ton navigateur, connecte-toi sur tiktok.com avec @${COMPTE}. Buffer prend le compte déjà ouvert, sans te demander lequel.
- Ensuite, dans Buffer, clique sur « New », « Connect a New Channel », puis TikTok, et accepte.`;
const ENV = `BUFFER_API_KEY=

# Colle ta clé Buffer juste après le signe = de la première ligne, puis enregistre.
# Elle se crée ici : ${CLES}
# Droits à cocher : account:read, posts:read, posts:write, assets:write
# Ne la montre à personne, même pas dans une discussion avec une IA.
`.replaceAll('\n', '\r\n');

export async function guide({racine, buffer, systeme, horloge, attendre, dire = console.log}) {
	const ici = (...morceaux) => path.join(racine, ...morceaux);
	const passer = (confirmer) => passage({racine, buffer, horloge, attendre, dire, confirmer});

	async function demander(question, delai) {
		const reponse = await systeme.demander(question, delai);
		if (reponse === undefined) throw new Arret("Pas de réponse : je m'arrête là. Relance demarrer quand tu veux.");
		return reponse.trim().toLowerCase();
	}

	/** Seuls « oui » et « non » comptent : une touche appuyée par erreur ne publie rien. */
	async function ouiOuNon(question, delai) {
		for (;;) {
			const reponse = await demander(question, delai);
			if (['oui', 'non'].includes(reponse)) return reponse === 'oui';
		}
	}

	const titrer = (titre) => dire(`\n${styleText('bold', titre)}\n`);

	async function etape(titre, texte, cibles) {
		systeme.effacer(); // un écran à la fois
		titrer(titre);
		dire(texte);
		await demander('Appuie sur Entrée pour ouvrir.');
		cibles.forEach(systeme.ouvrir);
		await demander("Appuie sur Entrée quand c'est fait.");
	}

	async function relierBuffer() {
		await etape('1 sur 4 : ton compte Buffer', `Buffer publie sur TikTok à ta place, par la voie officielle. L'offre gratuite suffit.
- Crée ton compte. Si c'est déjà fait, appuie deux fois sur Entrée.
- Si Buffer te propose un essai ou une offre payante, refuse.

Tu peux fermer cette fenêtre et relancer demarrer quand tu veux.`, ['https://buffer.com/signup']);
		await etape('2 sur 4 : relier TikTok', RELIER, [CANAUX]);
		await etape('3 sur 4 : créer la clé', `La clé permet à l'agent de parler à Buffer.
- Crée une nouvelle clé (« new API key »).
- Coche quatre droits : account:read, posts:read, posts:write, assets:write.
- Copie la clé. Ne la montre à personne, même pas dans une discussion avec une IA.`, [CLES]);
		await etape('4 sur 4 : coller la clé', `Le Bloc-notes va s'ouvrir.
- Colle la clé (Ctrl + V) juste après BUFFER_API_KEY=
- Enregistre (Ctrl + S), puis ferme le Bloc-notes.`, [ici('.env')]);
	}

	async function verifierBuffer() {
		for (;;) {
			try {
				await buffer.canal(COMPTE);
				break;
			} catch (e) {
				dire(`\n${e.message}`);
				if (/clé/.test(e.message)) systeme.ouvrir(ici('.env'));
				else if (e.message.includes('@')) {
					dire(RELIER);
					systeme.ouvrir(CANAUX);
				}
				await demander("Corrige, puis appuie sur Entrée : j'essaie de nouveau.");
			}
		}
		regler(racine, 'mode', 'reel');
		fs.rmSync(ici(PROBLEME), {force: true});
	}

	/** Montre tout avant l'envoi. Au bout de 10 minutes sans réponse, je laisse la place au passage de chaque heure. */
	function montrer({nom, video, texte, quand, remarque}) {
		systeme.ouvrir(video);
		titrer(`« ${nom} » vient de s'ouvrir. Regarde-la en entier, puis ferme-la.`);
		dire(`Compte : @${COMPTE}
Sortie : ${quand}
Étiquettes TikTok : généré par l'IA, contenu promotionnel
Légende :
${texte}${remarque && `\n\n${remarque}`}`);
		return ouiOuNon('Tape oui pour la programmer, ou non pour la mettre dans a-corriger.', 10 * 60_000);
	}

	/** L'automatique reste coupé tant que la première vidéo n'est pas vérifiée sur TikTok. */
	async function premiereVideo() {
		const JOURNAL = ici('journal.csv'), RATEE = 'Pas bonne sur TikTok : tu as répondu non.';
		const trouver = (journal = lireJournal(JOURNAL)) => journal.find((l) => ENVOYEE.includes(l.etat) && l.erreur !== RATEE);
		let ligne = trouver();
		if (ligne?.etat === 'envoi en cours' || (ligne?.etat === 'programme' && ligne.prevue < enLocal(horloge?.() ?? new Date(), lireReglages(racine).fuseau))) {
			await passer(() => { throw new Arret(''); }); // je regarde seulement où elle en est
			ligne = trouver();
		}
		if (!ligne) {
			const pretes = ici('videos-pretes'), depot = ici('a-poster');
			fs.mkdirSync(depot, {recursive: true});
			if (!fs.readdirSync(depot, {recursive: true, withFileTypes: true}).some((f) => f.isFile() && f.name !== 'desktop.ini')) {
				await etape(`Buffer est relié à @${COMPTE}. Choisis ta première vidéo`, `Glisse un dossier de vidéo dans a-poster${fs.existsSync(pretes) ? ". Tes six vidéos sont dans videos-pretes : les deux dossiers vont s'ouvrir" : ''}.
Une seule pour commencer. Rien ne part sans ton « oui ».`, [pretes, depot].filter((d) => fs.existsSync(d)));
			}
			let choisie = false;
			await passer(async (video) => {
				if (choisie) throw new Arret("Les autres attendent : on vérifie d'abord la première.");
				return (choisie = await montrer(video));
			});
			ligne = trouver();
		}
		if (!ligne) throw new Arret("Rien n'est programmé pour l'instant. Quand c'est réglé, relance demarrer.");
		if (ligne.etat === 'envoi en cours') throw new Arret("Relance demarrer dans 10 minutes : je regarde si Buffer l'a reçue. Elle ne partira jamais deux fois.");
		if (ligne.etat !== 'publie') {
			dire('');
			etat({racine, dire});
			throw new Arret("\nBuffer la publiera tout seul, même si ton ordinateur est éteint.\nQuand elle est sortie, relance demarrer : on la vérifie ensemble, puis j'active l'automatique.");
		}
		systeme.ouvrir(ligne.lien || `https://www.tiktok.com/@${COMPTE}`);
		titrer(`Ta première vidéo est en ligne${ligne.lien && ` : ${ligne.lien}`}`);
		dire(`La page vient de s'ouvrir. Vérifie trois choses :
- tout le monde peut la voir (regarde-la aussi dans une fenêtre privée, sans te connecter) ;
- la légende est la bonne ;
- le son marche.`);
		if (await ouiOuNon("Tape oui si tout est bon : j'active l'automatique. Sinon, tape non.")) return;
		const journal = lireJournal(JOURNAL);
		trouver(journal).erreur = RATEE;
		ecrireJournal(JOURNAL, journal);
		throw new Arret("L'automatique reste coupé. Dis à Claude ce qui ne va pas. Ensuite, relance demarrer : on fera l'essai avec une autre vidéo.");
	}

	async function proposerIA() {
		if (lireReglages(racine).regard_ia) return;
		titrer("Facultatif : l'IA qui regarde les vidéos");
		dire(`Sans elle, chaque vidéo attend ton « oui » ici. Avec elle, Claude regarde 6 images de la vidéo et écrit la légende si elle manque. S'il n'a aucun doute, la vidéo part toute seule.
Prix : 0 € de plus avec un abonnement Claude, mais ça compte dans ses limites. Les images et la légende sont envoyées à Claude, comme dans une discussion.`);
		if (await demander("Tape ia pour l'activer, ou appuie sur Entrée pour finir.") !== 'ia') return;
		if (!systeme.claude('--version')) {
			if (!(await ouiOuNon("Il me faut Claude Code, le programme d'Anthropic. Je l'installe depuis claude.ai ? Tape oui ou non."))) return;
			systeme.installerClaude();
		}
		if (!systeme.claude('auth', 'status')) {
			dire("\nConnecte-toi dans la page qui s'ouvre, avec le compte de ton abonnement Claude.");
			systeme.claude('auth', 'login');
		}
		if (!systeme.claude('auth', 'status')) throw new Arret("Claude n'est pas connecté : l'IA reste coupée. Relance demarrer pour réessayer.");
		regler(racine, 'regard_ia', true);
		dire("\nL'IA est activée. Pour la couper : dans reglages.json, mets \"regard_ia\": false.");
	}

	try {
		if (!fs.existsSync(ici('.env'))) fs.writeFileSync(ici('.env'), ENV);
		if (!lireCle(racine)) await relierBuffer();
		await verifierBuffer();
		if (lireReglages(racine).pause !== false) throw new Arret('En pause. Double-clique sur reprendre, puis relance demarrer.');
		const premiere = !systeme.automatique();
		if (premiere) await premiereVideo();
		systeme.activer(); // à chaque fois : si le dossier a été déplacé, la tâche de Windows le retrouve
		if (premiere) dire("\nL'automatique est activé : un passage toutes les heures, tant que l'ordinateur est allumé. Pour tout arrêter, double-clique sur pause.");
		await passer(montrer);
		if (premiere) await systeme.essayerPassage();
		dire('');
		etat({racine, dire});
		await proposerIA();
	} catch (e) {
		if (!(e instanceof Arret)) throw e;
		dire(e.message);
	}
}

/* ---------- Le vrai Windows ---------- */

export function creerSysteme(racine) {
	const clavier = createInterface({input: process.stdin, output: process.stdout, prompt: '> '}), ferme = new AbortController();
	clavier.once('close', () => ferme.abort());
	const powershell = 'WindowsPowerShell/v1.0/powershell.exe';
	return {
		async demander(question, delai = 2 ** 31 - 1) {
			await patienter(100); // ce qui a été tapé avant la question ne compte pas
			console.log(`\n${styleText('bold', question)}`);
			if (ferme.signal.aborted) return undefined;
			clavier.prompt();
			return once(clavier, 'line', {signal: AbortSignal.any([ferme.signal, AbortSignal.timeout(delai)])}).then(([ligne]) => ligne, () => undefined);
		},
		ouvrir(cible) {
			const [programme, ...args] = cible.endsWith('.env') ? ['notepad.exe', cible] : /^https?:/.test(cible) ? ['System32/rundll32.exe', 'url.dll,FileProtocolHandler', cible] : ['explorer.exe', cible];
			spawn(path.join(process.env.SystemRoot, programme), args, {detached: true, stdio: 'ignore'}).unref();
		},
		effacer: console.clear,
		automatique,
		/** Un passage à chaque heure 55 : le dernier avant 18 h 30 voit donc tout ce qui est déposé avant 17 h 55. */
		activer() {
			const xml = path.join(racine, 'outils', 'tache.xml'), dossier = racine.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`);
			// sans ces droits, une tâche créée « en tant qu'administrateur » ne serait plus modifiable par un double-clic normal
			const [moi] = windows('whoami.exe', ['/user', '/fo', 'csv', '/nh']).stdout.match(/S-1-[\d-]+/);
			fs.writeFileSync(xml, `\uFEFF<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
	<RegistrationInfo><SecurityDescriptor>D:(A;;FA;;;SY)(A;;FA;;;BA)(A;;FA;;;${moi})</SecurityDescriptor></RegistrationInfo>
	<Triggers><TimeTrigger><StartBoundary>2026-01-01T00:55:00</StartBoundary><Repetition><Interval>PT1H</Interval></Repetition></TimeTrigger></Triggers>
	<Settings><MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy><DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries><StopIfGoingOnBatteries>false</StopIfGoingOnBatteries><StartWhenAvailable>true</StartWhenAvailable><ExecutionTimeLimit>PT2H</ExecutionTimeLimit></Settings>
	<Actions><Exec><Command>%SystemRoot%\\System32\\conhost.exe</Command><Arguments>--headless "${dossier}\\outils\\node.exe" --use-system-ca "${dossier}\\agent.mjs" passage</Arguments><WorkingDirectory>${dossier}</WorkingDirectory></Exec></Actions>
</Task>`, 'utf16le');
			const {status, stderr} = windows('schtasks.exe', ['/Create', '/TN', TACHE, '/XML', xml, '/F']);
			if (status !== 0) throw new Blocage(`Windows a refusé le passage automatique. Montre ce message à Claude : ${stderr}`);
		},
		/** Un passage tout de suite, pour être sûr que Windows sait le lancer. */
		async essayerPassage() {
			const debut = Date.now();
			windows('schtasks.exe', ['/Run', '/TN', TACHE]);
			while (!(fs.statSync(path.join(racine, DERNIER), {throwIfNoEntry: false})?.mtimeMs > debut - 60_000)) { // une minute de marge : celui de l'heure vient peut-être de partir
				if (Date.now() - debut > 60_000) throw new Blocage("Windows n'arrive pas à lancer le passage automatique. Montre ce message à Claude.");
				await patienter(200);
			}
		},
		claude(...mots) {
			clavier.pause();
			const {status} = spawnSync('claude', mots, {stdio: mots.includes('login') ? 'inherit' : 'ignore'});
			clavier.resume();
			return status === 0;
		},
		installerClaude: () => windows(powershell, ['-NoProfile', '-Command', 'irm https://claude.ai/install.ps1 | iex'], {stdio: 'inherit'}),
		fermer: () => clavier.close(),
	};
}

if (path.basename(process.argv[1] ?? '') === 'guide.mjs') {
	const racine = import.meta.dirname, systeme = creerSysteme(racine);
	try {
		await guide({racine, buffer: creerBuffer({racine}), systeme});
	} catch (e) {
		console.log(`\n${e instanceof Blocage || e.reseau ? e.message : e.stack}`);
		process.exitCode = 1;
	}
	systeme.fermer();
}
