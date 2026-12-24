import {Easing} from 'remotion';

// Durées en images à 30 i/s et courbes : partie 4 du brief.
type Geste = {duree: number; courbe: (t: number) => number};
export const ARRIVEE: Geste = {duree: 12, courbe: Easing.bezier(0.16, 1, 0.3, 1)};
export const SORTIE: Geste = {duree: 8, courbe: Easing.bezier(0.7, 0, 0.84, 0)};
export const CAMERA: Geste = {duree: 22, courbe: Easing.bezier(0.65, 0, 0.35, 1)};

/** Ce qui est lourd tombe, de plus en plus vite. */
export const CHUTE: Geste = {duree: 9, courbe: (t) => t * t};

/** Avancement de 0 à 1 d'un geste commencé à l'image `debut`. */
export const avance = (f: number, debut: number, {duree, courbe}: Geste, d = duree) => courbe(Math.min(1, Math.max(0, (f - debut) / d)));

/** De 0 à 1 comme un objet sur un ressort : dépasse, revient, se pose. */
export const ressort = (f: number, debut: number, periode = 16, amorti = 0.32) => {
  const t = Math.max(0, f - debut) * ((2 * Math.PI) / periode);
  return 1 - Math.exp(-amorti * t) * Math.cos(t * Math.sqrt(1 - amorti ** 2));
};
/** Une bosse qui part de 0, monte à 1 et revient à 0. */
export const bosse = (f: number, debut: number, duree: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, (f - debut) / duree)));

/** Un nombre au hasard entre −1 et 1, toujours le même pour le même `j`. */
export const alea = (j: number) => (Math.sin(j * 127.1) * 43758.5) % 1;

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Une piste d'animation : des étapes (image, valeurs), reliées sans à-coup et sans jamais les dépasser. Une valeur absente ne change pas. */
export const piste = <V extends Record<string, number>>(depart: V) => {
  const etapes: [number, V][] = [];
  const pente = (i: number, k: keyof V) => {
    const p = (j: number) => ((etapes[j + 1][1][k] as number) - (etapes[j][1][k] as number)) / (etapes[j + 1][0] - etapes[j][0]);
    if (i === etapes.length - 1) return 0;
    if (i === 0) return p(0);
    const [a, b] = [p(i - 1), p(i)];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  return {
    va: (f: number, v: Partial<V> = {}) => {
      const [g, avant] = etapes.at(-1) ?? [-Infinity, depart];
      if (f <= g) throw new Error(`Étape ${f} placée après ${g}`);
      etapes.push([f, {...avant, ...v}]);
    },
    a: (f: number): V => {
      const i = etapes.findIndex(([g]) => g > f);
      if (i <= 0) return etapes.at(i)![1];
      const [[a, u], [b, v]] = [etapes[i - 1], etapes[i]];
      const [t, d] = [(f - a) / (b - a), b - a];
      const sortie = {} as Record<keyof V, number>;
      for (const k of Object.keys(depart) as (keyof V)[]) {
        sortie[k] = u[k] === v[k] ? u[k] : u[k] * (1 + 2 * t) * (1 - t) ** 2 + v[k] * t * t * (3 - 2 * t) + d * (pente(i - 1, k) * t * (1 - t) ** 2 - pente(i, k) * t * t * (1 - t));
      }
      return sortie as V;
    },
  };
};
