import {Vector3} from 'three';
import {creerMot} from '../acteurs';
import type {P} from '../fil';
import {largeur} from '../formes';
import {alea, ARRIVEE, avance, bosse, mix} from '../mouvement';
import type {Geste} from '.';

const [VOL, REBOND] = [17, 9]; // images

/** Le fil est le curseur, au bout du mot fort. Une fois le mot dit, il recule comme si on gardait le doigt sur « effacer » : chaque lettre saute vers nous, rebondit et se couche au sol. Il reste une ligne vide. */
export const efface: Geste = (film, {de, a, mots, lignes}) => {
  const {s, police, camera, fil} = film;
  const {x: ox, z: oz} = film.ici;
  const mot = mots.find((m) => m.fort)!;
  mot.pris = true;
  const {taille: e, dit} = mot;
  const n = mot.mot.length;
  // Un premier coup, un temps, puis de plus en plus vite. Le rang 0 est la dernière lettre.
  const coups = Array.from({length: n}, (_, r) => Math.round(dit + 12 + (r && 6 + 14 * (r / (n - 1)) ** 0.8)));
  const fini = coups.at(-1)!;
  const bord = (k: number) => largeur(police.titre, mot.mot.slice(0, k), e);
  const curseur = (f: number) => mot.x + 0.32 + coups.reduce((x, t, r) => mix(x, bord(n - 1 - r), avance(f, t - 1, ARRIVEE, 4)), bord(n));
  const pas = (f: number) => 0.9 * bosse(f, dit - 2, 14);

  const g = film.acte(de - 1, a + 12, (f) =>
    lettres.forEach(({objet, ou, epais, t}, k) => {
      const [u, v] = [(f - t) / VOL, (f - t - VOL) / REBOND].map((q) => Math.min(1, Math.max(0, q)));
      const sol = 0.3 * e; // le milieu d'une lettre qui touche le sol de biais
      film.pose(objet, {
        x: ou.x + (0.9 * alea(k + 5) - 0.5) * u - 0.2 * v,
        y: v ? mix(sol, epais / 2 + 0.02, v) + 1.8 * v * (1 - v) : mix(ou.y, sol, u) + (9 + 2.5 * alea(k + 40)) * u * (1 - u),
        z: ou.z + (3.6 + 1.4 * alea(k + 9)) * u + 0.8 * v + (u ? 0 : pas(f)),
        // Elle fait la roue, face à nous pour qu'on la reconnaisse, retombe sur ses pieds, puis sur le dos.
        rx: -Math.PI * (0.12 * Math.sin(Math.PI * u) + 0.5 * v),
        ry: 0.6 * alea(k + 20) * Math.sin(Math.PI * u),
        rz: (k % 2 ? 2 : -2) * Math.PI * u + 0.5 * alea(k + 31) * u,
      });
    })
  );
  g.position.copy(film.ici);
  const lettres = [...mot.mot].map((c, k) => {
    const objet = creerMot(s, g, police.titre, c, e);
    objet.geometry.computeBoundingBox();
    const boite = objet.geometry.boundingBox!;
    const [ou, epais] = [boite.getCenter(new Vector3()), boite.max.z - boite.min.z];
    objet.geometry.translate(-ou.x, -ou.y, -ou.z); // elle tourne autour de son milieu
    const t = coups[n - 1 - k];
    film.son('frappe', t, 0.4, k % 5);
    film.son('carte', t + VOL, 0.1, k % 4);
    film.secoue(t, 0.22);
    return {objet, ou: ou.add(new Vector3(mot.x + bord(k), mot.y, 0)), epais, t};
  });

  // Au repos, un curseur clignote.
  fil.libre(de - 1, a + 3, (f) => {
    const repos = f < coups[0] - 6 ? f : f > fini + 4 ? f - fini : 0;
    return repos % 16 >= 11 ? [] : Array.from({length: 24}, (_, i): P => [ox + curseur(f), mix(mot.y - 0.1 * e, mot.y + 0.88 * e, i / 23), oz - 0.2 + pas(f)]);
  });
  const k = fil.par([ox + 9, 6, oz - 14], [ox + 8.4, 7.4, oz - 24], [ox + 7.4, 8.6, oz - 38]);
  fil.va(de - 1, k, k + 0.4, 0.13);
  fil.va(a + 3, k, k + 1, 0.13);
  fil.va(a + 8, k + 0.2, k + 2, 0.31);

  // Elle suit le curseur vers la gauche, monte pour voir les lettres au sol, et sort par ce côté : la scène suivante, déjà là au loin, reste hors de l'image.
  const haut = lignes[0].haut;
  camera.va(de - 1, {x: ox, y: haut / 2, z: oz, zoom: 0.96, azimut: 15, elevation: 5, roulis: -2, ouverture: 0.8});
  camera.va(dit, {azimut: 6, roulis: 0, zoom: 1});
  camera.va(fini, {y: haut / 2 - 0.4, azimut: -14, elevation: 15});
  camera.va(a - 9, {azimut: -27, elevation: 27});
  camera.va(a + 2, {x: ox - 2, y: 3.6, z: oz - 24, azimut: -27, elevation: 6, roulis: 5, champ: 62, ouverture: 0.6});
  film.son('plonge', a + 1, 0.5);
  return () => {};
};
