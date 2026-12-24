import {Fragment} from 'react';
import {Easing} from 'remotion';
import type {P} from '../fil';
import {ARRIVEE, avance, CAMERA, RACCORD} from '../mouvement';
import {ecran, FIXE, Monde, Texte, type Module, type Vue} from '../scene';
import {Son} from '../sons';
import {ajuste, CENTRE, GAUCHE, largeur, MONDES, pied, titre, type Police} from '../style';
import type {PlanPhrase} from '../types';

type Place = {mot: string; x: number; y: number; police: Police; fort: boolean; rang: number};

/** Trois lignes au plus, serrées à gauche. Le mot fort, seul sur sa ligne, prend toute la largeur. */
export const placer = (plan: PlanPhrase): Place[] => {
  const lignes = plan.texte.split('\n');
  const normale = ajuste(lignes.filter((l) => l !== plan.motFort), titre, 150);
  const tailles = lignes.map((l) => (l === plan.motFort ? ajuste([l], titre, 270) : normale));
  let y = CENTRE.y - tailles.reduce((a, b) => a + b, 0) / 2;
  let rang = 0;
  return lignes.flatMap((ligne, i) => {
    const police = titre(tailles[i]);
    y += tailles[i];
    let x = GAUCHE;
    return ligne.split(' ').map((mot) => {
      const place = {mot, x, y: y - tailles[i] / 2, police, fort: plan.motFort.split(' ').includes(mot), rang: rang++};
      x += largeur(`${mot} `, police);
      return place;
    });
  });
};
const fort = (plan: PlanPhrase) => placer(plan).filter((m) => m.fort);

// --- vague : le mot fort flotte, flou, sur une eau qui finit par tout recouvrir
const depart = (plan: PlanPhrase) => plan.fin * 30 - RACCORD.avance;
const niveau = (plan: PlanPhrase, f: number) => {
  const [mot] = fort(plan);
  const repos = mot.y + pied(mot.police) + 0.02 * mot.police.taille;
  const creux = 100 * avance(f, depart(plan) - 22, {...CAMERA, duree: 13});
  // L'eau monte en accélérant et sort par le haut de l'écran.
  return repos + creux - (repos + 400) * avance(f, depart(plan) - 10, {duree: 18, courbe: Easing.bezier(0.5, 0, 0.85, 0.55)});
};
const houle = (plan: PlanPhrase, x: number, f: number) => {
  // Une première vague au début, une seconde juste avant la marée.
  const force = 1 + 1.3 * Math.exp(-(f - plan.debut * 30) / 14) + 1.2 * avance(f, depart(plan) - 18, {...CAMERA, duree: 16});
  return force * (22 * Math.sin(2 * Math.PI * (x / 520 - f / 38)) + 8 * Math.sin(2 * Math.PI * (x / 270 - f / 25) + 1.2));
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

export const phrase: Module<PlanPhrase> = {
  vue: tangage,
  fil: ([plan], f) => ({pts: eau(plan, f), e: 22}),
  surface: (plans, f) => eau(plans[0], f).map((q) => ecran(tangage(plans, f), q)),
  Image: ({plans, f, vue}) => (
    <Monde vue={vue}>
      {plans.map((plan) =>
        placer(plan).map(({mot, x, y, police, fort: estFort, rang}) => {
          const debut = plan.debut * 30;
          const entre = debut ? avance(f, debut - 8 + 3 * rang, ARRIVEE) : 1;
          if (!estFort) {
            return (
              <Texte key={rang} x={x} y={y + 40 * (1 - entre)} police={police} couleur={MONDES[plan.fond].encre} opacite={entre} flou={12 * (1 - entre)}>
                {mot}
              </Texte>
            );
          }
          // Les lettres suivent l'eau avec un peu de retard : quand elle monte trop vite, elles sont englouties.
          return [...mot].map((lettre, i) => {
            const cx = x + largeur(mot.slice(0, i), police) + largeur(lettre, police) / 2;
            const flotte = (dx: number) => niveau(plan, f - 3) + houle(plan, cx + dx, f - 1);
            const pente = 0.8 * Math.atan2(flotte(50) - flotte(-50), 100);
            const p = pied(police); // la lettre pivote autour de son pied, posé sur l'eau
            return (
              <Texte key={`${rang}-${i}`} x={cx + p * Math.sin(pente)} y={flotte(0) - p * Math.cos(pente)} police={police} couleur={MONDES[plan.fond].encre} ancre={0.5} angle={(pente * 180) / Math.PI} flou={12 + 2 * Math.sin(f / 9 + i)}>
                {lettre}
              </Texte>
            );
          });
        })
      )}
    </Monde>
  ),
  Sons: ({plans}) =>
    plans.map((plan) => (
      <Fragment key={plan.debut}>
        <Son nom="houle" a={plan.debut * 30 + 14} volume={0.16} />
        <Son nom="maree" a={depart(plan) + 4} volume={0.3} />
      </Fragment>
    )),
};
