// Ce qui joue dans la scène : mots en relief, plaques et leur texte, fil.
import * as T from 'three';
import {aPlat, encombrement, largeur, plaque, relief, tisser, type Police} from './formes';
import {ecart, lisse, troncon, type P} from './fil';
import {piste} from './mouvement';
import type {Studio} from './studio';

export type Pose = {x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; e?: number; o?: number};
/** Place un objet. `e` : son échelle. `o` : son opacité, rendue en ne le montrant que dans une partie des prises. */
export const pose = (s: Studio, g: T.Object3D, {x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, e = 1, o = 1}: Pose) => {
  g.position.set(x, y, z);
  g.rotation.set(rx, ry, rz);
  g.scale.setScalar(Math.max(e, 1e-4));
  g.visible = o > s.prise.seuil && e > 1e-3;
};

/** Un mot en relief. `centre` : son origine est au milieu du pied des lettres, sinon au pied de la première. */
export const creerMot = (s: Studio, dans: T.Object3D, police: Police, texte: string, taille: number, {matiere = s.matieres.lettre as T.Material, centre = false, epaisseur = 0.28} = {}) => {
  const g = new T.Mesh(relief(police, texte, taille, epaisseur), matiere);
  const l = largeur(police, texte, taille);
  if (centre) g.geometry.translate(-l / 2, 0, 0);
  g.castShadow = g.receiveShadow = true;
  dans.add(g);
  return Object.assign(g, {l});
};

/** Des lignes empilées, toutes de la même largeur : `y` est le pied de chacune, le bas de la dernière est à 0. */
export const justifier = (police: Police, lignes: string[], l: number, {ecart: e = 0.3, max = 2.6} = {}) => {
  let y = 0;
  return lignes
    .toReversed()
    .map((texte) => {
      const taille = Math.min(max, l / largeur(police, texte, 1));
      const {haut, bas} = encombrement(police, texte, taille);
      const ligne = {texte, taille, y: y - bas, haut: y - bas + haut};
      y = ligne.haut + e;
      return ligne;
    })
    .toReversed();
};

/** Du texte à plat sur une plaque : (x, y) est le pied de la première lettre. */
export const creerTexte = (dans: T.Object3D, police: Police, lignes: string[], taille: number, matiere: T.Material, x: number, y: number, pas = 1.5) => {
  const g = new T.Mesh(aPlat(police, lignes, taille, pas).geo, matiere);
  g.position.set(x, y, 0.012);
  dans.add(g);
  return g;
};

export const PAS = 1.5;
export type Page = {taille: number; rangs: number; mots: {x: number; y: number}[]};
/** Place des mots dans une largeur, à la plus grande taille qui tient. Chaque ligne du texte prend un rang, ou deux de longueurs proches. */
export const mettreEnPage = (police: Police, texte: string, l: number, h: number, max: number): Page => {
  const large = (mots: string[]) => largeur(police, mots.join(' '), 1, -0.02);
  const lignes = texte.split('\n').map((ligne) => {
    const mots = ligne.split(' ');
    const coupes = mots.slice(1).map((_, i) => [mots.slice(0, i + 1), mots.slice(i + 1)]);
    const pire = (c: string[][]) => Math.max(...c.map(large));
    return {un: [mots], deux: coupes.sort((a, b) => pire(a) - pire(b))[0] ?? [mots]};
  });
  // On coupe zéro, une, deux lignes… en commençant par les plus longues, et on garde la page la plus grosse, à peu de rangs si possible.
  const ordre = lignes.map((_, i) => i).sort((a, b) => large(lignes[b].un[0]) - large(lignes[a].un[0]));
  return ordre.concat(-1).map((_, n): Page => {
    const rangs = lignes.flatMap((x, i) => (ordre.indexOf(i) < n ? x.deux : x.un));
    const taille = Math.min(max, l / Math.max(...rangs.map(large)), h / (rangs.length * PAS));
    return {taille, rangs: rangs.length, mots: rangs.flatMap((r, i) => r.map((_, k) => ({x: k ? largeur(police, `${r.slice(0, k).join(' ')} `, taille, -0.02) : 0, y: -i * PAS * taille})))};
  }).sort((a, b) => b.taille * 0.95 ** b.rangs - a.taille * 0.95 ** a.rangs)[0];
};

/** Du texte dont chaque mot est un objet : il s'écrit lettre à lettre et passe d'une mise en page à l'autre. */
export const creerMots = (dans: T.Object3D, police: Police, texte: string, matiere: T.Material) => {
  let avant = 0;
  const mots = texte.split(/[ \n]/).map((mot) => {
    const {geo, fins} = aPlat(police, [mot], 1);
    const g = new T.Mesh(geo, matiere);
    g.castShadow = true;
    dans.add(g);
    avant += mot.length;
    return {g, mot, fins, avant: avant - mot.length};
  });
  return {
    lettres: avant,
    mots,
    /** Montre les `n` premières lettres, entre les pages `a` et `b` (t de 0 à 1), le premier rang au point (x, y). Rend la place du curseur. */
    place: (n: number, a: Page, b: Page, t: number, x: number, y: number) => {
      const taille = a.taille + (b.taille - a.taille) * t;
      let curseur = {x, y, taille};
      mots.forEach(({g, mot, fins, avant: d}, i) => {
        const vues = Math.min(mot.length, Math.round(n - d));
        g.visible = vues > 0;
        if (!g.visible) return;
        g.geometry.setDrawRange(0, fins[vues - 1]);
        const [p, q] = [a.mots[i] ?? b.mots[i], b.mots[i]];
        // Le mot qui s'écrit est soulevé, puis il se pose sur la plaque.
        g.position.set(x + p.x + (q.x - p.x) * t, y + p.y + (q.y - p.y) * t, 0.012 + 0.4 * Math.sin(Math.PI * t) + 0.16 * Math.max(0, 1 - (n - d) / (mot.length + 5)));
        g.scale.setScalar(taille);
        curseur = {x: g.position.x + largeur(police, mot.slice(0, vues), taille, -0.02), y: g.position.y, taille};
      });
      return curseur;
    },
  };
};

/** Une plaque aux coins ronds, centrée sur son origine, dont on peut changer la taille sans déformer les coins. */
export const creerPlaque = (s: Studio, dans: T.Object3D, l: number, h: number, {rayon = 0.6, epaisseur = 0.35, matiere = s.matieres.plaque as T.Material} = {}) => {
  const geo = plaque(l, h, rayon, epaisseur);
  const base = (geo.getAttribute('position').array as Float32Array).slice();
  const fond = new T.Mesh(geo, matiere);
  fond.castShadow = fond.receiveShadow = true;
  const g = new T.Group().add(fond);
  dans.add(g);
  return Object.assign(g, {
    fond,
    taille: (l2: number, h2: number) => {
      const p = geo.getAttribute('position') as T.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        p.setX(i, base[i * 3] + (Math.sign(base[i * 3]) * (l2 - l)) / 2);
        p.setY(i, base[i * 3 + 1] + (Math.sign(base[i * 3 + 1]) * (h2 - h)) / 2);
      }
      p.needsUpdate = true;
      geo.computeBoundingSphere();
    },
  });
};

const FINESSE = 20;
/** Le fil : un seul chemin pour toute la vidéo, dont on montre le morceau entre la queue et la tête. */
export const creerFil = (s: Studio) => {
  const geo = new T.BufferGeometry();
  const g = new T.Mesh(geo, s.matieres.fil);
  g.castShadow = !s.ambiance.lueur;
  g.receiveShadow = true;
  s.monde.add(g);
  const [c1, c2] = [new T.Color(s.ambiance.fil), new T.Color(s.ambiance.filBout ?? s.ambiance.fil)];
  const jalons: P[] = [];
  const etapes: [number, number, number, number?][] = [];
  const longueurs = piste({queue: 0, tete: 0, rayon: 0.31});
  let chemin: P[];
  return {
    /** Ajoute des points de passage et rend le numéro du premier. */
    par: (...pts: P[]) => jalons.push(...pts) - pts.length,
    /** À l'image `f`, le fil va du point de passage `queue` au point `tete` (3.5 : entre le 3 et le 4). */
    va: (f: number, queue: number, tete: number, rayon?: number) => void etapes.push([f, queue, tete, rayon]),
    /** À appeler une fois tous les points posés. */
    tendre: () => {
      chemin = lisse(jalons, FINESSE);
      const cumul = [0];
      for (let i = 1; i < chemin.length; i++) cumul.push(cumul[i - 1] + ecart(chemin[i - 1], chemin[i]));
      const en = (k: number) => {
        const i = Math.min(chemin.length - 1.001, k * FINESSE);
        return cumul[Math.floor(i)] + (i % 1) * (cumul[Math.floor(i) + 1] - cumul[Math.floor(i)]);
      };
      for (const [f, queue, tete, rayon] of etapes) longueurs.va(f, {queue: en(queue), tete: en(tete), ...(rayon && {rayon})});
    },
    joue: (f: number) => {
      const {queue, tete, rayon} = longueurs.a(f);
      g.visible = tete - queue > 0.02;
      if (!g.visible) return;
      const n = Math.max(24, Math.min(500, Math.ceil((tete - queue) / (rayon * 0.5))));
      const pts = troncon(chemin, queue, tete, n).map((p) => new T.Vector3(...p));
      tisser(geo, pts, rayon);
      if (!s.ambiance.lueur) return;
      const long = geo.getAttribute('long') as T.BufferAttribute;
      if (geo.getAttribute('color')?.count !== long.count) geo.setAttribute('color', new T.BufferAttribute(new Float32Array(long.count * 3), 3));
      const couleurs = geo.getAttribute('color') as T.BufferAttribute;
      const c = new T.Color();
      for (let i = 0; i < long.count; i++) c.lerpColors(c1, c2, long.getX(i)).multiplyScalar(s.ambiance.lueur).toArray(couleurs.array, i * 3);
      couleurs.needsUpdate = true;
      s.lumineux.points = pts;
      s.lumineux.couleurs = pts.map((_, i) => new T.Color().lerpColors(c1, c2, i / (n - 1)));
    },
  };
};
