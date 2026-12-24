import {Easing} from 'remotion';
import type {P} from '../fil';
import {avance, CAMERA, RACCORD, SORTIE} from '../mouvement';
import {boite, Phrase, type Mot} from '../plans/Phrase';
import {ecran, FIXE, Monde, Texte, type Module, type Vue} from '../scene';
import {Son} from '../sons';
import {inverse, largeur, MONDES, pied} from '../style';
import type {PlanPhrase} from '../types';

// Le mot fort flotte, flou, sur une eau dont le trait est la surface. Elle finit par tout recouvrir.
const depart = (plan: PlanPhrase) => plan.fin * 30 - RACCORD.avance;
const niveau = (plan: PlanPhrase, f: number) => {
  const {y, police} = boite(plan);
  const repos = y + pied(police) + 0.02 * police.taille;
  const creux = 100 * avance(f, depart(plan) - 22, {...CAMERA, duree: 13});
  // L'eau monte en accélérant et sort par le haut de l'écran.
  return repos + creux - (repos + 400) * avance(f, depart(plan) - 10, {duree: 18, courbe: Easing.bezier(0.5, 0, 0.85, 0.55)});
};
const houle = (plan: PlanPhrase, x: number, f: number) => {
  const t = f - plan.debut * 30;
  // Calme à la première image, où le mot doit se lire. Une vague passe à l'image 14, une seconde juste avant la marée.
  const force = 1 + 0.23 * Math.max(0, t) * Math.exp(-t / 14) + 1.2 * avance(f, depart(plan) - 18, {...CAMERA, duree: 16});
  return force * (22 * Math.sin(2 * Math.PI * (x / 520 - (t + 20) / 38)) + 8 * Math.sin(2 * Math.PI * (x / 270 - (t + 20) / 25) + 1.2));
};
const eau = (plan: PlanPhrase, f: number): P[] =>
  Array.from({length: 111}, (_, i) => {
    const x = -120 + 12 * i;
    return [x, niveau(plan, f) + houle(plan, x, f)];
  });
/** La caméra tangue comme sur un bateau. */
const tangage = ([plan]: PlanPhrase[], f: number): Vue => ({
  ...FIXE,
  angle: 0.03 + 0.9 * Math.sin((2 * Math.PI * (f - plan.debut * 30)) / 80),
  zoom: 1 + 0.0004 * (f - plan.debut * 30),
});

/** Les lettres suivent l'eau avec un peu de retard : quand elle monte trop vite, elles sont englouties. */
const Lettres = ({plan, mot: {mot, x, police}, f, couleur}: {plan: PlanPhrase; mot: Mot; f: number; couleur: string}) =>
  [...mot].map((lettre, i) => {
    const cx = x + largeur(mot.slice(0, i), police) + largeur(lettre, police) / 2;
    const flotte = (dx: number) => niveau(plan, f - 3) + houle(plan, cx + dx, f - 1);
    const pente = 0.8 * Math.atan2(flotte(50) - flotte(-50), 100);
    const p = pied(police); // la lettre pivote autour de son pied, posé sur l'eau
    return (
      <Texte key={i} x={cx + p * Math.sin(pente)} y={flotte(0) - p * Math.cos(pente)} police={police} couleur={couleur} ancre={0.5} angle={(pente * 180) / Math.PI} flou={12 + 2 * Math.sin(f / 9 + i)}>
        {lettre}
      </Texte>
    );
  });

export const vague: Module<PlanPhrase> = {
  vue: tangage,
  fil: ([plan], f) => ({pts: eau(plan, f), e: 22}),
  surface: (plans, f) => eau(plans[0], f).map((q) => ecran(tangage(plans, f), q)),
  Image: ({plans: [plan], f, vue}) => (
    <Monde vue={vue}>
      <Phrase plan={plan} f={f} quitte={Infinity} fort={(mot) => <Lettres key={mot.rang} plan={plan} mot={mot} f={f} couleur={MONDES[plan.fond].encre} />} />
    </Monde>
  ),
  // Ce qui trempe se voit encore à travers l'eau : sans sa queue, le « g » se lirait « q ».
  Dessus: ({plans: [plan], f, vue}) => (
    <Monde vue={vue}>
      <div style={{position: 'absolute', opacity: 0.45 * (1 - avance(f, depart(plan) - 12, SORTIE)), clipPath: `path("M${eau(plan, f).map(([x, y]) => `${x} ${y + 11}`).join('L')}L1200 2400L-120 2400Z")`, width: 1200, height: 2400}}>
        {boite(plan).mots.map((mot) => <Lettres key={mot.rang} plan={plan} mot={mot} f={f} couleur={MONDES[inverse(plan.fond)].encre} />)}
      </div>
    </Monde>
  ),
  Sons: ({plans: [plan]}) => (
    <>
      <Son nom="houle" a={plan.debut * 30 + 14} volume={0.16} />
      <Son nom="maree" a={depart(plan) + 4} volume={0.3} />
    </>
  ),
};
