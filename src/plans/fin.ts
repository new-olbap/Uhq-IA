import * as T from 'three';
import {creerMot, creerPlaque, creerTexte, justifier} from '../acteurs';
import type {Film} from '../film';
import {largeur, type Police} from '../formes';
import {avance, CHUTE, ressort} from '../mouvement';
import type {PlanFin} from '../types';
import {retourner} from './relais';

const PAS = 1.55;
const NOTE = 0.4;

/** Un prompt entier sur sa plaque de 9 de large : la taille du texte, la hauteur de la plaque, et le pied de chaque ligne. */
export const mesurer = (police: Police, lignes: string[]) => {
  const taille = Math.min(0.5, 8 / Math.max(...lignes.map((l) => largeur(police, l, 1, -0.02))));
  const h = 1.2 + (lignes.length - 1) * taille * PAS + taille * 0.75;
  return {taille, h, x: -4, y: (rang: number) => h / 2 - 0.6 - taille * (0.73 + rang * PAS)};
};

/** L'écran de fin : le prompt entier (ou une question), fixe et net, le logo du client en petit. */
export const fin = (film: Film, i: number) => {
  const {s, police, camera, fil} = film;
  const p = film.contenu.plans[i] as PlanFin;
  const [de, a] = [p.debut * 30, p.fin * 30];
  if (!film.relais) film.ici.z -= 40;
  const {x: ox, z: oz} = film.ici;
  const lignes = p.texte?.split('\n') ?? [];
  const note = p.note?.split('\n') ?? [];
  const page = lignes.length ? mesurer(police.corps, lignes) : undefined;
  const h = page?.h ?? 0;
  const BAS = 1.75 + Math.max(0, note.length - 1) * NOTE * PAS;

  const g = film.acte(de - 20, a + 1, (f) => {
    titres.forEach((m, k) => {
      const v = avance(f, rangs[k].dit - 9, CHUTE);
      film.pose(m, {x: -4.1, y: BAS + h + 0.3 + rangs[k].y + 9 * (1 - v), z: -0.2, rx: 0.4 * (1 - v), o: f >= rangs[k].dit - 9 ? 1 : 0});
    });
    if (carte) film.pose(carte, tourne(f));
    const e = ressort(f, de + 14, 18);
    film.pose(jeton, {x: 3.5, y: 0.8, z: 1.2, ry: (1 - e) * 5 + 0.3 * Math.sin((f - de - 14) / 16), e, o: f > de + 14 ? 1 : 0});
    if (pied) pied.visible = f > de + 12;
  });
  g.position.copy(film.ici);
  const carte = page ? creerPlaque(s, g, 9, h, {rayon: 0.55, epaisseur: 0.45}) : undefined;
  const tourne = retourner(film, de, {y: BAS + h / 2, l: 9, h});
  if (page) creerTexte(carte!, police.corps, lignes, page.taille, s.matieres.encre, page.x, page.y(0), PAS);
  let depuis = de;
  const rangs = justifier(police.titre, p.titre.split('\n'), 8.2, {max: h ? 1.55 : 2.4}).map((r) => ({...r, dit: (depuis = film.quand(r.texte.split(' ')[0], depuis))}));
  const titres = rangs.map(({texte, taille: e}) => creerMot(s, g, police.titre, texte, e));
  const blanc = new T.MeshBasicMaterial({color: s.ambiance.lettre});
  const pied = note.length ? creerTexte(g, police.corps, note, NOTE, blanc, -4, BAS - 0.85, PAS) : undefined;
  // Le logo est le fichier du client, posé sur un jeton blanc.
  const jeton = creerPlaque(s, g, 1.5, 1.5, {rayon: 0.75, epaisseur: 0.2, matiere: s.mat('#ffffff', {roughness: 0.4})});
  const logo = new T.Mesh(new T.PlaneGeometry(1.2, 1.2), new T.MeshLambertMaterial({map: film.logo, transparent: true}));
  logo.position.z = 0.012;
  jeton.add(logo);

  const haut = BAS + h + 0.3 + rangs[0].haut;
  camera.va(de + 14, {x: ox, y: haut / 2 + 0.2, z: oz, zoom: 1, azimut: 0, elevation: 2, roulis: 0, champ: 40, ouverture: 0.5, vie: 0});
  camera.va(a + 1, {});
  film.son('titre', de + 8, 0.4);

  // Le fil passe devant, au sol, et rejoint lentement le logo : seul le prompt est immobile.
  const k = fil.par([ox - 7.6, 6, oz - 5], [ox - 7, 1.8, oz - 0.6], [ox - 4.6, 0.32, oz + 1.9], [ox - 1, 0.32, oz + 2.2], [ox + 2.35, 0.32, oz + 1.2]);
  fil.va(de + 16, k - 0.4, k + 2.6);
  fil.va(de + 36, k, k + 3.6);
  fil.va(a + 1, k + 1, k + 4);
  return 1;
};
