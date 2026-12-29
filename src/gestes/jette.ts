import {creerFeuille} from '../acteurs';
import {arc, lisse, longueur, troncon, type P} from '../fil';
import {froisser} from '../formes';
import {avance, bosse, CAMERA, CHUTE, mix, SORTIE} from '../mouvement';
import type {Geste} from '.';

const [L, H] = [8.4, 4.4]; // la feuille
const R = 1.3; // la boule
const TEXTE = 0.42;

/** Les mots tiennent debout sur la première réponse. Le fil l'entoure comme un collet et se serre : elle se froisse en boule, les mots tombent au sol, et la boule nous arrive dessus. */
export const jette: Geste = (film, {plan, de, a, mots, lignes}) => {
  const {s, police, camera, fil} = film;
  const {x: ox, z: oz} = film.ici;
  const serre = film.quand('réponse', de);
  const [choc, lance] = [serre + 11, a - 18];
  const haut = lignes[0].haut;

  mots.forEach((m) => {
    const rang = lignes.length - 1 - lignes.findIndex((l) => l.y === m.y); // celle du bas touche le sol la première
    m.y += H;
    m.bouge = (f) => ({y: -H * avance(f, choc - 9 + 1.5 * rang, CHUTE) + 0.22 * bosse(f, choc + 1.5 * rang, 7)});
  });

  const g = film.acte(de - 1, a + 8, (f) => {
    const [t, part] = [avance(f, serre - 2, CAMERA, 13), avance(f, lance, CHUTE, 12)];
    feuille.plie((x, y, k) => {
      const {loin, ou} = plis[k];
      const q = CAMERA.courbe(Math.min(1, Math.max(0, 1.5 * t - 0.5 * (1 - loin)))); // les bords d'abord
      const onde = 0.16 * Math.sin(Math.PI * (0.5 + y / H)) * Math.sin(0.8 * x + f / 5);
      return [mix(x, ou.x, q), mix(y, ou.y, q), mix(onde, ou.z, q) + 0.8 * Math.sin(Math.PI * q) * rides[k]];
    });
    const [x, y, z] = centre(f);
    // Elle frôle l'objectif.
    film.pose(feuille, {x: x + 8 * part, y: y + 3.6 * part, z: z + 27 * part, rx: -0.5 * t - 4 * part, ry: 0.7 * t + 0.02 * (f - choc) * t, rz: -0.3 * t + 2 * part});
  });
  g.position.copy(film.ici);
  const lettre = plan.feuille!.split('\n');
  const feuille = creerFeuille(s, g, L, H, [{police: police.corps, lignes: lettre, taille: TEXTE, x: 0.45 - L / 2, y: H / 2 - 0.55 - 0.73 * TEXTE, pas: 1.62}], {flatShading: true});
  const plis = froisser(feuille.plat, L, H, R);
  // Pendant qu'elle se froisse : des arêtes dans tous les sens.
  const rides = plis.map((_, k) => Math.max(...[0, 1, 2, 3, 4].map((j) => 1 - 2 * Math.abs(Math.sin((1.1 + 0.4 * j) * (Math.cos(2.4 * j) * feuille.plat[3 * k] + Math.sin(2.4 * j) * feuille.plat[3 * k + 1]) + 1.9 * j)) - 0.12 * j)));
  // En boule, elle passe devant les mots qui tombent, et va se mettre au bout du premier. Avant de partir, elle recule avec le collet, comme dans une fronde.
  const bout = [-4.1 + mots[0].l + R + 0.45, lignes[0].y + 1.2, 0.9];
  const centre = (f: number): P => {
    const t = avance(f, serre + 2, CAMERA, 18);
    return [bout[0] * t, mix(H / 2, bout[1], t), bout[2] * t + 2.6 * Math.sin(Math.PI * t) - 1.6 * bosse(f, lance - 8, 12)];
  };

  // Le collet : au sol autour de la feuille, puis autour de la boule. Sa corde sort de l'image à droite, et l'emporte quand la boule est partie.
  fil.libre(de - 1, a + 4, (f) => {
    const [t, ouvre] = [avance(f, serre - 3, CAMERA, 14), avance(f, lance, SORTIE, 12)];
    const [x, y, z] = centre(f);
    const [rx, rz] = [mix(L / 2 + 0.55, 0.86 * R, t) + 0.8 * ouvre, mix(1.9, 0.86 * R, t) + 0.8 * ouvre];
    const boucle = arc([0, 0, 0], rx, rz, 12, 372, 60).map(([u, v]): P => [ox + x + u, mix(0.22, y, t) + 0.22 * v * t, oz + z + v]);
    const [fin, avant] = [boucle[0], boucle[1]];
    const corde = lisse([[ox + 11, mix(0.22, y - 1.2, t), oz - 5], [ox + mix(8, 6.4, t), mix(0.22, y - 0.5, t), oz - 1.5], [2 * fin[0] - avant[0], 2 * fin[1] - avant[1], 2 * fin[2] - avant[2]], fin], 12);
    const pts = [...corde, ...boucle];
    return ouvre < 1 ? troncon(pts, 0, longueur(pts) * (1 - ouvre), 140) : [];
  });
  const k = fil.par([ox + 9, 6, oz - 14], [ox + 8.4, 7.4, oz - 24], [ox + 7.4, 8.6, oz - 38]);
  fil.va(de - 1, k, k + 0.4, 0.2);
  fil.va(a + 4, k, k + 1);

  // Elle tourne assez pour que la scène suivante, déjà là au loin, reste hors de l'image.
  camera.va(de - 1, {x: ox, y: (H + haut) / 2, z: oz, zoom: 0.93, azimut: -16, elevation: 6, roulis: 2, ouverture: 0.7});
  camera.va(serre - 2, {azimut: -6, roulis: 0.5});
  camera.va(choc + 7, {y: haut / 2 + 0.6, zoom: 1, azimut: 14, elevation: 5, roulis: 0});
  camera.va(lance, {azimut: 22, elevation: 7});
  camera.va(a - 9, {azimut: 27, elevation: 8});
  camera.va(a + 2, {y: haut + 2.6, z: oz - 24, azimut: 4, elevation: 5, roulis: -5, champ: 62, ouverture: 0.6});

  film.son('froisse', serre + 6, 0.6);
  film.son('pose', choc, 0.55);
  film.secoue(choc, 0.8);
  film.son('jaillit', lance + 6, 0.4, 1);
  film.son('plonge', a + 1, 0.5);
  return () => {};
};
