import type {Film} from '../film';
import type {Plan} from '../types';
import {comparaison} from './comparaison';
import {fin} from './fin';
import {phrase} from './phrase';
import {prompt} from './prompt';

/** Joue le plan `i`, et les suivants s'ils partagent son décor. Rend le nombre de plans joués. */
type Joue = (film: Film, i: number) => number;
export const PLANS = {phrase, prompt, comparaison, fin} as Record<Plan['type'], Joue>;
