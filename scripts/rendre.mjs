// node scripts/rendre.mjs <numéro> : fabrique livraison/video-<numéro>, soit la vidéo, la couverture, le prompt et la légende.
// Avec un nombre de secondes en plus : seulement un extrait du début.
import {execFileSync} from 'node:child_process';
import {mkdirSync, writeFileSync} from 'node:fs';

const [numero, secondes] = process.argv.slice(2);
if (!/^\d+$/.test(numero ?? '')) throw new Error('Usage : node scripts/rendre.mjs <numéro> [secondes]');
const {default: contenu} = await import(`../contenu/video-${numero}.ts`);

// Traînées : 16 sous-images par image, dont 12 fondues ensemble, comme un obturateur ouvert à 270°.
const SOUS = 16;
const OUVERT = 12;
const brut = `travail/brut-${numero}.mp4`;
const dossier = `livraison/video-${numero}`;
const sortie = `${dossier}/${secondes ? `extrait-${secondes}s` : 'video'}.mp4`;
mkdirSync(dossier, {recursive: true});

const lance = (commande, args) => execFileSync(commande, args, {stdio: 'inherit'});
if (!secondes) {
  writeFileSync(`${dossier}/legende.txt`, `${contenu.legende}\n`);
  if (contenu.prompt) writeFileSync(`${dossier}/prompt.txt`, `${contenu.prompt}\n`);
  lance('npx', ['remotion', 'still', 'src/index.tsx', `video-${numero}`, `${dossier}/couverture.png`, `--frame=${Math.round(contenu.couverture * 30)}`, '--log=error']);
}
lance('npx', [
  'remotion', 'render', 'src/index.tsx', `video-${numero}`, brut,
  `--props={"sous":${SOUS}}`, '--crf=6', '--x264-preset=ultrafast', '--jpeg-quality=95', '--color-space=bt709', '--concurrency=100%', '--log=error',
  ...(secondes ? [`--frames=0-${secondes * 30 * SOUS - 1}`] : []),
]);
lance('ffmpeg', [
  '-v', 'error', '-y', '-i', brut,
  '-vf', `tmix=frames=${OUVERT},select='eq(mod(n,${SOUS}),${OUVERT - 1})',setpts=N/30/TB`, '-r', '30',
  '-c:v', 'libx264', '-crf', '16', '-preset', 'slow', '-pix_fmt', 'yuv420p',
  '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
  '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', sortie,
]);
console.log(sortie);
