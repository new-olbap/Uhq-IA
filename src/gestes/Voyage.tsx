import {contour, depuis, droite, enchainer, longueur, troncon, type P} from '../fil';
import {ARRIVEE, avance, CAMERA, mix} from '../mouvement';
import {placer, Phrase} from '../plans/Phrase';
import {Bloc, FIXE, Monde, Mots, Texte, type Module} from '../scene';
import {Son} from '../sons';
import {ajuste, CENTRE, corps, CORAIL, GAUCHE, largeur, MONDES, titre, type Police} from '../style';
import type {PlanDiaporama, PlanPhrase, PlanPrompt} from '../types';

// Un seul mouvement : le prompt éclate, ses lettres forment la première phrase, et une pastille traverse
// les trois phrases sans jamais s'arrêter. La caméra recule : tout ce qu'on a vu est un seul trait. À la fin
// la pastille dessine la voix. Puis tout se fige : un diaporama.
type PlanVoyage = PlanPrompt | PlanPhrase | PlanDiaporama;
const lire = (plans: PlanVoyage[]) => ({prompt: plans[0] as PlanPrompt, phrases: plans.slice(1, 4) as PlanPhrase[], diapos: plans[4] as PlanDiaporama});

/** Où est chaque phrase dans le monde, par rapport à la première. Les deux premières l'une sous l'autre : elles tiennent ensemble à l'écran. */
const LIEUX: P[] = [[0, 0], [0, 1400], [1250, 1300]];
const ONDE: P = [LIEUX[2][0] + 90, LIEUX[2][1] + 1330]; // le départ de la voix
const TROIS = 0.2; // en secondes : la voix dit « Trois » avant le premier mot
const [BX, BY] = LIEUX[1];
/** Le chemin de la pastille : par-dessus la première phrase, un S entre les lignes de la deuxième, puis la voix. */
const tour = depuis(contour({x: 497, y: 860, l: 950, h: 620, rayon: 130}).reverse(), [972, 860]);
const parcours = (depart: P) =>
  enchainer([
    droite([depart[0] - 4, depart[1]], depart, 1),
    troncon(tour, 0, 0.55 * longueur(tour)),
    droite([BX + 34, BY + 300], [BX + 34, BY + 560]),
    droite([BX + 250, BY + 760], [BX + 850, BY + 760]),
    droite([BX + 850, BY + 972], [BX + 150, BY + 972]),
    droite([BX + 150, BY + 1220], [BX + 900, BY + 1220]),
    droite(ONDE, [ONDE[0] + 4, ONDE[1]], 1),
  ], 0.62);

const temps = (plans: PlanVoyage[]) => {
  const [, un, deux, trois, fige] = plans.map((p) => p.debut * 30);
  return {eclate: un - 26, part: un - 16, versDeux: deux - 38, recule: deux + 48, versTrois: trois - 18, voix: trois + 2, fige, diapo: (k: number) => fige + 12 + 30 * k};
};
const hasard = (i: number, n: number) => Math.sin(i * 127.1 + n * 311.7);
/** Les lignes du prompt ondulent, de plus en plus fort. */
const ondule = (x: number, f: number, eclate: number) => (2.5 + 11 * Math.min(1, f / eclate) ** 2) * Math.sin(x / 110 - f / 4.5);

const ligne = (prompt: PlanPrompt) => {
  const lignes = prompt.texte.split('\n');
  const police = corps(ajuste(lignes, corps, 48, 850));
  return {lignes, police, y: (i: number) => 700 + i * police.taille * 1.66};
};
/** Le trait sous la dernière ligne du prompt : la première règle. */
const souligne = (prompt: PlanPrompt, f: number, eclate: number): P[] => {
  const {lignes, police, y} = ligne(prompt);
  const [l, bas] = [largeur(lignes.at(-1)!, police), y(lignes.length - 1) + 36];
  return droite([GAUCHE, bas], [GAUCHE + l * avance(f, -14, {...CAMERA, duree: 40}), bas], 40).map(([a, b]) => [a, b + ondule(a, f, eclate)]);
};

const voix = (plans: PlanVoyage[], f: number) => {
  const plan = lire(plans).phrases[2];
  const force = [TROIS, ...plan.mots!].reduce((s, m) => s + Math.exp(-(((f - plan.debut * 30 - 30 * m - 2) / 4) ** 2)), 0);
  return (8 + 104 * Math.min(1, force)) * Math.sin(1.35 * (f - temps(plans).voix)) * Math.min(1, (f - temps(plans).voix) / 5);
};
/** Tout ce que la pastille a parcouru entre deux images. */
const trace = (plans: PlanVoyage[], de: number, a: number): P[] => {
  const t = temps(plans);
  const {prompt} = lire(plans);
  const chemin = parcours(souligne(prompt, t.part, t.eclate).at(-1)!);
  const vitesse = longueur(chemin) / (t.voix - t.part);
  const avant = de < t.voix ? troncon(chemin, vitesse * (de - t.part), vitesse * (Math.min(a, t.voix) - t.part)) : [];
  const n = Math.max(0, Math.ceil(4 * (a - Math.max(de, t.voix))));
  const pas = (1000 - 170) / (t.fige - t.voix);
  const apres = Array.from({length: a > t.voix ? n + 1 : 0}, (_, i): P => {
    const g = mix(Math.max(de, t.voix), a, n ? i / n : 1);
    return [ONDE[0] + pas * (g - t.voix), ONDE[1] + voix(plans, g)];
  });
  return [...avant, ...apres];
};

/** Où est la pastille à l'image `f`. */
const pastille = (plans: PlanVoyage[], f: number) => trace(plans, f - 0.5, f).at(-1)!;
/** Elle écarte les lettres sur son passage. */
const ecarte = ({x, y}: {x: number; y: number}, [px, py]: P) => {
  const d = Math.hypot(x - px, y - py) + 1;
  const k = (74 * Math.exp(-((d / 180) ** 2))) / d;
  return {x: x + (x - px) * k, y: y + (y - py) * k};
};

const lettres = (mots: {mot: string; x: number; y: number; police: Police}[]) =>
  mots.flatMap(({mot, x, y, police}) => [...mot].map((c, i) => ({c, x: x + largeur(mot.slice(0, i), police) + largeur(c, police) / 2, y, police})));

/** Le prompt, lettre par lettre. Celles qui servent à la phrase s'envolent vers leur place, les autres s'écartent et s'effacent. */
const Lettres = ({plans, f}: {plans: PlanVoyage[]; f: number}) => {
  const {prompt, phrases: [phrase]} = lire(plans);
  const {eclate} = temps(plans);
  const {encre} = MONDES[prompt.fond];
  const {lignes, police, y} = ligne(prompt);
  const source = lettres(lignes.map((mot, i) => ({mot, x: GAUCHE, y: y(i), police})));
  const buts = lettres(placer(phrase)).map((b) => (f > temps(plans).part ? {...b, ...ecarte(b, pastille(plans, f))} : b));
  const prises = new Map<number, number>();
  buts.forEach((but, k) => prises.set(source.findIndex((s, i) => s.c === but.c && !prises.has(i)), k));
  return source.map((s, i) => {
    if (s.c === ' ') return null;
    const k = prises.get(i);
    const tremble = ondule(s.x, f, eclate);
    if (k === undefined) {
      const p = avance(f, eclate + 3 * Math.abs(hasard(i, 1)), {duree: 20, courbe: (x) => 1 - (1 - x) ** 2});
      const [dx, dy] = [s.x - CENTRE.x + 60 * hasard(i, 2), s.y - 900 + 60 * hasard(i, 3)];
      const d = 420 / (Math.hypot(dx, dy) + 200);
      return <Texte key={i} x={s.x + dx * d * p} y={s.y + tremble * (1 - p) + dy * d * p * 1.8} police={s.police} couleur={encre} ancre={0.5} angle={90 * hasard(i, 4) * p} opacite={1 - p} flou={9 * p}>{s.c}</Texte>;
    }
    const but = buts[k];
    const p = avance(f, eclate + 0.5 * k, {...CAMERA, duree: 24});
    const [x, yy] = [mix(s.x, but.x, p) + 150 * hasard(k, 5) * Math.sin(Math.PI * p), mix(s.y + tremble, but.y, p) - 170 * Math.sin(Math.PI * p)];
    const angle = 60 * hasard(k, 6) * Math.sin(Math.PI * p);
    const taille = mix(s.police.taille / but.police.taille, 1, p);
    const change = Math.min(1, 4 * p);
    return (
      <div key={i}>
        <Texte x={x} y={yy} police={s.police} couleur={encre} ancre={0.5} angle={angle} taille={taille * (but.police.taille / s.police.taille)} opacite={1 - change}>{s.c}</Texte>
        <Texte x={x} y={yy} police={but.police} couleur={encre} ancre={0.5} angle={angle} taille={taille} opacite={change}>{but.c}</Texte>
      </div>
    );
  });
};

/** La deuxième phrase, lettre par lettre : la pastille roule dessus. */
const Poussees = ({plans, phrase, f}: {plans: PlanVoyage[]; phrase: PlanPhrase; f: number}) => {
  const [px, py] = f > temps(plans).part ? pastille(plans, f) : [-9999, 0];
  return placer(phrase).flatMap((mot) => {
    const entre = avance(f, phrase.debut * 30 - 8 + 3 * mot.rang, ARRIVEE);
    return lettres([mot]).map((l, i) => {
      const {x, y} = ecarte(l, [px - BX, py - BY]);
      return <Texte key={`${mot.rang}-${i}`} x={x} y={y + 40 * (1 - entre)} police={l.police} couleur={MONDES[phrase.fond].encre} ancre={0.5} opacite={entre} flou={12 * (1 - entre)}>{l.c}</Texte>;
    });
  });
};

const GRIS = {fond: '#C4C4C1', texte: '#6A6A6A', trait: '#707073'};

export const voyage: Module<PlanVoyage> = {
  vue: (plans, f0) => {
    const t = temps(plans);
    const f = Math.min(f0, t.fige);
    const [a, b] = [avance(f, t.versDeux, {...CAMERA, duree: 26}), avance(f, t.versTrois, {...CAMERA, duree: 26})];
    const recul = avance(f, t.recule, CAMERA);
    const lieu = (n: 0 | 1) => mix(mix(LIEUX[0][n], LIEUX[1][n], a - 0.52 * recul), LIEUX[2][n], b);
    // La caméra se penche un peu vers la pastille : elle ne s'arrête jamais non plus.
    const [px, py] = f > t.part ? pastille(plans, f) : [CENTRE.x, CENTRE.y];
    const suit = 0.05 * avance(f, t.part, CAMERA) * (1 - 0.7 * b);
    const [x, y] = [CENTRE.x + lieu(0), CENTRE.y + lieu(1)];
    return {...FIXE, x: x + suit * (px - x), y: y + suit * (py - y), zoom: (1 - 0.08 * avance(f, t.eclate, CAMERA) - 0.1 * Math.sin(Math.PI * a) + 0.0002 * f) * 0.6 ** (recul * (1 - b)), angle: 0.03 + 2.2 * (Math.sin(Math.PI * a) - Math.sin(Math.PI * b))};
  },
  fil: (plans, f) => {
    const t = temps(plans);
    const {prompt} = lire(plans);
    if (f <= t.part) return {pts: souligne(prompt, f, t.eclate), e: 10};
    if (f >= t.diapo(0)) return {pts: [[LIEUX[2][0] - 900, LIEUX[2][1] + 1260], [LIEUX[2][0] - 880, LIEUX[2][1] + 1250]], e: 16};
    const g = Math.min(f, t.fige);
    // Le trait garde tout le chemin depuis le prompt. En partant vers la troisième phrase, il n'en garde que 46 images, puis toute la voix.
    const depart = souligne(prompt, t.part, t.eclate);
    const reste = troncon(depart, longueur(depart) * avance(f, t.part, {...CAMERA, duree: 24}), longueur(depart));
    const pts = trace(plans, mix(t.part, Math.min(g - 46, t.voix), avance(f, t.versTrois, CAMERA)), g);
    return {pts: g < t.part + 24 ? [...reste, ...pts] : pts, e: mix(10, 15, avance(f, t.part, CAMERA)), couleur: f >= t.fige ? GRIS.trait : undefined};
  },
  axe: () => [[-60, 1190], [1140, 610]],
  Image: ({plans, f, vue}) => {
    const t = temps(plans);
    const {prompt, phrases, diapos} = lire(plans);
    const {encre} = MONDES[prompt.fond];
    const g = Math.min(f, t.fige);
    const n = diapos.diapos.reduce((k, _, i) => (f >= t.diapo(i) ? i : k), -1);
    if (n >= 0) {
      // Des coupes sèches, tout au milieu, rien ne bouge : exprès.
      return (
        <>
          <Bloc forme={{x: 540, y: 960, l: 5000, h: 6000, rayon: 0}} couleur={GRIS.fond} />
          {diapos.diapos[n].split('\n').map((l, i, tout) => <Texte key={l} x={CENTRE.x} y={CENTRE.y + (i - (tout.length - 1) / 2) * 92} police={corps(76)} couleur={GRIS.texte} ancre={0.5}>{l}</Texte>)}
          <Texte x={940} y={1440} police={corps(38)} couleur={GRIS.texte} ancre={1}>{`${n + 1} / ${diapos.diapos.length}`}</Texte>
        </>
      );
    }
    return (
      <div style={{position: 'absolute', inset: 0, filter: f >= t.fige ? 'grayscale(1) brightness(.62)' : undefined}}>
        <Monde vue={vue}>
          <Lettres plans={plans} f={g} />
          {phrases.slice(1).map((phrase, i) => (
            <div key={i} style={{position: 'absolute', transform: `translate(${LIEUX[i + 1][0]}px, ${LIEUX[i + 1][1]}px)`}}>
              {i ? <Phrase plan={phrase} f={g} quitte={Infinity} /> : <Poussees plans={plans} phrase={phrase} f={g} />}
            </div>
          ))}
          {phrases.map(({debut}, i) => <Mots key={i} texte={`Règle ${i + 1}`} x={LIEUX[i][0] + GAUCHE} y={LIEUX[i][1] + 450} police={titre(64)} couleur={encre} f={g} debut={30 * debut - 8} />)}
          <Mots texte={prompt.titre!} x={GAUCHE} y={340} police={titre(ajuste(prompt.titre!.split('\n'), titre, 130))} couleur={encre} f={g} debut={-99} fin={t.eclate - 6} />
        </Monde>
      </div>
    );
  },
  Dessus: ({plans, f, vue}) => {
    const t = temps(plans);
    if (f < t.part || f >= t.diapo(0)) return null;
    const [x, y] = pastille(plans, Math.min(f, t.fige));
    return (
      <Monde vue={vue}>
        <Bloc forme={{x, y, l: 66, h: 66, rayon: 'ovale'}} couleur={f >= t.fige ? GRIS.trait : CORAIL} style={{transform: `scale(${avance(f, t.part, {...ARRIVEE, duree: 14})})`}} />
      </Monde>
    );
  },
  Sons: ({plans}) => {
    const t = temps(plans);
    const {phrases: [un, deux, trois]} = lire(plans);
    return (
      <>
        <Son nom="jaillit" variante={0} a={t.eclate + 3} volume={0.32} />
        <Son nom="pose" a={un.debut * 30 + 2} volume={0.32} />
        <Son nom="tourne" a={t.versDeux + 12} volume={0.26} />
        <Son nom="titre" a={deux.debut * 30 - 4} volume={0.22} />
        <Son nom="tourne" a={t.recule + 10} volume={0.22} />
        <Son nom="tourne" a={t.versTrois + 12} volume={0.26} />
        {trois.mots!.map((m, i) => <Son key={i} nom="frappe" variante={i % 5} a={trois.debut * 30 + 30 * m} volume={0.3} />)}
        <Son nom="corde" a={t.fige} volume={0.2} />
        <Son nom="clic" a={t.diapo(0)} volume={0.4} />
        <Son nom="clic" a={t.diapo(1)} volume={0.4} />
        <Son nom="tranche" a={plans.at(-1)!.fin * 30 - 14} volume={0.36} />
        <Son nom="plonge" a={plans.at(-1)!.fin * 30 - 4} volume={0.24} />
      </>
    );
  },
};
