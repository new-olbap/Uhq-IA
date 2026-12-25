import * as T from 'three';
import {creerMarque, creerPlaque, creerTexte} from '../acteurs';
import type {Film} from '../film';
import {couper, largeur} from '../formes';
import {ARRIVEE, avance, CAMERA, CHUTE, ressort} from '../mouvement';
import type {PlanFiche} from '../types';
import {retourner} from './relais';
import {creerTitres} from './titres';

const LARGE = 9;
const SOL = 0.9;
const RANG = 1.3;
const EPAIS = 0.3;

/** Une fiche à couverture, comme un livre. On l'ouvre, on l'écrit, elle se ferme. Puis une demande arrive : elle s'ouvre toute seule et ses lignes s'allument. */
export const fiche = (film: Film, i: number) => {
  const {s, police, camera, fil} = film;
  const [p, q] = film.contenu.plans.slice(i, i + 2) as PlanFiche[];
  const [de, d2, a] = [p.debut * 30, q.debut * 30, q.fin * 30];
  const {x: ox, z: oz} = film.ici;
  const g = film.acte(de - 8, a + 16, (f) => joue(f));
  g.position.copy(film.ici);
  const arrive = film.quand('revient', d2);
  const ia = film.quand("l'IA", arrive);
  const titres = creerTitres(film, g, [{texte: p.titre, d: de, sort: ia - 5}, {texte: q.titre, d: ia - 3, sort: a + 6}]);

  const lignes = p.lignes!;
  const h = 1.7 + (lignes.length - 1) * RANG + 0.5;
  const taille = Math.min(0.56, 8 / Math.max(...lignes.map((l) => largeur(police.corps, l, 1, -0.02))));
  const bloc = new T.Group();
  g.add(bloc);
  const page = creerPlaque(s, bloc, LARGE, h, {rayon: 0.5, epaisseur: 0.45});
  const y0 = h / 2 - 1.1 - taille * 0.3;
  const rangs = lignes.map((l, k) => {
    const y = y0 - k * RANG;
    const marque = creerMarque(s, page, police.corps, l, l, taille, -4, y);
    const texte = creerTexte(page, police.corps, [l], taille, s.matieres.encre, -4, y);
    texte.position.z = 0.03;
    return {marque, texte};
  });

  // La couverture tourne autour de son bord gauche. Elle a la couleur du fil, et du papier au dos : ouverte, elle laisse la page se lire.
  const pivot = new T.Group();
  pivot.position.set(-LARGE / 2, 0, EPAIS + 0.12);
  page.add(pivot);
  const couverture = creerPlaque(s, pivot, LARGE, h, {rayon: 0.5, epaisseur: EPAIS, matiere: s.mat(s.ambiance.fil, {roughness: 0.35})});
  couverture.position.x = LARGE / 2;
  creerPlaque(s, couverture, LARGE - 0.06, h - 0.06, {rayon: 0.47, epaisseur: 0.04}).position.z = 0.02 - EPAIS;
  const nom = p.nom!.split('\n');
  const tn = Math.min(0.9, 7.9 / Math.max(...nom.map((l) => largeur(police.titre, l, 1, -0.02))));
  creerTexte(couverture, police.corps, ['Skill'], 0.46, s.matieres.sombre, -4, h / 2 - 1);
  creerTexte(couverture, police.titre, nom, tn, s.matieres.sombre, -4, -h / 2 + 0.75 + (nom.length - 1) * tn * 1.2, 1.2);

  const texte = couper(police.corps, q.demande!, 0.46, 7.8);
  const hd = 0.85 + texte.length * 0.46 * 1.5;
  const demande = creerPlaque(s, g, LARGE, hd, {rayon: 0.5, epaisseur: 0.45});
  creerTexte(demande, police.corps, texte, 0.46, s.matieres.encre, -3.9, hd / 2 - 0.88);

  const ecrit = film.quand('Tu', de);
  const ferme = d2 - 16;
  const ouvre = film.quand("l'ouvre", d2);
  const allume = ['suit', 'tes', 'règles'].map((mot) => film.quand(mot, ouvre));
  const tourne = retourner(film, de, {y: SOL + h / 2, l: LARGE, h});

  const joue = (f: number) => {
    // À la fin, tout tombe en arrière et la caméra passe au-dessus.
    const tombe = avance(f, a - 9, CHUTE, 15);
    film.pose(bloc, {y: 0.5 * tombe, rx: (-tombe * Math.PI) / 2});
    film.pose(page, tourne(f));
    const angle = 2.95 * (avance(f, ecrit - 8, CAMERA, 18) - avance(f, ferme, CHUTE, 12) + avance(f, ouvre - 2, CAMERA, 18));
    pivot.rotation.y = -angle;
    rangs.forEach(({marque, texte: t}, k) => {
      t.ecrit(Math.min(1, Math.max(0, (f - ecrit - 4 - k * 11) / 11)));
      marque.scale.x = Math.max(1e-3, avance(f, allume[k], ARRIVEE));
    });
    const e = ressort(f, arrive - 6, 17, 0.42);
    film.pose(demande, {x: 13 * (1 - e), y: SOL + h + 0.25 + hd / 2, z: 0.1 + 3 * Math.abs(1 - e), ry: -0.8 * (1 - e), rz: -0.15 * (1 - e), o: f >= arrive - 6 ? 1 : 0});
    titres.joue(f, SOL + h + 0.15 + (hd + 0.25) * ressort(f, arrive - 7, 17, 0.42));
  };

  const [h1, h2] = [SOL + h + titres.haut(0), SOL + h + hd + 0.4 + titres.haut(1)];
  camera.va(de + 14, {y: h1 / 2 + 0.3, x: ox, z: oz, zoom: 1.02, azimut: 12, elevation: 4, roulis: 0, ouverture: 0.5});
  camera.va(ecrit - 6, {azimut: 6, zoom: 1.04});
  camera.va(ferme, {azimut: -9, zoom: 1.04});
  camera.va(arrive, {y: h2 / 2 + 0.3, azimut: 10, zoom: 1});
  camera.va(ouvre + 20, {azimut: -9, elevation: 5});
  camera.va(a - 6, {azimut: -2});
  film.son('tourne', ecrit + 2, 0.45);
  rangs.forEach((_, k) => film.son('frappe', ecrit + 6 + k * 11, 0.25, k));
  film.son('pose', ferme + 12, 0.7);
  film.secoue(ferme + 12, 0.7);
  film.son('carte', arrive, 0.5, 2);
  film.son('tourne', ouvre + 8, 0.5);
  allume.forEach((t) => film.son('note', t + 2, 0.22));
  film.son('pose', a + 6, 0.6);
  film.secoue(a + 6, 0.8);

  const k = fil.par([ox - 7, 11, oz - 7], [ox - 7.6, 5, oz - 4], [ox - 5.4, 0.34, oz + 1.8], [ox, 0.34, oz + 2.6], [ox + 5, 0.34, oz + 1.6], [ox + 7, 3, oz - 1.6], [ox + 6.4, 9, oz - 4], [ox + 1, 14, oz - 7], [ox - 6, 13, oz - 12]);
  fil.va(de + 20, k + 0.2, k + 2.8);
  fil.va(d2, k + 1.4, k + 4.4);
  fil.va(ouvre, k + 2, k + 5.2);
  fil.va(a - 6, k + 3.4, k + 7);
  fil.vif(a - 14, 1);
  film.relais = {c: demande, y: SOL + h + 0.25 + hd / 2, l: LARGE, h: hd};
  return 2;
};
