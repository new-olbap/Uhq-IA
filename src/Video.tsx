import {Fragment, useEffect, useMemo, useState} from 'react';
import {AbsoluteFill, interpolateColors, useDelayRender} from 'remotion';
import {contour, fondre, passe, type Forme, type P} from './fil';
import {ARRIVEE, avance, CAMERA, mix, RACCORD, SORTIE, useImage} from './mouvement';
import {comparaison} from './plans/Comparaison';
import {fin} from './plans/Fin';
import {phrase} from './plans/Phrase';
import {prompt} from './plans/Prompt';
import {approche, ecran, FIXE, formeEcran, Monde, Texte, Trace, type Module, type Vue} from './scene';
import {corps, CORAIL, GAUCHE, MONDES, NOIR, polices} from './style';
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

// Le type du plan choisit son module : les plans d'une même scène ont tous ce type.
const MODULES = {phrase, prompt, comparaison, fin} as unknown as Record<Plan['type'], Module<Plan>>;

const grouper = (plans: Plan[]) =>
  plans.reduce<Plan[][]>((scenes, plan) => {
    const derniere = scenes.at(-1);
    if (derniere?.[0].type === plan.type) derniere.push(plan);
    else scenes.push([plan]);
    return scenes;
  }, []);

const VITE = {...CAMERA, duree: 18};

/** Ce que fait le raccord vers la scène `suivante` à l'image `f` : caméras, ouverture sur le nouveau monde, trait. */
const raccorder = (sortante: Plan[], suivante: Plan[] | undefined, f: number) => {
  const [a, b] = [MODULES[sortante[0].type], suivante && MODULES[suivante[0].type]];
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

  const place = ({pts, e}: {pts: P[]; e: number}, v: Vue) => ({pts: pts.map((p) => ecran(v, p)), e: e * v.zoom});
  let trait = place(a.fil(sortante, f), va);
  if (b && f >= quitte) {
    const but = place(b.fil(suivante!, f), vb);
    if (genre === 'maree') trait = {pts: fondre(trait.pts, but.pts, avance(f, quitte + 1, {...CAMERA, duree: 17})), e: mix(trait.e, but.e, t)};
    else if (genre === 'carte') trait = place(b.fil(suivante!, f, porte), vb);
    else trait = {pts: passe(trait.pts, but.pts, avance(f, quitte, VITE), avance(f, quitte + 5, {...CAMERA, duree: RACCORD.duree - 5})), e: mix(trait.e, but.e, t)};
  }
  return {quitte, genre, va, vb, fa, fb, ouverture, porte, trait};
};

const Scenes = ({plans}: {plans: Plan[]}) => {
  const f = useImage();
  const scenes = useMemo(() => grouper(plans), [plans]);
  // La scène en cours, jusqu'à la fin du raccord qui l'emporte.
  const i = scenes.findIndex((s, n) => n === scenes.length - 1 || f < s.at(-1)!.fin * 30 - RACCORD.avance + RACCORD.duree);
  const r = raccorder(scenes[i], scenes[i + 1], f);
  const arrive = f >= r.quitte || r.genre === 'maree';

  const montre = (n: number, vue: Vue, plan: Vue, depuis?: Forme) => {
    const {Image} = MODULES[scenes[n][0].type];
    const quitte = n < scenes.length - 1 ? scenes[n].at(-1)!.fin * 30 - RACCORD.avance : Infinity;
    return (
      <>
        <Image plans={scenes[n]} f={f} vue={vue} plan={plan} quitte={quitte} depuis={depuis} />
        <Mention plans={scenes[n]} f={f} plan={plan} />
      </>
    );
  };
  // La porte de la scène d'avant reste connue après le raccord : la carte qui en vient garde son trajet.
  const meme = arrive && !r.ouverture ? r.porte : undefined;

  return (
    <>
      <AbsoluteFill style={{background: MONDES[scenes[i][0].fond].fond}}>
        {!r.ouverture && arrive && montre(i + 1, r.vb, r.fb, meme)}
        {montre(i, r.va, r.fa)}
      </AbsoluteFill>
      {r.ouverture && arrive && (
        <AbsoluteFill style={{background: MONDES[scenes[i + 1][0].fond].fond, clipPath: `path("M${r.ouverture.map((p) => p.map((v) => v.toFixed(2)).join(' ')).join('L')}Z")`, opacity: r.genre === 'plongee' ? avance(f, r.quitte, {...ARRIVEE, duree: 7}) : 1}}>
          {montre(i + 1, r.vb, r.fb)}
        </AbsoluteFill>
      )}
      <Trait f={f} dernier={scenes.at(-1)!} {...r.trait} />
      {scenes.map((s) => {
        const {Sons} = MODULES[s[0].type];
        return <Fragment key={s[0].debut}><Sons plans={s} /></Fragment>;
      })}
    </>
  );
};

/** À la toute fin, le trait a dessiné le logo : il prend son encre et laisse la place au vrai fichier. */
const Trait = ({f, dernier: [plan], pts, e}: {f: number; dernier: Plan[]; pts: P[]; e: number}) => {
  const pose = avance(f, plan.debut * 30 + 32, {...CAMERA, duree: 9});
  return pose < 1 && <Trace pts={pts} e={e} couleur={interpolateColors(pose, [0, 1], [CORAIL, MONDES[plan.fond].encre])} />;
};

const Mention = ({plans, f, plan: fixe}: {plans: Plan[]; f: number; plan: Vue}) => (
  <Monde vue={fixe}>
    {plans.map((plan, i) => {
      if (!plan.mention) return null;
      const suite = plans[i - 1]?.mention === plan.mention;
      const encore = plans[i + 1]?.mention === plan.mention;
      const entre = suite ? Number(f >= plan.debut * 30) : avance(f, plan.debut * 30, ARRIVEE);
      const sort = encore ? Number(f >= plan.fin * 30) : i === plans.length - 1 ? 0 : avance(f, plan.fin * 30 - 8, SORTIE);
      return (
        <Texte key={plan.debut} x={GAUCHE} y={1484} police={corps(30)} couleur={MONDES[plan.fond].encre} opacite={0.62 * entre * (1 - sort)}>
          {plan.mention}
        </Texte>
      );
    })}
  </Monde>
);
