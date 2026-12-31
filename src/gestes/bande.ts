import * as T from 'three';
import {creerMot} from '../acteurs';
import {lisse, longueur, troncon, type P} from '../fil';
import {avance, bosse, CAMERA, piste, ressort} from '../mouvement';
import type {Geste} from '.';

const [TOURS, RAYON] = [3, 0.085];
const GRAIN = 72; // points par tour

/** Le fil s'enroule autour du mot fort, puis se serre et se noue : un bandeau sur les yeux. Le mot tourne la tête à droite, à gauche, et ne voit plus rien. */
export const bande: Geste = (film, {de, a, mots, lignes}) => {
  const {s, police, camera, fil} = film;
  const {x: ox, z: oz} = film.ici;
  const mot = mots.find((m) => m.fort)!;
  mot.pris = true;
  const {taille: e, l, dit} = mot;
  const p = 0.28 * e; // l'épaisseur des lettres
  const serre = film.quand('Teste', dit);
  const noue = film.quand("l'aveugle", serre);

  const cherche = (f: number) => (f < noue + 3 ? 0 : 0.42 * Math.min(1, (f - noue - 3) / 5) * Math.sin((f - noue - 3) / 4));
  const place = (f: number) => {
    const [pas, az] = [1.1 * bosse(f, dit - 2, 16), (film.vue(f).azimut * Math.PI) / 180];
    return {x: mot.x + l / 2 + pas * Math.sin(az), y: mot.y, z: pas * Math.cos(az) - p / 2, ry: cherche(f)};
  };
  const g = film.acte(de - 1, a + 12, (f) => {
    film.pose(objet, {...place(f), e: 1 - 0.06 * bosse(f, noue - 3, 9)});
    film.pose(noeud, {x: rx, y: (v0 + v1) / 2, e: ressort(f, noue - 3, 12)});
  });
  g.position.copy(film.ici);
  const objet = creerMot(s, g, police.titre, mot.mot, e, {centre: true});
  objet.geometry.translate(0, 0, p / 2); // il tourne autour de son milieu
  const [rx, rz] = [l / 2 + 0.16, p / 2 + 0.2];
  const [v0, v1] = [0.36 * e, 0.36 * e + 2.05 * RAYON * TOURS];
  const noeud = new T.Mesh(new T.SphereGeometry(0.2, 24, 16).scale(0.8, 1.35, 1), s.matieres.fil);
  objet.add(noeud);

  // Le chemin du fil, compté depuis le pied du mot : il vient de la droite, fait ses tours, et finit par un bout qui pend.
  const vient = lisse([[l / 2 + 8, 3.4, 6], [l / 2 + 4.5, 1.7, 3.6], [l / 2 + 1.15, v0 - 0.45, 0.75], [rx, v0, 0]]);
  const pend = lisse([[rx, v1, 0], [rx + 0.35, v1 - 0.04, 0.22], [rx + 0.72, v1 - 0.42, 0.3], [rx + 0.8, v1 - 1, 0.26]]);
  const carre = (q: number) => Math.sign(q) * Math.abs(q) ** 0.4;
  const tours = (lache: number, f: number) =>
    Array.from({length: TOURS * GRAIN + 1}, (_, i): P => {
      const w = (2 * Math.PI * i) / GRAIN;
      return [rx * lache * carre(Math.cos(w)), v0 + ((v1 - v0) * i) / (TOURS * GRAIN) + 0.6 * (lache - 1) * Math.sin(w + f / 7), rz * (1 + 2.5 * (lache - 1)) * carre(Math.sin(w))];
    });
  // 1 : il touche le mot. Puis un de plus à chaque tour, et un pour le bout qui pend.
  const vu = piste({queue: 0, tete: 0.55});
  vu.va(de - 1);
  vu.va(de + 9, {tete: 1});
  vu.va(serre, {queue: 0.1, tete: 2.5});
  vu.va(noue - 3, {queue: 0.8, tete: 1 + TOURS});
  vu.va(noue + 4, {queue: 0.89, tete: 2 + TOURS});
  fil.libre(de - 1, a + 4, (f) => {
    const lache = 1 + 0.33 * (1 - avance(f, noue - 13, CAMERA, 14));
    const boucles = tours(lache, f);
    const etapes = [0, longueur(vient)];
    for (let k = 0; k < TOURS; k++) etapes.push(etapes.at(-1)! + longueur(boucles.slice(k * GRAIN, (k + 1) * GRAIN + 1)));
    etapes.push(etapes.at(-1)! + longueur(pend));
    const ou = (t: number) => etapes[Math.floor(t)] + (t % 1) * ((etapes[Math.floor(t) + 1] ?? 0) - etapes[Math.floor(t)]);
    const {queue, tete} = vu.a(f);
    const {x, y, z, ry} = place(f);
    const [c, d] = [Math.cos(ry), Math.sin(ry)];
    return troncon([...vient, ...boucles, ...pend], ou(queue), ou(tete), 500).map(([u, v, w]): P => [ox + x + u * c + w * d, y + v, oz + z - u * d + w * c]);
  });
  const k = fil.par([ox + 9, 6, oz - 14], [ox + 8.4, 7.4, oz - 24], [ox + 7.4, 8.6, oz - 38]);
  fil.va(de - 1, k, k + 0.4, RAYON);
  fil.va(a + 4, k, k + 1, RAYON);
  fil.va(a + 9, k + 0.2, k + 2, 0.31);

  // Elle s'approche du bandeau, puis tourne assez pour que la scène suivante, déjà là au loin, reste hors de l'image.
  const haut = lignes[0].haut;
  camera.va(de - 1, {x: ox, y: haut / 2, z: oz, zoom: 0.94, azimut: -15, elevation: 6, roulis: 2, ouverture: 0.7});
  camera.va(serre, {azimut: 2, elevation: 5, roulis: 0, zoom: 1});
  camera.va(noue + 2, {x: ox + 0.35, y: haut / 2 + 0.5, azimut: 15, zoom: 1.1});
  camera.va(a - 9, {azimut: 24, elevation: 7});
  camera.va(a + 2, {x: ox, y: haut + 2.6, z: oz - 24, azimut: 4, elevation: 5, roulis: -5, zoom: 1, champ: 62, ouverture: 0.6});
  film.son('trait', de + 14, 0.35);
  film.son('trait', serre + 8, 0.35);
  film.son('corde', noue, 0.4);
  film.son('plonge', a + 1, 0.5);
  return () => {};
};
