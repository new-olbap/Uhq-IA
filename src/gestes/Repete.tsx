import {contour, passe, troncon, longueur, type Forme, type P} from '../fil';
import {ARRIVEE, avance, CAMERA, mix, RACCORD, SORTIE} from '../mouvement';
import {Bloc, entreFormes, FIXE, Monde, Paragraphe, Texte, Titres, type Module} from '../scene';
import {Son} from '../sons';
import {CENTRE, corps, inverse, MONDES} from '../style';
import type {PlanRepete} from '../types';

// Quatre discussions tombent l'une sur l'autre, de plus en plus vite, avec la même bulle.
// À chaque fois, le trait refait un tour. À la fin il ne reste que les bulles, toutes pareilles.
const FENETRE = {l: 820, h: 680};
const Y = 1090;
const RECUL = 62; // ce qui dépasse de la discussion d'avant
const BULLE: Forme = {x: 545, y: Y + 60, l: 690, h: 300, rayon: 44};

const arrivee = (plan: PlanRepete, i: number) => (plan.debut + plan.arrivees[i]) * 30;
const duree = (plan: PlanRepete, i: number) => Math.min(16, 0.6 * (arrivee(plan, i + 1) - arrivee(plan, i)) || 9);
const tombe = (plan: PlanRepete, i: number, f: number) => avance(f, arrivee(plan, i) - duree(plan, i), {...CAMERA, duree: duree(plan, i)});
/** Combien de discussions sont déjà tombées par-dessus la discussion i. */
const age = (plan: PlanRepete, i: number, f: number) => plan.arrivees.reduce((n, _, j) => (j > i ? n + tombe(plan, j, f) : n), 0);
const aligne = (plan: PlanRepete, f: number) => avance(f, plan.fin * 30 - RACCORD.avance - 26, {...CAMERA, duree: 16});

/** Les bulles alignées, puis réunies pendant le raccord. */
const bulle = (plan: PlanRepete, i: number, f: number): Forme => {
  const n = age(plan, i, f);
  const k = 1 - 0.05 * n;
  const dans: Forme = {x: CENTRE.x + (BULLE.x - CENTRE.x) * k, y: Y - RECUL * n - FENETRE.h * 0.025 * n + (BULLE.y - Y) * k, l: BULLE.l * k, h: BULLE.h * k, rayon: BULLE.rayon};
  const hors: Forme = {x: CENTRE.x, y: 590 + i * 262, l: BULLE.l, h: 236, rayon: BULLE.rayon};
  const ensemble: Forme = {...hors, y: 590 + 1.5 * 262};
  const p = entreFormes(dans, hors, aligne(plan, f));
  return entreFormes(p, ensemble, avance(f, plan.fin * 30 - RACCORD.avance, {...CAMERA, duree: 12}));
};

export const repete: Module<PlanRepete> = {
  vue: ([plan], f) => {
    // Chaque discussion qui tombe secoue un peu la caméra.
    const choc = plan.arrivees.reduce((s, _, i) => {
      const t = f - arrivee(plan, i);
      return t > 0 ? s + (i % 2 ? -1 : 1) * Math.exp(-t / 5) * Math.sin(t / 2) : s;
    }, 0);
    return {...FIXE, angle: 0.03 + 0.7 * choc, zoom: 1 + 0.0003 * (f - plan.debut * 30)};
  },
  fil: ([plan], f) => {
    const n = plan.arrivees.length;
    const posees = plan.arrivees.reduce((s, _, i) => s + tombe(plan, i, f), 0);
    const haut = (posees - 1) * (RECUL + FENETRE.h * 0.025);
    const autour: Forme = {x: CENTRE.x, y: Y - haut / 2, l: FENETRE.l, h: FENETRE.h + haut, rayon: 48};
    // Une spirale : un tour par discussion, chacun un peu plus large.
    const spirale = Array.from({length: n}, (_, k) => contour(autour, 14 + 17 * k).slice(k ? 1 : 0)).flat();
    const tours = troncon(spirale, 0, Math.max(1, longueur(spirale) * (posees / n)));
    // Puis il se resserre en serpentant entre les bulles alignées.
    const a = aligne(plan, f);
    if (a <= 0) return {pts: tours, e: 11};
    const x0 = CENTRE.x - BULLE.l / 2 - 34;
    const accolade: P[] = [[x0 + 40, 590 - 132], ...contour({x: x0 + 500, y: 590 + 393, l: 1000, h: 1050, rayon: 40}).filter((p) => p[0] < x0 + 40).reverse(), [x0 + 40, 590 + 786 + 132]];
    return {pts: passe([tours, accolade], a, avance(f, plan.fin * 30 - RACCORD.avance - 23, {...CAMERA, duree: 16})), e: mix(11, 14, a)};
  },
  porte: ([plan], f) => bulle(plan, plan.arrivees.length - 1, f),
  Image: ({plans: [plan], f, vue, plan: fixe, quitte}) => {
    const {encre, gris} = MONDES[plan.fond];
    const dedans = MONDES[inverse(plan.fond)].encre;
    const range = aligne(plan, f);
    const part = avance(f, quitte + 2, SORTIE);
    return (
      <>
        <Monde vue={vue}>
          {plan.arrivees.map((_, i) => {
            const p = tombe(plan, i, f);
            if (p <= 0) return null;
            const n = age(plan, i, f);
            const b = bulle(plan, i, f);
            const pop = avance(f, arrivee(plan, i) - 2, {...ARRIVEE, duree: Math.min(12, duree(plan, i))});
            return (
              <div key={i} style={{position: 'absolute', transform: `translateY(${1300 * (1 - p)}px) rotate(${(i % 2 ? -9 : 9) * (1 - p)}deg)`, transformOrigin: `${CENTRE.x}px ${Y}px`}}>
                <div style={{position: 'absolute', transform: `translateY(${900 * range ** 2}px)`, opacity: 1 - range}}>
                  <Bloc forme={{x: CENTRE.x, y: Y - RECUL * n - FENETRE.h * 0.025 * n, l: FENETRE.l * (1 - 0.05 * n), h: FENETRE.h * (1 - 0.05 * n), rayon: 44}} couleur={gris} style={{boxShadow: '0 -10px 40px rgba(17,17,19,.10)'}} />
                  <Texte x={CENTRE.x - (FENETRE.l / 2 - 44) * (1 - 0.05 * n)} y={Y - RECUL * n - FENETRE.h * 0.025 * n - (FENETRE.h / 2) * (1 - 0.05 * n) + 34} police={corps(38)} couleur={encre} opacite={0.85}>
                    {`Discussion ${i + 1}`}
                  </Texte>
                </div>
                <div style={{position: 'absolute', transformOrigin: `${b.x + b.l / 2}px ${b.y + b.h / 2}px`, transform: `scale(${mix(0.2, 1, pop)})`, opacity: Math.min(1, pop * 3)}}>
                  <Bloc forme={b} couleur={encre} />
                  <Paragraphe lignes={plan.bulle.split('\n')} x={b.x - b.l / 2 + 48} y={b.y - 66 * (b.h > 260 ? 1.06 : 1)} pas={66} police={corps(42)} couleur={dedans} f={f} debut={arrivee(plan, i) + 1} opacite={(1 - part) * (1 - Math.min(1, n) * (1 - range))} />
                </div>
              </div>
            );
          })}
        </Monde>
        <Monde vue={fixe}>
          <Titres plans={[plan]} f={f} quitte={quitte} bas={360} max={118} />
        </Monde>
      </>
    );
  },
  Sons: ({plans: [plan]}) => (
    <>
      {plan.arrivees.map((_, i) => (
        <Son key={i} nom="carte" variante={i} a={arrivee(plan, i)} volume={0.32} />
      ))}
      {plan.arrivees.map((_, i) => (
        <Son key={i} nom="trait" a={arrivee(plan, i) - 4} volume={0.12} />
      ))}
      <Son nom="recule" a={plan.fin * 30 - RACCORD.avance - 18} volume={0.26} />
    </>
  ),
};
