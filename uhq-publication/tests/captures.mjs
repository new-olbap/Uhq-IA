// Provisoire : montre dans le journal de GitHub ce que l'on voit sur un vrai Windows.
import {execFileSync, spawn, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {setTimeout as patienter} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';
import {CLE, fauxServeur} from './faux-serveur.mjs';
import {deposer} from './outils.mjs';

const ICI = path.join(import.meta.dirname, '..'), dedans = (...m) => path.join(ICI, ...m);
const powershell = (code, env) => execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', code], {encoding: 'utf8', maxBuffer: 1e8, env: {...process.env, PSModulePath: undefined, ...env}}).trim();
function capturer(nom) {
	const image = powershell(`Add-Type -AssemblyName System.Windows.Forms, System.Drawing
		$e = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $b = New-Object Drawing.Bitmap $e.Width, $e.Height
		[Drawing.Graphics]::FromImage($b).CopyFromScreen(0, 0, 0, 0, $b.Size)
		$m = New-Object IO.MemoryStream; $b.Save($m, [Drawing.Imaging.ImageFormat]::Png); [Convert]::ToBase64String($m.ToArray())`);
	console.log(`CAPTURE ${nom}`);
	for (let i = 0; i < image.length; i += 4000) console.log(image.slice(i, i + 4000));
	console.log('FIN');
}
const ouvrir = (programme, args) => powershell(args ? 'Start-Process -FilePath $env:P -ArgumentList $env:A' : 'Start-Process -FilePath $env:P', {P: programme, A: args});

powershell('(New-Object -ComObject Shell.Application).MinimizeAll()');
fs.writeFileSync(dedans('.env'), 'BUFFER_API_KEY=\r\n');
ouvrir(dedans('demarrer.cmd')); // rien n'est tapé : aucune page ne s'ouvre
await patienter(5000);
capturer('1-demarrer');

const serveur = await fauxServeur();
fs.writeFileSync(dedans('.env'), `BUFFER_API_KEY=${CLE}\r\n`);
deposer(ICI, '03-prompt-vague', {accord: false, legende: 'Ton prompt est trop vague ? Donne un rôle, un but et un format. Tu testes ce soir ? #ia #prompt #agentia'});
ouvrir(process.execPath, `"${path.join(import.meta.dirname, 'essai-guide.mjs')}" "${ICI}" ${serveur.api} 0.1`);
await patienter(15000);
capturer('2-montrer');

fs.writeFileSync(dedans('.env'), 'BUFFER_API_KEY=\r\n');
ouvrir(dedans('etat.cmd'));
await patienter(4000);
capturer('3-etat');

spawn(process.execPath, [dedans('agent.mjs'), 'passage'], {stdio: 'ignore'});
await patienter(9000);
powershell('Start-Process ms-actioncenter:');
await patienter(4000);
capturer('4-notification');

// La tâche créée en administrateur, sans les droits ajoutés : un double-clic normal peut-il la changer ?
const sans = 'C:\\Users\\Public\\sans.xml', sortie = 'C:\\Users\\Public\\sortie.txt', essai = 'C:\\Users\\Public\\essai-droits.mjs';
fs.writeFileSync(sans, fs.readFileSync(dedans('outils/tache.xml'), 'utf16le').replace(/<RegistrationInfo>.*<\/RegistrationInfo>/s, ''), 'utf16le');
spawnSync('schtasks.exe', ['/Delete', '/TN', 'Agent UHQ IA', '/F']); // sinon la nouvelle garderait les droits de l'ancienne
console.log(spawnSync('schtasks.exe', ['/Create', '/TN', 'Agent UHQ IA', '/XML', sans, '/F'], {encoding: 'utf8'}).stdout);
fs.writeFileSync(essai, `import {spawnSync} from 'node:child_process'; import fs from 'node:fs'; import {creerSysteme} from '${pathToFileURL(dedans('guide.mjs'))}';
	const s = creerSysteme(${JSON.stringify(ICI)}); let dit = spawnSync('fltmc.exe').status === 0 ? 'administrateur' : 'normal';
	try { s.activer(); dit += ' : la tâche a pu être changée'; } catch (e) { dit += ' : ' + e.message; }
	fs.writeFileSync(${JSON.stringify(sortie)}, dit); s.fermer();`);
spawnSync('runas.exe', ['/trustlevel:0x20000', `"${process.execPath}" "${essai}"`]);
for (let i = 0; i < 200 && !fs.existsSync(sortie); i++) await patienter(100);
console.log(spawnSync('powershell.exe', ['-NoProfile', '-Command', `$s = New-Object -ComObject Schedule.Service; $s.Connect(); $s.GetFolder('\\').GetTask('Agent UHQ IA').GetSecurityDescriptor(7)`], {encoding: 'utf8', env: {...process.env, PSModulePath: undefined}}).stdout);
console.log('SANS LES DROITS :', fs.existsSync(sortie) ? fs.readFileSync(sortie, 'utf8') : 'pas de réponse');
process.exit();
