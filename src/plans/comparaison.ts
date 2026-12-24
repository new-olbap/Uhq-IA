import * as T from 'three';
import {creerMot, creerPlaque, creerTexte, justifier} from '../acteurs';
import type {Film} from '../film';
import {largeur, plaque} from '../formes';
import {ARRIVEE, avance, CAMERA, ressort} from '../mouvement';
import type {PlanComparaison} from '../types';

const TAILLE = 0.46;
const PAS = 1.5;
const SOL = 1.3;

/** Deux réponses à la même demande : la première perd sa couleur et part en arrière, la seconde se pose devant. */
export const comparaison = (film: Film, i: number) => {
  const {s, police, camera, fil} = film;
  const p = film.contenu.plans[i] as PlanComparaison;
  const [de, a] = [p.debut * 30, p.fin * 30];
  film.ici.z -= 26;
  const {x: ox, z: oz} = film.ici;

  const reponse = ({nom, texte, fort}: {nom: string; texte: string; fort?: string}) => {
    const lignes = texte.split('\n');
    const taille = Math.min(TAILLE, 8 / Math.max(...lignes.map((l) => largeur(police.corps, l, 1, -0.02))));
    const h = 1.75 + (lignes.length - 1) * taille * PAS + taille;
    const papier = s.mat(s.ambiance.plaque, {roughness: 0.45, envMapIntensity: 0.6});
    const encre = new T.MeshBasicMaterial({color: s.ambiance.encre});
    const c = creerPlaque(s, g, 9, h, {rayon: 0.55, epaisseur: 0.45, matiere: papier});
    const y = h / 2 - 1.75;
    creerTexte(c, police.titre, [nom], 0.62, encre, -4, h / 2 - 0.98);
    let marque: T.Mesh | undefined;
    if (fort) {
      const n = lignes.findIndex((l) => l.includes(fort));
      const [x0, l] = [largeur(police.corps, lignes[n].slice(0, lignes[n].indexOf(fort)), taille, -0.02), largeur(police.corps, fort, taille, -0.02)];
      // L'origine du surligneur est son bord gauche : il s'étire vers la droite.
      marque = new T.Mesh(plaque(l + 0.2, taille * 1.35, 0.12, 0.02).translate(l / 2 + 0.1, 0, 0), s.mat(s.ambiance.fil, {roughness: 0.6, emissive: s.ambiance.fil, emissiveIntensity: 0.25}));
      marque.position.set(-4 + x0 - 0.1, y - n * taille * PAS + taille * 0.34, 0.006);
      c.add(marque);
    }
    creerTexte(c, police.corps, lignes, taille, encre, -4, y, PAS).position.z = 0.03;
    return {c, h, papier, encre, marque};
  };

  const t1 = de + 6;
  const t2 = film.quand('plus', de);
  const gris = {papier: new T.Color(s.ambiance.plaque), encre: new T.Color(s.ambiance.encre), vers: new T.Color(s.ambiance.tranche).multiplyScalar(0.55)};
  const g = film.acte(de - 12, a + 26, (f) => {
    const [e1, e2] = [ressort(f, t1 - 6, 20, 0.5), ressort(f, t2 - 5, 18, 0.45)];
    const fane = avance(f, t2 + 2, CAMERA, 20);
    film.pose(avant.c, {x: 0, y: SOL + apres.h + 0.35 + avant.h / 2 + 7 * (1 - e1), z: -1.4 - 2.4 * fane, rx: -0.6 * (1 - e1) - 0.14 * fane, o: e1 * 6});
    avant.papier.color.lerpColors(gris.papier, gris.vers, fane);
    avant.encre.color.lerpColors(gris.encre, gris.vers, fane * 0.2);
    film.pose(apres.c, {y: SOL + apres.h / 2, z: 12 * (1 - e2) + 0.4, rx: 0.5 * (1 - e2), o: e2 * 8});
    apres.marque!.scale.x = Math.max(1e-3, avance(f, t2 + 16, ARRIVEE, 16));
    titres.forEach((m, k) => {
      const v = avance(f, t1 - 2 + k * 4, ARRIVEE);
      film.pose(m, {x: -4.1, y: SOL + apres.h + 0.35 + avant.h + 0.35 + rangs[k].y + 4 * (1 - v), z: -0.5, rx: 0.8 * (1 - v), o: v * 4});
    });
  });
  g.position.copy(film.ici);
  const [avant, apres] = [reponse(p.avant), reponse(p.apres)];
  const rangs = justifier(police.titre, p.titre!.split('\n'), 8.2, {max: 1.25});
  const titres = rangs.map(({texte, taille}) => creerMot(s, g, police.titre, texte, taille));

  const h = SOL + apres.h + 0.35 + avant.h + 0.35 + rangs[0].haut;
  camera.va(de + 14, {x: ox, y: h / 2 + 0.4, z: oz - 0.6, zoom: 0.94, azimut: 13, elevation: 3, roulis: 0, champ: 40, ouverture: 0.6});
  camera.va(t2 + 6, {azimut: 6, zoom: 0.98});
  camera.va(a - 6, {azimut: -4, y: h / 2 + 0.1, zoom: 1, ouverture: 0.8});
  film.son('carte', t1, 0.45, 1);
  film.son('pose', t2, 0.6);
  film.secoue(t2, 0.6);
  film.son('trait', t2 + 22, 0.3);

  const k = fil.par([ox - 6.6, 6, oz - 3], [ox - 5.6, 1.6, oz + 1.6], [ox - 2, 0.34, oz + 2.4], [ox + 3.4, 0.34, oz + 2], [ox + 5.8, 2, oz + 0.2], [ox + 6.2, 6, oz - 3], [ox + 3, 9.6, oz - 7]);
  fil.va(de + 18, k - 1.6, k + 2);
  fil.va(a - 6, k + 0.6, k + 4.4);
  return 1;
};
