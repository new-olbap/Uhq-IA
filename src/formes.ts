// Les formes : lettres en relief ou à plat, plaques, fil.
import opentype from 'opentype.js';
import * as T from 'three';
import {mergeGeometries, mergeVertices, toCreasedNormals} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {alea} from './mouvement';

export type Police = opentype.Font;
export const chargePolice = async (url: string) => opentype.parse(await (await fetch(url)).arrayBuffer());

/** Les contours de chaque lettre, posés à leur place sur la ligne. L'unité est celle de la scène, le pied des lettres est à y = 0. */
const contours = (police: Police, texte: string, taille: number, serre: number) => {
  const lettres: T.Shape[][] = [];
  const largeur = police.forEachGlyph(texte, 0, 0, taille, {kerning: true, letterSpacing: serre} as opentype.RenderOptions, (glyphe, x, y) => {
    const p = new T.ShapePath();
    for (const c of glyphe.getPath(x, y, taille).commands) {
      if (c.type === 'M') p.moveTo(c.x, -c.y);
      if (c.type === 'L') p.lineTo(c.x, -c.y);
      if (c.type === 'Q') p.quadraticCurveTo(c.x1, -c.y1, c.x, -c.y);
      if (c.type === 'C') p.bezierCurveTo(c.x1, -c.y1, c.x2, -c.y2, c.x, -c.y);
    }
    lettres.push(p.toShapes());
  }) as unknown as number;
  return {lettres, largeur};
};
export const largeur = (police: Police, texte: string, taille: number, serre = -0.03) => police.getAdvanceWidth(texte, taille, {kerning: true, letterSpacing: serre} as opentype.RenderOptions);

/** Coupe un texte en lignes qui tiennent dans la largeur `l`. */
export const couper = (police: Police, texte: string, taille: number, l: number) =>
  texte.split('\n').flatMap((ligne) =>
    ligne.split(' ').reduce<string[]>((rangs, mot) => {
      const suite = rangs.length ? `${rangs.at(-1)} ${mot}` : mot;
      return rangs.length && largeur(police, suite, taille, -0.02) > l ? [...rangs, mot] : [...rangs.slice(0, -1), suite];
    }, [])
  );

/** Arêtes vives, faces lisses, et chaque point compté une seule fois : quatre fois moins de travail par prise. */
const allege = (g: T.BufferGeometry) => mergeVertices(toCreasedNormals(g, 0.7).deleteAttribute('uv'));

/** Un mot en relief, face avant à z = 0. */
export const relief = (police: Police, texte: string, taille: number, epaisseur = 0.28, serre = -0.03) => {
  const b = taille * 0.022;
  const blocs = contours(police, texte, taille, serre)
    .lettres.filter((s) => s.length)
    .map((s) => new T.ExtrudeGeometry(s, {depth: taille * epaisseur, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 6}));
  const g = allege(mergeGeometries(blocs));
  g.translate(0, 0, -taille * epaisseur - b);
  // 1 sur la face, 0 sur la tranche : la matière des lettres s'en sert pour les teinter.
  const n = g.getAttribute('normal');
  g.setAttribute('face', new T.BufferAttribute(Float32Array.from({length: n.count}, (_, i) => T.MathUtils.smoothstep(n.getZ(i), 0.2, 0.75)), 1));
  return g;
};

/** Le haut et le bas de l'encre d'une ligne, depuis le pied des lettres. */
export const encombrement = (police: Police, texte: string, taille: number) => {
  const {y1, y2} = police.getPath(texte, 0, 0, taille).getBoundingBox();
  return {haut: -y1, bas: -y2};
};

/** Des lignes à plat, d'un seul tenant : `fins[k]` est le nombre d'indices à dessiner pour montrer les k + 1 premières lettres. */
export const aPlat = (police: Police, lignes: string[], taille: number, pas = 1.5, serre = -0.02) => {
  const blocs: T.BufferGeometry[] = [];
  const fins: number[] = [];
  let total = 0;
  lignes.forEach((ligne, i) => {
    for (const s of contours(police, ligne, taille, serre).lettres) {
      if (s.length) {
        const g = new T.ShapeGeometry(s, 6).translate(0, -i * pas * taille, 0);
        blocs.push(g);
        total += g.index!.count;
      }
      fins.push(total);
    }
  });
  return {geo: mergeGeometries(blocs), fins};
};

/** Une plaque aux coins ronds, face avant à z = 0, centrée. */
export const plaque = (l: number, h: number, rayon: number, epaisseur = 0.35) => {
  const b = 0.05;
  const s = new T.Shape();
  const [x, y, k] = [l / 2, h / 2, Math.min(rayon, l / 2, h / 2)];
  s.moveTo(-x + k, -y);
  s.lineTo(x - k, -y).absarc(x - k, -y + k, k, -Math.PI / 2, 0, false);
  s.lineTo(x, y - k).absarc(x - k, y - k, k, 0, Math.PI / 2, false);
  s.lineTo(-x + k, y).absarc(-x + k, y - k, k, Math.PI / 2, Math.PI, false);
  s.lineTo(-x, -y + k).absarc(-x + k, -y + k, k, Math.PI, 1.5 * Math.PI, false);
  const g = allege(new T.ExtrudeGeometry(s, {depth: epaisseur, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 3, curveSegments: 10}));
  return g.translate(0, 0, -epaisseur - b);
};

const OR = Math.PI * (3 - Math.sqrt(5));
/** Le k-ième de n points bien répartis sur une boule de rayon 1. */
const sens = (k: number, n: number) => {
  const z = 1 - (2 * k + 1) / n;
  return new T.Vector3(Math.sqrt(1 - z * z) * Math.cos(k * OR), Math.sqrt(1 - z * z) * Math.sin(k * OR), z);
};
/** Une feuille froissée : la place de chacun de ses points dans une boule de rayon `r`. Le milieu reste devant, les bords (`loin` : 1) passent derrière. Des faces planes et des sillons font les plis. */
export const froisser = (plat: ArrayLike<number>, l: number, h: number, r: number) => {
  const faces = Array.from({length: 60}, (_, k) => ({n: sens(k, 60).add(new T.Vector3(alea(k + 1), alea(k + 2), alea(k + 3)).multiplyScalar(0.25)).normalize(), d: r * (0.84 + 0.16 * Math.abs(alea(k + 40)))}));
  const sillons = Array.from({length: 11}, (_, k) => ({n: sens(k, 11), d: 0.6 * alea(k + 90)}));
  return Array.from({length: plat.length / 3}, (_, i) => {
    const [x, y] = [plat[i * 3], plat[i * 3 + 1]];
    const [loin, w] = [2 * Math.max(Math.abs(x / l), Math.abs(y / h)), Math.atan2(y, x)];
    const a = 0.94 * Math.PI * loin ** 0.8;
    const p = new T.Vector3(Math.sin(a) * Math.cos(w), Math.sin(a) * Math.sin(w), Math.cos(a));
    const face = Math.min(...faces.map(({n, d}) => (n.dot(p) > 0.3 ? d / n.dot(p) : Infinity)));
    const creux = Math.max(0, ...sillons.map(({n, d}) => 1 - Math.abs(n.dot(p) - d) / 0.13));
    return {loin, ou: p.multiplyScalar(face - 0.17 * r * creux)};
  });
};

const BOUT = 6;
/** Le fil : un tube plein à bouts ronds le long de `pts`. Réécrit la même géométrie à chaque prise. */
export const tisser = (g: T.BufferGeometry, pts: T.Vector3[], rayon: number, cotes = 20) => {
  const n = pts.length;
  const anneaux = n + 2 * BOUT;
  const taille = anneaux * (cotes + 1);
  if (g.getAttribute('position')?.count !== taille) {
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(taille * 3), 3));
    g.setAttribute('normal', new T.BufferAttribute(new Float32Array(taille * 3), 3));
    g.setAttribute('long', new T.BufferAttribute(new Float32Array(taille), 1));
    const index: number[] = [];
    for (let i = 0; i < anneaux - 1; i++)
      for (let j = 0; j < cotes; j++) {
        const a = i * (cotes + 1) + j;
        index.push(a, a + 1, a + cotes + 1, a + 1, a + cotes + 2, a + cotes + 1);
      }
    g.setIndex(index);
  }
  const [p, q, s] = ['position', 'normal', 'long'].map((k) => g.getAttribute(k) as T.BufferAttribute);
  const tangente = new T.Vector3();
  const normale = new T.Vector3(0.13, 0.27, 0.95);
  const cote = new T.Vector3();
  const [c, v] = [new T.Vector3(), new T.Vector3()];
  for (let i = 0; i < anneaux; i++) {
    const k = Math.min(n - 1, Math.max(0, i - BOUT));
    if (i === 0 || (i > BOUT && k < n && i < n + BOUT)) {
      tangente.subVectors(pts[Math.min(n - 1, k + 1)], pts[Math.max(0, k - 1)]).normalize();
      normale.addScaledVector(tangente, -normale.dot(tangente)).normalize();
      cote.crossVectors(tangente, normale);
    }
    // Aux bouts, l'anneau se referme en demi-sphère.
    const e = i < BOUT ? -(1 - i / BOUT) : i >= n + BOUT ? (i - n - BOUT + 1) / BOUT : 0;
    const [axe, radial] = [Math.sin((e * Math.PI) / 2), Math.cos((e * Math.PI) / 2)];
    c.copy(pts[k]).addScaledVector(tangente, axe * rayon);
    for (let j = 0; j <= cotes; j++) {
      const w = (j / cotes) * 2 * Math.PI;
      const m = i * (cotes + 1) + j;
      v.set(0, 0, 0).addScaledVector(normale, Math.cos(w) * radial).addScaledVector(cote, Math.sin(w) * radial);
      p.setXYZ(m, c.x + v.x * rayon, c.y + v.y * rayon, c.z + v.z * rayon);
      v.addScaledVector(tangente, axe);
      q.setXYZ(m, v.x, v.y, v.z);
      s.setX(m, k / (n - 1));
    }
  }
  p.needsUpdate = q.needsUpdate = s.needsUpdate = true;
  g.boundingSphere = new T.Sphere(pts[n >> 1], 1e4);
};
