import * as T from 'three';
import {creerMarque, creerMot, creerPlaque, creerTexte, justifier} from '../acteurs';
import type {Film} from '../film';
import {couper, largeur} from '../formes';
import {ARRIVEE, avance, CAMERA, CHUTE, mix, ressort, SORTIE} from '../mouvement';
import type {PlanComparaison} from '../types';
import {retourner} from './relais';

const TAILLE = 0.6;
const PAS = 1.5;
const SOL = 1.3;

/** Deux réponses à la même demande : la première perd sa couleur et part en arrière, la seconde se pose devant. */
export const comparaison = (film: Film, i: number) => {
  const {s, police, camera, fil} = film;
  const p = film.contenu.plans[i] as PlanComparaison;
  const [de, a] = [p.debut * 30, p.fin * 30];
  film.ici.z -= 26;
  const {x: ox, z: oz} = film.ici;

  const reponse = ({nom, texte, fort = ''}: {nom: string; texte: string; fort?: string}) => {
    const lignes = texte.split('\n');
    const taille = Math.min(TAILLE, 8 / Math.max(...lignes.map((l) => largeur(police.corps, l, 1, -0.02))));
    const h = 1.95 + (lignes.length - 1) * taille * PAS + taille;
    const papier = s.mat(s.ambiance.plaque, {roughness: 0.45, envMapIntensity: 0.6});
    const c = creerPlaque(s, g, 9, h, {rayon: 0.55, epaisseur: 0.45, matiere: papier});
    const y = h / 2 - 1.95;
    creerTexte(c, police.titre, [nom], 0.75, s.matieres.encre, -4, h / 2 - 1.02);
    const n = lignes.findIndex((l) => l.includes(fort));
    const marque = creerMarque(s, c, police.corps, lignes[n], fort, taille, -4, y - n * taille * PAS);
    marque.visible = fort !== '';
    creerTexte(c, police.corps, lignes, taille, s.matieres.encre, -4, y, PAS).position.z = 0.03;
    return {c, h, papier, marque};
  };

  const t1 = Math.max(de + 6, film.quand(p.avant.dit, de));
  const t2 = film.quand(p.apres.dit, t1);
  const t0 = film.quand(p.titre!.split(' ')[0], de);
  const gris = {papier: new T.Color(s.ambiance.plaque), vers: new T.Color(s.ambiance.tranche).lerp(new T.Color(s.ambiance.plaque), 0.3)};
  const g = film.acte(de - 12, a + 8, (f) => {
    const [e1, e2] = [ressort(f, t1 - 6, 20, 0.5), ressort(f, t2 - 5, 18, 0.45)];
    const fane = avance(f, t2 + 12, CAMERA, 20);
    // À la fin, tout s'envole, sauf la bonne réponse : elle se retourne et devient l'écran de fin.
    const vole = avance(f, a - 7, SORTIE, 12);
    if (demande) {
      const v = avance(f, de - 6, CAMERA, demande.t - de + 6);
      film.pose(demande.vient.c, {o: 0});
      film.pose(demande.c, {y: mix(demande.vient.y, demande.y, v), z: 26 * (1 - v)});
      const dos = demande.tourne(f);
      film.pose(avant.c, {...dos, y: dos.y! + 13 * vole, z: -3.8 * fane, rx: -0.14 * fane - vole});
    } else film.pose(avant.c, {y: SOL + apres.h + 0.35 + avant.h / 2 + 7 * (1 - e1) + 13 * vole, z: -1.4 - 2.4 * fane, rx: -0.6 * (1 - e1) - 0.14 * fane - vole, o: e1 * 6});
    avant.papier.color.lerpColors(gris.papier, gris.vers, fane);
    film.pose(apres.c, {y: SOL + apres.h / 2, z: 12 * (1 - e2) + 0.4 * (1 - avance(f, a - 6, CAMERA)), rx: 0.5 * (1 - e2), o: e2 * 8});
    apres.marque.scale.x = Math.max(1e-3, avance(f, t2 + 16, ARRIVEE, 16));
    titres.forEach((m, k) => {
      const v = avance(f, (k ? t2 : t0) - 9, CHUTE);
      film.pose(m, {x: -4.1, y: SOL + apres.h + 0.35 + avant.h + 0.35 + rangs[k].y + 9 * (1 - v) + 15 * vole, z: -0.5, rx: 0.5 * (1 - v) - 0.8 * vole, o: f >= (k ? t2 : t0) - 9 ? 1 : 0});
    });
  });
  g.position.copy(film.ici);
  const [avant, apres] = [reponse(p.avant), reponse(p.apres)];
  avant.c.fond.receiveShadow = false; // l'ombre du titre la salirait
  const demande = p.demande ? (() => {
    // La plaque de la scène d'avant fait le voyage avec la caméra : c'est vraiment la même demande.
    const vient = film.relais!;
    const c = creerPlaque(s, g, vient.l, vient.h, {rayon: 0.5, epaisseur: 0.45});
    creerTexte(c, police.corps, couper(police.corps, p.demande, 0.46, 7.8), 0.46, s.matieres.encre, -3.9, vient.h / 2 - 0.88);
    const [t, y] = [film.quand('demande', t0), SOL + apres.h + 0.35 + avant.h - vient.h / 2];
    film.relais = {...vient, c, y};
    film.son('pose', t, 0.5);
    return {c, vient, t, y, tourne: retourner(film, t1, {y: SOL + apres.h + 0.35 + avant.h / 2, l: 9, h: avant.h})};
  })() : undefined;
  const rangs = justifier(police.titre, p.titre!.split('\n'), 8.2, {max: 1.25});
  const titres = rangs.map(({texte, taille}) => creerMot(s, g, police.titre, texte, taille));

  const h = SOL + apres.h + 0.35 + avant.h + 0.35 + rangs[0].haut;
  camera.va(de + 14, {x: ox, y: h / 2 + 0.4, z: oz - 0.6, zoom: 0.94, azimut: 13, elevation: 3, roulis: 0, champ: 40, ouverture: 0.6});
  camera.va(t2 + 6, {azimut: 6, zoom: 0.98});
  camera.va(a - 6, {azimut: -5, y: h / 2 + 0.1, zoom: 1, ouverture: 0.8});
  film.relais = {c: apres.c, y: SOL + apres.h / 2, l: 9, h: apres.h};
  film.son('titre', t0, 0.45);
  if (!demande) film.son('carte', t1, 0.45, 1);
  film.son('pose', t2, 0.6);
  film.secoue(t2, 0.6);
  film.son('trait', t2 + 22, 0.3);
  fil.vif(t2 + 8, 0);
  fil.vif(a - 8, 1);

  const k = fil.par([ox - 6.6, 6, oz - 3], [ox - 5.6, 1.6, oz + 1.6], [ox - 2, 0.34, oz + 2.4], [ox + 3.4, 0.34, oz + 2], [ox + 5.8, 2, oz + 0.2], [ox + 6.2, 6, oz - 3], [ox + 3, 9.6, oz - 7]);
  fil.va(de + 18, k - 1.6, k + 2);
  fil.va(a - 6, k + 0.6, k + 4);
  return 1;
};
