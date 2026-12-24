import * as T from 'three';
import {creerMot, creerPlaque, creerTexte, justifier} from '../acteurs';
import type {Film} from '../film';
import {largeur} from '../formes';
import {ARRIVEE, avance, ressort} from '../mouvement';
import type {PlanFin} from '../types';

const PAS = 1.55;

/** L'écran de fin : le prompt entier (ou une question), fixe et net, le logo du client en petit. */
export const fin = (film: Film, i: number) => {
  const {s, police, camera, fil} = film;
  const p = film.contenu.plans[i] as PlanFin;
  const [de, a] = [p.debut * 30, p.fin * 30];
  film.ici.z -= 40;
  const {x: ox, z: oz} = film.ici;
  const lignes = p.texte?.split('\n') ?? [];
  const taille = lignes.length ? Math.min(0.5, 8 / Math.max(...lignes.map((l) => largeur(police.corps, l, 1, -0.02)))) : 0;
  const h = lignes.length ? 1.2 + (lignes.length - 1) * taille * PAS + taille * 0.75 : 0;
  const BAS = 1.6;

  const g = film.acte(de - 20, a + 1, (f) => {
    titres.forEach((m, k) => {
      const v = avance(f, de + 4 + k * 4, ARRIVEE);
      film.pose(m, {x: -4.1, y: BAS + h + 0.3 + rangs[k].y + 3 * (1 - v), z: -0.2 + 4 * (1 - v), rx: -0.5 * (1 - v), o: v * 4});
    });
    const e = ressort(f, de + 14, 18);
    film.pose(jeton, {x: 3.5, y: 0.75, z: 1.2, ry: (1 - e) * 5, e, o: f > de + 14 ? 1 : 0});
  });
  g.position.copy(film.ici);
  if (h) {
    const carte = creerPlaque(s, g, 9, h, {rayon: 0.55, epaisseur: 0.45});
    carte.position.y = BAS + h / 2;
    creerTexte(carte, police.corps, lignes, taille, s.matieres.encre, -4, h / 2 - 0.6 - taille * 0.73, PAS);
  }
  const rangs = justifier(police.titre, p.titre.split('\n'), 8.2, {max: h ? 1.5 : 2.4});
  const titres = rangs.map(({texte, taille: e}) => creerMot(s, g, police.titre, texte, e));
  // Le logo est le fichier du client, posé sur un jeton blanc.
  const jeton = creerPlaque(s, g, 1.5, 1.5, {rayon: 0.75, epaisseur: 0.2, matiere: s.mat('#ffffff', {roughness: 0.4})});
  const logo = new T.Mesh(new T.PlaneGeometry(1.2, 1.2), new T.MeshLambertMaterial({map: film.logo, transparent: true}));
  logo.position.z = 0.012;
  jeton.add(logo);

  const haut = BAS + h + 0.3 + rangs[0].haut;
  camera.va(de + 14, {x: ox, y: haut / 2 + 0.2, z: oz, zoom: 1, azimut: 0, elevation: 2, roulis: 0, champ: 40, ouverture: 0.5, vie: 0});
  camera.va(a + 1, {});
  film.son('titre', de + 8, 0.4);

  const k = fil.par([ox - 7, 5, oz - 6], [ox - 5.4, 1.4, oz - 1], [ox - 2.4, 0.34, oz + 1.6], [ox + 1.4, 0.34, oz + 1.9], [ox + 4.6, 0.34, oz + 0.2], [ox + 5.6, 1.6, oz - 2.4], [ox + 6.4, 5, oz - 5]);
  fil.va(de + 16, k + 0.4, k + 3);
  fil.va(a + 1, k + 0.9, k + 4);
  return 1;
};
