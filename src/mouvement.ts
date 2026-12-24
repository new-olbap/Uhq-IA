import {Easing, useCurrentFrame, useVideoConfig} from 'remotion';

// Durées en images à 30 i/s et courbes : partie 4 du brief.
type Geste = {duree: number; courbe: (t: number) => number};
export const ARRIVEE: Geste = {duree: 12, courbe: Easing.bezier(0.16, 1, 0.3, 1)};
export const SORTIE: Geste = {duree: 8, courbe: Easing.bezier(0.7, 0, 0.84, 0)};
export const CAMERA: Geste = {duree: 22, courbe: Easing.bezier(0.65, 0, 0.35, 1)};
/** Le passage d'une scène à la suivante : il commence `avance` images avant la fin et déborde un peu. */
export const RACCORD = {avance: 20, duree: 24};

/** Image en cours à 30 i/s. Le rendu calcule des sous-images et les fond ensemble : elles couvrent les trois quarts de l'image, comme un obturateur ouvert à 270°. */
export const useImage = () => {
  const n = useCurrentFrame();
  const sous = useVideoConfig().fps / 30;
  return Math.floor(n / sous) + (0.75 * (n % sous)) / sous;
};

/** Avancement de 0 à 1 d'un geste commencé à l'image `debut`. */
export const avance = (f: number, debut: number, {duree, courbe}: Geste) =>
  courbe(Math.min(1, Math.max(0, (f - debut) / duree)));

/** De 0 à 1 comme un objet qu'on lâche sur un ressort : dépasse, revient, se pose. */
export const ressort = (f: number, debut: number, periode = 16, amorti = 0.32) => {
  const t = Math.max(0, f - debut) * ((2 * Math.PI) / periode);
  return 1 - Math.exp(-amorti * t) * Math.cos(t * Math.sqrt(1 - amorti ** 2));
};

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
