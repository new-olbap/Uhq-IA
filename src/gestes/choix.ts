import * as T from 'three';
import {creerFeuille, creerPlaque, teinte} from '../acteurs';
import type {P} from '../fil';
import type {Film} from '../film';
import {ARRIVEE, avance, bosse, CHUTE, mix, piste, SORTIE} from '../mouvement';
import {coins, tour} from '../plans/signatures';
import {creerTitres} from '../plans/titres';
import type {PlanChoix} from '../types';

const L = 6.2; // une feuille
const TABLEAU = {l: 13.9, h: 16.7, bas: 0.3};
// Le milieu de chaque feuille, et de combien elle penche. Entre les deux rangs, la place de « Exemple inventé » quand on lit la troisième.
const OU = [[-3.38, 13.45, 0.028], [3.38, 13.3, -0.024], [0.1, 4.5, 0.014]];
const TEXTE = 0.68;
const PAS = 1.36;

/** Trois feuilles arrivent de derrière nous et se punaisent au tableau du hall, chacune quand la voix la nomme. Le fil encadre celle qu'on lit. Puis on recule, et il hésite entre les trois : c'est à toi de choisir. */
export const choix = (film: Film, i: number) => {
  const {s, police, camera, fil} = film;
  const p = film.contenu.plans[i] as PlanChoix;
  const [de, a] = [p.debut * 30, p.fin * 30];
  film.ici.z -= 44;
  const {x: ox, z: oz} = film.ici;
  let depuis = de;
  const arrive = p.feuilles.map(({dit}) => (depuis = film.quand(dit, depuis)));
  const tu = film.quand('Tu', depuis);
  const laquelle = film.quand(p.titre.split('\u00a0')[0], tu);
  const HAUT = TABLEAU.bas + TABLEAU.h;
  const leve = (f: number) => 26 * avance(f, a - 9, SORTIE, 13);

  const g = film.acte(de - 12, a + 6, (f) => {
    const y = leve(f);
    film.pose(tableau, {y: TABLEAU.bas + TABLEAU.h / 2 + y, z: -0.1});
    feuilles.forEach((x, k) => {
      const t = arrive[k];
      const [px, py, rz] = OU[k];
      const v = avance(f, t - 11, CHUTE, 11);
      // Elle claque sur le tableau, son bas se soulève et retombe, puis un courant d'air la fait vivre.
      const bas = v < 1 ? 0.75 : 0.07 + 0.03 * Math.sin(f / 9 + 2 * k) + 0.7 * Math.exp((t - f) / 6) * Math.abs(Math.cos((f - t) * 0.42));
      x.plie((u, w) => {
        const b = Math.max(0, (0.5 - w / h[k]) * bas) ** 1.6;
        return [u, w + 0.9 * b * b, 3.2 * b];
      });
      film.pose(x, {x: px + [-9, 9, 9][k] * (1 - v), y: py - 3 * (1 - v) + y, z: 0.02 + 17 * (1 - v), rx: -0.7 * (1 - v), ry: [0.9, -0.9, -0.9][k] * (1 - v), rz: rz + [0.5, -0.5, -0.5][k] * (1 - v), o: f >= t - 11 ? 1 : 0});
      punaises[k].position.z = 0.16 + 1.6 * (1 - avance(f, t - 1, CHUTE, 3));
    });
    titres.joue(f, HAUT + y);
  });
  g.position.copy(film.ici);
  const tableau = creerPlaque(s, g, TABLEAU.l, TABLEAU.h, {rayon: 0.5, epaisseur: 0.5, matiere: teinte(s, 0.16)});
  const titres = creerTitres(film, g, [{texte: p.titre, d: laquelle - 3, sort: a + 2}]);
  const punaises: T.Mesh[] = [];
  const h = p.feuilles.map(({texte}) => 3.35 + (texte.split('\n').length - 1) * PAS * TEXTE); // la hauteur de chaque feuille
  const feuilles = p.feuilles.map(({nom, texte}, k) => {
    const y = h[k] / 2 - 1.42;
    const x = creerFeuille(s, g, L, h[k], [
      {police: police.titre, lignes: [nom], taille: 0.82, x: 0.5 - L / 2, y},
      {police: police.corps, lignes: texte.split('\n'), taille: TEXTE, x: 0.5 - L / 2, y: y - 1.2, pas: PAS},
    ]);
    const punaise = new T.Mesh(new T.SphereGeometry(0.2, 24, 16), s.mat(s.ambiance.tranche, {roughness: 0.3}));
    punaise.position.y = h[k] / 2 - 0.42;
    punaise.castShadow = true;
    x.add(punaise);
    punaises.push(punaise);
    film.son('carte', arrive[k], 0.55, k);
    film.son('clic', arrive[k] + 2, 0.3);
    film.secoue(arrive[k], 0.35);
    return x;
  });

  // Le fil fait un cadre autour de la feuille qu'on lit. À la question, il saute de l'une à l'autre sans se décider.
  const [cx, cy] = [L / 2 + 0.26, 2];
  const cadre = tour(coins([[cx, -cy, 0.5], [cx, cy, 0.5], [-cx, cy, 0.5], [-cx, -cy, 0.5]], 0));
  const autour = (k: number) => ({x: OU[k][0], y: OU[k][1], rz: OU[k][2], plus: h[k] / 2 + 0.26 - cy}); // `plus` : ce qui manque au cadre, en haut et en bas
  const place = piste(autour(0));
  place.va(de);
  const saute = (t: number, k: number) => (place.va(t - 9), place.va(t, autour(k)));
  saute(arrive[1] + 3, 1);
  saute(arrive[2] + 3, 2);
  const hesite = [0, 1, 2, 0].map((k, n) => ({k, t: laquelle + 12 * n}));
  hesite.forEach(({k, t}) => {
    saute(t, k);
    film.son('clic', t, 0.35);
  });
  const trace = arrive[0] + 3;
  film.son('trait', trace + 8, 0.35);
  fil.libre(trace, a + 6, (f) => {
    const {x, y, rz, plus} = place.a(f);
    const n = Math.ceil((cadre.length + 1) * avance(f, trace, ARRIVEE, 18));
    const saut = 0.5 + 1.1 * Math.max(...[arrive[1] + 3, arrive[2] + 3, ...hesite.map((h) => h.t)].map((t) => bosse(f, t - 9, 9)));
    const [c, z] = [Math.cos(rz), Math.sin(rz)];
    return n < 2 ? [] : [...cadre, cadre[0]].slice(0, n).map(([u, w]): P => {
      const v = w + (Math.abs(w) > cy - 0.6 ? Math.sign(w) * plus : (w / (cy - 0.6)) * plus);
      return [ox + x + u * c - v * z, y + u * z + v * c + leve(f), oz + saut];
    });
  });
  const k = fil.par([ox - 12, 12, oz - 14], [ox - 10, 10, oz - 28]);
  fil.va(trace, k, k + 0.4, 0.12);
  fil.va(a, k + 0.1, k + 0.6, 0.12);
  fil.va(a + 6, k + 0.3, k + 1, 0.31);

  const pres = (n: number) => ({x: ox + OU[n][0], y: OU[n][1] + 0.1, z: oz});
  camera.va(arrive[0] - 1, {...pres(0), zoom: 1.2, champ: 40, azimut: -15, elevation: 3, roulis: -1.5, ouverture: 0.5});
  camera.va(arrive[1] - 11, {azimut: -5, zoom: 1.26, roulis: 0});
  camera.va(arrive[1] + 3, {...pres(1), azimut: 15, zoom: 1.2, roulis: 1.5});
  camera.va(arrive[2] - 11, {azimut: 5, zoom: 1.26, roulis: 0});
  camera.va(arrive[2] + 3, {...pres(2), azimut: -12, zoom: 1.2, roulis: -1});
  camera.va(tu - 9, {azimut: -3, zoom: 1.24, roulis: 0});
  camera.va(tu + 9, {x: ox, y: (HAUT + titres.haut(0)) / 2 + 1, zoom: 0.65, azimut: 7, elevation: 2, ouverture: 0.3});
  camera.va(a - 9, {azimut: -2});
  film.son('recule', tu - 2, 0.4);
  film.son('plonge', a + 3, 0.45);
  return 1;
};
