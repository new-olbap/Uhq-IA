import type {Material} from 'three';
import type {Pose} from '../acteurs';
import type {Film} from '../film';
import type {PlanPhrase, PlanPile} from '../types';
import {bande} from './bande';
import {barre} from './barre';
import {boucle} from './boucle';
import {choix} from './choix';
import {corrige} from './corrige';
import {devine} from './devine';
import {different} from './different';
import {echo} from './echo';
import {ecrit} from './ecrit';
import {efface} from './efface';
import {jette} from './jette';
import {questions} from './questions';
import {repete} from './repete';
import {taches} from './taches';
import {tri} from './tri';
import {vague} from './vague';

export type Phrase = {
  plan: PlanPhrase;
  de: number;
  a: number;
  lignes: {texte: string; taille: number; y: number; haut: number}[];
  mots: {
    mot: string;
    taille: number;
    x: number;
    y: number;
    z: number;
    dit: number; // l'image où la voix le dit
    l: number;
    fort: boolean;
    // Ce que le geste peut changer :
    vient?: number; // l'image où il arrive, si ce n'est pas quand la voix le dit
    bouge?: (f: number) => Pose; // ce qui s'ajoute à sa place
    pris?: boolean; // le geste le dessine lui-même
    matiere?: Material; // si sa couleur change
  }[];
};
/** Un geste ajoute à la phrase ce qui la rend unique, et rend ce qu'il faut faire à chaque image. */
export type Geste = (film: Film, phrase: Phrase) => (f: number) => void;

export const GESTES = {bande, barre, boucle, different, echo, ecrit, efface, jette, vague} as Record<PlanPhrase['geste'], Geste>;

/** Une scène de cartes joue plusieurs plans d'affilée, à partir du plan `i`, et rend leur nombre. */
export const PILES = {choix, corrige, devine, questions, repete, taches, tri} as Record<PlanPile['geste'], (film: Film, i: number) => number>;
