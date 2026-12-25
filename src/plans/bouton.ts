import * as T from 'three';
import {creerMain, creerPlaque, creerTexte} from '../acteurs';
import type {Film} from '../film';
import {largeur} from '../formes';
import {avance, CAMERA, CHUTE, mix, ressort, SORTIE} from '../mouvement';

/** Un gros bouton sort du sol à l'image `de`, au point (x, y, z), et le fil lui passe sa couleur. Une main l'enfonce à l'image `appuie` : le fil la reprend. Ils repartent à `part`. */
export const creerBouton = (film: Film, dans: T.Object3D, mot: string, {x, y, z}: {x: number; y: number; z: number}, [de, appuie, part]: [number, number, number]) => {
  const {s, police} = film;
  const socle = creerPlaque(s, dans, 7.4, 2.5, {rayon: 1, epaisseur: 0.5});
  const [calme, vive] = [s.ambiance.tranche, s.ambiance.fil].map((c) => new T.Color(c));
  const matiere = s.mat(s.ambiance.fil, {roughness: 0.3});
  const bouton = creerPlaque(s, socle, 6.3, 1.6, {rayon: 0.8, epaisseur: 0.7, matiere});
  creerTexte(bouton, police.titre, [mot], 1, s.matieres.sombre, -largeur(police.titre, mot, 1, -0.02) / 2, -0.34);
  const main = creerMain(s, dans);
  film.son('jaillit', de + 3, 0.35, 2);
  film.son('clic', appuie, 0.8);
  film.son('valide', appuie + 4, 0.5);
  film.secoue(appuie, 0.6);
  film.fil.vif(de - 6, 0);
  film.fil.vif(appuie + 5, 1);
  return (f: number) => {
    const sort = ressort(f, de, 20, 0.65) - 1.6 * avance(f, part + 4, SORTIE, 12);
    const appui = avance(f, appuie - 4, CHUTE, 4) - avance(f, appuie + 5, CAMERA, 9);
    const vient = ressort(f, de + 6, 24, 0.75) - avance(f, part, SORTIE, 10);
    film.pose(socle, {x, y: mix(-2.4, y, sort), z, rx: -0.2, o: f >= de ? 1 : 0});
    bouton.position.z = 0.8 - 0.62 * appui;
    matiere.color.lerpColors(calme, vive, avance(f, de + 3, CAMERA, 8) - avance(f, appuie + 5, CAMERA, 12));
    film.pose(main, {x: x + 1.7 + 4 * (1 - vient), y: y - 0.25 - 3 * (1 - vient), z: z + 2 - 1.1 * appui + 9 * (1 - vient), rx: -1.2, rz: 0.2, e: 0.8, o: f >= de + 6 ? 1 : 0});
  };
};
