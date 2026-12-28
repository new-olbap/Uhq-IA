// node scripts/rendre.mjs <numéro> : fabrique livraison/video-<numéro>, soit la vidéo, la couverture, le prompt et la légende.
// Avec des réglages en plus, un essai dans travail/ : node scripts/rendre.mjs 1 '{"echelle":0.4,"prises":8}' [de-à]
import {execFileSync} from 'node:child_process';
import {mkdirSync, writeFileSync} from 'node:fs';
import {controlerContenu} from './controler.mjs';

const [numero, reglages, images] = process.argv.slice(2);
if (!/^\d+$/.test(numero ?? '')) throw new Error("Usage : node scripts/rendre.mjs <numéro> ['{réglages}' [de-à]]");
const {default: contenu} = await import(`../contenu/video-${numero}.ts`);

const dossier = reglages ? 'travail' : `livraison/video-${numero}`;
const nom = reglages ? `essai-${numero}` : 'video';
const brut = `travail/brut-${numero}-${nom}.mov`;
mkdirSync(dossier, {recursive: true});
mkdirSync('travail', {recursive: true});

const lance = (commande, args) => execFileSync(commande, args, {stdio: 'inherit'});
// Sans carte graphique, sous Linux, Mesa calcule deux fois plus vite que le moteur de secours de Chrome (voir le README).
const commun = [`--gl=${process.platform === 'linux' ? 'angle-egl' : 'angle'}`, '--timeout=120000', '--log=error'];
if (!reglages) {
  const problemes = controlerContenu(contenu);
  if (problemes.length) throw new Error(problemes.join('\n'));
  writeFileSync(`${dossier}/legende.txt`, `${contenu.legende}\n`);
  if (contenu.prompt) writeFileSync(`${dossier}/prompt.txt`, `${contenu.prompt}\n`);
  lance('npx', ['remotion', 'still', 'src/index.tsx', `video-${numero}`, `${dossier}/couverture.png`, `--frame=${Math.round(contenu.couverture * 30)}`, ...commun]);
}
lance('npx', [
  'remotion', 'render', 'src/index.tsx', `video-${numero}`, brut, ...commun,
  '--codec=h264', '--crf=16', '--x264-preset=slow', '--jpeg-quality=98', '--color-space=bt709', '--audio-codec=pcm-16', '--concurrency=2',
  ...(reglages ? [`--props=${reglages}`] : []),
  ...(images ? [`--frames=${images}`] : []),
]);
// La voix et un bruitage peuvent tomber ensemble : on retient les pics, sans rien décaler. À 192 kHz, on voit aussi ceux entre deux échantillons.
lance('ffmpeg', ['-v', 'error', '-y', '-i', brut, '-c:v', 'copy', '-af', 'aresample=192000,alimiter=limit=0.84:level=0:latency=1,aresample=48000', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', `${dossier}/${nom}.mp4`]);
console.log(`${dossier}/${nom}.mp4`);
if (!reglages) lance('node', ['scripts/controler.mjs', numero]);
