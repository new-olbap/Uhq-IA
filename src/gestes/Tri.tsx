import {interpolateColors} from 'remotion';
import {arc, contour, courbe, droite, enchainer, longueur, passe, type Forme, type P} from '../fil';
import {ARRIVEE, avance, CAMERA, mix, RACCORD, ressort, SORTIE} from '../mouvement';
import {Bloc, Coche, entreFormes, FIXE, Monde, Mots, Texte, Titres, type Module} from '../scene';
import {Son} from '../sons';
import {ajuste, CENTRE, CORAIL, GAUCHE, inverse, largeur, MONDES, NOIR, titre} from '../style';
import type {PlanTri} from '../types';

// Quarante messages tombent d'une fente. Le trait les lit rangée par rangée, raye les pubs, encadre la pile des pareils,
// souligne « toi », puis devient la main qui valide.
const FENTE = 584;
const PUBS = [5, 14, 19, 26, 33];
const TOI = [2, 11, 20, 29, 36];
const TOUS = Array.from({length: 40}, (_, i) => i);
const PAREILS = TOUS.filter((i) => !PUBS.includes(i) && !TOI.includes(i)); // 30
/** Quatre colonnes, dix rangées, remplies par le bas. */
const rangee = (i: number) => 9 - Math.floor(i / 4);
const place = (i: number): Forme => ({x: 182.5 + (i % 4) * 218.33, y: 624 + rangee(i) * 86, l: 205, h: 76, rayon: 26});
/** Un désordre toujours le même, entre -1 et 1. */
const hasard = (i: number, n: number) => Math.sin(i * 127.1 + n * 311.7);

const fente = droite([80, FENTE], [940, FENTE]);
const chemin = enchainer([fente, ...Array.from({length: 10}, (_, r) => {
  const y = 667 + 86 * r;
  return r % 2 ? droite([80, y], [940, y]) : droite([940, y], [80, y]);
})]);
const derniere = droite([80, 667 + 86 * 9], [940, 667 + 86 * 9]);
const DEMI_TOUR = (longueur(chemin) - 11 * 860) / 10;
/** À quelle distance du départ le trait passe sous la carte i. */
const passage = (i: number) => {
  const [r, {x}] = [rangee(i), place(i)];
  return (r + 1) * (860 + DEMI_TOUR) + (r % 2 ? x - 80 : 940 - x);
};
const rature = enchainer(PUBS.map((i, k) => {
  const {x, y} = place(i);
  const [a, b]: P[] = [[x - 118, y + 10], [x + 118, y - 10]];
  return k % 2 ? droite(a, b) : droite(b, a);
}), 0.7);

const temps = (plans: PlanTri[]) => {
  const [, pareils, pubs, range, reste, valide, parti] = plans.map((p) => p.debut * 30);
  return {
    pose: (i: number) => -14 + 1.52 * i + 2.4 * hasard(i, 9), plein: 48, pareils, pubs, range, reste, valide, fond: valide + 20, coche: (k: number) => valide - 6 + 4 * k,
    lit: pareils - 6, raye: pubs - 6, repond: range + 74, appuie: parti,
    part: (j: number) => parti + 3 + 0.7 * (PAREILS.length - 1 - j),
  };
};
/** De 0 à 1, l'avancée de la lecture ; à une vitesse presque constante. */
const lecture = (plans: PlanTri[], f: number) => avance(f, temps(plans).lit, {duree: 60, courbe: (x) => x * x * (3 - 2 * x)});

/** La réponse vaut pour les 30 : la pile s'ouvre et se referme, comme un jeu de cartes qu'on feuillette. */
const feuillette = (plans: PlanTri[], f: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, (f - temps(plans).repond - 26) / 30)));

/** La pile : `y` est le milieu de la carte du dessous. */
const pile = (plans: PlanTri[], f: number) => {
  const t = temps(plans);
  const revient = f > t.fond - 4;
  const y = revient ? mix(2500, 930, avance(f, t.fond, {...CAMERA, duree: 24})) : mix(1060, 2500, avance(f, t.reste - 8, CAMERA));
  const k = revient ? 0.86 : 1;
  // La réponse qui se pose tasse la pile.
  const tasse = f > t.repond ? 1 - 0.45 * Math.exp((t.repond - f) / 5) * Math.cos((f - t.repond) / 2.6) : 1;
  return {y, l: 700 * k, h: 400 * k, pas: 5 * k * tasse + 2.8 * feuillette(plans, f), k};
};
const cadre = (plans: PlanTri[], f: number): Forme => {
  const p = pile(plans, f);
  const haut = 29 * p.pas;
  return {x: CENTRE.x, y: p.y - haut / 2, l: p.l, h: p.h + haut, rayon: 48 * p.k};
};
const bouton = (plans: PlanTri[], f: number): Forme => {
  const {appuie} = temps(plans);
  const enfonce = f > appuie ? Math.min(1, (f - appuie) / 2) * Math.exp(-Math.max(0, f - appuie - 2) / 6) : 0;
  return {x: CENTRE.x, y: 1290 + 16 * enfonce, l: 760 * (1 - 0.06 * enfonce), h: 204 * (1 - 0.06 * enfonce), rayon: 102};
};

/** Une main, index tendu, le bout du doigt en (x, y). */
const main = (x: number, y: number): P[] =>
  [
    ...courbe([-60, 1000], [-66, 820], [-190, 660], [-212, 499], 20),
    ...arc(-176, 478, 42, 42, 150, 320),
    ...courbe([-144, 451], [-110, 490], [-80, 520], [-46, 540], 10),
    ...arc(0, 46, 46, 46, 180, 360),
    ...arc(86, 300, 40, 40, 180, 360),
    ...arc(164, 330, 38, 38, 180, 360),
    ...arc(236, 365, 34, 34, 180, 360),
    ...courbe([270, 560], [262, 720], [205, 780], [200, 1000], 20),
  ].map(([a, b]) => [x + a, y + b]);
const doigt = (plans: PlanTri[], f: number): P[] => {
  const {appuie} = temps(plans);
  const recule = avance(f, appuie + 14, {duree: 20, courbe: (x) => x * x});
  const vise = 60 * (1 - avance(f, appuie - 5, {duree: 5, courbe: (x) => x * x}));
  return main(620 + 60 * recule, 1310 + vise + bouton(plans, f).y - 1290 + 1100 * recule + 4 * Math.sin(f / 6));
};

/** Où est la carte i, sa taille, et ce qu'on lit dessus. */
const carte = (plans: PlanTri[], i: number, f: number): Forme & {angle: number; lue: number} => {
  const t = temps(plans);
  const apres = f - t.pose(i);
  const chute = Math.min(1, Math.max(0, 1 + apres / 13)) ** 1.9;
  const parcouru = mix(860, longueur(chemin), lecture(plans, f)) + 1500 * avance(f, t.lit + 48, {duree: 16, courbe: (x) => x});
  const lue = avance(parcouru, passage(i) - 160, {duree: 1300, courbe: (x) => x * x * (3 - 2 * x)});
  const range = place(i);
  const tas = 1 - lue;
  const frisson = Math.min(1, Math.max(0, (f - t.plein - 6 - 1.6 * (9 - rangee(i))) / 14));
  const secoue = (apres > 0 ? 9 * Math.exp(-apres / 4) * Math.sin(apres / 1.6) : 0) + 8 * Math.sin(Math.PI * frisson) * Math.sin(11 * frisson);
  let c: Forme = {...range, x: range.x + 26 * hasard(i, 1) * tas, y: mix(470, range.y + (rangee(i) ? 12 : 4) * hasard(i, 2) * tas, chute), l: 205 * (1 + 0.12 * tas), h: 76 * (1 + 0.12 * tas)};
  // La rangée du bas est posée presque à plat, sur le sol.
  let angle = ((rangee(i) < 9 ? 15 : 4) * hasard(i, 3) + secoue) * tas + (1 - chute) * 20 * hasard(i, 4);

  const [pub, toi, j] = [PUBS.indexOf(i), TOI.indexOf(i), PAREILS.indexOf(i)];
  if (pub >= 0) {
    // Rayée, puis jetée sur le côté.
    const file = avance(f, t.range + 2 * pub, {duree: 16, courbe: (x) => x ** 2});
    c = {...c, x: c.x + 1200 * file, y: c.y + 60 * file};
    angle += 24 * file;
  }
  if (toi >= 0) {
    // Mise de côté en bas, puis en grand au centre, puis fondue dans le bouton.
    c = entreFormes(c, {x: CENTRE.x + (toi - 2) * 176, y: 1398, l: 164, h: 70, rayon: 26}, avance(f, t.range + 2 * toi, CAMERA));
    const saute = [-46, 40, 90].reduce((s, d) => s + Math.sin(Math.PI * Math.min(1, Math.max(0, (f - t.reste - d - 6 * toi) / 13))), 0);
    c = entreFormes(c, {x: CENTRE.x, y: 690 + 160 * toi, l: 830, h: 144, rayon: 48}, avance(f, t.reste - 4 + 3 * toi, {...CAMERA, duree: 20}));
    c = {...c, y: c.y - 18 * saute};
    c = entreFormes(c, bouton(plans, f), avance(f, t.fond + 2 * (4 - toi), {...CAMERA, duree: 16}));
  }
  if (j >= 0) {
    // Sur la pile, puis envolée. Celle du dessous reste : c'est la porte de l'écran de fin.
    const p = pile(plans, f);
    const vole = avance(f, t.range + 0.8 * j, {...CAMERA, duree: 18});
    c = entreFormes(c, {x: CENTRE.x + 4 * hasard(j, 5), y: p.y - j * p.pas, l: p.l, h: p.h, rayon: 48 * p.k}, vole);
    c = {...c, x: c.x + 130 * hasard(j, 6) * Math.sin(Math.PI * vole) + 24 * feuillette(plans, f) * Math.sin(j / 4 - f / 2.6)};
    const envol = j ? avance(f, t.part(j), {duree: 17, courbe: (x) => x ** 1.7}) : 0;
    c = {...c, x: c.x + 1150 * envol, y: c.y - 150 * Math.sin(1.9 * envol) + 70 * hasard(j, 7) * envol, l: c.l * (1 - 0.3 * envol), h: c.h * (1 - 0.3 * envol)};
    angle += 10 * hasard(j, 8) * Math.sin(Math.PI * vole) + 26 * envol;
  }
  return {...c, angle, lue};
};

export const tri: Module<PlanTri> = {
  vue: (plans, f) => {
    const t = temps(plans);
    const coup = (a: number, force: number) => (f > a ? force * Math.exp((a - f) / 5) * Math.sin((f - a) / 2) : 0);
    const pluie = 0.22 * Math.sin(f * 1.7) * (1 - avance(f, 34, CAMERA));
    return {...FIXE, zoom: 1 + 0.004 * Math.sin(f / 38), angle: 0.03 + pluie + coup(t.plein, 0.9) + coup(t.repond, 0.7) + coup(t.appuie, -0.6)};
  },
  fil: (plans, f) => {
    const t = temps(plans);
    const vite = {...CAMERA, duree: 22};
    if (f < t.raye) {
      const tremble = 7 * (1 - avance(f, 38, CAMERA));
      const vibre = fente.map(([x, y]): P => [x, y + tremble * Math.sin((Math.PI * (x - 80)) / 430) * Math.sin(f * 1.3)]);
      const p = lecture(plans, f);
      return {pts: p ? passe([fente, chemin.slice(fente.length)], p, avance(f, t.lit + 14, {duree: 50, courbe: (x) => x * x * (3 - 2 * x)}) * (1 - 860 / longueur(chemin))) : vibre, e: 15};
    }
    if (f < t.range - 4) return {pts: passe([derniere, rature], avance(f, t.raye, {...CAMERA, duree: 26}), avance(f, t.raye + 6, {...CAMERA, duree: 24})), e: 13};
    if (f < t.reste - 8) return {pts: passe([rature, contour(cadre(plans, f), 15)], avance(f, t.range - 4, {...CAMERA, duree: 30}), avance(f, t.range + 4, {...CAMERA, duree: 30})), e: 13};
    // Sous la dernière ligne du titre : « de toi », puis « tu valides ».
    const [toi, valides] = plans.slice(4, 6).map((plan) => {
      const lignes = plan.titre.split('\n');
      return largeur(lignes.at(-1)!, titre(ajuste(lignes, titre, 130)));
    });
    const dessous = droite([GAUCHE, 566], [GAUCHE + mix(toi, valides, avance(f, t.valide - 4, CAMERA)), 566]);
    if (f < t.fond) return {pts: passe([contour(cadre(plans, t.reste - 8), 15), dessous], avance(f, t.reste - 8, vite), avance(f, t.reste - 4, vite)), e: 15};
    return {pts: passe([dessous, doigt(plans, f)], avance(f, t.fond - 2, {...CAMERA, duree: 28}), avance(f, t.fond + 2, {...CAMERA, duree: 28})), e: 13};
  },
  porte: (plans, f) => carte(plans, PAREILS[0], f),
  Image: ({plans, f, vue, plan: fixe, quitte}) => {
    const t = temps(plans);
    const {fond, encre, gris} = MONDES[plans[0].fond];
    const texte = MONDES[inverse(plans[0].fond)].encre;
    const {pareil, reponse, inutile, toi, bouton: mot} = plans[0].cartes!;
    const b = bouton(plans, f);
    const [nombre, ...suite] = plans[0].titre.split('\n');
    const grand = titre(350);
    const bord = GAUCHE + largeur(nombre, grand);
    const petit = titre(ajuste(suite, titre, 130, 906 - bord));
    const compte = Math.min(40, TOUS.filter((i) => f >= t.pose(i)).length);
    const sort = avance(f, plans[0].fin * 30 - 13, SORTIE);
    const main = doigt(plans, f);

    return (
      <>
        <Monde vue={vue}>
          {TOUS.map((i) => {
            const c = carte(plans, i, f);
            if (c.y > 2300) return null;
            const [estPub, rang, j] = [PUBS.includes(i), TOI.indexOf(i), PAREILS.indexOf(i)];
            const chaud = rang < 0 ? 0 : avance(f, t.reste - 4 + 3 * rang, ARRIVEE);
            const fondu = rang < 0 ? 0 : avance(f, t.fond, SORTIE);
            const envers = c.lue > 0.5;
            const voile = avance(f, t.raye, ARRIVEE) * (1 - avance(f, t.range - 8, CAMERA));
            const couleur = !envers ? encre : estPub ? interpolateColors(voile, [0, 1], [gris, '#55555B']) : rang >= 0 ? interpolateColors(chaud, [0, 1], [fond, CORAIL]) : encre;
            const sur = j === PAREILS.length - 1; // la carte du dessus
            const enPile = j < 0 ? 0 : avance(f, t.range + 0.8 * j, {...CAMERA, duree: 18});
            const k = c.l / 205;
            return (
              <div key={i} style={{position: 'absolute', left: c.x, top: c.y, opacity: estPub ? 1 : 1 - 0.74 * voile, transform: `rotate(${c.angle}deg) perspective(900px) rotateX(${180 * c.lue - (envers ? 180 : 0)}deg)`}}>
                <Bloc forme={{...c, x: 0, y: 0}} couleur={couleur} style={{boxShadow: rang >= 0 && envers ? `inset 0 0 0 5px ${interpolateColors(chaud, [0, 1], [encre, CORAIL])}, 0 0 0 5px ${fond}` : `0 0 0 3px ${fond}`}} />
                {!envers && [130, 84].map((l, n) => <Bloc key={l} forme={{x: (l - 150) / 2, y: 26 * n - 13, l, h: 12, rayon: 6}} couleur={MONDES[inverse(plans[0].fond)].gris} />)}
                {envers && (j < 0 || enPile < 1 || sur || !j) && (
                  <Texte x={0} y={-95 * enPile * (c.h / 400)} police={titre(rang >= 0 ? mix(40, 92, Math.min(1, Math.max(0, (c.l - 205) / 600))) : 40)} taille={j >= 0 ? k : 1} couleur={estPub ? interpolateColors(voile, [0, 1], ['#C2C2C6', encre]) : rang >= 0 ? interpolateColors(chaud, [0, 1], [encre, NOIR]) : texte} ancre={0.5} opacite={(1 - fondu) * (j === 0 ? 1 - enPile : 1)}>
                    {estPub ? inutile : rang >= 0 ? toi[rang] : pareil}
                  </Texte>
                )}
                {rang >= 0 && f > t.coche(rang) && <Coche x={350} taille={ressort(f, t.coche(rang), 12, 0.4) * (1 - fondu)} fond={NOIR} trait={CORAIL} />}
                {sur && f > t.repond - 9 && (
                  <div style={{position: 'absolute', transform: `translateY(${92 * (c.h / 400)}px) scale(${(c.l / 700) * mix(1.7, 1, avance(f, t.repond - 9, {duree: 9, courbe: (x) => x * x}))})`, opacity: avance(f, t.repond - 9, {duree: 5, courbe: (x) => x})}}>
                    <Bloc forme={{x: 0, y: 0, l: 616, h: 156, rayon: 40}} couleur={texte} />
                    <Texte x={0} y={-3} police={titre(ajuste([reponse], titre, 90, 540))} couleur={encre} ancre={0.5}>{reponse}</Texte>
                  </div>
                )}
              </div>
            );
          })}
          <Mots texte={mot} x={b.x} y={b.y - 4} police={titre(128)} couleur={NOIR} f={f} debut={t.fond + 13} ancre={0.5} />
          {f > t.fond + 8 && (
            <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', opacity: avance(f, t.fond + 24, ARRIVEE)}}>
              <path d={`M${main.map((p) => p.join(' ')).join('L')}Z`} fill={encre} />
            </svg>
          )}
        </Monde>
        <Monde vue={fixe}>
          {/* La fente : rien ne dépasse au-dessus. */}
          {f < t.lit + 6 && <Bloc forme={{x: 540, y: FENTE - 700, l: 1400, h: 1400, rayon: 0}} couleur={fond} />}
          <Texte x={bord} y={400 - 40 * sort} police={grand} couleur={encre} ancre={1} opacite={1 - sort} flou={12 * sort} taille={1 + (f > t.plein ? 0.09 * Math.exp((t.plein - f) / 5) : 0)}>
            {String(compte)}
          </Texte>
          <Mots texte={suite.join('\n')} x={bord + 34} y={412 - 0.1 * petit.taille} police={petit} couleur={encre} f={f} debut={-99} fin={plans[0].fin * 30 - 13} />
          <Titres plans={plans.slice(1)} f={f} quitte={quitte} bas={540} />
        </Monde>
      </>
    );
  },
  // Combien de cartes sont vraiment sur la pile. Devant le trait, qui l'encadre.
  Dessus: ({plans, f, vue}) => {
    const t = temps(plans);
    if (f < t.range + 14 || f > t.appuie + 12) return null;
    const {fond, encre} = MONDES[plans[0].fond];
    const c = cadre(plans, f);
    const n = PAREILS.filter((_, j) => f >= t.range + 0.8 * j + 14).length;
    return (
      <Monde vue={vue}>
        <div style={{position: 'absolute', left: c.x + c.l / 2 - 26, top: c.y - c.h / 2 + 12, transform: `scale(${ressort(f, t.range + 14, 16, 0.35) * (1 - avance(f, t.appuie + 2, SORTIE)) * (c.l / 700)})`}}>
          <Bloc forme={{x: 0, y: 0, l: 172, h: 116, rayon: 58}} couleur={fond} style={{boxShadow: `inset 0 0 0 9px ${encre}`}} />
          <Texte x={0} y={-3} police={titre(60)} couleur={encre} ancre={0.5}>{`×${n}`}</Texte>
        </div>
      </Monde>
    );
  },
  Sons: ({plans}) => {
    const t = temps(plans);
    return (
      <>
        {TOUS.filter((i) => i > 9 && i % 4 === 3).map((i) => <Son key={i} nom="carte" variante={i % 3} a={t.pose(i)} volume={0.2 + 0.004 * i} />)}
        <Son nom="pose" a={t.plein} volume={0.36} />
        <Son nom="trait" a={t.lit + 24} volume={0.26} />
        <Son nom="tranche" a={t.raye + 12} volume={0.3} />
        <Son nom="recule" a={t.range + 14} volume={0.26} />
        <Son nom="pose" a={t.repond} volume={0.4} />
        {[0, 1, 2].map((k) => <Son key={k} nom="carte" variante={k} a={t.repond + 30 + 8 * k} volume={0.24} />)}
        {[0, 1, 2, 3, 4].map((k) => <Son key={k} nom="note" a={t.reste + 10 + 3 * k} volume={0.07 + 0.01 * k} />)}
        {[0, 1, 2, 3, 4].map((k) => <Son key={k} nom="frappe" variante={k} a={t.coche(k)} volume={0.22} />)}
        <Son nom="aspire" a={t.fond + 12} volume={0.24} />
        <Son nom="clic" a={t.appuie} volume={0.42} />
        <Son nom="valide" a={t.appuie + 2} volume={0.26} />
        <Son nom="jaillit" variante={1} a={t.appuie + 8} volume={0.28} />
        <Son nom="plonge" a={plans.at(-1)!.fin * 30 - RACCORD.avance + 12} volume={0.24} />
      </>
    );
  },
};
