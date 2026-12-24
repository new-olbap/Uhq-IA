import type {ReactNode} from 'react';
import {ARRIVEE, avance, SORTIE} from '../mouvement';
import {Texte} from '../scene';
import {ajuste, CENTRE, GAUCHE, largeur, MONDES, titre, type Police} from '../style';
import type {PlanPhrase} from '../types';

/** La place que le trait demande autour du mot fort. */
const AIR: Partial<Record<PlanPhrase['geste'], number>> = {boucle: 74, ressort: 22, voyage: 70};
/** Hauteur du milieu de la phrase, quand le trait a besoin de la place d'en bas. */
const HAUTEUR: Partial<Record<PlanPhrase['geste'], number>> = {ressort: 640};

export type Mot = {mot: string; x: number; y: number; police: Police; fort: boolean; rang: number};

/** Trois lignes au plus, serrées à gauche. Le mot fort, seul sur sa ligne, prend toute la largeur ; `air` l'écarte des autres. */
export const placer = (plan: PlanPhrase, air = AIR[plan.geste] ?? 0): Mot[] => {
  const lignes = plan.texte.split('\n');
  const n = lignes.indexOf(plan.motFort);
  const tailles = lignes.map((l, i) => ajuste([l], titre, i === n ? 270 : 150));
  let y = (HAUTEUR[plan.geste] ?? CENTRE.y) - (tailles.reduce((a, b) => a + b, 0) + air * (Number(n > 0) + Number(n < lignes.length - 1))) / 2;
  let rang = 0;
  return lignes.flatMap((ligne, i) => {
    const police = titre(tailles[i]);
    y += tailles[i] + (i === n || i === n + 1 ? (i ? air : 0) : 0);
    let x = GAUCHE;
    return ligne.split(' ').map((mot) => {
      const place = {mot, x, y: y - tailles[i] / 2, police, fort: ligne === plan.motFort, rang: rang++};
      x += largeur(`${mot} `, police);
      return place;
    });
  });
};

/** Les mots du mot fort, et la boîte qui les contient. */
export const boite = (plan: PlanPhrase) => {
  const mots = placer(plan).filter((m) => m.fort);
  const {x, y, police} = mots[0];
  const l = largeur(plan.motFort, police);
  return {mots, x: x + l / 2, y, l, police};
};

/** La phrase, mot à mot. À l'ouverture de la vidéo elle est déjà là. `fort` dessine le mot fort autrement. */
export const Phrase = ({plan, f, quitte, fort}: {plan: PlanPhrase; f: number; quitte: number; fort?: (mot: Mot) => ReactNode}) =>
  placer(plan).map((mot) => {
    if (mot.fort && fort) return fort(mot);
    const entre = plan.debut ? avance(f, plan.debut * 30 + (plan.mots ? 30 * plan.mots[mot.rang] - 2 : 3 * mot.rang - 8), ARRIVEE) : 1;
    const part = avance(f, quitte, SORTIE);
    return (
      <Texte key={mot.rang} x={mot.x} y={mot.y + 40 * (1 - entre) - 40 * part} police={mot.police} couleur={MONDES[plan.fond].encre} opacite={entre * (1 - part)} flou={12 * (1 - entre) + 12 * part}>
        {mot.mot}
      </Texte>
    );
  });
