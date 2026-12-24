import type {Film} from '../film';
import type {PlanPhrase} from '../types';
import {vague} from './vague';

export type Phrase = {
  plan: PlanPhrase;
  de: number;
  a: number;
  lignes: {texte: string; taille: number; y: number; haut: number}[];
  mots: {mot: string; taille: number; x: number; y: number; z: number; dit: number; l: number; fort: boolean}[];
};
/** Un geste ajoute à la phrase ce qui la rend unique, et rend ce qu'il faut faire à chaque image. */
export type Geste = (film: Film, phrase: Phrase) => (f: number) => void;

export const GESTES = {vague} as Record<PlanPhrase['geste'], Geste>;
