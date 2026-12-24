import type {P} from '../fil';
import {avance, CAMERA, RACCORD, SORTIE} from '../mouvement';
import {boite, Phrase} from '../plans/Phrase';
import {FIXE, Monde, Texte, type Module} from '../scene';
import {Son} from '../sons';
import {largeur, MONDES} from '../style';
import type {PlanPhrase} from '../types';

// Le trait tourne en rond, sans fin, comme quelqu'un qui réexplique. Puis il se tend d'un coup.
const Y = 1230;
const RAYON = 150;
const PAS = 168;
const VITESSE = 0.27; // radians par image
const tension = (plan: PlanPhrase) => plan.fin * 30 - RACCORD.avance - 14;

const spires = (plan: PlanPhrase, f: number): P[] => {
  const t = f - plan.debut * 30;
  const d = f - tension(plan);
  const r = RAYON * (1 - avance(f, tension(plan), {duree: 7, courbe: (x) => x ** 2}));
  const corde = d > 7 ? 60 * Math.exp((7 - d) / 5) * Math.sin((d - 7) * 1.5) : 0; // tendue, elle vibre
  return Array.from({length: 760}, (_, i) => {
    const a = i / 11;
    const x = -190 + (PAS * a) / (2 * Math.PI);
    return [x + r * Math.sin(a - VITESSE * t), Y - r * Math.cos(a - VITESSE * t) + corde * Math.sin((Math.PI * x) / 1080)];
  });
};

export const ressort: Module<PlanPhrase> = {
  vue: ([plan], f) => ({...FIXE, zoom: 1 + 0.0005 * (f - plan.debut * 30)}),
  fil: ([plan], f) => ({pts: spires(plan, f), e: 24}),
  Image: ({plans: [plan], f, vue, quitte}) => {
    const t = f - plan.debut * 30;
    const {x, l, y} = boite(plan);
    const part = avance(f, quitte, SORTIE);
    // Chaque tour du trait passe sous le mot et le fait sauter, lettre après lettre.
    const saut = 26 * (1 - avance(f, tension(plan), {...CAMERA, duree: 6}));
    return (
      <Monde vue={vue}>
        <Phrase
          plan={plan}
          f={f}
          quitte={quitte}
          fort={({mot, police, rang}) =>
            [...mot].map((lettre, i) => {
              const cx = x - l / 2 + largeur(mot.slice(0, i), police) + largeur(lettre, police) / 2;
              const bond = Math.max(0, Math.cos((2 * Math.PI * cx) / (PAS * 3) - VITESSE * t)) ** 3;
              return (
                <Texte key={`${rang}-${i}`} x={cx} y={y - saut * bond - 40 * part} police={police} couleur={MONDES[plan.fond].encre} ancre={0.5} opacite={1 - part} flou={12 * part}>
                  {lettre}
                </Texte>
              );
            })
          }
        />
      </Monde>
    );
  },
  Sons: ({plans: [plan]}) => (
    <>
      <Son nom="houle" a={plan.debut * 30 + 18} volume={0.12} />
      <Son nom="corde" a={tension(plan) + 7} volume={0.3} />
    </>
  ),
};
