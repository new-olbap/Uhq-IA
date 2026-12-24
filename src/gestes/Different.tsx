import {droite, enchainer, longueur, troncon, type P} from '../fil';
import {avance, CAMERA, mix, ressort} from '../mouvement';
import {FIXE, Monde, Texte, type Module} from '../scene';
import {Son} from '../sons';
import {ajuste, GAUCHE, LARGEUR, MONDES, titre} from '../style';
import type {PlanPhrase} from '../types';

// Deux mots de part et d'autre d'un « ≠ » que le trait dessine sans se lever. Sa barre oblique coupera l'écran.
const C = {x: 510, y: 850};
const [HAUT, BAS]: P[] = [[C.x + 132, C.y - 196], [C.x - 132, C.y + 196]];
const signe = enchainer([droite([C.x - 205, C.y - 64], [C.x + 205, C.y - 64]), droite(HAUT, BAS), droite([C.x - 205, C.y + 64], [C.x + 205, C.y + 64])], 0.95);
const BAT = 32; // l'image où le signe bat et où le second mot s'éteint

export const different: Module<PlanPhrase> = {
  vue: ([plan], f) => ({...FIXE, zoom: 1 + 0.0006 * (f - plan.debut * 30)}),
  fil: ([plan], f) => {
    const t = f - plan.debut * 30;
    // Presque fini à la première image, il se termine, puis bat une fois.
    const k = 1 + 0.02 * Math.sin(t / 8) + (t > BAT ? 0.16 * Math.exp((BAT - t) / 7) * Math.sin((t - BAT) / 2.6) : 0);
    const pts = troncon(signe, 0, longueur(signe) * mix(0.86, 1, avance(t, -2, {...CAMERA, duree: 12})));
    return {pts: pts.map(([x, y]): P => [C.x + (x - C.x) * k, C.y + (y - C.y) * k]), e: 44};
  },
  axe: () => [HAUT, BAS],
  Image: ({plans: [plan], f, vue}) => {
    const t = f - plan.debut * 30;
    const [avant, , apres] = plan.texte.split('\n');
    const police = titre(ajuste([avant, apres], titre, 205));
    const {encre, gris} = MONDES[plan.fond];
    // Le signe repousse les deux mots.
    const pousse = 6 * Math.sin(t / 10) + 0.12 * t + 26 * ressort(t, BAT, 16, 0.25);
    const eteint = avance(t, BAT, {...CAMERA, duree: 10});
    return (
      <Monde vue={vue}>
        <Texte x={GAUCHE + 30 - 0.3 * pousse} y={510 - pousse} police={police} couleur={encre}>
          {avant}
        </Texte>
        <Texte x={GAUCHE + LARGEUR + 0.3 * pousse} y={1200 + pousse} police={police} couleur={encre} ancre={1} opacite={1 - eteint}>
          {apres}
        </Texte>
        <Texte x={GAUCHE + LARGEUR + 0.3 * pousse} y={1200 + pousse} police={police} couleur={gris} ancre={1} opacite={eteint}>
          {apres}
        </Texte>
      </Monde>
    );
  },
  Sons: ({plans: [plan]}) => (
    <>
      <Son nom="trait" a={plan.debut * 30 + 11} volume={0.14} />
      <Son nom="pose" a={plan.debut * 30 + BAT + 1} volume={0.34} />
      <Son nom="tranche" a={plan.fin * 30 - 15} volume={0.34} />
      <Son nom="plonge" a={plan.fin * 30 - 4} volume={0.24} />
    </>
  ),
};
