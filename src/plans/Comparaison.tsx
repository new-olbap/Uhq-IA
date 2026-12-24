import {contour, type Forme} from '../fil';
import {ARRIVEE, avance, CAMERA, mix, RACCORD, SORTIE} from '../mouvement';
import {Bloc, entreFormes, FIXE, Monde, Mots, Texte, type Module} from '../scene';
import {Son} from '../sons';
import {CENTRE, corps, couper, inverse, GAUCHE, MONDES, titre} from '../style';
import type {PlanComparaison} from '../types';

const TEXTE = corps(42);
const NOM = titre(46);
const LARGE = 860;
const BORD = 48;
const INTERLIGNE = 59;

/** Deux cartes à la bonne hauteur pour leur texte, avant en haut, après en bas. */
const cartes = (plan: PlanComparaison) => {
  const lignes = [plan.avant, plan.apres].map(({texte}) => couper(texte, TEXTE, LARGE - 2 * BORD));
  const h = lignes.map((l) => 2 * BORD + 66 + l.length * INTERLIGNE - 8);
  const haut = 960 - (h[0] + h[1] + 34) / 2;
  const forme = (y: number, i: number): Forme => ({x: CENTRE.x, y: y + h[i] / 2, l: LARGE, h: h[i], rayon: 40});
  return {lignes, formes: [forme(haut, 0), forme(haut + h[0] + 34, 1)]};
};
/** L'image où la première réponse passe en gris. */
const eteint = (plan: PlanComparaison) => plan.debut * 30 + 0.45 * 30 * (plan.fin - plan.debut);

const apres = (plan: PlanComparaison, f: number, depuis?: Forme): Forme => {
  const {formes} = cartes(plan);
  const arrive = avance(f, plan.debut * 30 - RACCORD.avance, {...CAMERA, duree: RACCORD.duree});
  const but = {...formes[1], y: formes[1].y - 14 * avance(f, eteint(plan), CAMERA)};
  return depuis ? entreFormes(depuis, but, arrive) : {...but, y: but.y + 1500 * (1 - arrive)};
};

export const comparaison: Module<PlanComparaison> = {
  vue: ([plan], f) => ({...FIXE, zoom: 1 + 0.00025 * Math.max(0, f - plan.debut * 30)}),
  fil: ([plan], f, depuis) => ({pts: contour(apres(plan, f, depuis), 13), e: 9}),
  porte: ([plan], f) => apres(plan, f),
  Image: ({plans: [plan], f, vue, plan: fixe, quitte, depuis}) => {
    const debut = plan.debut * 30;
    const {lignes, formes} = cartes(plan);
    const {fond, encre} = MONDES[plan.fond];
    const papier = MONDES[inverse(plan.fond)];
    const gris = avance(f, eteint(plan), {...CAMERA, duree: 16});
    const tombe = avance(f, debut - 12, {...ARRIVEE, duree: 18});
    const bas = apres(plan, f, depuis);
    const part = avance(f, quitte, SORTIE);
    const contenu = (i: 0 | 1, forme: Forme, couleur: string, des: number) => (
      <>
        <Texte x={forme.x - LARGE / 2 + BORD} y={forme.y - formes[i].h / 2 + BORD + 18} police={NOM} couleur={couleur} opacite={avance(f, des - 3, ARRIVEE) * (1 - part)}>
          {[plan.avant, plan.apres][i].nom}
        </Texte>
        {lignes[i].map((ligne, n) => {
          const p = avance(f, des + 1.6 * n, ARRIVEE);
          return (
            <Texte key={n} x={forme.x - LARGE / 2 + BORD} y={forme.y - formes[i].h / 2 + BORD + 82 + n * INTERLIGNE + 26 * (1 - p)} police={TEXTE} couleur={couleur} opacite={p * (1 - part)} flou={8 * (1 - p)}>
              {ligne}
            </Texte>
          );
        })}
      </>
    );
    return (
      <>
        <Monde vue={vue}>
          <div style={{position: 'absolute', transformOrigin: `${formes[0].x}px ${formes[0].y}px`, transform: `translateY(${-900 * (1 - tombe) - 12 * gris}px) rotate(${-5 * (1 - tombe)}deg) scale(${1 - 0.05 * gris})`, opacity: 1 - part}}>
            <Bloc forme={formes[0]} couleur={encre} opacite={1 - gris} />
            <Bloc forme={formes[0]} couleur={MONDES[plan.fond].gris} opacite={gris} />
            <div style={{opacity: 1 - gris}}>{contenu(0, formes[0], papier.encre, debut - 4)}</div>
            <div style={{opacity: 0.5 * gris}}>{contenu(0, formes[0], encre, debut - 4)}</div>
          </div>
          <Bloc forme={bas} couleur={encre} style={{boxShadow: `0 0 60px 10px ${fond}`}} />
          {contenu(1, bas, papier.encre, debut + 1)}
        </Monde>
        <Monde vue={fixe}>{plan.titre && <Mots texte={plan.titre} x={GAUCHE} y={formes[0].y - formes[0].h / 2 - 120} police={titre(110)} couleur={encre} f={f} debut={debut - 2} fin={quitte} />}</Monde>
      </>
    );
  },
  Sons: ({plans: [plan]}) => (
    <>
      <Son nom="tourne" a={plan.debut * 30 - RACCORD.avance + 12} volume={0.26} />
      <Son nom="pose" a={plan.debut * 30 - 3} volume={0.28} />
      <Son nom="recule" a={eteint(plan) + 7} volume={0.24} />
    </>
  ),
};
void mix;
