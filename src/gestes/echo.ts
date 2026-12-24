import * as T from 'three';
import {creerMot} from '../acteurs';
import {avance, CAMERA, ressort, SORTIE} from '../mouvement';
import type {Geste} from '.';

const COPIES = 9;

/** Le mot fort se répète en profondeur, comme un écho sur un ressort. Il se tend quand la voix le dit, se referme sur le dernier mot, puis file vers le fond. */
export const echo: Geste = (film, {de, a, mots, lignes}) => {
  const {s, police} = film;
  const {x: ox, z: oz} = film.ici;
  const m = mots.find((x) => x.fort)!;
  const ferme = mots.at(-1)!.dit;
  const g = film.acte(de - 1, a + 24, (f) => {
    const ecart = 0.5 + 1.5 * ressort(f, m.dit - 3, 24, 0.2) - 1.7 * avance(f, ferme - 2, SORTIE, 7) + 1.1 * ressort(f, ferme + 6, 26, 0.2) + 2.4 * avance(f, a - 14, CAMERA);
    copies.forEach((c, k) => film.pose(c, {x: m.x, y: m.y, z: -0.1 - (k + 1) * Math.max(0.1, ecart)}));
  });
  g.position.copy(film.ici);
  const copies = Array.from({length: COPIES}, (_, k) => creerMot(s, g, police.titre, m.mot, m.taille, {matiere: s.mat('#' + new T.Color(s.ambiance.tranche).lerp(new T.Color(s.ambiance.fond), k / COPIES).getHexString(), {roughness: 0.35})}));

  const haut = lignes[0].haut;
  film.camera.va(de - 1, {x: ox, y: haut / 2, z: oz, zoom: 0.94, azimut: -24, elevation: 9, roulis: 2, ouverture: 0.7});
  film.camera.va(m.dit + 12, {azimut: -13, roulis: 0});
  film.camera.va(a - 34, {azimut: 14, zoom: 1});
  film.camera.va(a - 10, {azimut: 20, elevation: 11});
  film.camera.va(a + 2, {y: haut + 2.6, z: oz - 24, azimut: 4, elevation: 5, roulis: -5, champ: 62, ouverture: 0.6});

  const k = film.fil.par(
    [ox - 26, 16, oz - 40], [ox - 9, haut + 3.4, oz - 8], [ox - 6.4, haut + 1.6, oz - 1], [ox - 2.4, haut + 1.3, oz + 0.2], [ox + 3, haut + 1.5, oz - 0.6], [ox + 6.4, haut, oz - 1.6], [ox + 6.8, 2.6, oz - 0.6], [ox + 5, 0.34, oz + 1.6],
    [ox, 0.34, oz + 2], [ox - 5, 0.34, oz + 1.4], [ox - 7.6, 1.4, oz - 2], [ox - 9, 3, oz - 10], [ox - 11, 4, oz - 22], [ox - 10, 5, oz - 32]
  );
  film.fil.va(de - 1, k + 0.8, k + 3.2);
  film.fil.va(m.dit + 8, k + 1.4, k + 7);
  film.fil.va(a - 16, k + 3, k + 9.4);
  film.fil.va(a - 2, k + 9.6, k + 12.6);
  film.son('corde', m.dit, 0.4);
  film.son('recule', ferme + 5, 0.4);
  film.son('plonge', a + 1, 0.5);
  return () => {};
};
