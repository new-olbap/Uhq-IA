import * as T from 'three';
import {creerMot} from '../acteurs';
import {avance, bosse, CAMERA, ressort, SORTIE} from '../mouvement';
import type {Geste} from '.';

const COPIES = 5;

/** Le mot fort se répète, l'un au-dessus de l'autre, et pousse la ligne du dessus. Il se déplie quand la voix le dit, se referme d'un coup sur le dernier mot, puis file vers le fond. */
export const echo: Geste = (film, {de, a, mots, lignes}) => {
  const {s, police} = film;
  const {x: ox, z: oz} = film.ici;
  const m = mots.find((x) => x.fort)!;
  const PAS = 1.02 * (lignes[1].haut - lignes[1].y);
  const ferme = film.quand("l'IA", m.dit);
  const ouvre = (f: number) => ressort(f, m.dit - 4, 22, 0.4) * (1 - avance(f, ferme - 6, SORTIE)) + 0.07 * bosse(f, ferme + 2, 11);
  const g = film.acte(de - 1, a + 24, (f) => {
    const [o, file] = [ouvre(f), avance(f, a - 14, CAMERA)];
    copies.forEach((c, k) => film.pose(c, {x: m.x, y: m.y + (k + 1) * PAS * o, z: -(k + 1) * (0.1 + 0.35 * o + 3 * file)}));
  });
  g.position.copy(film.ici);
  const copies = Array.from({length: COPIES}, (_, k) => creerMot(s, g, police.titre, m.mot, m.taille, {matiere: s.mat('#' + new T.Color(s.ambiance.tranche).lerp(new T.Color(s.ambiance.fond), (k + 0.5) / COPIES).getHexString(), {roughness: 0.35})}));
  for (const x of mots) if (x.y > m.y) x.bouge = (f) => ({y: COPIES * PAS * ouvre(f)});

  const haut = lignes[0].haut;
  const plein = haut + COPIES * PAS;
  film.camera.va(de - 1, {x: ox, y: haut / 2 + 1, z: oz, zoom: 0.95, azimut: -20, elevation: 6, roulis: 2, ouverture: 0.7});
  film.camera.va(m.dit - 6, {});
  film.camera.va(m.dit + 9, {y: plein / 2 + 1.2, azimut: -9, roulis: 0, elevation: 3});
  film.camera.va(ferme - 5, {azimut: -5});
  film.camera.va(ferme + 9, {y: haut / 2 + 0.4, azimut: 8, zoom: 1, elevation: 6});
  film.camera.va(a - 10, {azimut: 19, elevation: 10});
  film.camera.va(a + 2, {y: haut + 2.6, z: oz - 24, azimut: 4, elevation: 5, roulis: -5, champ: 62, ouverture: 0.6});

  // Il descend à droite et passe derrière les mots, au sol : il ne cache rien.
  const k = film.fil.par(
    [ox + 26, 20, oz - 40], [ox + 11, haut + 7, oz - 9], [ox + 6.6, haut + 2.4, oz - 2.4], [ox + 5.6, 3, oz - 1], [ox + 4.8, 0.34, oz - 1.6],
    [ox, 0.34, oz - 2.6], [ox - 5, 0.34, oz - 2.4], [ox - 7.6, 1.4, oz - 5], [ox - 9, 3, oz - 10], [ox - 11, 4, oz - 22], [ox - 10, 5, oz - 32]
  );
  film.fil.va(de - 1, k + 0.6, k + 2.5);
  film.fil.va(m.dit + 8, k + 1, k + 4.4);
  film.fil.va(a - 16, k + 1.4, k + 6.4);
  film.fil.va(a - 2, k + 6.6, k + 9.6);
  film.son('corde', m.dit, 0.4);
  film.son('recule', ferme - 4, 0.4);
  film.son('pose', ferme + 2, 0.55);
  film.secoue(ferme + 2, 0.7);
  film.son('plonge', a + 1, 0.5);
  return () => {};
};
