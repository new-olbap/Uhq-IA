import type {Film} from '../film';
import {PILES} from '../gestes';
import type {Plan, PlanPile} from '../types';
import {comparaison} from './comparaison';
import {fiche} from './fiche';
import {fin} from './fin';
import {phrase} from './phrase';
import {prompt} from './prompt';

/** Joue le plan `i`, et les suivants s'ils partagent son décor. Rend le nombre de plans joués. */
type Joue = (film: Film, i: number) => number;
const pile: Joue = (film, i) => PILES[(film.contenu.plans[i] as PlanPile).geste](film, i);
export const PLANS = {phrase, prompt, comparaison, pile, fiche, fin} as Record<Plan['type'], Joue>;
