import * as T from 'three';
import {creerMot} from '../acteurs';
import type {Film} from '../film';
import {largeur} from '../formes';
import {avance, CHUTE, ressort, SORTIE} from '../mouvement';

const PAS = 1.05;

/** Les titres d'une scène, l'un après l'autre : un sur deux tombe debout et se pose à l'image `d + 3`, un sur deux jaillit de ce sur quoi il se tient. Ils se couchent en arrière avant `sort`. */
export const creerTitres = (film: Film, dans: T.Object3D, liste: {texte: string; d: number; sort: number}[]) => {
  const titres = liste.map(({texte, d, sort}, n) => {
    const jaillit = n % 2 === 1;
    const rangs = texte.split('\n');
    const taille = Math.min(rangs.length > 1 ? 1.35 : 2.1, 8.2 / Math.max(...rangs.map((r) => largeur(film.police.titre, r, 1))));
    const g = new T.Group();
    rangs.toReversed().forEach((r, k) => creerMot(film.s, g, film.police.titre, r, taille).position.set(-4.1, (0.24 + k * PAS) * taille, 0));
    dans.add(g);
    if (jaillit) film.son('jaillit', d + 1, 0.35, 0);
    else {
      film.son('pose', d + 3, 0.55);
      film.secoue(d + 3, 0.5);
    }
    return {g, d, sort, jaillit, haut: rangs.length * PAS * taille};
  });
  return {
    haut: (k: number) => titres[k].haut,
    /** `y` : là où ils posent le pied, le même pour tous ou un par titre. */
    joue: (f: number, y: number | number[], z = -0.22, x = 0) =>
      titres.forEach(({g, d, sort, jaillit, haut}, k) => {
        const vient = jaillit ? -(haut + 0.4) * (1 - ressort(f, d - 6, 22, 0.5)) : 7 * (1 - avance(f, d - 6, CHUTE));
        const part = avance(f, sort - 13, SORTIE, 12);
        film.pose(g, {x, y: (typeof y === 'number' ? y : y[k]) + vient + 0.05, z: z - 5 * part, rx: -1.5 * part, rz: f > d + 3 && !jaillit ? 0.05 * (1 - ressort(f, d + 3, 9, 0.25)) : 0, o: f >= d - (jaillit ? 3 : 6) && part < 1 ? 1 : 0});
      }),
  };
};
