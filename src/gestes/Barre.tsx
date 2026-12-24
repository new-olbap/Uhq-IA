import {droite, passe, type P} from '../fil';
import {avance, CAMERA, mix, RACCORD} from '../mouvement';
import {placer, Phrase} from '../plans/Phrase';
import {FIXE, Monde, type Module} from '../scene';
import {Son} from '../sons';
import {largeur} from '../style';
import type {PlanPhrase} from '../types';

// Le trait attend sous la phrase, remonte et la raye. L'écran s'ouvrira le long de la rature.
const [A, B]: P[] = [[52, 985], [985, 715]];
const raye = (plan: PlanPhrase) => mix(plan.debut * 30, plan.fin * 30 - RACCORD.avance, 0.52);

export const barre: Module<PlanPhrase> = {
  vue: ([plan], f) => {
    const t = f - raye(plan);
    return {...FIXE, zoom: 1 + 0.0004 * (f - plan.debut * 30), angle: 0.03 + (t > 0 ? 1.3 * Math.exp(-t / 6) * Math.sin(t / 2.2) : 0)};
  },
  fil: ([plan], f) => {
    const t = f - raye(plan);
    const mots = placer(plan);
    const {x, y, police, mot} = mots.at(-1)!;
    const sous = y + 0.62 * police.taille;
    const attend = droite([x + largeur(mot, police), sous + 5 * Math.sin(f / 9)], [80, sous - 5 * Math.sin(f / 9)]);
    return {pts: passe([attend, droite(A, B)], avance(t, -5, {...CAMERA, duree: 12}), avance(t, -2, {...CAMERA, duree: 12}), 0.6), e: mix(20, 30, avance(t, 0, CAMERA))};
  },
  axe: () => [A, B],
  Image: ({plans: [plan], f, vue}) => (
    <Monde vue={vue}>
      <Phrase plan={plan} f={f} quitte={Infinity} />
    </Monde>
  ),
  Sons: ({plans: [plan]}) => (
    <>
      <Son nom="titre" a={plan.debut * 30 - 4} volume={0.24} />
      <Son nom="tranche" a={raye(plan) + 2} volume={0.36} />
      <Son nom="plonge" a={plan.fin * 30 - 4} volume={0.24} />
    </>
  ),
};
