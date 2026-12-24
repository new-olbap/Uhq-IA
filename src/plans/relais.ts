import type {Pose} from '../acteurs';
import type {Film} from '../film';
import {avance, CAMERA, mix} from '../mouvement';

/** La plaque laissée par la scène d'avant tourne sur elle-même, et au dos il y a la suivante. Rend la pose de la suivante, à chaque image. */
export const retourner = (film: Film, de: number, but: {y: number; l: number; h: number}): ((f: number) => Pose) => {
  const avant = film.relais;
  film.relais = undefined;
  if (!avant) return () => ({y: but.y});
  film.son('tourne', de + 3, 0.5);
  return (f) => {
    const t = avance(f, de - 6, CAMERA, 18);
    const u = Math.min(1, t * 2);
    const y = mix(avant.y, but.y, u);
    if (f >= de - 6) {
      avant.c.taille(mix(avant.l, but.l, u), mix(avant.h, but.h, u));
      film.pose(avant.c, {y, ry: Math.PI * t, o: t < 0.5 ? 1 : 0});
    }
    return {y, ry: Math.PI * (t - 1), o: t < 0.5 ? 0 : 1};
  };
};
