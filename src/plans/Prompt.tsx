import {Easing, random} from 'remotion';
import type {PlanPrompt} from '../types';
import {ARRIVEE, avance, CAMERA, mix, RACCORD} from '../mouvement';
import {Bloc, ecran, Monde, type Forme, type Vue} from '../scene';
import {Son} from '../sons';
import {BLANC, CENTRE, CORAIL, largeur, NOIR, PHRASE, PROMPT} from '../style';

// Le monde de ce plan : (0, 0) est le bord gauche du texte, au milieu de sa ligne.
const MARGE = {x: 48, y: 73};
const CHAMP_VIDE = 290;
const CURSEUR = {l: 5, h: 50};
const IMAGES_PAR_LETTRE = 1.6;
const ZOOM = {debut: 2.6, frappe: 1.75, large: 1.25};

/** Image (depuis le début du plan) où chaque lettre s'écrit : un rythme de main, pas de machine. */
const frappes = ({texte}: PlanPrompt) => {
  let t = 5;
  return [...texte].map((lettre, i) => {
    t += IMAGES_PAR_LETTRE * (lettre === ' ' ? 1.5 : 0.75 + 0.35 * random(texte + i));
    return t;
  });
};

/** Le curseur glisse jusqu'à sa place et y arrive quand la lettre apparaît. */
const curseurX = (plan: PlanPrompt, d: number) => {
  const {texte} = plan;
  return frappes(plan).reduce(
    (x, t, i) => x + (largeur(texte.slice(0, i + 1), PROMPT) - largeur(texte.slice(0, i), PROMPT)) * Math.min(1, Math.max(0, d - t + 1)),
    6
  );
};

/** Moyenne glissante : la caméra et le champ suivent la frappe sans à-coups. */
const lisse = (fn: (d: number) => number, d: number, rayon: number) => {
  let somme = 0;
  let poids = 0;
  for (let k = -6; k <= 6; k++) {
    const p = 7 - Math.abs(k);
    somme += p * fn(d + (k * rayon) / 6);
    poids += p;
  }
  return somme / poids;
};

const finFrappe = (plan: PlanPrompt) => frappes(plan).at(-1)!;
const largeurChamp = (plan: PlanPrompt, d: number) =>
  lisse((k) => Math.max(CHAMP_VIDE, curseurX(plan, k) + 2 * MARGE.x), d, 4);

const vue = (plan: PlanPrompt, d: number): Vue => {
  const ecrit = finFrappe(plan);
  const suit = avance(d, 0, {duree: ecrit, courbe: CAMERA.courbe});
  const recule = avance(d, ecrit - 6, {...CAMERA, duree: 24});
  const zoom =
    mix(1.9, ZOOM.debut, avance(d, -RACCORD.duree, RACCORD)) *
    (ZOOM.frappe / ZOOM.debut) ** suit *
    (ZOOM.large / ZOOM.frappe) ** recule *
    (1 - 0.0004 * Math.max(0, d - ecrit));
  // La caméra attend que le curseur arrive à droite (x = 720), le suit, puis recadre tout le champ.
  const attente = 6 + (CENTRE.x - 290) / ZOOM.debut;
  const suivi = lisse((k) => Math.max(attente, curseurX(plan, k) - (720 - CENTRE.x) / zoom), d, 9);
  return {x: mix(suivi, largeurChamp(plan, d) / 2 - MARGE.x, recule), y: 0, zoom};
};

/** Le curseur, à l'écran : c'est lui que devient le mot fort du plan d'avant. */
export const entree = (plan: PlanPrompt, d: number): Forme => {
  const v = vue(plan, d);
  return {...ecran(v, curseurX(plan, d), 0), l: CURSEUR.l * v.zoom, h: CURSEUR.h * v.zoom};
};

export const Prompt = ({plan, f}: {plan: PlanPrompt; f: number}) => {
  const debut = plan.debut * 30;
  const d = f - debut;
  const temps = frappes(plan);
  const ecrit = finFrappe(plan);
  const jaillit = (i: number) => ecrit + 1 + i * 5;
  const tour = ecrit + 33;
  const tours = avance(d, tour, CAMERA);
  // Entre deux tours, l'orbite dérive lentement de part et d'autre de sa place de lecture.
  const derive = 0.006 * (d - mix(tour - 9, tour + 34, tours));
  const l = largeurChamp(plan, d);
  const ouvre = avance(d, -4, {duree: 17, courbe: Easing.bezier(0.3, 0.05, 0.1, 1)});
  const x = curseurX(plan, d);
  const clignote = d < ecrit + 10 || (d - ecrit - 10) % 30 > 15;
  // Chaque question qui jaillit pousse un peu le champ, qui revient en place.
  const recul = plan.questions.reduce((somme, _, i) => {
    const t = d - jaillit(i);
    return t < 0 ? somme : somme + (i % 2 ? -7 : 7) * Math.exp(-t / 6) * Math.sin(t / 2.2);
  }, 0);

  return (
    <>
      {d >= -RACCORD.duree && <Monde vue={vue(plan, d)}>
        {plan.questions.map((question, i) => (
          <Question key={question} texte={question} d={d - jaillit(i)} place={i + tours} derive={derive} centre={l / 2 - MARGE.x} />
        ))}
        <div style={{position: 'absolute', transformOrigin: `${l / 2 - MARGE.x}px 0`, transform: `translateY(${recul}px) rotate(${1.6 * Math.sin(Math.PI * tours) ** 2}deg)`}}>
          {ouvre > 0 && (
            <Bloc
              x={mix(6, l / 2 - MARGE.x, ouvre)}
              y={0}
              l={mix(CURSEUR.l, l, ouvre)}
              h={mix(CURSEUR.h, 2 * MARGE.y, ouvre)}
              rayon={mix(2, 36, ouvre)}
              couleur={BLANC}
              ombre
            />
          )}
          <div style={{position: 'absolute', whiteSpace: 'pre', font: PROMPT.replace('px', 'px/0'), textRendering: 'geometricPrecision', color: NOIR}}>
            {[...plan.texte].filter((_, i) => d >= temps[i]).join('')}
          </div>
          {d >= 0 && clignote && <Bloc x={x} y={0} {...CURSEUR} couleur={CORAIL} />}
        </div>
      </Monde>}
      <Son nom="clic" a={debut} volume={0.18} />
      <Son nom="note" a={debut} volume={0.12} />
      <Son nom="pose" a={debut + 7} volume={0.32} />
      {temps.map((t, i) => i % 2 === 0 && <Son key={i} nom="frappe" variante={(i / 2) % 5} a={debut + t} volume={0.16} />)}
      <Son nom="recule" a={debut + ecrit + 4} volume={0.26} />
      {plan.questions.map((q, i) => (
        <Son key={q} nom="jaillit" variante={i} a={debut + jaillit(i) + 3} volume={0.2} />
      ))}
      <Son nom="tourne" a={debut + tour + CAMERA.duree / 2} volume={0.28} />
    </>
  );
};

// Une orbite penchée autour du champ, en px du monde et en radians. Trois places où l'on peut lire :
// au fond en haut, à droite sous le champ, devant en bas. Entre deux places, on file derrière le champ.
const ORBITE = {x: 150, y: 392, penche: 0.22};
const PLACES = [-2.2, 0.5, 1.42];
const anglePlace = (n: number) => PLACES[n % 3] + 2 * Math.PI * Math.floor(n / 3);

/** Une question floue : elle jaillit de derrière le champ, puis tourne autour. */
const Question = ({texte, d, place, derive, centre}: {texte: string; d: number; place: number; derive: number; centre: number}) => {
  if (d < 0) return null;
  const sort = avance(d, 0, {...ARRIVEE, duree: 30});
  const n = Math.floor(place);
  const angle = mix(anglePlace(n), anglePlace(n + 1), place - n) + derive - 1.9 * (1 - sort);
  const [x, y] = [ORBITE.x * Math.cos(angle), ORBITE.y * Math.sin(angle)];
  const pres = Math.sin(angle); // -1 au fond, 1 devant
  // Plus une question file loin, plus elle s'efface : celle qui se pose reste lisible quand elles se croisent.
  const fuite = Math.sin(Math.PI * (place - n)) * (anglePlace(n + 1) - anglePlace(n)) / 2.7;
  return (
    <div
      style={{
        position: 'absolute',
        left: centre + (x * Math.cos(ORBITE.penche) - y * Math.sin(ORBITE.penche)) * sort,
        top: (x * Math.sin(ORBITE.penche) + y * Math.cos(ORBITE.penche)) * sort,
        transform: `translate(-50%, -50%) scale(${mix(0.3, 0.68 + 0.06 * pres, sort)})`,
        font: PHRASE,
        textRendering: 'geometricPrecision',
        whiteSpace: 'pre',
        color: BLANC,
        opacity: Math.min(1, d / 3) * mix(0.88, 1, (pres + 1) / 2) * (1 - 0.6 * fuite),
        filter: `blur(${mix(16, 7.5 - 1.5 * pres, sort)}px)`,
      }}
    >
      {texte}
    </div>
  );
};
