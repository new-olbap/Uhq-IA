// Le fil : une seule ligne continue, tirée du logo, qui traverse tout le décor. Ici, ses chemins dans l'espace.
export type P = [number, number, number];

export const melange = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const ecart = (a: P, b: P) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);

export const courbe = (a: P, b: P, c: P, d: P, n = 48): P[] =>
  Array.from({length: n + 1}, (_, i) => {
    const t = i / n;
    const [ab, bc, cd] = [melange(a, b, t), melange(b, c, t), melange(c, d, t)];
    return melange(melange(ab, bc, t), melange(bc, cd, t), t);
  });

/** Une courbe souple qui passe par tous les points. */
export const lisse = (pts: P[], n = 20): P[] =>
  pts.slice(1).flatMap((c, i) => {
    const [a, b, d] = [pts[i - 1] ?? melange(pts[i], c, -1), pts[i], pts[i + 2] ?? melange(pts[i], c, 2)];
    const k = 0.5 * ecart(b, c);
    const sens = (p: P, q: P): P => melange([0, 0, 0], [q[0] - p[0], q[1] - p[1], q[2] - p[2]], 1 / (ecart(p, q) || 1));
    // La direction en un point penche vers son voisin le plus proche : pas de boucle parasite.
    const tour = (p: P, m: P, q: P): P => sens([0, 0, 0], melange(sens(p, m), sens(m, q), ecart(p, m) / (ecart(p, m) + ecart(m, q))));
    const [s, e] = [tour(a, b, c), tour(b, c, d)];
    return courbe(b, [b[0] + (s[0] * k * 2) / 3, b[1] + (s[1] * k * 2) / 3, b[2] + (s[2] * k * 2) / 3], [c[0] - (e[0] * k * 2) / 3, c[1] - (e[1] * k * 2) / 3, c[2] - (e[2] * k * 2) / 3], c, n).slice(i ? 1 : 0);
  });

/** Arc d'ellipse face à la caméra, angles en degrés, 0 à droite, 90 en haut. */
export const arc = ([x, y, z]: P, rx: number, ry: number, de: number, a: number, n = Math.ceil(Math.abs(a - de) / 5)): P[] =>
  Array.from({length: n + 1}, (_, i) => {
    const w = ((de + ((a - de) * i) / n) * Math.PI) / 180;
    return [x + rx * Math.cos(w), y + ry * Math.sin(w), z];
  });

/** La distance depuis le départ, en chaque point. */
const cumul = (pts: P[]) => {
  const s = [0];
  for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + ecart(pts[i - 1], pts[i]));
  return s;
};
export const longueur = (pts: P[]) => cumul(pts).at(-1)!;

/** `n` points à égale distance entre deux distances depuis le départ. */
export const troncon = (pts: P[], de: number, a: number, n: number): P[] => {
  const s = cumul(pts);
  let i = 1;
  return Array.from({length: n}, (_, k) => {
    const d = Math.min(s.at(-1)!, Math.max(0, de + ((a - de) * k) / (n - 1)));
    while (i < pts.length - 1 && s[i] < d) i++;
    return melange(pts[i - 1], pts[i], s[i] > s[i - 1] ? (d - s[i - 1]) / (s[i] - s[i - 1]) : 0);
  });
};

/** Ligne centrale du logo, mesurée sur le fichier du client (1080 × 1080, trait de 62 px). Le centre est à 0, une unité = la taille du fichier. */
const plat = (pts: P[]): P[] => pts.map(([x, y]) => [(x - 540) / 1080, (540 - y) / 1080, 0]);
export const LOGO = {
  epaisseur: 62 / 1080,
  trace: plat([
    ...arc([540, 540, 0], 226, 226, 47, 360),
    ...courbe([766, 540, 0], [766, 574.6, 0], [742.4, 601, 0], [703, 601, 0], 16),
    ...courbe([703, 601, 0], [663.6, 601, 0], [640, 574.6, 0], [640, 540, 0], 16),
    ...arc([540, 540, 0], 100, 100, 360, 90),
    ...courbe([540, 640, 0], [640, 640, 0], [700, 700, 0], [800, 800, 0]),
  ]),
};
