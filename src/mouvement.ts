import {Easing, useCurrentFrame, useVideoConfig} from 'remotion';

// Durées en images à 30 i/s et courbes : partie 4 du brief.
type Geste = {duree: number; courbe: (t: number) => number};
export const ARRIVEE: Geste = {duree: 12, courbe: Easing.bezier(0.16, 1, 0.3, 1)};
export const SORTIE: Geste = {duree: 8, courbe: Easing.bezier(0.7, 0, 0.84, 0)};
export const CAMERA: Geste = {duree: 22, courbe: Easing.bezier(0.65, 0, 0.35, 1)};
export const RACCORD: Geste = {duree: 24, courbe: CAMERA.courbe};
/** Une lettre avalée par la goutte du raccord : part doucement, arrive vite. */
export const ASPIRE: Geste = {duree: 13, courbe: Easing.bezier(0.45, 0.05, 0.8, 0.5)};

/** Image en cours à 30 i/s. Fractionnaire quand le rendu ajoute des sous-images pour les traînées. */
export const useImage = () => (useCurrentFrame() * 30) / useVideoConfig().fps;

/** Avancement de 0 à 1 d'un geste commencé à l'image `debut`. */
export const avance = (f: number, debut: number, {duree, courbe}: Geste) =>
  courbe(Math.min(1, Math.max(0, (f - debut) / duree)));

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
