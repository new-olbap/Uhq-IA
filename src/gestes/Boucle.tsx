import {Easing} from 'remotion';
import {arc, courbe, enchainer, longueur, troncon, type P} from '../fil';
import {avance, CAMERA, mix} from '../mouvement';
import {boite, Phrase} from '../plans/Phrase';
import {FIXE, Monde, Texte, type Module} from '../scene';
import {Son} from '../sons';
import {MONDES} from '../style';
import type {PlanPhrase} from '../types';

// Un lasso : la corde tombe du haut de l'écran et sa boucle attrape le mot fort. La boucle devient la porte.
const ovale = (plan: PlanPhrase) => {
  const {x, y, l, police} = boite(plan);
  return {x, y: y + 4, l: l + 76, h: police.taille + 108, rayon: 'ovale' as const};
};
const FERME = 30; // l'image où la boucle se referme
/** La corde tire deux fois d'un coup sec : le mot est bien attrapé. */
const tire = (t: number) => [FERME, FERME + 18].reduce((dy, d) => dy - (t > d ? 34 * Math.exp((d - t) / 6) * Math.sin((t - d) / 3.2) : 0), 0);
const chemin = (plan: PlanPhrase, t: number): P[] => {
  const {x, l, h} = ovale(plan);
  const y = ovale(plan).y + tire(t);
  // La corde balance encore un peu après le lancer.
  const vent = 46 * Math.exp(-t / 40) * Math.sin(t / 7) + 12 * Math.sin(t / 19);
  const corde = courbe([700 - vent, -90], [1130 + vent, 150], [1020 + 2 * vent, 420], [780 + vent, y - 330]);
  return enchainer([corde, arc(x, y, l / 2, h / 2, -72, 312)], 0.62);
};

export const boucle: Module<PlanPhrase> = {
  vue: ([plan], f) => {
    const t = f - plan.debut * 30;
    return {...FIXE, zoom: 1 + 0.0004 * t, angle: 0.03 - 1.2 * (1 - avance(t, 0, {...CAMERA, duree: 50}))};
  },
  fil: ([plan], f) => {
    const t = f - plan.debut * 30;
    const pts = chemin(plan, t);
    // Déjà lancé à la première image, il ralentit en fermant la boucle.
    const tete = mix(0.2, 1, avance(t, -5, {duree: FERME + 7, courbe: Easing.bezier(0.4, 0.1, 0.3, 1)}));
    return {pts: troncon(pts, 0, longueur(pts) * tete), e: 22};
  },
  porte: ([plan], f) => ({...ovale(plan), y: ovale(plan).y + tire(f - plan.debut * 30)}),
  Image: ({plans: [plan], f, vue, quitte}) => {
    const t = f - plan.debut * 30;
    const {x, y} = boite(plan);
    return (
      <Monde vue={vue}>
        <Phrase
          plan={plan}
          f={f}
          quitte={quitte}
          fort={(mot) => {
            // Serré par la boucle, le mot fort gonfle puis se pose.
            const k = 1 + 0.05 * Math.sin(Math.PI * avance(t, FERME - 6, {duree: 20, courbe: Easing.out(Easing.quad)}));
            return (
              <Texte key={mot.rang} x={x + (mot.x - x) * k} y={y + tire(t)} police={mot.police} couleur={MONDES[plan.fond].encre} taille={k}>
                {mot.mot}
              </Texte>
            );
          }}
        />
      </Monde>
    );
  },
  Sons: ({plans: [plan]}) => (
    <>
      <Son nom="trait" a={plan.debut * 30 + 13} volume={0.3} />
      <Son nom="corde" a={plan.debut * 30 + FERME + 3} volume={0.16} />
      <Son nom="corde" a={plan.debut * 30 + FERME + 21} volume={0.12} />
    </>
  ),
};
