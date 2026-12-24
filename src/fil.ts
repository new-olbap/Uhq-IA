// Le trait : une seule ligne continue, tirée du logo, qui traverse toute la vidéo et devient chaque chose.
import {mix} from './mouvement';

export type P = [number, number];
/** Un rectangle arrondi, ou un ovale. (x, y) est son centre. */
export type Forme = {x: number; y: number; l: number; h: number; rayon: number | 'ovale'};

const melange = (a: P, b: P, t: number): P => [mix(a[0], b[0], t), mix(a[1], b[1], t)];

export const courbe = (a: P, b: P, c: P, d: P, n = 48): P[] =>
  Array.from({length: n + 1}, (_, i) => {
    const t = i / n;
    const [ab, bc, cd] = [melange(a, b, t), melange(b, c, t), melange(c, d, t)];
    return melange(melange(ab, bc, t), melange(bc, cd, t), t);
  });

export const droite = (a: P, b: P, n = 24): P[] => Array.from({length: n + 1}, (_, i) => melange(a, b, i / n));

/** Arc d'ellipse, angles en degrés, 0 à droite, 90 en bas. */
export const arc = (x: number, y: number, rx: number, ry: number, de: number, a: number, n = Math.ceil(Math.abs(a - de) / 3)): P[] =>
  Array.from({length: n + 1}, (_, i) => {
    const angle = (mix(de, a, i / n) * Math.PI) / 180;
    return [x + rx * Math.cos(angle), y + ry * Math.sin(angle)];
  });

/** Contour fermé d'une forme, écarté de `marge`, en partant du haut et vers la droite. */
export const contour = ({x, y, l, h, rayon}: Forme, marge = 0): P[] => {
  const [a, b] = [l / 2 + marge, h / 2 + marge];
  if (rayon === 'ovale') return arc(x, y, a, b, -90, 270);
  const r = Math.min(rayon + marge, a, b);
  return [
    [x, y - b],
    ...arc(x + a - r, y - b + r, r, r, -90, 0),
    ...arc(x + a - r, y + b - r, r, r, 0, 90),
    ...arc(x - a + r, y + b - r, r, r, 90, 180),
    ...arc(x - a + r, y - b + r, r, r, 180, 270),
    [x, y - b],
  ];
};

/** La distance depuis le départ, en chaque point du trait. */
const cumul = (pts: P[]) => {
  const s = [0];
  for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return s;
};
export const longueur = (pts: P[]) => cumul(pts).at(-1)!;

/** Le morceau d'un trait entre deux distances depuis son départ. */
export const troncon = (pts: P[], de: number, a: number): P[] => {
  const s = cumul(pts);
  const total = s.at(-1)!;
  const point = (d: number): P => {
    const k = Math.min(total, Math.max(0, d));
    const i = Math.max(1, s.findIndex((v) => v >= k));
    return melange(pts[i - 1], pts[i], s[i] === s[i - 1] ? 0 : (k - s[i - 1]) / (s[i] - s[i - 1]));
  };
  return [point(de), ...pts.filter((_, i) => s[i] > de && s[i] < a), point(a)];
};

/** Le point à la distance `d` du départ, et la direction du trait à cet endroit, en radians. */
export const position = (pts: P[], d: number): {x: number; y: number; angle: number} => {
  const [[x0, y0], ...reste] = troncon(pts, d - 6, d + 6);
  const [x1, y1] = reste.at(-1)!;
  return {x: (x0 + x1) / 2, y: (y0 + y1) / 2, angle: Math.atan2(y1 - y0, x1 - x0)};
};

/** Repart du point du contour fermé le plus proche de `p`. */
export const depuis = (pts: P[], [x, y]: P): P[] => {
  const d = pts.map((q) => Math.hypot(q[0] - x, q[1] - y));
  const i = d.indexOf(Math.min(...d));
  return [...pts.slice(i), ...pts.slice(1, i + 1)];
};

const sens = (a: P, b: P): P => {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
};

/** Relie deux traits sans angle : on quitte le premier et on aborde le second dans leur direction. */
export const relier = (a: P[], b: P[], force = 0.5): P[] => {
  const [fin, debut] = [a.at(-1)!, b[0]];
  // Le premier point assez loin : un contour peut commencer par deux points confondus. Un trait qui vient de naître n'en a pas.
  const loin = (pts: P[], [x, y]: P) => pts.find((p) => Math.hypot(p[0] - x, p[1] - y) > 1) ?? pts.at(-1)!;
  const [ta, tb] = [sens(loin([...a].reverse(), fin), fin), sens(debut, loin(b, debut))];
  const d = Math.hypot(debut[0] - fin[0], debut[1] - fin[1]);
  const k = force * d;
  return courbe(fin, [fin[0] + ta[0] * k, fin[1] + ta[1] * k], [debut[0] - tb[0] * k, debut[1] - tb[1] * k], debut, Math.max(64, Math.ceil(d / 16)));
};

/** Met des traits bout à bout, reliés sans angle. */
export const enchainer = (formes: P[][], force?: number): P[] =>
  formes.reduce((tout, forme) => [...tout, ...relier(tout, forme, force), ...forme]);

/** Le trait file de la première forme à la dernière : la tête part devant, la queue suit. À 0 il est la première, à 1 la dernière. */
export const passe = (formes: P[][], tete: number, queue: number, force?: number): P[] => {
  const [a, b] = [formes[0], formes.at(-1)!];
  if (tete >= 1 && queue >= 1) return b;
  if (tete <= 0 && queue <= 0) return a;
  const chemin = enchainer(formes, force);
  const total = longueur(chemin);
  return troncon(chemin, mix(0, total - longueur(b), queue), mix(longueur(a), total, tete));
};

/** Le trait se déforme sur place, point par point. */
export const fondre = (a: P[], b: P[], t: number, n = 160): P[] => {
  const regulier = (pts: P[]) => {
    const l = longueur(pts);
    return Array.from({length: n + 1}, (_, i) => troncon(pts, (l * i) / n, (l * i) / n)[0]);
  };
  if (t <= 0) return a;
  if (t >= 1) return b;
  const [p, q] = [regulier(a), regulier(b)];
  return p.map((v, i) => melange(v, q[i], t));
};

/** Ligne centrale du logo, mesurée sur le fichier du client (1080 × 1080, trait de 62 px). Finit par la queue. */
export const LOGO = {
  taille: 1080,
  epaisseur: 62,
  trace: [
    ...arc(540, 540, 226, 226, 47, 360),
    ...courbe([766, 540], [766, 574.6], [742.4, 601], [703, 601], 16),
    ...courbe([703, 601], [663.6, 601], [640, 574.6], [640, 540], 16),
    ...arc(540, 540, 100, 100, 360, 90),
    ...courbe([540, 640], [640, 640], [700, 700], [800, 800]),
  ],
};
/** Le tracé du logo, posé avec son centre en (x, y) et agrandi `k` fois. */
export const logo = (x: number, y: number, k: number): P[] => LOGO.trace.map(([a, b]) => [x + (a - 540) * k, y + (b - 540) * k]);
