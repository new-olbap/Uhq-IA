import type {CSSProperties, ReactNode} from 'react';
import type {Forme, P} from './fil';
import {ARRIVEE, avance, mix, SORTIE} from './mouvement';
import {ajuste, CENTRE, ecrit, GAUCHE, largeur, MONDES, titre, type Police} from './style';
import type {Commun} from './types';

/**
 * La caméra : le point (x, y) du monde est montré à l'écran en (ex, ey).
 * L'angle de 0,03° au repos est invisible : sans lui, le navigateur accroche le texte aux pixels entiers et les mouvements lents tremblent.
 */
export type Vue = {x: number; y: number; zoom: number; angle: number; ex: number; ey: number};
export const FIXE: Vue = {...CENTRE, zoom: 1, angle: 0.03, ex: CENTRE.x, ey: CENTRE.y};

export const ecran = (v: Vue, [x, y]: P): P => {
  const a = (v.angle * Math.PI) / 180;
  const [dx, dy] = [(x - v.x) * v.zoom, (y - v.y) * v.zoom];
  return [v.ex + dx * Math.cos(a) - dy * Math.sin(a), v.ey + dx * Math.sin(a) + dy * Math.cos(a)];
};
export const formeEcran = (v: Vue, {x, y, l, h, rayon}: Forme): Forme => {
  const [ex, ey] = ecran(v, [x, y]);
  return {x: ex, y: ey, l: l * v.zoom, h: h * v.zoom, rayon: rayon === 'ovale' ? rayon : rayon * v.zoom};
};
export const entreVues = (a: Vue, b: Vue, t: number): Vue => ({
  x: mix(a.x, b.x, t),
  y: mix(a.y, b.y, t),
  zoom: a.zoom * (b.zoom / a.zoom) ** t,
  angle: mix(a.angle, b.angle, t),
  ex: mix(a.ex, b.ex, t),
  ey: mix(a.ey, b.ey, t),
});
/** Avance la caméra : le point `c` de l'écran glisse vers `vers`, tout grossit `k` fois. */
export const approche = (v: Vue, c: P, vers: P, k: number): Vue => ({
  ...v,
  zoom: v.zoom * k,
  ex: vers[0] + (v.ex - c[0]) * k,
  ey: vers[1] + (v.ey - c[1]) * k,
});

export const Monde = ({vue: v, children}: {vue: Vue; children: ReactNode}) => (
  <div style={{position: 'absolute', left: 0, top: 0, transformOrigin: '0 0', transform: `translate(${v.ex}px, ${v.ey}px) rotate(${v.angle}deg) scale(${v.zoom}) translate(${-v.x}px, ${-v.y}px)`}}>
    {children}
  </div>
);

export const Trace = ({pts, e, couleur}: {pts: P[]; e: number; couleur: string}) => (
  <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
    <path d={`M${pts.map((p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join('L')}`} fill="none" stroke={couleur} strokeWidth={e} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const flou = (px: number) => (px > 0.05 ? `blur(${px}px)` : undefined);

/** Un morceau de texte posé par le milieu de sa ligne. `ancre` : la part de sa largeur placée en x. */
export const Texte = ({x, y, police, couleur, ancre = 0, taille = 1, angle = 0, opacite = 1, flou: f = 0, children}: {
  x: number; y: number; police: Police; couleur: string; ancre?: number; taille?: number; angle?: number; opacite?: number; flou?: number; children: string;
}) =>
  opacite > 0.002 && (
    <div style={{...ecrit(police), position: 'absolute', left: 0, top: 0, transformOrigin: '0 0', transform: `translate(${x}px, ${y}px) rotate(${angle + 0.03}deg) scale(${taille}) translate(${-100 * ancre}%, 0)`, color: couleur, opacity: opacite, filter: flou(f)}}>
      {children}
    </div>
  );

/** Les mots montent un par un, du flou au net, puis repartent ensemble. Réglages : partie 4 du brief. */
export const Mots = ({texte, x, y, police, couleur, f, debut, fin = Infinity, pas = 3, interligne = 1.04, ancre = 0}: {
  texte: string; x: number; y: number; police: Police; couleur: string; f: number; debut: number; fin?: number; pas?: number; interligne?: number; ancre?: 0 | 0.5;
}) => {
  let rang = 0;
  const part = avance(f, fin, SORTIE);
  return texte.split('\n').map((ligne, i) => {
    let gauche = x - ancre * largeur(ligne, police);
    return ligne.split(' ').map((mot, j) => {
      const entre = avance(f, debut + pas * rang++, ARRIVEE);
      const ici = gauche;
      gauche += largeur(`${mot} `, police);
      return (
        <Texte key={`${i}-${j}`} x={ici} y={y + i * interligne * police.taille + 40 * (1 - entre) - 40 * part} police={police} couleur={couleur} opacite={Math.min(1, entre * 1.6) * (1 - part)} flou={12 * (1 - entre) + 12 * part}>
          {mot}
        </Texte>
      );
    });
  });
};

/** Un texte déjà coupé en lignes, qui arrivent l'une après l'autre. `pas` : la distance entre deux lignes. */
export const Paragraphe = ({lignes, x, y, pas, police, couleur, f, debut, opacite = 1}: {
  lignes: string[]; x: number; y: number; pas: number; police: Police; couleur: string; f: number; debut: number; opacite?: number;
}) =>
  lignes.map((ligne, i) => {
    const p = avance(f, debut + 1.5 * i, ARRIVEE);
    return (
      <Texte key={i} x={x} y={y + i * pas + 30 * (1 - p)} police={police} couleur={couleur} opacite={p * opacite} flou={10 * (1 - p)}>
        {ligne}
      </Texte>
    );
  });

/** Les titres d'une scène : celui de chaque plan chasse le précédent. `bas` : où s'arrête le dernier pied de lettre. */
export const Titres = ({plans, f, quitte, bas, max = 130}: {plans: (Commun & {titre?: string})[]; f: number; quitte: number; bas: number; max?: number}) =>
  plans.map(({titre: texte, debut, fin, fond}, i) => {
    if (!texte) return null;
    const lignes = texte.split('\n');
    const police = titre(ajuste(lignes, titre, max));
    return (
      <Mots key={debut} texte={texte} x={GAUCHE} y={bas - ((lignes.length - 1) * 1.04 + 0.35) * police.taille} police={police} couleur={MONDES[fond].encre} f={f} debut={debut ? debut * 30 - 4 : -99} fin={i === plans.length - 1 ? quitte : fin * 30 - 13} pas={2} />
    );
  });

export const Bloc = ({forme: {x, y, l, h, rayon}, couleur, flou: f = 0, opacite = 1, angle = 0, style, children}: {
  forme: Forme; couleur: string; flou?: number; opacite?: number; angle?: number; style?: CSSProperties; children?: ReactNode;
}) => (
  <div style={{position: 'absolute', left: x - l / 2, top: y - h / 2, width: l, height: h, borderRadius: rayon === 'ovale' ? '50%' : Math.min(rayon, l / 2, h / 2), background: couleur, opacity: opacite, filter: flou(f), transform: angle ? `rotate(${angle}deg)` : undefined, ...style}}>
    {children}
  </div>
);

/** Une coche dans un rond. `bord` : la couleur de l'anneau qui la détache de ce qu'il y a derrière. */
export const Coche = ({x, y = 0, taille, fond, trait, bord}: {x: number; y?: number; taille: number; fond: string; trait: string; bord?: string}) => (
  <svg width={84} height={84} viewBox="-42 -42 84 84" style={{position: 'absolute', left: x - 42, top: y - 42, transform: `scale(${taille})`}}>
    <circle r={36} fill={fond} stroke={bord} strokeWidth={10} />
    <path d="M-13 1L-4 11L14 -10" fill="none" stroke={trait} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const entreFormes = (a: Forme, b: Forme, t: number): Forme => ({
  x: mix(a.x, b.x, t),
  y: mix(a.y, b.y, t),
  l: mix(a.l, b.l, t),
  h: mix(a.h, b.h, t),
  rayon: a.rayon === 'ovale' || b.rayon === 'ovale' ? 'ovale' : mix(a.rayon, b.rayon, t),
});

/** Une scène : des plans du même type qui se suivent. Voici ce que chaque type doit savoir faire. */
export type Module<T> = {
  vue: (plans: T[], f: number) => Vue;
  fil: (plans: T[], f: number, depuis?: Depuis) => {pts: P[]; e: number; couleur?: string}; // le trait, dans le monde de la scène
  porte?: (plans: T[], f: number) => Forme; // ce qui reste à l'écran et devient la scène suivante
  surface?: (plans: T[], f: number) => P[]; // raccord « maree » : le niveau de l'eau, à l'écran
  axe?: (plans: T[]) => [P, P]; // raccord « coupe » : la ligne qui ouvre l'écran, à l'écran
  Image: (props: Props<T>) => ReactNode;
  Dessus?: (props: Props<T>) => ReactNode; // ce qui passe devant le trait
  Sons: (props: {plans: T[]}) => ReactNode;
};
/** Raccord « carte » : la forme et le trait de la scène d'avant, à l'écran. */
export type Depuis = {forme: Forme; trait: P[]};
/** `quitte` : l'image où la scène commence à partir. */
export type Props<T> = {plans: T[]; f: number; vue: Vue; plan: Vue; quitte: number; depuis?: Depuis};
