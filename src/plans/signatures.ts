// Le dernier geste du fil : un dessin par vidéo, qui montre quoi faire. Les places sont comptées depuis le bas du centre de l'écran de fin.
import {arc, lisse, longueur, ovale, troncon, type P} from '../fil';
import {largeur, type Police} from '../formes';

/** `bas` et `haut` : ceux de la plaque, ou de la question s'il n'y a pas de prompt. `ligne` : le pied d'une ligne du prompt. */
type Lieux = {bas: number; haut: number; police: Police; lignes: string[]; taille: number; ligne: (rang: number) => number};
/** `arrive` : le chemin depuis le sol. `trace` : le dessin. `boucle` : il se referme, et le fil y court jusqu'à la dernière image. */
type Dessin = {arrive: P[]; trace: P[]; boucle?: boolean; rayon: number};

/** Une ligne brisée aux coins ronds. Chaque coin : (x, y) et le rayon de l'arrondi. */
export const coins = (pts: [number, number, number][], z: number, ferme = true): P[] =>
  pts.flatMap(([x, y, r], i): P[] => {
    const [a, b] = [pts.at(i - 1)!, pts[(i + 1) % pts.length]];
    if (!ferme && (i === 0 || i === pts.length - 1)) return [[x, y, z]];
    const [u, v] = [a, b].map(([p, q]) => [(p - x) / Math.hypot(p - x, q - y), (q - y) / Math.hypot(p - x, q - y)]);
    return Array.from({length: 6}, (_, n): P => {
      const [s, t] = [r * (1 - n / 5) ** 2, r * (n / 5) ** 2];
      return [x + u[0] * s + v[0] * t, y + u[1] * s + v[1] * t, z];
    });
  });
/** Des points à égale distance, `grain` par unité : le fil y avance à vitesse constante. */
const regulier = (pts: P[], grain = 4) => troncon(lisse(pts), 0, longueur(lisse(pts)), Math.ceil(longueur(lisse(pts)) * grain));
export const tour = (pts: P[], grain?: number) => regulier([...pts, pts[0]], grain).slice(0, -1);

/** Le fil court autour du prompt : c'est ça qu'il faut copier. */
const cadre = ({bas, haut}: Lieux): Dessin => {
  const [x, y0, y1] = [4.88, bas - 0.36, haut + 0.36];
  return {boucle: true, rayon: 0.16, arrive: [[1.4, 0.3, 2.3]], trace: tour(coins([[x, y0, 1], [x, y1, 1], [-x, y1, 1], [-x, y0, 1]], 0.05))};
};

/** Un marque-page, sur le coin de la plaque : enregistre. */
const signet = ({haut}: Lieux): Dessin => {
  const [x0, x1, y0, y1] = [2.45, 3.95, haut - 2.45, haut + 0.14];
  return {boucle: true, rayon: 0.13, arrive: [[2.4, 0.3, 2.5], [5.3, 0.9, 2], [5.5, haut - 1.6, 1], [4.9, haut, 0.4]], trace: tour(coins([[x0, y1, 0.25], [x0, y0, 0.14], [(x0 + x1) / 2, y0 + 0.72, 0.14], [x1, y0, 0.14], [x1, y1, 0.25]], 0.2))};
};

/** Un trombone, au bout de la première ligne : joins-le à ta conversation. */
const trombone = ({haut}: Lieux): Dessin => {
  const [y, z] = [haut - 0.52, 0.15];
  return {
    rayon: 0.085,
    arrive: [[2.4, 0.3, 2.5], [5.4, 0.8, 2.2], [7, y - 1, 1.2], [5.7, y + 0.36, 0.2]],
    trace: regulier([[4.9, y + 0.36, z], [4.2, y + 0.36, z], [3.4, y + 0.36, z], ...arc([2.75, y, z], 0.36, 0.36, 90, 270, 8), [3.8, y - 0.36, z], ...arc([4.65, y - 0.09, z], 0.27, 0.27, -90, 90, 8), [3.8, y + 0.18, z], ...arc([3.05, y, z], 0.18, 0.18, 90, 270, 6), [3.6, y - 0.18, z], [4.2, y - 0.18, z]]),
  };
};

/** Une bulle autour de la question : sa pointe montre le logo, c'est lui qui parle. */
const bulle = ({bas, haut}: Lieux): Dessin => {
  const [x, y0, y1] = [4.92, bas - 0.3, haut + 0.6];
  return {boucle: true, rayon: 0.16, arrive: [[1.4, 0.3, 2.3]], trace: tour(coins([[x, y0, 1], [x, y1, 1], [-x, y1, 1], [-x, y0, 1], [1.9, y0, 0.18], [2.75, y0 - 0.8, 0.1], [3.1, y0, 0.18]], 0.05))};
};

/** Une enveloppe, d'un seul trait : écris-moi. */
const enveloppe = (): Dessin => {
  const [x0, x1, y0, y1, r] = [-0.6, 2.2, 0.35, 2.3, 0.2];
  const [bg, hg, hd, bd]: [number, number, number][] = [[x0, y0, r], [x0, y1, r], [x1, y1, r], [x1, y0, r]];
  return {rayon: 0.13, arrive: [[-1.7, 0.3, 1.2]], trace: regulier(coins([bg, hg, hd, bd, bg, [x0, y1, 0.1], [(x0 + x1) / 2, 1.2, 0.2], [x1, y1, 0]], 0.9, false))};
};

/** Il entoure, dans le prompt, la ligne à remplacer. */
const entoure = ({police, lignes, taille, ligne}: Lieux): Dessin => {
  const n = lignes.findLastIndex((l) => l.includes('['));
  const l = largeur(police, lignes[n], taille, -0.02);
  const y = ligne(n) + 0.3 * taille;
  return {boucle: true, rayon: 0.065, arrive: [[2.4, 0.3, 2.5], [5.2, 1, 2.2], [5, y - 0.2, 1], [l - 2.7, y + 0.6 * taille, 0.3]], trace: tour(ovale([-4 + l / 2, y, 0.12], l / 2 + 0.22, 0.8 * taille, 60, 415))};
};

/** Il souligne, dans le prompt, le texte entre guillemets : c'est lui qu'il faut remplacer. */
const souligne = ({police, lignes, taille, ligne}: Lieux): Dessin => {
  const n = lignes.findIndex((l) => l.includes('«'));
  const [x, y] = [-4 + largeur(police, lignes[n], taille, -0.02), ligne(n) - 0.4 * taille]; // entre cette ligne et la suivante, sans toucher les lettres
  return {rayon: 0.055, arrive: [[2.4, 0.3, 2.5], [5.4, 1, 2.2], [5.6, y - 0.5, 1]], trace: regulier([[x + 0.12, y + 0.03, 0.1], [(x - 4) / 2, y - 0.01, 0.1], [-4.05, y + 0.02, 0.1]])};
};

/** Un élastique autour du bas de la plaque, à partir de la deuxième phrase du prompt : c'est ce morceau qu'il faut ajouter. */
const elastique = ({bas, lignes, taille, ligne}: Lieux): Dessin => {
  const n = lignes.findIndex((l, i) => i && /^\p{Lu}/u.test(l));
  const [x, y0, y1] = [4.55, bas - 0.03, ligne(n) + 1.04 * taille]; // entre cette ligne et celle d'avant, sans toucher les lettres
  const pts = coins([[x, y0, 0.6], [x, y1, 0.3], [-x, y1, 0.3], [-x, y0, 0.6]], 0.1);
  pts.push(pts[0]);
  // Sans `lisse`, qui bombe les longs côtés : celui du haut mordrait sur la ligne d'avant.
  return {boucle: true, rayon: 0.075, arrive: [[1.4, 0.3, 2.3]], trace: troncon(pts, 0, longueur(pts), 140).slice(0, -1)};
};

/** Une flèche vient de la droite et montre la première ligne à ajouter : la deuxième phrase du prompt. */
const fleche = ({police, lignes, taille, ligne}: Lieux): Dessin => {
  const n = lignes.findIndex((l, i) => i && /^\p{Lu}/u.test(l));
  const [x, y, l, h] = [-3.7 + largeur(police, lignes[n], taille, -0.02), ligne(n) + 0.3 * taille, 0.62, 0.3];
  const pointe = coins([[x + l, y, 0], [x + l, y + h, 0.08], [x, y, 0.08], [x + l, y - h, 0.08], [x + l, y - 0.03, 0]], 0.1, false);
  const pts = [...lisse([[5.5, y + 1.3, 0.5], [4.5, y + 0.2, 0.2], [x + 1.9, y - 0.02, 0.1], pointe[0]]), ...pointe.slice(1)];
  return {rayon: 0.065, arrive: [[2.4, 0.3, 2.5], [5.6, 1, 2.2], [6.6, y - 0.4, 1.4], [6.3, y + 1.3, 0.8]], trace: troncon(pts, 0, longueur(pts), 90)};
};

/** Un œil grand ouvert, au bout des deux premières lignes, plus courtes : quelqu'un qui regarde pour la première fois. D'un seul trait, l'iris touche la paupière du haut. */
const oeil = ({haut}: Lieux): Dessin => {
  const [x, y, z, l, h, r] = [2.72, haut - 1.1, 0.1, 1.42, 0.7, 0.5];
  const R = (l * l + h * h) / (2 * h);
  const coin = (Math.acos(l / R) * 180) / Math.PI;
  const paupiere = (sens: 1 | -1, de: number, a: number) => arc([x, y + sens * (h - R), z], R, R, de, a);
  return {boucle: true, rayon: 0.07, arrive: [[2.4, 0.3, 2.5], [5.6, 1, 2.2], [6, y - 0.6, 1.4], [5, y + 1, 0.6]], trace: tour([...arc([x, y + h - r, z], r, r, 90, 445), ...paupiere(1, 90, 180 - coin), ...paupiere(-1, coin - 180, -coin), ...paupiere(1, coin, 88)], 9)};
};

export const SIGNATURES = {cadre, signet, trombone, bulle, enveloppe, entoure, souligne, elastique, fleche, oeil};
