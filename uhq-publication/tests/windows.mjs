// Essais sur un vrai Windows : GitHub les lance après l'installation par demarrer.cmd. Buffer est remplacé par un faux.
import assert from 'node:assert/strict';
import {execFileSync, spawn, spawnSync} from 'node:child_process';
import {once} from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as patienter} from 'node:timers/promises';
import {after, before, describe, test} from 'node:test';
import {automatique, controlerVideo, momentDeCouverture} from '../agent.mjs';
import {creerSysteme} from '../guide.mjs';
import {CLE, fauxServeur} from './faux-serveur.mjs';
import {autreVideo, contenu, deposer, installer, lancer, neuf} from './outils.mjs';

const ICI = path.join(import.meta.dirname, '..'), dedans = (...m) => path.join(ICI, ...m);
const powershell = (code, env) => execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `$ProgressPreference = 'SilentlyContinue'; $ErrorActionPreference = 'Stop'; [Console]::OutputEncoding = [Text.Encoding]::UTF8; ${code}`], {encoding: 'utf8', env: {...process.env, PSModulePath: undefined, ...env}}).trim();
const doubleClic = (fichier) => spawnSync(`"${fichier}"`, {shell: true, encoding: 'utf8', input: '', cwd: 'C:\\'}).stdout;

/** Fait une action, et renvoie les fenêtres apparues dans les secondes qui suivent. */
const fenetres = (action, duree) => powershell(`Add-Type -TypeDefinition @'
	using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices;
	public static class Fen {
		delegate bool P(IntPtr h, IntPtr l);
		[DllImport("user32.dll")] static extern bool EnumWindows(P p, IntPtr l);
		[DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
		[DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
		[DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
		public static List<string> Visibles() {
			var r = new List<string>();
			EnumWindows((h, l) => { if (IsWindowVisible(h)) { var c = new StringBuilder(200); var t = new StringBuilder(200); GetClassName(h, c, 200); GetWindowText(h, t, 200); r.Add(c + "|" + t); } return true; }, IntPtr.Zero);
			return r;
		}
	}
'@
	$avant = [Fen]::Visibles(); $vues = @{}
	${action}
	for ($i = 0; $i -lt ${duree * 5}; $i++) { foreach ($f in [Fen]::Visibles()) { if ($avant -notcontains $f) { $vues[$f] = 1 } }; Start-Sleep -Milliseconds 200 }
	$vues.Keys -join "\`n"`).split('\n').map((l) => l.trim()).filter(Boolean);

/** Tape les réponses dans une vraie console, quand la question s'affiche. */
async function taper(args, suite) {
	const console_ = spawn('conhost.exe', ['--headless', '--width', '200', '--height', '60', process.execPath, ...args]);
	let vu = '', lu = 0;
	console_.stdout.on('data', (d) => { vu += d; });
	const net = () => vu.replace(/\x1b\[\d+;\d+H/g, '\n').replace(/\x1b\][^\x07]*\x07|\x1b\[[0-9;?]*[A-Za-z]/g, '');
	const fin = once(console_, 'close');
	for (const [attendue, reponse] of suite) {
		for (let i = 0; !attendue.test(net().slice(lu)); i++) {
			if (i > 600) {
				console_.kill(); // sinon elle bloquerait toute la machine d'essai
				throw new Error(`Jamais vu : ${attendue}\n${net()}`);
			}
			await patienter(100);
		}
		lu = net().length;
		await patienter(300);
		console_.stdin.write(`${typeof reponse === 'function' ? (await reponse()) ?? '' : reponse}\r`);
	}
	await fin; // fermer le clavier avant la fin couperait la console
	return net();
}

/** Tient un fichier ouvert, comme Excel ou un lecteur vidéo. */
async function tenir(fichier) {
	const p = spawn('powershell.exe', ['-NoProfile', '-Command', "$f = [IO.File]::Open($env:FICHIER, 'Open', 'Read', 'Read'); 'ouvert'; Start-Sleep 60"], {env: {...process.env, FICHIER: fichier}});
	await once(p.stdout, 'data');
	return async () => { p.kill(); await once(p, 'close'); };
}

describe('sur un vrai Windows', {skip: !process.env.GITHUB_ACTIONS && 'seulement sur une machine jetable de GitHub'}, () => {
	let serveur;
	before(async () => { serveur = await fauxServeur(); });
	after(() => serveur.fermer());

	test('l’installation a créé le fichier de la clé, sans rien laisser traîner', () => {
		assert.match(fs.readFileSync(dedans('.env'), 'utf8'), /^BUFFER_API_KEY=\r$/m);
		assert.deepEqual(contenu(ICI, 'outils'), ['ffmpeg.exe', 'ffprobe.exe', 'node.exe']);
	});

	test('les six vidéos du zip passent les contrôles, et leur couverture est retrouvée au même moment que sous Linux', () => {
		const moments = fs.readdirSync(dedans('videos-pretes')).map((nom) => {
			assert.deepEqual(controlerVideo(dedans('videos-pretes', nom, 'video.mp4')), [], nom);
			return momentDeCouverture(dedans('videos-pretes', nom, 'video.mp4'), dedans('videos-pretes', nom, 'couverture.png'));
		});
		assert.deepEqual(moments, [1733, 1400, 1033, 2000, 2633, 1500]);
	});

	test('la toute première notification s’affiche, et un clic ouvre la vidéo', () => {
		const racine = installer({heures: ['18h30']});
		for (const f of ['agent.mjs', 'logo.png']) fs.copyFileSync(dedans(f), path.join(racine, f));
		const debut = Date.now(), r = spawnSync(process.execPath, [path.join(racine, 'agent.mjs'), 'passage'], {encoding: 'utf8'});
		console.log(`Première notification : ${Date.now() - debut} ms`);
		assert.doesNotMatch(r.stdout, /pas pu s'afficher/);
		assert.match(r.stdout, /corrige « heures »/);
		const xml = powershell(`[void][Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]; [Windows.UI.Notifications.ToastNotificationManager]::History.GetHistory('UHQ.IA') | ForEach-Object { $_.Content.GetXml() }`);
		console.log(xml);
		assert.match(xml, /launch="file:\/\/\/C:.*corrige « heures »/);
		const reglee = (nom) => powershell(`[Microsoft.Win32.Registry]::GetValue('HKEY_CURRENT_USER\\Software\\Classes\\AppUserModelId\\UHQ.IA', '${nom}', '')`);
		assert.deepEqual([reglee('DisplayName'), fs.realpathSync.native(reglee('IconUri'))], ['Agent UHQ IA', fs.realpathSync.native(path.join(racine, 'logo.png'))]);
	});

	test('etat, pause et reprendre : un double-clic suffit, depuis n’importe où', () => {
		assert.match(doubleClic(dedans('etat.cmd')), /Automatique : pas encore activé.*\nProgrammées : 0/s);
		assert.match(doubleClic(dedans('pause.cmd')), /En pause : plus aucun envoi/);
		assert.match(doubleClic(dedans('etat.cmd')), /EN PAUSE/);
		assert.match(doubleClic(dedans('reprendre.cmd')), /a repris/);
	});

	test('le vrai double-clic, comme dans l’Explorateur', async () => {
		const enPause = () => JSON.parse(fs.readFileSync(dedans('reglages.json'), 'utf8')).pause;
		powershell('Start-Process -FilePath $env:FICHIER', {FICHIER: dedans('pause.cmd')});
		for (let i = 0; i < 100 && !enPause(); i++) await patienter(100);
		assert.equal(enPause(), true);
		powershell(`Get-CimInstance Win32_Process -Filter "Name='cmd.exe'" | Where-Object CommandLine -like '*pause.cmd*' | ForEach-Object { Stop-Process $_.ProcessId }`);
		doubleClic(dedans('reprendre.cmd'));
	});

	test('dans OneDrive, ou ouvert depuis le zip : c’est expliqué, rien n’est téléchargé', () => {
		const zip = path.join(neuf(), 'demarrer.cmd'), nuage = path.join(neuf(), 'OneDrive', 'uhq & co');
		fs.copyFileSync(dedans('demarrer.cmd'), zip);
		assert.match(doubleClic(zip), /depuis le zip/);
		fs.mkdirSync(nuage, {recursive: true});
		for (const f of ['demarrer.cmd', 'agent.mjs']) fs.copyFileSync(dedans(f), path.join(nuage, f));
		assert.match(doubleClic(path.join(nuage, 'demarrer.cmd')), /OneDrive/);
		assert.deepEqual(fs.readdirSync(nuage).sort(), ['agent.mjs', 'demarrer.cmd']);
	});

	test('le guide, au clavier dans une vraie console : de la clé jusqu’à l’automatique', async () => {
		const essai = [path.join(import.meta.dirname, 'essai-guide.mjs'), ICI, serveur.api];
		// Le titre avec la question : la console réaffiche parfois l'écran d'avant, et une touche tapée trop tôt ne compte pas.
		const ecran = (titre, faire = '') => [[new RegExp(`${titre}[^]*Entrée pour ouvrir`), ''], [/OUVRE[^]*Entrée quand c'est fait/, faire]];
		const premier = await taper([...essai, '0.1'], [ // 6 minutes d'avance : la copie paraît finie
			...ecran('1 sur 4'), ...ecran('2 sur 4'), ...ecran('3 sur 4'),
			...ecran('4 sur 4', () => fs.writeFileSync(dedans('.env'), `BUFFER_API_KEY=${CLE}\r\n`)),
			...ecran('Choisis ta première vidéo', () => { deposer(ICI, '01-été', {accord: false, legende: 'L’été arrive. #ia #prompt #agentia'}); }),
			[/Tape oui/, 'nan'], [/nan[^]*Tape oui/, 'oui'],
		]);
		console.log(premier);
		assert.equal(serveur.publications.length, 1);
		assert.equal(serveur.publications[0].text, 'L’été arrive. #ia #prompt #agentia');
		assert.deepEqual(contenu(ICI, 'programme'), ['01-été']);
		assert.equal(automatique(), false);

		Object.assign(serveur.publications[0], {status: 'sent', sentAt: serveur.publications[0].dueAt, externalLink: 'https://exemple.fr/1'});
		const second = await taper([...essai, '49'], [[/Tape oui/, 'oui'], [/Tape ia/, '']]);
		console.log(second);
		assert.equal(automatique(), true);
		assert.match(second, /Automatique : activé/);
		assert.deepEqual(contenu(ICI, 'publie'), ['01-été']);
	});

	test('le passage de chaque heure : aucune fenêtre, tout est écrit, une notification avec les accents', () => {
		fs.writeFileSync(dedans('.env'), 'BUFFER_API_KEY=\r\n'); // sans clé, rien ne sort de cette machine
		deposer(ICI, '02-sans-légende', {accord: false, legende: null});
		const vues = fenetres(`schtasks.exe /Run /TN 'Agent UHQ IA' | Out-Null`, 12);
		const dit = fs.readFileSync(dedans('dernier-passage.txt'), 'utf8');
		console.log(vues, dit);
		assert.match(dit, /^Passage du/);
		assert.match(dit, /j'attends une minute/);
		assert.deepEqual(vues.filter((f) => /console|terminal|cmd|node/i.test(f) && !f.includes('wsl.exe')), []); // le Windows 11 de GitHub ouvre parfois wsl.exe tout seul
	});

	test('ce même passage va chercher la vraie vidéo suivante sur GitHub, et la range dans videos-pretes', async () => {
		const suivante = () => contenu(ICI, 'videos-pretes').filter((nom) => nom.startsWith('07-'));
		for (let i = 0; i < 1800 && !suivante().length; i++) await patienter(100); // le passage attend une minute, puis télécharge
		await patienter(3000);
		console.log(fs.readFileSync(dedans('dernier-passage.txt'), 'utf8'));
		assert.equal(suivante().length, 1);
		assert.deepEqual(controlerVideo(dedans('videos-pretes', suivante()[0], 'video.mp4')), []);
		assert.deepEqual([contenu(ICI, 'a-poster'), fs.readFileSync(dedans('derniere-video.txt'), 'utf8')], [['02-sans-légende'], '7']);
	});

	test('activé une fois « en tant qu’administrateur » : un double-clic normal peut encore changer et lancer le passage', async () => {
		const dossier = neuf(), sortie = path.join(dossier, 'sortie.txt');
		fs.writeFileSync(path.join(dossier, 'essai.mjs'), `
			import {spawnSync} from 'node:child_process';
			import fs from 'node:fs';
			import {creerSysteme} from '${pathToFileURL(dedans('guide.mjs'))}';
			const systeme = creerSysteme(${JSON.stringify(ICI)});
			let dit = spawnSync('fltmc.exe').status === 0 ? 'administrateur' : 'normal';
			try { systeme.activer(); await systeme.essayerPassage(); } catch (e) { dit += ' : ' + e.message; }
			fs.writeFileSync(${JSON.stringify(sortie)}, dit);
			systeme.fermer();`);
		const administrateur = creerSysteme(ICI);
		administrateur.activer(); // GitHub donne les droits d'administrateur ; runas les enlève
		administrateur.fermer();
		const {stdout, stderr} = spawnSync('runas.exe', ['/trustlevel:0x20000', `"${process.execPath}" "${path.join(dossier, 'essai.mjs')}"`], {encoding: 'utf8'});
		console.log(stdout, stderr);
		for (let i = 0; i < 700 && !fs.existsSync(sortie); i++) await patienter(100);
		assert.equal(fs.readFileSync(sortie, 'utf8'), 'normal');
	});

	test('journal ouvert dans Excel : je le dis, rien ne part ; fermé, ça repart', async () => {
		const racine = installer();
		deposer(racine, '01-video');
		await lancer(racine);
		deposer(racine, '02-video');
		const lacher = await tenir(path.join(racine, 'journal.csv'));
		const {alertes, buffer} = await lancer(racine);
		await lacher();
		assert.match(alertes.join(), /Ferme-le s'il est ouvert dans Excel/);
		assert.equal(buffer.posts.length, 0);
		assert.equal((await lancer(racine)).buffer.posts.length, 1);
	});

	test('vidéo restée ouverte dans le lecteur : elle est programmée une seule fois, le dossier est rangé ensuite', async () => {
		const racine = installer(), video = autreVideo();
		deposer(racine, '01-video', {video});
		const lacher = await tenir(path.join(racine, 'a-poster/01-video/video.mp4'));
		const {alertes, buffer} = await lancer(racine);
		await lacher();
		assert.match(alertes.join(), /Ferme la vidéo si elle est ouverte/);
		await lancer(racine, {buffer});
		assert.equal(buffer.posts.length, 1);
		assert.deepEqual(contenu(racine, 'programme'), ['01-video']);
	});

	test('antivirus qui surveille les connexions : son certificat Windows est accepté', async () => {
		const pfx = path.join(neuf(), 'c.pfx');
		powershell(`$c = New-SelfSignedCertificate -DnsName localhost -CertStoreLocation Cert:\\LocalMachine\\My -KeyExportPolicy Exportable
			[IO.File]::WriteAllBytes($env:PFX, $c.Export('Pfx', 'essai'))
			$s = [Security.Cryptography.X509Certificates.X509Store]::new('Root', 'LocalMachine'); $s.Open('ReadWrite'); $s.Add([Security.Cryptography.X509Certificates.X509Certificate2]::new($c.RawData)); $s.Close()`, {PFX: pfx});
		const s = https.createServer({pfx: fs.readFileSync(pfx), passphrase: 'essai'}, (_, res) => res.end('ok')).listen(0, 'localhost'); // ouvert à tout le réseau, le pare-feu poserait une question
		await once(s, 'listening');
		const demander = async (...options) => {
			const p = spawn(process.execPath, [...options, '-e', `fetch('https://localhost:${s.address().port}').then((r) => r.text()).then(console.log, (e) => console.log(e.cause.code))`]);
			return `${(await once(p.stdout, 'data'))[0]}`.trim();
		};
		const [sans, avec] = [await demander(), await demander('--use-system-ca')];
		s.close();
		assert.deepEqual([sans === 'ok', avec], [false, 'ok'], sans);
	});

	test('un dossier, le Bloc-notes et une page web s’ouvrent', async () => {
		let page;
		const s = http.createServer((req, res) => { page ??= req.url; res.end('ok'); }).listen(0, '127.0.0.1');
		await once(s, 'listening');
		const systeme = creerSysteme(ICI);
		const ouvrir = async (cible) => { systeme.ouvrir(cible); return cible; };
		await ouvrir(dedans('a-poster'));
		await ouvrir(dedans('.env'));
		await ouvrir(`http://127.0.0.1:${s.address().port}/@uhq.ia/video/1?lang=fr&a=b`);
		for (let i = 0; i < 400 && !page; i++) await patienter(100); // le premier démarrage du navigateur peut être long
		await patienter(3000);
		const vues = powershell(`Get-Process | Where-Object MainWindowTitle | ForEach-Object { "$($_.ProcessName)|$($_.MainWindowTitle)" }; (New-Object -ComObject Shell.Application).Windows() | ForEach-Object { $_.LocationName }`);
		systeme.fermer();
		s.closeAllConnections();
		s.close();
		console.log(vues, page);
		assert.match(vues, /notepad\|.*\.env/i);
		assert.match(vues, /^a-poster\r?$/m);
		assert.equal(page, '/@uhq.ia/video/1?lang=fr&a=b');
	});
});
