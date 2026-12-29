// Ce qui joue dans la scène : mots en relief, plaques et leur texte, fil.
import type {RenderOptions} from 'opentype.js';
import * as T from 'three';
import {aPlat, encombrement, largeur, plaque, relief, tisser, type Police} from './formes';
import {ecart, lisse, longueur, troncon, type P} from './fil';
import {mix, piste} from './mouvement';
import type {Studio} from './studio';

export type Pose = {x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; e?: number; o?: number};
/** Place un objet. `e` : son échelle. `o` : son opacité, rendue en ne le montrant que dans une partie des prises. */
export const pose = (s: Studio, g: T.Object3D, {x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, e = 1, o = 1}: Pose) => {
  g.position.set(x, y, z);
  g.rotation.set(rx, ry, rz);
  g.scale.setScalar(Math.max(e, 1e-4));
  g.visible = o > s.prise.seuil && e > 1e-3;
};

/** Une matière pour le second plan : le bleu du fond, éclairci de `t` (0 à 1) vers celui des tranches. */
export const teinte = (s: Studio, t: number) => s.mat('#' + new T.Color(s.ambiance.fond).lerp(new T.Color(s.ambiance.tranche), t).getHexString(), {roughness: 0.5});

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

/** Du texte à plat sur une plaque : (x, y) est le pied de la première lettre. `ecrit` n'en montre que le début, de 0 à 1. */
export const creerTexte = (dans: T.Object3D, police: Police, lignes: string[], taille: number, matiere: T.Material, x: number, y: number, pas = 1.5) => {
  const {geo, fins} = aPlat(police, lignes, taille, pas);
  const g = new T.Mesh(geo, matiere);
  g.position.set(x, y, 0.012);
  dans.add(g);
  return Object.assign(g, {ecrit: (t: number) => geo.setDrawRange(0, fins[Math.round(t * fins.length) - 1] ?? 0)});
};

const PAS = 1.5;
/** `h` : la hauteur du texte. Pour chaque mot, sa place depuis le coin en haut à gauche, et sa taille `e`. */
export type Page = {h: number; mots: {x: number; y: number; e: number}[]};
/** Place des mots dans une largeur, à la plus grande taille qui tient. Si `coupe`, une ligne du texte peut prendre deux rangs de longueurs proches. */
export const mettreEnPage = (police: Police, texte: string, l: number, h: number, max: number, coupe = true): Page => {
  const large = (mots: string[]) => largeur(police, mots.join(' '), 1, -0.02);
  const lignes = texte.split('\n').map((ligne) => {
    const mots = ligne.split(' ');
    const coupes = mots.slice(1).map((_, i) => [mots.slice(0, i + 1), mots.slice(i + 1)]);
    const pire = (c: string[][]) => Math.max(...c.map(large));
    return {un: [mots], deux: coupes.sort((a, b) => pire(a) - pire(b))[0] ?? [mots]};
  });
  // On coupe zéro, une, deux lignes… en commençant par les plus longues, et on garde la page la plus grosse, à peu de rangs si possible.
  const ordre = lignes.map((_, i) => i).sort((a, b) => large(lignes[b].un[0]) - large(lignes[a].un[0]));
  return (coupe ? ordre.concat(-1) : [0]).map((_, n) => {
    const rangs = lignes.flatMap((x, i) => (ordre.indexOf(i) < n ? x.deux : x.un));
    const e = Math.min(max, l / Math.max(...rangs.map(large)), h / (rangs.length * PAS));
    const mots = rangs.flatMap((r, i) => r.map((_, k) => ({x: k ? largeur(police, `${r.slice(0, k).join(' ')} `, e, -0.02) : 0, y: -(0.73 + i * PAS) * e, e})));
    return {h: ((rangs.length - 1) * PAS + 0.8) * e, mots, note: e * 0.95 ** rangs.length};
  }).sort((a, b) => b.note - a.note)[0];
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
    /** Montre les `n` premières lettres, entre les pages `a` et `b` (t de 0 à 1), leur coin en haut à gauche au point (x, y). Rend la place du curseur. */
    place: (n: number, a: Page, b: Page, t: number, x: number, y: number) => {
      let curseur = {x, y: y + b.mots[0].y, e: b.mots[0].e};
      mots.forEach(({g, mot, fins, avant: d}, i) => {
        const vues = Math.min(mot.length, Math.round(n - d));
        g.visible = vues > 0;
        if (!g.visible) return;
        g.geometry.setDrawRange(0, fins[vues - 1]);
        const [p, q] = [a.mots[i] ?? b.mots[i], b.mots[i]];
        const e = mix(p.e, q.e, t);
        // Le mot qui s'écrit est soulevé, puis il se pose sur la plaque.
        g.position.set(x + mix(p.x, q.x, t), y + mix(p.y, q.y, t), 0.012 + 0.4 * Math.sin(Math.PI * t) + 0.16 * Math.max(0, 1 - (n - d) / (mot.length + 5)));
        g.scale.setScalar(e);
        curseur = {x: g.position.x + largeur(police, mot.slice(0, vues), e, -0.02), y: g.position.y, e};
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

export type Plaque = ReturnType<typeof creerPlaque>;

const FIN = 200; // points par unité : plus fin que l'écran, même de tout près
/** Une feuille de papier, centrée sur son origine, qui se plie avec ce qui est écrit dessus. Chaque texte : (x, y) est le pied de sa première lettre. */
export const creerFeuille = (s: Studio, dans: T.Object3D, l: number, h: number, textes: {police: Police; lignes: string[]; taille: number; x: number; y: number; pas?: number}[], options: T.MeshStandardMaterialParameters = {}) => {
  const toile = Object.assign(document.createElement('canvas'), {width: l * FIN, height: h * FIN});
  const c = toile.getContext('2d')!;
  c.fillStyle = s.ambiance.plaque;
  c.fillRect(0, 0, toile.width, toile.height);
  for (const {police, lignes, taille, x, y, pas = 1.5} of textes)
    lignes.forEach((ligne, i) => {
      const p = police.getPath(ligne, (l / 2 + x) * FIN, (h / 2 - y + i * pas * taille) * FIN, taille * FIN, {kerning: true, letterSpacing: -0.02} as RenderOptions);
      p.fill = '#' + new T.Color(s.ambiance.encre).multiplyScalar(0.35).getHexString(); // ici l'encre est éclairée, elle paraîtrait pâle
      p.draw(c);
    });
  const map = new T.CanvasTexture(toile);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  const geo = new T.PlaneGeometry(l, h, 60, 40);
  const p = geo.getAttribute('position') as T.BufferAttribute;
  const plat = (p.array as Float32Array).slice();
  const g = new T.Mesh(geo, s.mat('#ffffff', {map, roughness: 0.7, side: T.DoubleSide, ...options}));
  g.castShadow = g.receiveShadow = true;
  dans.add(g);
  return Object.assign(g, {
    plat,
    /** `ou` : la place du point k, à partir de celle qu'il a quand la feuille est à plat. */
    plie: (ou: (x: number, y: number, k: number) => P) => {
      for (let k = 0; k < p.count; k++) p.setXYZ(k, ...ou(plat[k * 3], plat[k * 3 + 1], k));
      p.needsUpdate = true;
      geo.computeVertexNormals();
    },
  });
};

/** Un coup de surligneur derrière les mots `fort` d'une ligne posée en (x, y). Son origine est à gauche : il s'étire avec scale.x. */
export const creerMarque = (s: Studio, dans: T.Object3D, police: Police, ligne: string, fort: string, taille: number, x: number, y: number) => {
  const [x0, l] = [ligne.slice(0, ligne.indexOf(fort)), fort].map((t) => largeur(police, t, taille, -0.02));
  const m = new T.Mesh(plaque(l + 0.2, taille * 1.2, 0.12, 0.02).translate(l / 2 + 0.1, 0, 0), s.mat(s.ambiance.fil, {roughness: 0.6, emissive: s.ambiance.fil, emissiveIntensity: 0.25}));
  m.position.set(x + x0 - 0.1, y + taille * 0.34, 0.006);
  dans.add(m);
  return m;
};

/** Une main qui montre, vue de dos. Son origine est au bout de l'index, qui pointe vers le haut. */
export const creerMain = (s: Studio, dans: T.Object3D) => {
  const g = new T.Group();
  const peau = s.mat('#ffffff', {roughness: 0.4});
  const met = (geo: T.BufferGeometry, x: number, y: number, z: number, rz = 0, m = peau) => {
    const o = new T.Mesh(geo, m);
    o.position.set(x, y, z);
    o.rotation.z = rz;
    o.castShadow = o.receiveShadow = true;
    g.add(o);
  };
  met(new T.CapsuleGeometry(0.4, 2.2, 8, 20), 0, -1.5, 0);
  for (const [k, y] of [-2.35, -2.45, -2.65].entries()) met(new T.CapsuleGeometry(0.37, 0.7, 8, 20), 0.74 + k * 0.7, y, 0.06);
  met(new T.CapsuleGeometry(0.36, 1.1, 8, 20), -0.52, -3.3, 0.1, 0.62);
  met(plaque(2.75, 2.1, 0.8, 0.75), 0.97, -3.5, 0.42);
  met(plaque(2.3, 1.1, 0.25, 0.95), 0.97, -5, 0.5, 0, s.mat(s.ambiance.tranche, {roughness: 0.35}));
  dans.add(g);
  return g;
};

/** Un tube plein. Rend de quoi le retracer. */
const creerTube = (dans: T.Object3D, matiere: T.Material) => {
  const geo = new T.BufferGeometry();
  const g = new T.Mesh(geo, matiere);
  g.castShadow = true; // il n'en reçoit pas : celles des lettres y feraient des taches
  dans.add(g);
  return {g, trace: (pts: T.Vector3[], rayon: number) => tisser(geo, pts, rayon)};
};

/** Un trait fin qui se dessine le long de `pts` : on montre le morceau entre `de` et `a`, de 0 à 1. */
export const creerTrait = (s: Studio, dans: T.Object3D, pts: P[], rayon: number, matiere: T.Material = s.matieres.fil) => {
  const {g, trace} = creerTube(dans, matiere);
  const total = longueur(pts);
  return (de: number, a: number) => {
    g.visible = a - de > 0.005;
    if (g.visible) trace(troncon(pts, de * total, a * total, grains((a - de) * total, rayon)).map((p) => new T.Vector3(...p)), rayon);
  };
};

const FINESSE = 20;
/** Le nombre de points qu'il faut pour un tube bien rond de cette longueur. */
export const grains = (l: number, rayon = 0.31) => Math.max(24, Math.min(500, Math.ceil(l / (rayon * 0.5))));
/** Le fil : un seul chemin pour toute la vidéo, dont on montre le morceau entre la queue et la tête. */
export const creerFil = (s: Studio) => {
  const matiere = s.matieres.fil.clone();
  const {g, trace} = creerTube(s.monde, matiere);
  const [calme, vive] = [s.ambiance.tranche, s.ambiance.fil].map((c) => new T.Color(c));
  const eclat = piste({v: 1});
  eclat.va(-30);
  const jalons: P[] = [];
  const etapes: [number, number, number, number?][] = [];
  const longueurs = piste({queue: 0, tete: 0, rayon: 0.31});
  const libres: [number, number, (f: number) => P[]][] = [];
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
    /** Des images `de` à `a`, le fil quitte son chemin et passe par les points que rend `ou` (aucun : on ne le voit pas). */
    libre: (de: number, a: number, ou: (f: number) => P[]) => void libres.push([de, a, ou]),
    /** Un seul élément vif par écran : à l'image `f`, le fil passe sa couleur à ce qu'il faut regarder (0), ou la reprend (1). */
    vif: (f: number, v: 0 | 1) => {
      eclat.va(f);
      eclat.va(f + 12, {v});
    },
    joue: (f: number) => {
      const {queue, tete, rayon} = longueurs.a(f);
      const libre = libres.find(([de, a]) => f >= de && f < a);
      const pts = (libre ? libre[2](f) : tete - queue > 0.02 ? troncon(chemin, queue, tete, grains(tete - queue, rayon)) : []).map((p) => new T.Vector3(...p));
      g.visible = pts.length > 0;
      if (g.visible) trace(pts, rayon);
      matiere.color.lerpColors(calme, vive, eclat.a(f).v);
    },
  };
};
