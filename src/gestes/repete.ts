import * as T from 'three';
import {creerMarque, creerPlaque, creerTexte} from '../acteurs';
import type {Film} from '../film';
import {largeur} from '../formes';
import {ARRIVEE, avance, bosse, ressort, SORTIE} from '../mouvement';
import {creerTitres} from '../plans/titres';
import type {PlanRepete} from '../types';

const [LARGE, HAUT, PAS] = [8.6, 2.5, 2.72];
const SOL = 0.6;
const TAILLE = 0.46;

/** La même bulle arrive dans chaque nouvelle discussion, l'une sous l'autre, jusqu'au sol. Puis elles n'en font plus qu'une. La première attend déjà au loin quand la caméra arrive. */
export const repete = (film: Film, i: number) => {
  const {s, police, camera, fil} = film;
  const p = film.contenu.plans[i] as PlanRepete;
  const [de, a] = [p.debut * 30, p.fin * 30];
  film.ici.z -= 62; // assez loin pour que la caméra ait survolé tout l'écho
  const {x: ox, z: oz} = film.ici;
  const g = film.acte(de - 12, a + 8, (f) => joue(f));
  g.position.copy(film.ici);
  const titres = creerTitres(film, g, [{texte: p.titre, d: film.quand('tu', de) - 2, sort: a - 4}]);

  const pale = new T.MeshBasicMaterial({color: new T.Color(s.ambiance.encre).lerp(new T.Color(s.ambiance.plaque), 0.25)});
  const lignes = p.bulle.split('\n');
  let depuis = de;
  const bulles = p.arrivees.map((mot, j) => {
    const t = film.quand(mot, depuis);
    depuis = t + 4;
    const c = creerPlaque(s, g, LARGE, HAUT, {rayon: 0.55, epaisseur: 0.45});
    const y = HAUT / 2 - 0.76;
    // À chaque nouvelle discussion, la voix redit une des lignes.
    const marque = j ? creerMarque(s, c, police.corps, lignes[j - 1], lignes[j - 1], TAILLE, -3.8, y - (j - 1) * TAILLE * 1.5) : undefined;
    creerTexte(c, police.corps, lignes, TAILLE, s.matieres.encre, -3.8, y).position.z = 0.03;
    const nom = `Discussion ${j + 1}`;
    creerTexte(c, police.corps, [nom], TAILLE, pale, 3.8 - largeur(police.corps, nom, TAILLE, -0.02), y);
    film.son('carte', t, 0.5, j);
    film.secoue(t, 0.35 + 0.15 * j);
    return {c, t, marque, sens: j % 2 ? -1 : 1};
  });

  const joue = (f: number) => {
    const serre = avance(f, a - 16, SORTIE, 11);
    bulles.forEach(({c, t, marque, sens}, j) => {
      const e = ressort(f, t - 5, 16, 0.5);
      film.pose(c, {x: 1.5 * sens * (1 - e), y: SOL + HAUT / 2 + (bulles.length - 1 - j) * PAS * (1 - serre) + bulles.slice(j + 1).reduce((y, b) => y + 0.16 * bosse(f, b.t, 8), 0), z: 15 * (1 - e) - 0.03 * (bulles.length - 1 - j), rx: 0.7 * (1 - e), rz: 0.2 * sens * (1 - e), o: (j && f < t - 5) || (serre === 1 && j < bulles.length - 1) ? 0 : 1});
      if (marque) marque.scale.x = Math.max(1e-3, avance(f, t + 2, ARRIVEE));
    });
    titres.joue(f, SOL + HAUT + 0.15 + (bulles.length - 1) * PAS);
  };

  const [premier, dernier] = [bulles[0].t, bulles.at(-1)!.t];
  const tout = SOL + 4 * PAS + titres.haut(0);
  camera.va(de + 12, {x: ox, y: tout - 5.2, z: oz, zoom: 1.06, champ: 40, azimut: 17, elevation: 6, roulis: -1.5, ouverture: 0.8});
  camera.va(bulles[1].t - 6, {azimut: 7, y: tout - 5.6, roulis: 0});
  camera.va(dernier + 8, {azimut: -13, y: tout / 2 + 0.2, zoom: 0.94, elevation: 3});
  camera.va(a - 8, {azimut: -6, y: tout / 2});
  film.son('aspire', a - 5, 0.45);
  film.relais = {c: bulles.at(-1)!.c, y: SOL + HAUT / 2, l: LARGE, h: HAUT};

  const k = fil.par([ox - 8, 9, oz - 7], [ox - 6.4, 4, oz - 2], [ox - 4.6, 0.34, oz + 1.8], [ox + 1, 0.34, oz + 2.4], [ox + 5.6, 0.6, oz + 1], [ox + 6.8, 4, oz - 2], [ox + 6, 10, oz - 4], [ox + 1, 14, oz - 6]);
  fil.va(premier, k - 1, k + 2.4);
  fil.vif(bulles[1].t - 8, 0);
  fil.va(dernier, k + 0.8, k + 4.2);
  fil.va(a - 4, k + 2, k + 5.6);
  return 1;
};
