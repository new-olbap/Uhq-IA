import {loadFont} from '@remotion/fonts';
import {staticFile} from 'remotion';

export const NOIR = '#111113';
export const BLANC = '#F7F7F5';
export const CORAIL = '#FF5A3C';

/** Centre de la zone que l'interface de TikTok laisse libre (x 80 à 940, y 200 à 1500). */
export const CENTRE = {x: 510, y: 850};

export const PHRASE = '700 130px "Space Grotesk"';
export const PROMPT = '500 40px Inter';

export const polices = Promise.all([
  loadFont({family: 'Space Grotesk', weight: '700', url: staticFile('polices/SpaceGrotesk-Bold.ttf')}),
  loadFont({family: 'Inter', weight: '500', url: staticFile('polices/Inter-Medium.otf')}),
]);

const ctx = document.createElement('canvas').getContext('2d')!;
/** Largeur du texte en px. À n'appeler qu'une fois les polices chargées. */
export const largeur = (texte: string, police: string) => {
  ctx.font = police;
  return ctx.measureText(texte).width;
};

/** Boîte d'encre d'un mot, mesurée depuis le milieu de sa ligne. */
export const encre = (texte: string, police: string) => {
  ctx.font = police;
  const m = ctx.measureText(texte);
  const base = (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
  return {l: m.width, haut: base - m.actualBoundingBoxAscent, bas: base + m.actualBoundingBoxDescent};
};
