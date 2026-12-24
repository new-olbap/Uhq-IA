import {Easing, random} from 'remotion';
import {arc, contour, depuis, passe, type Forme, type P} from '../fil';
import {ARRIVEE, avance, CAMERA, mix, RACCORD, SORTIE} from '../mouvement';
import {Bloc, ecran, entreFormes, entreVues, Monde, Texte, type Module, type Vue} from '../scene';
import {Son} from '../sons';
import {ajuste, CENTRE, corps, ecrit, GAUCHE, inverse, largeur, LARGEUR, MONDES, titre} from '../style';
import type {PlanPrompt} from '../types';

// Le monde de cette scène : (0, 0) est le bord gauche du texte, au milieu de sa première ligne.
const POLICE = corps(40);
const LIGNE = 62;
const MARGE = {x: 48, y: 73};
const CHAMP_VIDE = 290;
const CURSEUR = {e: 5, h: 50};
const TITRE = {y: 420, max: 130};
const policeTitre = (plan: PlanPrompt) => titre(ajuste(plan.titre!.split('\n'), titre, TITRE.max));

type Touche = {t: number; duree: number; x: number; y: number; ligne: number; lettre?: string};
type Ecriture = {touches: Touche[]; fins: number[]; ligneDebut: number[]; lignes: string[]};

/** Chaque lettre et l'image où elle s'écrit : un rythme de main, pas de machine. */
const memoire = new WeakMap<PlanPrompt[], Ecriture>();
const ecriture = (plans: PlanPrompt[]): Ecriture => {
  const deja = memoire.get(plans);
  if (deja) return deja;
  const e: Ecriture = {touches: [], fins: [], ligneDebut: [], lignes: []};
  plans.forEach((plan, k) => {
    const debut = plan.debut * 30 + (k ? 12 : 5);
    const deja = plan.deja?.split('\n') ?? [];
    let t = -99;
    [...deja, ...plan.texte.split('\n')].forEach((texte, n) => {
      if (n === deja.length) t = debut;
      const pas = n < deja.length ? 0 : Math.min(k ? 1.2 : 1.6, (plan.fin * 30 - debut - (plan.entoure ? 64 : 32)) / plan.texte.length);
      const y = e.lignes.length * LIGNE;
      const ligne = e.lignes.push(texte) - 1;
      e.ligneDebut.push(t);
      if (ligne) e.touches.push({t, duree: 6, x: 6, y, ligne});
      [...texte].forEach((lettre, i) => {
        t += pas * (lettre === ' ' ? 1.5 : 0.75 + 0.35 * random(texte + i));
        e.touches.push({t, duree: 1, x: 6 + largeur(texte.slice(0, i + 1), POLICE), y, ligne, lettre});
      });
    });
    e.fins.push(t);
  });
  memoire.set(plans, e);
  return e;
};

/** Le curseur glisse jusqu'à sa place et y arrive quand la lettre apparaît. */
const curseur = (plans: PlanPrompt[], f: number): P => {
  let p: P = [6, 0];
  for (const {t, duree, x, y} of ecriture(plans).touches) {
    const q = Math.min(1, (f - t + duree) / duree);
    if (q <= 0) break;
    p = [mix(p[0], x, q), mix(p[1], y, q)];
  }
  return p;
};

/** Où se trouvent ces mots, dans le monde. */
const trouver = (plans: PlanPrompt[], mots: string) => {
  const {lignes} = ecriture(plans);
  const ligne = lignes.findIndex((l) => l.includes(mots));
  return {ligne, x: largeur(lignes[ligne].slice(0, lignes[ligne].indexOf(mots)), POLICE), l: largeur(mots, POLICE)};
};

/** Moyenne glissante : la caméra et le champ suivent la frappe sans à-coups. */
const lisse = (fn: (f: number) => number, f: number, rayon: number) => {
  let [somme, poids] = [0, 0];
  for (let k = -6; k <= 6; k++) {
    somme += (7 - Math.abs(k)) * fn(f + (k * rayon) / 6);
    poids += 7 - Math.abs(k);
  }
  return somme / poids;
};

/** Le champ, dans le monde : il s'élargit avec le texte et gagne une ligne juste avant qu'elle s'écrive. */
const champ = (plans: PlanPrompt[], f: number): Forme => {
  const {touches, ligneDebut} = ecriture(plans);
  const bout = (k: number) => touches.reduce((max, t) => (t.t <= k ? Math.max(max, t.x) : max), curseur(plans, k)[0]);
  const l = lisse((k) => Math.max(CHAMP_VIDE, bout(k) + 2 * MARGE.x), f, 4);
  const h = 2 * MARGE.y + ligneDebut.slice(1).reduce((somme, t) => somme + LIGNE * avance(f, t - 10, {...ARRIVEE, duree: 15}), 0);
  return {x: l / 2 - MARGE.x, y: h / 2 - MARGE.y, l, h, rayon: 36};
};

/** Tout près du curseur : la caméra suit la frappe en s'écartant un peu. Le haut du champ reste sous le titre. */
const pres = (plans: PlanPrompt[], k: number, f: number): Vue => {
  const debut = plans[k].debut * 30;
  const suit = avance(f, debut, {...CAMERA, duree: ecriture(plans).fins[k] - debut});
  const entre = avance(f, debut - RACCORD.avance, {...CAMERA, duree: RACCORD.duree});
  // Ce qui est déjà écrit tient en entier dans l'image.
  const deja = Math.max(0, ...(plans[0].deja?.split('\n') ?? []).map((ligne) => largeur(ligne, POLICE)));
  const gros = Math.min(2.6, LARGEUR / deja);
  const zoom = k ? mix(1.6, 1.42, suit) : mix(1.9, gros, entre) * (1.75 / gros) ** suit;
  const x = lisse((i) => Math.max(deja / 2, 6 + (CENTRE.x - 290) / (k ? 1.6 : 2.6), curseur(plans, i)[0] - (720 - CENTRE.x) / zoom), f, 9);
  const y = lisse((i) => curseur(plans, i)[1], f, 9);
  return {x, y, zoom, angle: 0.03, ex: CENTRE.x, ey: k ? basTitre(plans[k]) + 80 + (y + MARGE.y) * zoom : CENTRE.y};
};
/** Assez loin pour voir tout le champ, un peu penché, d'un côté puis de l'autre. */
const large = (plans: PlanPrompt[], k: number): Vue => {
  const c = champ(plans.slice(0, k + 1), ecriture(plans).fins[k] + 20);
  const zoom = Math.min(1.9, 860 / c.l);
  const haut = plans[k].titre ? basTitre(plans[k]) + 80 : 0;
  const angle = !k || k === plans.length - 1 ? 0.03 : k % 2 ? -1.3 : 1.1;
  return {x: c.x, y: c.y, zoom, angle, ex: CENTRE.x, ey: Math.max(CENTRE.y, haut + (c.h * zoom) / 2)};
};
const basTitre = (plan: PlanPrompt) => {
  const {taille} = policeTitre(plan);
  return TITRE.y + (plan.titre!.split('\n').length - 1) * taille * 1.04 + taille / 2;
};

const vue = (plans: PlanPrompt[], f: number): Vue => {
  const {fins} = ecriture(plans);
  const v = plans.reduce<Vue | undefined>((avant, plan, k) => {
    const ici = pres(plans, k, f);
    const entre = avant ? entreVues(avant, ici, avance(f, plan.debut * 30 - 2, {...CAMERA, duree: 20})) : ici;
    return entreVues(entre, large(plans, k), avance(f, fins[k] - 5, {...CAMERA, duree: 23}));
  }, undefined)!;
  return {...v, zoom: v.zoom * (1 - 0.0003 * Math.max(0, f - fins[0]))};
};

// Une orbite penchée autour du champ, à l'écran et en radians. Trois places où l'on peut lire :
// au fond en haut, à droite sous le champ, devant en bas. Entre deux places, on file derrière le champ.
const ORBITE = {x: 188, y: 490, penche: 0.22};
const PLACES = [-2.2, 0.5, 1.42];
const anglePlace = (n: number) => PLACES[n % 3] + 2 * Math.PI * Math.floor(n / 3);
type Pose = {x: number; y: number; taille: number; flou: number; opacite: number};

/** Au premier plan, les questions jaillissent et tournent autour du champ. */
const orbite = (i: number, f: number, fini: number, centre: P): Pose => {
  const sort = avance(f, fini + 1 + i * 5, {...ARRIVEE, duree: 30});
  const tour = fini + 33;
  const tours = avance(f, tour, CAMERA);
  const derive = 0.006 * (f - mix(tour - 9, tour + 34, tours));
  const place = ((i + 2) % 3) + tours; // après le tour, la première question est en haut
  const n = Math.floor(place);
  const angle = mix(anglePlace(n), anglePlace(n + 1), place - n) + derive - 1.9 * (1 - sort);
  const pres = Math.sin(angle); // -1 au fond, 1 devant
  // Plus une question file loin, plus elle s'efface : celle qui se pose reste lisible quand elles se croisent.
  const fuite = (Math.sin(Math.PI * (place - n)) * (anglePlace(n + 1) - anglePlace(n))) / 2.7;
  const [x, y] = [ORBITE.x * Math.cos(angle), ORBITE.y * Math.sin(angle)];
  return {
    x: centre[0] + (x * Math.cos(ORBITE.penche) - y * Math.sin(ORBITE.penche)) * sort,
    y: centre[1] + (x * Math.sin(ORBITE.penche) + y * Math.cos(ORBITE.penche)) * sort,
    taille: mix(0.38, 0.85 + 0.075 * pres, sort),
    flou: mix(20, 9.4 - 1.9 * pres, sort),
    opacite: Math.min(1, Math.max(0, f - fini - 1 - i * 5) / 3) * mix(0.88, 1, (pres + 1) / 2) * (1 - 0.6 * fuite),
  };
};

/** Ensuite, à chaque plan, une question devient nette et passe en titre. Celles qui restent attendent sous le champ. */
const question = (plans: PlanPrompt[], i: number, f: number, centre: P): Pose & {titre: number} => {
  let pose = orbite(i, f, ecriture(plans).fins[0], centre);
  let devient = 0;
  plans.slice(1, i + 2).forEach((plan, k) => {
    const p = avance(f, plan.debut * 30 - 3 + (k === i ? 0 : 3), {...CAMERA, duree: 20});
    const reste = plans[0].questions!.length - 1 - k;
    const [x, y] = reste > 1 ? [[330, 1262], [668, 1392]][i - k - 1] ?? [0, 0] : [540, 1330];
    const but: Pose =
      k === i
        ? {x: GAUCHE + largeur(plan.titre!.split('\n')[0], policeTitre(plan)) / 2, y: TITRE.y, taille: policeTitre(plan).taille / 130, flou: 0, opacite: 1}
        : {x: x + 16 * Math.sin(f / 31 + 2 * i), y: y + 10 * Math.sin(f / 23 + i), taille: 0.85, flou: 7.5, opacite: 1};
    pose = {
      x: mix(pose.x, but.x, p),
      y: mix(pose.y, but.y, p),
      taille: mix(pose.taille, but.taille, p),
      flou: mix(pose.flou, but.flou, k === i ? p ** 0.6 : p),
      opacite: mix(pose.opacite, but.opacite, p),
    };
    if (k === i) devient = p;
  });
  return {...pose, titre: devient};
};

export const prompt: Module<PlanPrompt> = {
  vue,
  fil: (plans, f) => {
    const {fins} = ecriture(plans);
    const barre = (i: number): P[] => {
      const [x, y] = curseur(plans, i);
      // Au repos, le curseur respire au lieu de disparaître : le trait n'est jamais coupé.
      const attend = i > fins[0] + 8 && i < (plans[1]?.debut ?? Infinity) * 30 + 6 ? 0.5 - 0.5 * Math.cos((i / 15) * Math.PI) : 0;
      const h = (CURSEUR.h * (1 - 0.45 * attend)) / 2;
      return [[x, y - h], [x, y + h]];
    };
    // Une ligne finie : le curseur se couche et la souligne, puis se relève sur la ligne suivante.
    const dessous = (k: number): P[] => {
      const [x, y] = curseur(plans, fins[k]);
      return [[x - 14, y + 34], [4, y + 34]];
    };
    const k = Math.max(0, plans.filter((plan) => f >= plan.debut * 30).length - 1);
    const {debut, raccord, entoure} = plans[k];
    const releve = avance(f, debut * 30, {...CAMERA, duree: 13});
    const ici = k > 1 && releve < 1 ? passe([dessous(k - 1), barre(Math.max(f, debut * 30 + 12))], releve, avance(f, debut * 30, {...CAMERA, duree: 11})) : barre(f);
    // La ligne finie, le trait la souligne, entoure les mots importants, ou fait le tour du champ avant de l'emporter.
    const fini = fins[k] + 2;
    const geste = (but: P[], e: number, tete: number, queue: number, retard = 0) => {
      const p = avance(f, fini, {...CAMERA, duree: tete});
      return {pts: passe([ici, but], p, avance(f, fini + retard, {...CAMERA, duree: queue}), 0.4), e: mix(CURSEUR.e, e, p)};
    };
    if (raccord === 'carte') return geste(depuis(contour(champ(plans, f), 13), curseur(plans, f)), 9, 26, 10);
    if (entoure) {
      const {ligne, x, l} = trouver(plans, entoure);
      return geste(arc(x + l / 2, ligne * LIGNE, l / 2 + 30, 42, 20, 400), 7, 26, 10);
    }
    return k ? geste(dessous(k), 7, 16, 15, 3) : {pts: ici, e: CURSEUR.e};
  },
  porte: champ,
  Image: ({plans, f, vue: v, plan: fixe, quitte}) => {
    const debut = plans[0].debut * 30;
    const {touches, fins, lignes} = ecriture(plans);
    const d = f - debut;
    const {fond, encre} = MONDES[plans[0].fond];
    const plein = champ(plans, f);
    const c = ecran(v, [plein.x, plein.y]);
    const questions = plans[0].questions ?? [];
    const ouvre = avance(d, -4, {duree: 17, courbe: Easing.bezier(0.3, 0.05, 0.1, 1)});
    const [x0, y0] = curseur(plans, debut);
    const vide: Forme = {x: x0, y: y0, l: CURSEUR.e, h: CURSEUR.h, rayon: 2};
    const deja = plans[0].deja?.split('\n').length ?? 0;
    // Chaque question qui jaillit pousse un peu le champ, qui revient en place.
    const recul = questions.reduce((somme, _, i) => {
      const t = f - fins[0] - 1 - i * 5;
      return t < 0 ? somme : somme + (i % 2 ? -7 : 7) * Math.exp(-t / 6) * Math.sin(t / 2.2);
    }, 0);
    const penche = questions.length ? 1.6 * Math.sin(Math.PI * avance(f, fins[0] + 33, CAMERA)) ** 2 : 0;
    const part = avance(f, quitte, SORTIE);
    const parti = f >= quitte && plans.at(-1)!.raccord === 'carte'; // la scène suivante dessine déjà le champ, devenu carte
    return (
      <>
        <Monde vue={fixe}>
          {questions.map((q, i) => {
            const {titre: t, ...pose} = question(plans, i, f, c);
            return t < 0.55 && <Texte key={q} {...pose} police={titre(130)} couleur={encre} ancre={0.5} opacite={pose.opacite * (1 - Math.max(0, t - 0.35) / 0.2)}>{q}</Texte>;
          })}
        </Monde>
        <Monde vue={v}>
          <div style={{position: 'absolute', transformOrigin: `${plein.x}px ${plein.y}px`, transform: `translateY(${recul}px) rotate(${penche}deg)`}}>
            {ouvre > 0 && !parti && <Bloc forme={entreFormes(vide, plein, ouvre)} couleur={encre} style={{boxShadow: `0 0 50px 14px ${fond}`}} />}
            {lignes.map((_, n) => (
              <div key={n} style={{...ecrit(POLICE), position: 'absolute', top: n * LIGNE, color: MONDES[inverse(plans[0].fond)].encre, opacity: (n < deja ? 0.55 : 1) * (1 - part), filter: part ? `blur(${10 * part}px)` : undefined}}>
                {touches.filter((t) => t.ligne === n && t.lettre && f >= t.t).map((t) => t.lettre).join('')}
              </div>
            ))}
          </div>
        </Monde>
        <Monde vue={fixe}>
          {plans.slice(1).map((plan, i) => {
            const pose = question(plans, i, f, c);
            const police = policeTitre(plan);
            const s = avance(f, (plans[i + 2]?.debut ?? Infinity) * 30 - 5, SORTIE) + avance(f, quitte, SORTIE);
            const net = Math.min(1, Math.max(0, pose.titre - 0.4) / 0.25);
            return plan.titre!.split('\n').map((ligne, j) => {
              const suite = j ? avance(f, plan.debut * 30 + 12 + 3 * j, ARRIVEE) : 1; // la question est la première ligne, le reste monte derrière elle
              return (
                <Texte key={`${i}-${j}`} x={j ? GAUCHE : pose.x} y={pose.y * (j ? 0 : 1) + (j ? TITRE.y : 0) + j * police.taille * 1.04 + 40 * (1 - suite) - 40 * s} police={police} couleur={encre} ancre={j ? 0 : 0.5} taille={j ? 1 : (pose.taille * 130) / police.taille} opacite={(j ? suite : net) * (1 - s)} flou={(j ? 12 * (1 - suite) : pose.flou) + 12 * s}>
                  {ligne}
                </Texte>
              );
            });
          })}
        </Monde>
      </>
    );
  },
  Sons: ({plans}) => {
    const debut = plans[0].debut * 30;
    const {touches, fins} = ecriture(plans);
    const lettres = touches.filter((t) => t.lettre && t.t > 0);
    const questions = plans[0].questions ?? [];
    return (
      <>
        <Son nom="clic" a={debut - 3} volume={0.18} />
        <Son nom="note" a={debut - 3} volume={0.12} />
        <Son nom="pose" a={debut + 6} volume={0.32} />
        {lettres.map(({t}, i) => i % 2 === 0 && <Son key={i} nom="frappe" variante={(i / 2) % 5} a={t} volume={0.15} />)}
        <Son nom="recule" a={fins[0] + 4} volume={0.26} />
        {questions.map((q, i) => <Son key={q} nom="jaillit" variante={i % 3} a={fins[0] + 4 + 5 * i} volume={0.2} />)}
        {questions.length > 0 && <Son nom="tourne" a={fins[0] + 44} volume={0.28} />}
        {plans.slice(1).map((plan) => (
          <Son key={plan.debut} nom="titre" a={plan.debut * 30 + 8} volume={0.3} />
        ))}
        {plans.map(({raccord, entoure}, k) => {
          const boucle = raccord === 'carte' || entoure;
          return (k > 0 || boucle) && <Son key={k} nom="trait" a={fins[k] + (boucle ? 15 : 10)} volume={boucle ? 0.3 : 0.2} />;
        })}
      </>
    );
  },
};
