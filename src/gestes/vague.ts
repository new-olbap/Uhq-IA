import {creerMot} from '../acteurs';
import {largeur} from '../formes';
import {avance} from '../mouvement';
import type {Geste} from '.';

/** Le mot fort ondule et reste flou : il est loin derrière la mise au point. Puis la caméra plonge entre ses lettres. */
export const vague: Geste = (film, {a, de, mots, lignes}) => {
  const RECUL = 4.5;
  const LOIN = 1.12; // plus loin, donc plus grand pour garder la même largeur à l'écran
  const mot = mots.find((m) => m.fort)!;
  mot.pris = true;
  const {x: ox, z: oz} = film.ici;
  let x = -4.1 * LOIN + 0.5;
  const g = film.acte(de - 1, a + 24, (f) => {
    lettres.forEach(({objet, x: lx}, i) => {
      const e = avance(f, a - 6 + Math.abs(i - 2), {duree: 20, courbe: (t) => 1 - (1 - t) ** 3});
      const cote = i - 2 || 0.4;
      film.pose(objet, {x: lx + cote * 2.8 * e, y: mot.y * LOIN + 0.24 * Math.sin(f * 0.17 - i * 1.1) + (i % 2 ? 1.2 : -0.5) * e, z: -RECUL + 5 * e, ry: cote * 0.7 * e, rz: 0.07 * Math.cos(f * 0.17 - i * 1.1) - cote * 0.25 * e, e: LOIN});
    });
  });
  g.position.copy(film.ici);
  const lettres = [...mot.mot].map((c) => {
    const l = {objet: creerMot(film.s, g, film.police.titre, c, mot.taille), x};
    x += largeur(film.police.titre, c, mot.taille) * LOIN;
    return l;
  });
  for (const m of mots) if (!m.fort) m.y += 0.75; // la place que prend le flou

  const haut = lignes[0].haut + 0.75;
  film.camera.va(de - 1, {x: ox, y: haut / 2, z: oz, zoom: 0.96, azimut: -17, elevation: 7, roulis: 3, ouverture: 1.9});
  film.camera.va(a - 45, {azimut: -2, roulis: 0.5, zoom: 0.99, elevation: 5});
  film.camera.va(a - 8, {azimut: 7, roulis: 0, zoom: 1.02, elevation: 4});
  film.camera.va(a + 2, {y: 2.4, z: oz - 15, azimut: 0, elevation: 1, roulis: -6, champ: 62, ouverture: 0.6});

  const k = film.fil.par(
    [ox - 30, 20, oz - 44], [ox - 9, haut + 4.4, oz - 9], [ox - 1, haut + 2.6, oz - 2.6], [ox + 5, haut + 1.4, oz - 1.6], [ox + 6, haut - 1.4, oz - 2], [ox + 2, haut - 1.95, oz - 2.6],
    [ox - 4.6, haut - 2.2, oz - 3], [ox - 6.2, 2.2, oz - 2.4], [ox - 3.6, 0.34, oz + 0.6], [ox + 1.6, 0.34, oz + 1], [ox + 5.6, 0.7, oz - 0.6], [ox + 6.4, 2.6, oz - 4],
    [ox + 3, 3.8, oz - 8], [ox - 3.4, 3.4, oz - 9], [ox - 5.6, 1.6, oz - 11], [ox - 2.4, 0.4, oz - 16], [ox + 3, 0.5, oz - 24], [ox + 5.8, 2.6, oz - 33]
  );
  film.fil.va(de - 1, k + 0.7, k + 5.2);
  film.fil.va(de + 24, k + 1.2, k + 9.4);
  film.fil.va(de + 52, k + 1.8, k + 11);
  film.fil.va(a - 10, k + 2.6, k + 12.4);

  film.son('houle', film.quand('vague', de), 0.35);
  film.son('plonge', a + 1, 0.5);
  return () => {};
};
