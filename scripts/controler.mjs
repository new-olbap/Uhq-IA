// node scripts/controler.mjs <numéro> : tout ce qui se mesure dans une vidéo finie, et des planches d'images à regarder dans travail/.
import {execFileSync} from 'node:child_process';
import {existsSync, readFileSync} from 'node:fs';
import {controlerVideo} from '../uhq-publication/agent.mjs';

const plat = (texte) => texte.replace(/\s+/g, ' ');
/** Le prompt, sans les places à remplir entre crochets : l'essai les a remplies. */
const morceaux = (prompt) => plat(prompt).split(/ ?\[[^\]]*\] ?/);
/** Ce qui se vérifie avant le long calcul des images. Rend les problèmes trouvés. */
export const controlerContenu = ({numero, plans, prompt, legende, couverture}) => {
  const fin = plans.at(-1);
  const essais = `tests-prompts/video-${numero}.md`;
  return [
    (fin.fin < 19 || fin.fin > 25) && `La vidéo dure ${fin.fin} s : il faut entre 19 et 25 s.`,
    plans.some((p, i) => p.debut !== (plans[i - 1]?.fin ?? 0)) && 'Un plan ne commence pas quand le précédent finit.',
    (fin.type !== 'fin' || fin.fin - fin.debut < 4) && 'Le dernier plan est un écran de fin de 4 s au moins : le prompt y reste immobile 3,5 s.',
    !(couverture < fin.debut) && 'La couverture est prise avant l’écran de fin.',
    prompt && fin.texte !== prompt && "Le prompt de l'écran de fin n'est pas celui de prompt.txt.",
    prompt && !legende.includes(prompt) && 'La description TikTok ne contient pas le prompt, mot pour mot.',
    prompt && !morceaux(prompt).every((m) => existsSync(essais) && plat(readFileSync(essais, 'utf8')).includes(m)) && `Ce prompt n'a pas été essayé pour de vrai : il manque dans ${essais}.`,
    !/\n(#[\p{L}\d]+ ){2,4}#[\p{L}\d]+$/u.test(legende) && 'La description TikTok finit par 3 à 5 hashtags.',
  ].filter(Boolean);
};

const controler = async (numero) => {
  const {default: contenu} = await import(`../contenu/video-${numero}.ts`);
  const video = `livraison/video-${numero}/video.mp4`;
  const [cadence, images] = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=r_frame_rate,nb_frames', '-of', 'csv=p=0', video], {encoding: 'utf8'}).trim().split(',');
  const problemes = [...controlerContenu(contenu), ...controlerVideo(video)];
  if (cadence !== '30/1' || Number(images) !== contenu.plans.at(-1).fin * 30) problemes.push(`Elle a ${images} images à ${cadence} par seconde, au lieu de ${contenu.plans.at(-1).fin * 30} à 30/1.`);
  // La première image, une par seconde et la dernière ; puis à la taille d'un téléphone.
  const planche = (nom, choix, large, grille) => execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', video, '-vf', `select='${choix}',scale=${large}:-1:flags=area,tile=${grille}:padding=4:color=gray`, '-fps_mode', 'vfr', '-q:v', '3', `travail/video-${numero}-${nom}-%d.jpg`]);
  planche('images', `not(mod(n,30))+eq(n,${images - 1})`, 480, '4x2');
  planche('telephone', 'not(mod(n-15,45))', 360, '5x2');
  if (problemes.length) throw new Error(`Vidéo ${numero} :\n- ${problemes.join('\n- ')}`);
  console.log(`Vidéo ${numero} : les mesures sont bonnes. Reste à regarder travail/video-${numero}-images-*.jpg et travail/video-${numero}-telephone-*.jpg, une image après l'autre.`);
};

if (process.argv[1]?.endsWith('controler.mjs')) await controler(process.argv[2]);
