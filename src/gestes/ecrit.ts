import * as T from 'three';
import {creerTrait} from '../acteurs';
import {arc, lisse, type P} from '../fil';
import {ARRIVEE, avance, bosse, CHUTE} from '../mouvement';
import type {Geste} from '.';

/** « toi » d'un seul trait de la main. Un o fait 1 de haut, le pied des lettres est à 0. En haut du t, le fil redescend devant lui-même (troisième nombre) : sinon le demi-tour ferait une pointe. */
// shortcut: le fil ne sait écrire que ce mot ; pour un autre, dessine son tracé ici.
const TOI: [number, number, number?][] = [
  [-0.55, 0.22], [-0.12, 0.85, 0], [0.16, 1.6, -0.2], [0.23, 1.93, 0.1], [0.19, 1.6, 0.42], [0.12, 1, 0.38], [0.08, 0.4, 0.2], [0.3, 0.02], [0.66, 0.2],
  ...arc([1.4, 0.5, 0.1], 0.46, 0.5, 185, -285, 18),
  [1.72, 0.92], [2.05, 0.8], [2.26, 0.98], [2.37, 1.02], [2.47, 0.95], [2.48, 0.78], [2.42, 0.42], [2.58, 0.02], [2.95, 0.12], [3.7, 0.8],
];
const E = 1.9;
const RAYON = 0.26;
const place = ([u, v, z = 0.1]: [number, number, number?]): P => [-4.1 + (u + 0.55) * E, 0.42 + v * E, z];

/** Le fil écrit « toi » pendant que la voix parle, barre le t et pose le point. Puis la caméra passe dans le o. */
export const ecrit: Geste = (film, {de, a, mots, lignes}) => {
  const {s, camera, fil} = film;
  const {x: ox, z: oz} = film.ici;
  const mot = mots.find((m) => m.fort)!;
  mot.pris = true;
  const [fini, barre] = [mot.dit + 7, mot.dit + 8];
  const point = barre + 10;
  const monte = place([0, 1.95])[1] + RAYON + 0.4 - lignes[1].y;
  for (const m of mots) if (!m.fort) {
    m.y += monte;
    m.bouge = (f) => ({z: 0.5 * bosse(f, point, 9)});
  }

  const g = film.acte(de - 1, a + 24, (f) => {
    trait(0, avance(f, barre, ARRIVEE, 9));
    const [x, y, z] = place([2.62, 1.6, 0.2]);
    film.pose(boule, {x, y: y + 9 * (1 - avance(f, point - 9, CHUTE)), z, o: f >= point - 9 ? 1 : 0});
  });
  g.position.copy(film.ici);
  const trait = creerTrait(s, g, lisse([place([-0.36, 1.32, 0.55]), place([0.25, 1.4, 0.75]), place([0.95, 1.52, 0.55])]), RAYON * 0.95);
  const boule = new T.Mesh(new T.SphereGeometry(RAYON * 1.35, 32, 24), s.matieres.fil);
  boule.castShadow = true;
  g.add(boule);

  const haut = lignes[0].haut + monte;
  const [xo, yo] = place([1.4, 0.5]);
  // Elle suit la main, puis continue de tourner : la scène suivante, déjà là au loin, reste ainsi hors champ.
  camera.va(de - 1, {x: ox, y: haut / 2, z: oz, zoom: 0.95, azimut: -18, elevation: 6, roulis: 2, ouverture: 0.8});
  camera.va(fini, {azimut: 6, roulis: 0, zoom: 1, elevation: 4});
  camera.va(a - 20, {azimut: 25, ouverture: 0.5});
  camera.va(a - 9, {azimut: 28});
  camera.va(a + 2, {x: ox + xo, y: yo, z: oz - 15, azimut: 0, elevation: 0, roulis: -5, champ: 62, ouverture: 0.6});

  // Le mot reste écrit tant que la caméra ne l'a pas traversé ; ensuite le fil file vers le plan suivant.
  const k = fil.par(...TOI.map(place).map(([x, y, z]): P => [ox + x, y, oz + z]), [ox + 6.4, 3.4, oz - 3], [ox + 8, 5.4, oz - 12], [ox + 8.4, 7.4, oz - 24], [ox + 7.4, 8.6, oz - 38]);
  const n = k + TOI.length - 1;
  fil.va(de - 1, k, k + 2.2, RAYON);
  fil.va(fini, k, n, RAYON);
  fil.va(a + 4, k, n + 0.2, RAYON);
  fil.va(a + 10, n + 1, n + 3.4, 0.31);

  film.son('trait', de + 14, 0.3);
  film.son('trait', barre + 5, 0.4);
  film.son('pose', point, 0.5);
  film.secoue(point, 0.6);
  film.son('plonge', a + 1, 0.5);
  return () => {};
};
