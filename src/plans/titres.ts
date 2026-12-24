import * as T from 'three';
import {creerMot} from '../acteurs';
import type {Film} from '../film';
import {largeur} from '../formes';
import {avance, CHUTE, ressort, SORTIE} from '../mouvement';

const PAS = 1.05;

/** Les titres d'une scène, l'un après l'autre : chacun tombe debout et touche le sol à l'image `d + 3`, puis se couche en arrière avant `sort`. */
export const creerTitres = (film: Film, dans: T.Object3D, liste: {texte: string; d: number; sort: number}[]) => {
  const titres = liste.map(({texte, d, sort}) => {
    const rangs = texte.split('\n');
    const taille = Math.min(rangs.length > 1 ? 1.35 : 2.1, 8.2 / Math.max(...rangs.map((r) => largeur(film.police.titre, r, 1))));
    const g = new T.Group();
    rangs.toReversed().forEach((r, k) => creerMot(film.s, g, film.police.titre, r, taille).position.set(-4.1, (0.24 + k * PAS) * taille, 0));
    dans.add(g);
    film.son('pose', d + 3, 0.55);
    film.secoue(d + 3, 0.5);
    return {g, d, sort, haut: rangs.length * PAS * taille};
  });
  return {
    haut: (k: number) => titres[k].haut,
    /** `y` : là où ils posent le pied, le même pour tous ou un par titre. */
    joue: (f: number, y: number | number[], z = -0.22, x = 0) =>
      titres.forEach(({g, d, sort}, k) => {
        const chute = avance(f, d - 6, CHUTE);
        const part = avance(f, sort - 13, SORTIE, 12);
        film.pose(g, {x, y: (typeof y === 'number' ? y : y[k]) + (1 - chute) * 7 + 0.05, z: z - 5 * part, rx: -1.5 * part, rz: f > d + 3 ? 0.05 * (1 - ressort(f, d + 3, 9, 0.25)) : 0, o: f >= d - 6 && part < 1 ? 1 : 0});
      }),
  };
};
