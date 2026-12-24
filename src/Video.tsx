import {Fragment, useEffect, useMemo, useState} from 'react';
import {AbsoluteFill, interpolateColors, useDelayRender} from 'remotion';
import {contour, droite, fondre, passe, type P} from './fil';
import {ARRIVEE, avance, CAMERA, mix, RACCORD, SORTIE, useImage} from './mouvement';
import {barre} from './gestes/Barre';
import {boucle} from './gestes/Boucle';
import {different} from './gestes/Different';
import {questions} from './gestes/Questions';
import {repete} from './gestes/Repete';
import {ressort} from './gestes/Ressort';
import {taches} from './gestes/Taches';
import {tri} from './gestes/Tri';
import {vague} from './gestes/Vague';
import {voyage} from './gestes/Voyage';
import {comparaison} from './plans/Comparaison';
import {fiche} from './plans/Fiche';
import {fin} from './plans/Fin';
import {prompt} from './plans/Prompt';
import {approche, ecran, FIXE, formeEcran, Monde, Texte, Trace, type Depuis, type Module, type Vue} from './scene';
import {corps, GAUCHE, MONDES, NOIR, polices} from './style';
import type {Contenu, Plan} from './types';

export const Video = ({contenu}: {contenu: Contenu; sous: number}) => {
  const [pret, setPret] = useState(false);
  const {delayRender, continueRender} = useDelayRender();
  const [attente] = useState(() => delayRender('polices'));
  useEffect(() => {
    polices.then(() => {
      setPret(true);
      continueRender(attente);
    });
  }, [attente, continueRender]);

  return <AbsoluteFill style={{background: NOIR}}>{pret && <Scenes plans={contenu.plans} />}</AbsoluteFill>;
};

// Le geste du plan, sinon son type, choisit son module. Les plans qui se suivent avec le même forment une scène.
const MODULES = {prompt, comparaison, fiche, fin, vague, boucle, ressort, different, barre, questions, repete, taches, tri, voyage} as unknown as Record<string, Module<Plan>>;
const genreDe = ([plan]: Plan[]) => ('geste' in plan && plan.geste) || plan.type;
const module = (scene: Plan[]) => MODULES[genreDe(scene)];

const grouper = (plans: Plan[]) =>
  plans.reduce<Plan[][]>((scenes, plan) => {
    const derniere = scenes.at(-1);
    if (derniere && genreDe(derniere) === genreDe([plan])) derniere.push(plan);
    else scenes.push([plan]);
    return scenes;
  }, []);

const VITE = {...CAMERA, duree: 18};
const chemin = (pts: P[]) => `path("M${pts.map((p) => p.map((v) => v.toFixed(2)).join(' ')).join('L')}Z")`;

/** Ce que fait le raccord vers la scène `suivante` à l'image `f` : caméras, ouverture sur le nouveau monde, trait. */
const raccorder = (sortante: Plan[], suivante: Plan[] | undefined, f: number) => {
  const [a, b] = [module(sortante), suivante && module(suivante)];
  const quitte = suivante ? sortante.at(-1)!.fin * 30 - RACCORD.avance : Infinity;
  const genre = sortante.at(-1)!.raccord;
  const t = avance(f, quitte, {...CAMERA, duree: RACCORD.duree});
  let [va, vb]: [Vue, Vue] = [a.vue(sortante, f), b ? b.vue(suivante!, f) : FIXE];
  let [fa, fb] = [FIXE, FIXE];
  let ouverture: P[] | undefined;
  const porte = a.porte && formeEcran(va, a.porte(sortante, f));

  if (genre === 'maree') ouverture = [...a.surface!(sortante, f), [1200, 2100], [-120, 2100]];
  if (genre === 'plongee' && porte && t > 0) {
    // La caméra entre dans la forme : elle grossit jusqu'à déborder de l'écran, et on voit dedans le monde suivant.
    const c: P = [porte.x, porte.y];
    const k = Math.max(1300 / porte.l, 2300 / porte.h) * (porte.rayon === 'ovale' ? 1.5 : 1.12);
    const vers: P = [mix(c[0], 540, t), mix(c[1], 960, t)];
    va = approche(va, c, vers, k ** t);
    fa = approche(FIXE, c, vers, k ** t);
    const s = mix(0.62, 1, t);
    const dedans: P = [mix(c[0], FIXE.ex, t), mix(c[1], FIXE.ey, t)];
    vb = approche(vb, [FIXE.ex, FIXE.ey], dedans, s);
    fb = approche(FIXE, [FIXE.ex, FIXE.ey], dedans, s);
    ouverture = contour(formeEcran(va, a.porte!(sortante, f)));
  }

  // Coupe : le trait se tend d'un bord à l'autre, puis les deux moitiés de l'écran s'écartent.
  let moitie: {bord: (cote: number) => P[]; ecart: P} | undefined;
  let fente: P[] = [];
  if (genre === 'coupe') {
    const [[x0, y0], [x1, y1]] = a.axe!(sortante);
    const n = Math.hypot(x1 - x0, y1 - y0);
    const [dx, dy] = [(x1 - x0) / n, (y1 - y0) / n];
    const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
    const loin = (s: number, c: number): P => [cx + 2600 * s * dx - 2600 * c * dy, cy + 2600 * s * dy + 2600 * c * dx];
    const w = 1500 * avance(f, quitte + 6, {...CAMERA, duree: 20});
    moitie = {bord: (c) => [loin(-1, 0), loin(1, 0), loin(1, c), loin(-1, c)], ecart: [-dy * w, dx * w]};
    fente = droite([cx - 1300 * dx, cy - 1300 * dy], [cx + 1300 * dx, cy + 1300 * dy]);
  }

  const place = ({pts, e, couleur}: ReturnType<Module<Plan>['fil']>, v: Vue) => ({pts: pts.map((p) => ecran(v, p)), e: e * v.zoom, couleur});
  let trait: ReturnType<typeof place> = place(a.fil(sortante, f), va);
  const depuis = porte && {forme: porte, trait: trait.pts};
  if (b && f >= quitte) {
    const but = place(b.fil(suivante!, f), vb);
    if (genre === 'maree') trait = {...but, pts: fondre(trait.pts, but.pts, avance(f, quitte + 1, {...CAMERA, duree: 17})), e: mix(trait.e, but.e, t)};
    else if (genre === 'coupe') {
      const tendu = passe([trait.pts, fente], avance(f, quitte, {...CAMERA, duree: 9}), avance(f, quitte, {...CAMERA, duree: 10}));
      trait = {...but, pts: fondre(tendu, but.pts, avance(f, quitte + 9, {...CAMERA, duree: 15})), e: mix(trait.e, but.e, t)};
    } else if (genre === 'carte') trait = place(b.fil(suivante!, f, depuis), vb);
    else trait = {...but, pts: passe([trait.pts, but.pts], avance(f, quitte, VITE), avance(f, quitte + 5, {...CAMERA, duree: RACCORD.duree - 5})), e: mix(trait.e, but.e, t)};
  }
  const couleur = interpolateColors(avance(f, quitte + 2, {...CAMERA, duree: 8}), [0, 1], [MONDES[sortante[0].fond].trait, MONDES[(suivante ?? sortante)[0].fond].trait]);
  return {quitte, genre, va, vb, fa, fb, ouverture, moitie, depuis, trait: {...trait, couleur: trait.couleur ?? couleur}};
};

const Scenes = ({plans}: {plans: Plan[]}) => {
  const f = useImage();
  const scenes = useMemo(() => grouper(plans), [plans]);
  // La scène en cours, jusqu'à la fin du raccord qui l'emporte.
  const i = scenes.findIndex((s, n) => n === scenes.length - 1 || f < s.at(-1)!.fin * 30 - RACCORD.avance + RACCORD.duree);
  const r = raccorder(scenes[i], scenes[i + 1], f);
  const arrive = f >= r.quitte || r.genre === 'maree';

  const montre = (n: number, vue: Vue, plan: Vue, depuis?: Depuis, dessus?: boolean) => {
    const {Image, Dessus} = module(scenes[n]);
    const quitte = n < scenes.length - 1 ? scenes[n].at(-1)!.fin * 30 - RACCORD.avance : Infinity;
    const props = {plans: scenes[n], f, vue, plan, quitte, depuis};
    if (dessus) return Dessus && <Dessus {...props} />;
    return (
      <>
        <Image {...props} />
        <Mention plans={scenes[n]} avant={scenes[n - 1]?.at(-1)} f={f} plan={plan} />
      </>
    );
  };
  const memeMonde = !r.genre || r.genre === 'carte';

  return (
    <>
      {r.moitie && f > r.quitte + 6 ? (
        <>
          <AbsoluteFill style={{background: MONDES[scenes[i + 1][0].fond].fond}}>{montre(i + 1, r.vb, r.fb)}</AbsoluteFill>
          {[-1, 1].map((cote) => (
            <AbsoluteFill key={cote} style={{background: MONDES[scenes[i][0].fond].fond, boxShadow: `0 0 0 1500px ${MONDES[scenes[i][0].fond].fond}`, clipPath: chemin(r.moitie!.bord(cote)), transform: `translate(${cote * r.moitie!.ecart[0]}px, ${cote * r.moitie!.ecart[1]}px)`}}>
              {montre(i, r.va, r.fa)}
            </AbsoluteFill>
          ))}
        </>
      ) : (
        <AbsoluteFill style={{background: MONDES[scenes[i][0].fond].fond}}>
          {memeMonde && arrive && montre(i + 1, r.vb, r.fb, r.depuis)}
          {montre(i, r.va, r.fa)}
        </AbsoluteFill>
      )}
      {r.ouverture && (
        <AbsoluteFill style={{background: MONDES[scenes[i + 1][0].fond].fond, clipPath: chemin(r.ouverture), opacity: r.genre === 'plongee' ? avance(f, r.quitte, {...ARRIVEE, duree: 7}) : 1}}>
          {montre(i + 1, r.vb, r.fb)}
        </AbsoluteFill>
      )}
      <Trait f={f} dernier={scenes.at(-1)!} {...r.trait} />
      {montre(i, r.va, r.fa, undefined, true)}
      {scenes.map((s) => {
        const {Sons} = module(s);
        return <Fragment key={s[0].debut}><Sons plans={s} /></Fragment>;
      })}
    </>
  );
};

/** À la toute fin, le trait a dessiné le logo : il prend son encre et laisse la place au vrai fichier. */
const Trait = ({f, dernier: [plan], pts, e, couleur}: {f: number; dernier: Plan[]; pts: P[]; e: number; couleur: string}) => {
  const pose = avance(f, plan.debut * 30 + 32, {...CAMERA, duree: 9});
  return pose < 1 && <Trace pts={pts} e={e} couleur={interpolateColors(pose, [0, 1], [couleur, MONDES[plan.fond].encre])} />;
};

const Mention = ({plans, avant, f, plan: fixe}: {plans: Plan[]; avant?: Plan; f: number; plan: Vue}) => (
  <Monde vue={fixe}>
    {plans.map((plan, i) => {
      if (!plan.mention) return null;
      const suite = plans[i - 1]?.mention === plan.mention;
      // Déjà là dans la scène d'avant : elle ne s'interrompt pas pendant le raccord. Avec 'carte', les deux se superposeraient.
      const deja = !i && avant?.mention === plan.mention && avant.raccord !== 'carte';
      const encore = plans[i + 1]?.mention === plan.mention;
      const entre = deja ? 1 : suite || !plan.debut ? Number(f >= plan.debut * 30) : avance(f, plan.debut * 30, ARRIVEE);
      const sort = encore ? Number(f >= plan.fin * 30) : i === plans.length - 1 ? 0 : avance(f, plan.fin * 30 - 8, SORTIE);
      return (
        <Texte key={plan.debut} x={GAUCHE} y={1484} police={corps(30)} couleur={MONDES[plan.fond].encre} opacite={0.62 * entre * (1 - sort)}>
          {plan.mention}
        </Texte>
      );
    })}
  </Monde>
);
