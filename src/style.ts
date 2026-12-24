import {loadFont} from '@remotion/fonts';
import type {CSSProperties} from 'react';
import {staticFile} from 'remotion';
import type {Fond} from './types';

export const NOIR = '#111113';
export const BLANC = '#F7F7F5';
export const CORAIL = '#FF5A3C';
/** Chaque monde : sa couleur, celle de son encre, un gris pour ce qu'on ne regarde plus, et la couleur du trait. */
export const MONDES: Record<Fond, {fond: string; encre: string; gris: string; trait: string}> = {
  papier: {fond: BLANC, encre: NOIR, gris: '#DEDEDA', trait: CORAIL},
  encre: {fond: NOIR, encre: BLANC, gris: '#2C2C30', trait: CORAIL},
  corail: {fond: CORAIL, encre: NOIR, gris: '#FF8B74', trait: BLANC},
};
export const inverse = (fond: Fond): Fond => (fond === 'encre' ? 'papier' : 'encre');

/** Centre de la zone que l'interface de TikTok laisse libre (x 80 à 940, y 200 à 1500). */
export const CENTRE = {x: 510, y: 850};
export const GAUCHE = 80;
export const LARGEUR = 830; // la marge restante laisse la caméra avancer sans sortir de la zone libre

export type Police = {famille: 'Space Grotesk' | 'Inter'; graisse: number; taille: number; serre: number};
export const titre = (taille: number): Police => ({famille: 'Space Grotesk', graisse: 700, taille, serre: -0.03});
export const corps = (taille: number): Police => ({famille: 'Inter', graisse: 500, taille, serre: -0.02});

export const polices = Promise.all([
  loadFont({family: 'Space Grotesk', weight: '700', url: staticFile('polices/SpaceGrotesk-Bold.ttf')}),
  loadFont({family: 'Inter', weight: '500', url: staticFile('polices/Inter-Medium.otf')}),
]);

/** Le texte est posé par le milieu de sa ligne : `top` est ce milieu. */
export const ecrit = ({famille, graisse, taille, serre}: Police): CSSProperties => ({
  font: `${graisse} ${taille}px/0 "${famille}"`,
  letterSpacing: `${serre * taille}px`,
  textRendering: 'geometricPrecision',
  whiteSpace: 'pre',
});

const ctx = document.createElement('canvas').getContext('2d')!;
const mesure = (texte: string, {famille, graisse, taille, serre}: Police) => {
  ctx.font = `${graisse} ${taille}px "${famille}"`;
  ctx.letterSpacing = `${serre * taille}px`;
  return ctx.measureText(texte);
};
/** Largeur du texte en px. À n'appeler qu'une fois les polices chargées. */
export const largeur = (texte: string, police: Police) => mesure(texte, police).width;
/** Du milieu de la ligne jusqu'au pied des lettres. */
export const pied = (police: Police) => {
  const m = mesure('x', police);
  return (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
};
/** La plus grande taille, jusqu'à `max`, pour que ces lignes tiennent dans `place`. */
export const ajuste = (lignes: string[], police: (taille: number) => Police, max: number, place = LARGEUR) =>
  Math.min(max, ...lignes.map((ligne) => (place / largeur(ligne, police(100))) * 100));

/** Coupe un texte en lignes qui tiennent dans `place`. */
export const couper = (texte: string, police: Police, place: number) =>
  texte.split('\n').flatMap((bloc) =>
    bloc.split(' ').reduce<string[]>((lignes, mot) => {
      const essai = lignes.length ? `${lignes.at(-1)} ${mot}` : mot;
      if (!lignes.length || largeur(essai, police) > place) lignes.push(mot);
      else lignes[lignes.length - 1] = essai;
      return lignes;
    }, [])
  );
