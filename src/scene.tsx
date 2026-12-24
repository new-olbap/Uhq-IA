import type {ReactNode} from 'react';
import {mix} from './mouvement';
import {CENTRE, NOIR} from './style';

/** La caméra : le point (x, y) du monde est posé au centre de la zone libre. */
export type Vue = {x: number; y: number; zoom: number};

export const ecran = (vue: Vue, x: number, y: number) => ({
  x: CENTRE.x + (x - vue.x) * vue.zoom,
  y: CENTRE.y + (y - vue.y) * vue.zoom,
});

/** Rotation invisible : sans elle, le navigateur accroche le texte aux pixels entiers et les mouvements lents tremblent. */
export const SANS_ACCROCHE = 'rotate(0.03deg)';

export const Monde = ({vue, children}: {vue: Vue; children: ReactNode}) => (
  <div
    style={{
      position: 'absolute',
      left: 0,
      top: 0,
      transformOrigin: '0 0',
      transform: `translate(${CENTRE.x}px, ${CENTRE.y}px) ${SANS_ACCROCHE} scale(${vue.zoom}) translate(${-vue.x}px, ${-vue.y}px)`,
    }}
  >
    {children}
  </div>
);

/** L'objet corail qui reste d'un plan à l'autre. (x, y) est son centre, en px à l'écran. */
export type Forme = {x: number; y: number; l: number; h: number};

/**
 * Soude tout ce qu'elle contient comme un liquide. `prise` de 0 (rien) à 1 (liquide) :
 * les bords flous durcissent, et deux formes floues qui se touchent n'en font plus qu'une.
 */
export const Liquide = ({prise, children}: {prise: number; children: ReactNode}) => {
  const force = mix(1, 14, prise);
  const seuil = mix(0.5, 0.34, prise);
  return (
    <div style={{position: 'absolute', inset: 0, filter: prise > 0 ? 'url(#liquide)' : undefined}}>
      <svg width={0} height={0} style={{position: 'absolute'}}>
        <filter id="liquide" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feColorMatrix values={`1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${force} ${0.5 - force * seuil}`} />
        </filter>
      </svg>
      {children}
    </div>
  );
};

/** `ombre` : assombrit ce qui passe derrière. */
export const Bloc = ({x, y, l, h, rayon = Math.min(l, h) / 2, flou = 0, couleur, ombre}: Forme & {rayon?: number; flou?: number; couleur: string; ombre?: boolean}) => (
  <div
    style={{
      position: 'absolute',
      left: x - l / 2,
      top: y - h / 2,
      width: l,
      height: h,
      borderRadius: rayon,
      background: couleur,
      boxShadow: ombre ? `0 0 50px 14px ${NOIR}` : undefined,
      filter: flou > 0.05 ? `blur(${flou}px)` : undefined,
    }}
  />
);
