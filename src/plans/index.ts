import type {Film} from '../film';
import {PILES} from '../gestes';
import {voyage} from '../gestes/voyage';
import type {Plan, PlanPile, PlanPrompt} from '../types';
import {comparaison} from './comparaison';
import {fiche} from './fiche';
import {fin} from './fin';
import {phrase} from './phrase';
import {prompt} from './prompt';

/** Joue le plan `i`, et les suivants s'ils partagent son décor. Rend le nombre de plans joués. */
type Joue = (film: Film, i: number) => number;
const pile: Joue = (film, i) => PILES[(film.contenu.plans[i] as PlanPile).geste](film, i);
const champ: Joue = (film, i) => ((film.contenu.plans[i] as PlanPrompt).geste ? voyage : prompt)(film, i);
export const PLANS = {phrase, prompt: champ, comparaison, pile, fiche, fin} as Record<Plan['type'], Joue>;
