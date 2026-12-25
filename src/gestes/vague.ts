import * as T from 'three';
import {creerMot, grains, teinte} from '../acteurs';
import {arc, lisse, longueur, troncon, type P} from '../fil';
import {largeur} from '../formes';
import {avance, piste} from '../mouvement';
import type {Geste} from '.';

/** Le mot fort ondule et reste flou : il est loin derrière la mise au point. Une loupe, faite avec le fil, le rend net là où elle passe. Puis la caméra plonge dedans. */
export const vague: Geste = (film, {a, de, mots, lignes}) => {
  const RECUL = 4.5;
  const LOIN = 1.12; // plus loin, donc plus grand pour garder la même largeur à l'écran
  const LEVE = 1.5; // la place du manche de la loupe, entre le mot et le sol
  const JOUR = 1.2; // la place du flou et du haut de la loupe, sous les autres mots
  const [R, GROSSIT, DEVANT] = [1.75, 1.4, 0.3];
  const {s, police} = film;
  const mot = mots.find((m) => m.fort)!;
  mot.pris = true;
  for (const m of mots) if (!m.fort) m.y += JOUR + LEVE;
  const {x: ox, z: oz} = film.ici;

  const regarde = film.quand('Regarde', de);
  const course = piste({u: 0.68});
  course.va(de - 1);
  course.va(de + 22, {u: 0.2});
  course.va(regarde - 4, {u: 0.17});
  course.va(regarde + 24, {u: 0.83});
  course.va(a - 10, {u: 0.5});
  const oeil = (f: number) => {
    const {cible: [x, y, z], distance: d, azimut, elevation} = film.vue(f);
    const [az, el] = [azimut, elevation].map(T.MathUtils.degToRad);
    return [x - ox + d * Math.sin(az) * Math.cos(el), y + d * Math.sin(el), z - oz + d * Math.cos(az) * Math.cos(el)];
  };
  /** Un point du mot, là où l'œil le voit dans le plan de la loupe, et de combien il y est plus petit. */
  const vu = ([ex, ey, ez]: number[], x: number, y: number, z: number) => {
    const t = (DEVANT - ez) / (z - ez);
    return [ex + (x - ex) * t, ey + (y - ey) * t, t];
  };
  const y0 = mot.y * LOIN + LEVE;
  const centre = (f: number) => vu(oeil(f), course.a(f).u * 8.2 * LOIN - 4.1 * LOIN, y0 + 0.24 * mot.taille * LOIN, -RECUL);

  let x = -4.1 * LOIN + 0.5;
  const g = film.acte(de - 1, a + 24, (f) => {
    const [o, [cx, cy]] = [oeil(f), centre(f)];
    const verre = 1 - avance(f, a - 9, {duree: 9, courbe: (t) => t});
    bords.forEach((b, i) => {
      const [c, d] = [Math.cos((i * Math.PI) / 12), Math.sin((i * Math.PI) / 12)];
      b.normal.set(-c, -d, 0);
      b.constant = R + c * (cx + ox) + d * cy;
    });
    film.pose(disque, {x: cx, y: cy, z: DEVANT - 0.15, o: verre});
    lettres.forEach(({objet, nette, x: lx}, i) => {
      const e = avance(f, a - 6 + Math.abs(i - 2), {duree: 20, courbe: (t) => 1 - (1 - t) ** 3});
      const cote = i - 2 || 0.4;
      const p = {x: lx + cote * 2.8 * e, y: y0 + 0.24 * Math.sin(f * 0.17 - i * 1.1) + (i % 2 ? 1.2 : -0.5) * e, z: -RECUL + 5 * e, ry: cote * 0.7 * e, rz: 0.07 * Math.cos(f * 0.17 - i * 1.1) - cote * 0.25 * e, e: LOIN};
      film.pose(objet, p);
      const [u, v, t] = vu(o, p.x, p.y, p.z);
      film.pose(nette, {x: cx + GROSSIT * (u - cx), y: cy + GROSSIT * (v - cy), z: DEVANT, rz: p.rz, e: LOIN * t * GROSSIT, o: verre});
    });
  });
  g.position.copy(film.ici);
  // Dans la loupe : un fond, et les mêmes lettres, nettes et plus grosses, coupées en rond.
  const bords = Array.from({length: 24}, () => new T.Plane());
  const coupee = Object.assign(s.lettreAPart(), {clippingPlanes: bords});
  const disque = new T.Mesh(new T.CircleGeometry(R + 0.05, 64), new T.MeshBasicMaterial({color: teinte(s, 0.05).color}));
  g.add(disque);
  const lettres = [...mot.mot].map((c) => {
    const l = {objet: creerMot(s, g, police.titre, c, mot.taille), nette: creerMot(s, g, police.titre, c, mot.taille, {matiere: coupee}), x};
    l.nette.castShadow = false;
    x += largeur(police.titre, c, mot.taille) * LOIN;
    return l;
  });

  const haut = lignes[0].haut + JOUR + LEVE;
  film.camera.va(de - 1, {x: ox, y: haut / 2, z: oz, zoom: 0.96, azimut: -11, elevation: 7, roulis: 3, ouverture: 1.9});
  film.camera.va(a - 45, {azimut: -2, roulis: 0.5, zoom: 0.99, elevation: 5});
  film.camera.va(a - 8, {azimut: 7, roulis: 0, zoom: 1.02, elevation: 4});
  film.camera.va(a + 2, {y: 3, z: oz - 15, azimut: 0, elevation: 1, roulis: -6, champ: 62, ouverture: 0.6});

  // Le manche, puis le tour du verre, d'un seul trait.
  const sorti = a + 3;
  film.fil.libre(de - 1, sorti, (f) => {
    const [cx, cy] = centre(f);
    const [x, y, z] = [ox + cx, cy, oz + DEVANT + 0.1];
    const c = Math.SQRT1_2;
    const trait = lisse([[x + (R + 2) * c, y - (R + 2) * c, z + 0.5], [x + (R + 1) * c, y - (R + 1) * c, z + 0.25], ...arc([x, y, z], R + 0.1, R + 0.1, -45, 314, 28)] as P[]);
    return troncon(trait, 0, longueur(trait), grains(longueur(trait), 0.2));
  });
  // Quand la caméra a traversé la loupe, le fil la double et file vers le plan suivant.
  const k = film.fil.par([ox - 8, 6, oz + 12], [ox - 3.6, 3.8, oz - 3], [ox, 3.4, oz - 12], [ox + 2.4, 1.4, oz - 15], [ox, 0.4, oz - 19], [ox - 2.4, 0.5, oz - 23], [ox + 1, 0.6, oz - 28], [ox + 5.8, 2.6, oz - 34]);
  film.fil.va(de - 1, k, k + 0.3, 0.2);
  film.fil.va(sorti, k, k + 0.3, 0.2);

  film.son('houle', film.quand('vague', de), 0.35);
  film.son('trait', regarde + 6, 0.35);
  film.son('plonge', a + 1, 0.5);
  return () => {};
};
