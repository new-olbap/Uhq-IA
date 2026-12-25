import * as T from 'three';
import {creerMarque, creerPlaque, creerTexte} from '../acteurs';
import type {Film} from '../film';
import {couper, largeur, plaque} from '../formes';
import {ARRIVEE, avance, bosse, CAMERA, mix, ressort, SORTIE} from '../mouvement';
import {creerTitres} from '../plans/titres';
import type {PlanQuestions} from '../types';

const LARGE = 9;
const PAS = 2.95; // d'une carte à l'autre
const HAUT = 2.65;
const SOL = 0.8;
const EPAIS = 0.45;

/** Une longue réponse, tranchée en 3 par le fil : chaque morceau se retourne, au dos il y a une question. Les réponses s'y collent, tout se retourne encore, au dos il y a le résultat. */
export const questions = (film: Film, i: number) => {
  const {s, police, camera, fil} = film;
  const plans = film.contenu.plans.slice(i, i + 4) as PlanQuestions[];
  const [longue, demande, , resultat] = plans;
  const [de, a] = [longue.debut * 30, resultat.fin * 30];
  film.ici.z -= 26;
  const {x: ox, z: oz} = film.ici;
  const g = film.acte(de - 6, a + 12, (f) => joue(f));
  g.position.copy(film.ici);
  const titres = creerTitres(film, g, plans.map((p) => ({texte: p.titre, d: p.debut * 30, sort: p === resultat ? a + 6 : p.fin * 30 - 3})));

  const milieu = SOL + 1.5 * PAS;
  const sommet = SOL + 3 * PAS;
  const tranche = film.quand('demande', de);
  const fusion = film.quand('résultat', tranche) - 8;

  // La longue réponse : un seul texte, réparti sur trois plaques collées.
  const TEXTE = 0.255;
  const lignes = couper(police.corps, longue.longue!, TEXTE, 8);
  const parPlaque = Math.ceil(lignes.length / 3);
  const interligne = (3 * PAS - 0.7) / lignes.length / TEXTE;
  const groupe = new T.Group();
  g.add(groupe);
  const cartes = demande.questions!.map((q, j) => {
    const c = creerPlaque(s, groupe, LARGE, HAUT, {rayon: 0.45, epaisseur: EPAIS});
    const y = SOL + (2.5 - j) * PAS;
    creerTexte(c, police.corps, lignes.slice(j * parPlaque, (j + 1) * parPlaque), TEXTE, s.matieres.encre, -4, sommet - 0.6 - j * parPlaque * interligne * TEXTE - y, interligne);
    // Au dos, écrit à l'envers pour se lire à l'endroit une fois retourné.
    const dos = new T.Group();
    dos.rotation.x = Math.PI;
    dos.position.z = -EPAIS - 0.1;
    c.add(dos);
    creerTexte(dos, police.titre, [q.titre], 0.62, s.matieres.encre, -4, 0.55);
    creerTexte(dos, police.corps, [q.texte], Math.min(0.56, 8 / largeur(police.corps, q.texte, 1, -0.02)), s.matieres.encre, -4, -0.14);
    // La place de la réponse, vide, puis la réponse.
    const vide = new T.Mesh(plaque(8.1, 0.86, 0.43, 0.02), s.mat('#' + new T.Color(s.ambiance.plaque).lerp(new T.Color(s.ambiance.tranche), 0.3).getHexString()));
    vide.position.set(0, -0.74, 0.004);
    dos.add(vide);
    const l = largeur(police.corps, q.reponse, 0.5, -0.02);
    const jeton = creerPlaque(s, groupe, l + 0.7, 0.86, {rayon: 0.43, epaisseur: 0.22, matiere: s.mat(s.ambiance.fil, {roughness: 0.35})});
    creerTexte(jeton, police.corps, [q.reponse], 0.5, s.matieres.sombre, -l / 2, -0.18);
    const t = film.quand('réponds', demande.fin * 30) - 3 + 6 * j; // vite, pour qu'on ait le temps de lire la dernière
    film.son('carte', tranche + 4 + j * 4, 0.45, j);
    film.son('clic', t, 0.5);
    // Une question à la fois s'avance, le temps de la lire.
    const lue = tranche + 24 + 15 * j;
    film.son('carte', lue + 2, 0.22, j);
    return {c, y, jeton, jx: l / 2 + 0.35 - 4.05, t, lue, sens: j % 2 ? -1 : 1};
  });

  // Le résultat, au dos de la pile.
  const {titre, texte, forts} = resultat.resultat!;
  const rangs = titre.split('\n');
  const [T1, T2] = [Math.min(0.85, 8 / Math.max(...rangs.map((r) => largeur(police.titre, r, 1, -0.02)))), 0.46];
  const corps = couper(police.corps, texte, T2, 8);
  const hr = 1.1 + rangs.length * T1 * 1.35 + corps.length * T2 * 1.5;
  const page = creerPlaque(s, g, LARGE, hr, {rayon: 0.55, epaisseur: EPAIS});
  const marques = forts.map((mot) => {
    const r = rangs.findIndex((l) => l.includes(mot));
    return creerMarque(s, page, police.titre, rangs[r], mot, T1, -4, hr / 2 - 0.55 - T1 * (0.75 + r * 1.35));
  });
  creerTexte(page, police.titre, rangs, T1, s.matieres.encre, -4, hr / 2 - 0.55 - T1 * 0.75, 1.35).position.z = 0.03;
  creerTexte(page, police.corps, corps, T2, s.matieres.encre, -4, hr / 2 - 0.7 - rangs.length * T1 * 1.35 - T2 * 0.75);
  const yr = SOL + 1 + hr / 2;

  const joue = (f: number) => {
    const tour = avance(f, fusion, CAMERA, 20);
    const serre = avance(f, fusion - 4, SORTIE, 12);
    // Elle sort du sol, comme une réponse qui n'en finit pas.
    const monte = avance(f, de - 6, ARRIVEE, 24);
    film.pose(groupe, {y: -sommet * (1 - monte), ry: Math.PI * tour, o: tour < 0.5 ? 1 : 0});
    cartes.forEach(({c, y, jeton, jx, t, lue, sens}, j) => {
      const v = avance(f, tranche - 2 + j * 4, CAMERA, 16);
      const y2 = mix(y, milieu, serre * 0.9);
      c.taille(LARGE, mix(PAS + 0.9, HAUT, Math.min(1, v * 2.5)));
      film.pose(c, {y: y2, z: 0.02 * j + 2 * bosse(f, lue, 20), rx: -Math.PI * v});
      const colle = ressort(f, t - 4, 14, 0.4);
      film.pose(jeton, {x: jx, y: y2 - 0.74, z: EPAIS + 0.46 + 9 * Math.abs(1 - colle), rz: 0.045 * sens, rx: 0.8 * (1 - colle), o: f >= t - 4 ? 1 : 0});
    });
    film.pose(page, {y: mix(milieu, yr, Math.max(0, tour * 2 - 1)), ry: Math.PI * (tour - 1), o: tour < 0.5 ? 0 : 1});
    marques.forEach((m, j) => (m.scale.x = Math.max(1e-3, avance(f, fusion + 20 + j * 6, ARRIVEE))));
    titres.joue(f, mix(sommet * monte + 0.15 + 0.45 * (1 - avance(f, tranche + 8, CAMERA, 12)), yr + hr / 2, tour));
  };

  const h = sommet + titres.haut(0);
  camera.va(de + 14, {x: ox, y: h / 2 + 0.3, z: oz, zoom: 0.93, azimut: 16, elevation: 2, roulis: 1.5, champ: 40, ouverture: 0.5});
  camera.va(tranche - 6, {azimut: 9, roulis: 0});
  camera.va(tranche + 26, {y: h / 2 + 0.7, azimut: -8, zoom: 0.95, elevation: 4});
  camera.va(demande.fin * 30, {azimut: -3});
  camera.va(fusion - 6, {azimut: 7});
  const h2 = yr + hr / 2 + titres.haut(3);
  camera.va(fusion + 18, {y: h2 / 2 + 0.9, azimut: -7, zoom: 1.02});
  camera.va(a - 6, {azimut: 3});
  film.son('tourne', fusion + 10, 0.5);
  film.relais = {c: page, y: yr, l: LARGE, h: hr};

  // Le fil passe devant, coupe deux fois, puis file au sol.
  const [y1, y2] = [SOL + 2 * PAS, SOL + PAS];
  const k = fil.par([ox - 9, 8, oz - 6], [ox - 6.6, y1 + 0.4, oz - 0.6], [ox - 4, y1, oz + 0.7], [ox + 4, y1, oz + 0.7], [ox + 7, (y1 + y2) / 2, oz - 0.4], [ox + 4, y2, oz + 0.7], [ox - 4, y2, oz + 0.7], [ox - 6.6, 1.4, oz + 1], [ox - 3, 0.32, oz + 2.6], [ox + 3, 0.32, oz + 2.4], [ox + 6, 1.6, oz + 0.4], [ox + 6.6, 7, oz - 3], [ox + 2, 13, oz - 6]);
  fil.va(de + 8, k - 0.9, k + 0.2, 0.2);
  fil.va(tranche - 12, k - 0.7, k + 0.6, 0.2);
  fil.va(tranche + 4, k + 2, k + 6, 0.2);
  fil.va(tranche + 20, k + 6.6, k + 8.6, 0.31);
  fil.va(a - 8, k + 8.4, k + 10.6);
  fil.vif(cartes[0].t - 10, 0);
  fil.vif(a - 14, 1);
  film.son('tranche', tranche - 3, 0.5);
  film.son('tranche', tranche + 3, 0.5);
  return plans.length;
};
