import {interpolate, interpolateColors} from 'remotion';
import {arc, contour, depuis, droite, enchainer, fondre, longueur, position, troncon, type Forme, type P} from '../fil';
import {ARRIVEE, avance, CAMERA, mix, RACCORD, ressort, SORTIE} from '../mouvement';
import {Bloc, Coche, entreVues, FIXE, Monde, Mots, Paragraphe, Texte, Titres, type Module} from '../scene';
import {Son} from '../sons';
import {CENTRE, corps, CORAIL, inverse, largeur, MONDES, NOIR, titre} from '../style';
import type {PlanTaches} from '../types';

// Le chatbot donne une liste, et chaque ligne retombe sur « toi », debout sur le trait tendu comme une corde.
// Puis la corde lance les tâches, le trait devient un rail, et le train s'arrête tout seul devant le bouton.
const CORDE = 1300;
const H = 120; // hauteur d'une carte
const TOI = 160;
const MOT = titre(60);
const E = 18;
const LISTE = {x: 132, y: 786, pas: 90, taille: 1.24}; // la réponse du chatbot, dans sa bulle
const BULLE: Forme = {x: CENTRE.x, y: 868, l: 830, h: 500, rayon: 52};

// Le parcours : une bosse, un looping, trois collines (une par tâche), le quai.
const COLLINES = 2900;
const PAS = 780;
const GARE = 6020;
const BOUTON: Forme = {x: GARE, y: 1190, l: 1030, h: 350, rayon: 175};
const colline = (x: number) => 664 + 28 * Math.cos((2 * Math.PI * (x - COLLINES)) / PAS);
const looping = arc(1950, 960, 340, 340, 90, -270);
const elan = enchainer([droite([1130, 760], [1230, 760]), looping]);
const suite = enchainer([
  elan,
  Array.from({length: 118}, (_, i): P => [COLLINES + 20 * i, colline(COLLINES + 20 * i)]),
  droite([GARE - 520, 700], [GARE + 560, 700]),
]);
const rail = enchainer([droite([-60, CORDE], [420, CORDE]), suite]);
/** Le chemin des cartes : droit vers le haut depuis la pile, puis sur le rail à partir de la bosse. */
const vol = enchainer([droite([CENTRE.x, 1500], [CENTRE.x, 760]), suite]);
const BOSSE = {vol: longueur(vol) - longueur(suite), rail: longueur(rail) - longueur(suite)};
/** À l'intérieur du looping les toits se rejoignent : le train s'y étire de 40 %. `serre` mesure le rail en longueur de train, `etire` fait l'inverse. */
const [ENTREE, SORTIE_LOOPING] = [longueur(elan) - longueur(looping), longueur(elan)].map((d) => BOSSE.vol + d);
const rampe = (u: number) => (u <= 0 ? 0 : u < 1 ? u ** 3 - u ** 4 / 2 : u - 0.5); // intégrale d'une marche douce
const serre = (d: number) => d - 90 * (rampe((d - ENTREE) / 300 + 2) - rampe((d - SORTIE_LOOPING) / 300 - 1));
const etire = (s: number) => Array.from({length: 20}).reduce<number>((d) => d + s - serre(d), s);
const [PILE, QUAI] = [424, longueur(vol) - 560]; // le milieu du train, au départ et à l'arrivée

/** Le train garde son élan : il ralentit en montant, file dans les creux, puis freine à quai. Le temps va de 0 à 1. */
const horaire = (() => {
  const etapes = [{temps: 0, d: PILE, x: CENTRE.x}];
  for (let d = PILE + 20; d < QUAI; d += 20) {
    const {x, y} = position(vol, d);
    etapes.push({temps: etapes.at(-1)!.temps + 1 / Math.sqrt((y - 450) * Math.min(1, (QUAI - d) / 450)), d, x});
  }
  const total = etapes.at(-1)!.temps;
  return etapes.map((e) => ({...e, temps: e.temps / total}));
})();
const parcouru = (t: number) => interpolate(t, horaire.map((e) => e.temps), horaire.map((e) => e.d), {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
/** Quand le milieu du train passe au-dessus de `x`, sur les collines. */
const passage = (x: number) => horaire.filter((e) => e.x < x).at(-1)!.temps;
const MESSAGES = [0, 1, 2].flatMap((colonne) => [130, 390, 650].map((x, i) => ({colonne, i, x: COLLINES + PAS * colonne + x, temps: passage(COLLINES + PAS * colonne + x - 260)})));

const temps = (plans: PlanTaches[]) => {
  const [repond, retombe, part, arrete] = plans.map((p) => p.debut * 30);
  const [lance, gare] = [part - 6, arrete - 2];
  const sur = (t: number) => lance + t * (gare - lance);
  return {
    repond, lance, gare, sur,
    vole: (k: number) => retombe - 14 + 2 * k,
    choc: (k: number) => retombe + [11, 22, 31, 38][k],
    fait: (k: number) => sur(passage(COLLINES + PAS * (k + 1) - 330)),
    appuie: plans[3].fin * 30 - RACCORD.avance - 6,
  };
};

const milieu = (plans: PlanTaches[], f: number) => {
  const {lance, gare} = temps(plans);
  return parcouru((f - lance) / (gare - lance));
};
/** De combien la corde descend : chaque tâche pèse, puis tout repart d'un coup. */
const poids = (plans: PlanTaches[], f: number) => {
  const t = temps(plans);
  const charge = 14 + [0, 1, 2, 3].reduce((s, k) => s + (f > t.choc(k) ? 42 * ressort(f, t.choc(k), 15, 0.2) : 0), 0);
  return f < t.lance ? charge + 3 * Math.sin(f / 6) : charge * (1 - ressort(f, t.lance, 13, 0.14));
};
const corde = (plans: PlanTaches[], f: number): P[] => {
  const s = poids(plans, f);
  return Array.from({length: 61}, (_, i) => {
    const u = (i - 30) / 30;
    return [CENTRE.x + 600 * u, CORDE + (s / 0.89) * (1 - Math.sqrt(u * u + 0.012))];
  });
};
/** « toi », écrasé un peu plus à chaque tâche. */
const toi = (plans: PlanTaches[], f: number) => {
  const t = temps(plans);
  const ecrase = [0, 1, 2, 3].reduce((s, k) => (f > t.choc(k) ? s - 0.03 - 0.16 * Math.exp((t.choc(k) - f) / 4) : s), 1);
  const k = f < t.lance ? ecrase : mix(ecrase, 1, avance(f, t.lance, ARRIVEE));
  const saute = f > t.lance ? 210 * Math.max(0, Math.sin((Math.PI * (f - t.lance)) / 26)) : 0;
  return {k, pied: CORDE + poids(plans, f) - E / 2 - saute};
};

const large = (mot: string) => largeur(mot, MOT) + 60;
const wagon = (plans: PlanTaches[], k: number, f: number) => {
  const t = temps(plans);
  const mots = plans[0].taches!;
  const l = large(mots[k]);
  if (f < t.lance) {
    // Dans la réponse, puis jetée en l'air, puis tombée sur la pile.
    const {pied, k: e} = toi(plans, f);
    const pile = pied - TOI * e - (k + 0.5) * (H + 8);
    const liste: P = [LISTE.x + (l / 2 - 30) * LISTE.taille, LISTE.y + LISTE.pas * k];
    const monte = avance(f, t.vole(k), {duree: 11, courbe: (x) => x ** 1.7});
    const tombe = avance(f, t.choc(k) - 9, {duree: 9, courbe: (x) => x ** 1.5});
    if (tombe <= 0) return {l, taille: mix(LISTE.taille, 1, monte), x: mix(liste[0], 830, monte), y: mix(liste[1], -200, monte), angle: (k % 2 ? -16 : 16) * monte};
    return {l, taille: 1, x: mix(830, CENTRE.x + [-10, 14, -6, 12][k], tombe), y: mix(-200, pile, tombe), angle: [1.2, -1.6, 0.8, -1.1][k] * (2 - tombe) * (1 + 3 * (1 - tombe))};
  }
  const place = (n: number) => mots.slice(0, n).reduce((s, mot) => s + large(mot) + 40, 0) + large(mots[n]) / 2;
  const longueurTrain = place(3) + large(mots[3]) / 2;
  // À quai les wagons se tassent, reviennent, et poussent un peu : ils sont prêts à repartir.
  const apres = f - t.gare;
  const tasse = apres > 0 ? 1 - 0.07 * Math.exp(-apres / 7) * Math.cos(apres / 2.4) : 1 - 0.07 * avance(f, t.gare - 9, CAMERA);
  const m = milieu(plans, f);
  const auSol = Math.min(1, Math.max(0, (m - PILE) / (BOSSE.vol - PILE)));
  const d = etire(serre(m) + mix((k - 1.5) * (H + 8), (place(k) - longueurTrain / 2) * tasse, auSol)) + (apres > 0 ? 5 * Math.sin(apres / 5) : 0);
  const [a, b, c] = [position(vol, d - l / 3), position(vol, d + l / 3), position(vol, d)];
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const roule = Math.min(1, Math.max(0, (d - BOSSE.vol + 260) / 260));
  const haut = H / 2 + 24;
  return {
    l,
    taille: 1,
    x: mix(c.x, (a.x + b.x) / 2 + haut * Math.sin(angle), roule),
    y: mix(c.y, (a.y + b.y) / 2 - haut * Math.cos(angle), roule),
    angle: roule < 1 ? mix(12 * Math.sin((d - PILE) / 160 + k), (angle * 180) / Math.PI, roule) : (angle * 180) / Math.PI,
  };
};

const bouton = (plans: PlanTaches[], f: number): Forme => {
  const t = temps(plans);
  const enfonce = f > t.appuie ? Math.min(1, (f - t.appuie) / 2) * Math.exp(-Math.max(0, f - t.appuie - 2) / 6) : 0;
  const k = 1 + 0.014 * Math.sin((f - t.gare) / 5.5) * avance(f, t.gare + 24, CAMERA) - 0.07 * enfonce;
  return {...BOUTON, y: BOUTON.y + 20 * enfonce, l: BOUTON.l * k, h: BOUTON.h * k};
};

/** Le dernier wagon s'impatiente deux fois : il sautille, et le bouton fait une onde. */
const impatience = (plans: PlanTaches[], f: number) => [34, 58].map((d) => Math.min(1, Math.max(0, (f - temps(plans).gare - d) / 20)));

export const taches: Module<PlanTaches> = {
  vue: (plans, f) => {
    const t = temps(plans);
    const choc = [0, 1, 2, 3].reduce((s, k) => (f > t.choc(k) ? s + (k % 2 ? -1 : 1) * Math.exp((t.choc(k) - f) / 5) * Math.sin((f - t.choc(k)) / 2) : s), 0);
    const repos = {...FIXE, angle: 0.03 + 0.8 * choc, zoom: 1 + 0.0003 * (f - t.repond)};
    if (f < t.lance) return repos;
    // La caméra suit la moyenne du train sur une seconde : elle glisse pendant qu'il monte, descend et tourne.
    let [x, y, n] = [0, 0, 0];
    for (let i = -14; i <= 14; i += 2) {
      const p = position(vol, milieu(plans, f + i));
      [x, y, n] = [x + (15 - Math.abs(i)) * p.x, y + (15 - Math.abs(i)) * p.y, n + 15 - Math.abs(i)];
    }
    const apres = f - t.gare;
    const suivi = {x: x / n, y: y / n, zoom: 0.78 * (1 + 0.0004 * Math.max(0, apres)), angle: 0.03 + (apres > 0 ? 0.6 * Math.exp(-apres / 6) * Math.sin(apres / 2.2) : 0), ex: CENTRE.x, ey: mix(980, 790, avance(f, t.gare - 14, {...CAMERA, duree: 26}))};
    return entreVues(repos, suivi, avance(f, t.lance, {...CAMERA, duree: 26}));
  },
  fil: (plans, f) => {
    const t = temps(plans);
    // À l'envers au début : la fente du raccord descend de la droite vers la gauche.
    if (f < t.lance) return {pts: corde(plans, f).reverse(), e: E};
    const b = bouton(plans, f);
    const entier = enchainer([rail, depuis(contour(b), [b.x + b.l / 2, b.y])]);
    // Le rail se pose juste devant le train, puis fait le tour du bouton.
    const devant = Math.max(BOSSE.rail + 560, etire(serre(milieu(plans, f)) + 650) - BOSSE.vol + BOSSE.rail);
    const tete = mix(devant, longueur(entier), avance(f, t.gare - 8, {...CAMERA, duree: 32}));
    return {pts: fondre(corde(plans, f), troncon(entier, 0, tete), avance(f, t.lance + 1, {...CAMERA, duree: 16})), e: E};
  },
  porte: bouton,
  Image: ({plans, f, vue, plan: fixe, quitte}) => {
    const t = temps(plans);
    const {fond, encre, gris} = MONDES[plans[0].fond];
    const clair = MONDES[inverse(plans[0].fond)].encre;
    const {reponse, taches: mots} = plans[0];
    const sortie = avance(f, t.vole(1), SORTIE);
    const ouvre = avance(f, t.repond - 12, {...ARRIVEE, duree: 16});
    const {k, pied} = toi(plans, f);
    const b = bouton(plans, f);
    const plein = avance(f, t.gare + 10, {...ARRIVEE, duree: 16});
    const saut = avance(f, t.appuie - 15, {duree: 15, courbe: (x) => x});

    const Toi = ({x, bas, e, taille = 1}: {x: number; bas: number; e: number; taille?: number}) => (
      <div style={{position: 'absolute', transformOrigin: `${x}px ${bas}px`, transform: `scale(${taille * (2 - e)}, ${taille * e})`}}>
        <Bloc forme={{x, y: bas - TOI / 2, l: TOI, h: TOI, rayon: 'ovale'}} couleur={fond} style={{boxShadow: `inset 0 0 0 12px ${encre}`}} />
        <Texte x={x} y={bas - TOI / 2 - 4} police={titre(66)} couleur={encre} ancre={0.5}>toi</Texte>
      </div>
    );
    return (
      <>
        <Monde vue={fixe}>
          <Titres plans={plans} f={f} quitte={quitte} bas={560} />
        </Monde>
        <Monde vue={vue}>
          {sortie < 1 && (
            <div style={{position: 'absolute', opacity: ouvre * (1 - sortie), transformOrigin: `${BULLE.x - BULLE.l / 2}px ${BULLE.y + BULLE.h / 2}px`, transform: `scale(${mix(0.7, 1, ouvre) * (1 - 0.3 * sortie)})`}}>
              <Bloc forme={BULLE} couleur={gris} style={{borderRadius: '52px 52px 52px 10px'}} />
              <Paragraphe lignes={[reponse!]} x={LISTE.x} y={690} pas={0} police={corps(46)} couleur={encre} f={f} debut={t.repond - 4} opacite={0.75} />
            </div>
          )}

          {/* Les messages accrochés sous le rail : lus, puis triés, puis avec leur réponse prête. */}
          {f > t.lance && MESSAGES.map(({colonne, i, x, temps: quand}) => {
            const debut = t.sur(quand);
            const fait = avance(f, debut, {...ARRIVEE, duree: 14});
            const balance = f > debut ? 9 * Math.exp((debut - f) / 9) * Math.sin((f - debut) / 2.8) : 0;
            const urgent = colonne === 1 && i !== 1;
            const fil = colonne === 1 ? mix(130, urgent ? 60 : 290, fait) : 80;
            const barre = (n: number, y: number, l: number, couleur: string, p = 1) => <Bloc key={`${n}-${couleur}`} forme={{x: -88 + (l * p) / 2, y: y + 38 * n, l: l * p, h: 16, rayon: 8}} couleur={couleur} />;
            return (
              <div key={x} style={{position: 'absolute', left: x, top: colline(x), transformOrigin: '0 0', transform: `rotate(${balance}deg)`}}>
                <Bloc forme={{x: 0, y: fil / 2, l: 5, h: fil, rayon: 0}} couleur={gris} />
                <Bloc forme={{x: 0, y: fil + 80, l: 240, h: 160, rayon: 32}} couleur={urgent ? encre : gris} />
                {[176, 150, 104].map((l, n) => barre(n, fil + 42, l, colonne ? (urgent ? clair : encre) : fond))}
                {colonne === 0 && [176, 150, 104].map((l, n) => barre(n, fil + 42, l, encre, avance(f, debut + 3 * n, ARRIVEE)))}
                {colonne === 2 && (
                  <div style={{position: 'absolute', transformOrigin: `120px ${fil + 170}px`, transform: `translate(40px, ${fil + 180}px) scale(${fait})`}}>
                    <Bloc forme={{x: 0, y: 66, l: 240, h: 132, rayon: 32}} couleur={encre} />
                    {[176, 120].map((l, n) => barre(n, 47, l, clair, avance(f, debut + 5 + 4 * n, ARRIVEE)))}
                  </div>
                )}
              </div>
            );
          })}

          {f < t.lance + 40 && <Toi x={CENTRE.x} bas={pied} e={k} />}

          {impatience(plans, f).map((p, i) => p > 0 && p < 1 && <Bloc key={i} forme={{...b, l: b.l + 170 * p, h: b.h + 170 * p, rayon: 999}} couleur="transparent" opacite={1 - p} style={{boxShadow: `inset 0 0 0 14px ${CORAIL}`}} />)}
          {plein > 0 && <Bloc forme={b} couleur={CORAIL} opacite={plein} />}
          {plein > 0 && <Mots texte={plans[3].bouton!} x={b.x} y={b.y} police={titre(190)} couleur={NOIR} f={f} debut={t.gare + 13} ancre={0.5} />}
          {saut > 0 && <Toi taille={1.45} x={b.x - 780 * (1 - saut)} bas={b.y - b.h / 2 - E / 2 + 280 * (1 - saut) - 700 * saut * (1 - saut)} e={1 - 0.2 * (f > t.appuie ? Math.exp((t.appuie - f) / 5) : 0)} />}

          {mots!.map((mot, n) => {
            const w = wagon(plans, n, f);
            const arrive = avance(f, t.repond + 2 + 5 * n, ARRIVEE);
            const carte = avance(f, t.vole(n) - 3, {...CAMERA, duree: 5});
            const faite = n < 3 ? ressort(f, t.fait(n), 14, 0.35) : 0;
            const debut = n ? t.fait(n - 1) : t.sur(passage(COLLINES - 260));
            const actif = n < 3 ? avance(f, debut, ARRIVEE) * (1 - avance(f, t.fait(n) + 3, CAMERA)) : 0;
            const eteint = n < 3 ? avance(f, t.gare + 4 + 2 * n, CAMERA) : 0;
            const rangee = f >= t.lance ? 1 : 0;
            const saute = n === 3 ? impatience(plans, f).reduce((s, p) => s + Math.sin(Math.PI * p), 0) : 0;
            return (
              <div key={mot} style={{position: 'absolute', left: w.x, top: w.y - 34 * saute, transformOrigin: f < t.lance ? '0 0' : `0 ${H / 2}px`, transform: `rotate(${w.angle - 5 * saute}deg) scale(${w.taille * (1 + 0.1 * actif)})`, opacity: arrive, zIndex: actif > 0 ? 1 : 0}}>
                {rangee > 0 && [-1, 1].map((cote) => <Bloc key={cote} forme={{x: (cote * w.l) / 3, y: H / 2 + 4, l: 30, h: 30, rayon: 'ovale'}} couleur={interpolateColors(eteint, [0, 1], [encre, gris])} />)}
                <Bloc forme={{x: 0, y: 0, l: w.l, h: H, rayon: 34}} couleur={interpolateColors(eteint, [0, 1], [encre, gris])} opacite={carte} />
                <Texte x={0} y={40 * (1 - arrive) - 2} police={MOT} couleur={interpolateColors(carte * (1 - eteint), [0, 1], [encre, clair])} ancre={0.5} flou={12 * (1 - arrive)}>{mot}</Texte>
                {faite > 0 && <Coche x={w.l / 2 - 14} y={-H / 2} taille={faite} fond={encre} trait={clair} bord={fond} />}
              </div>
            );
          })}
        </Monde>
      </>
    );
  },
  Sons: ({plans}) => {
    const t = temps(plans);
    return (
      <>
        <Son nom="carte" variante={0} a={t.repond - 6} volume={0.22} />
        <Son nom="recule" a={t.vole(2) + 3} volume={0.24} />
        {[0, 1, 2, 3].map((k) => <Son key={k} nom="carte" variante={k} a={t.choc(k)} volume={0.34 + 0.03 * k} />)}
        <Son nom="corde" a={t.lance} volume={0.34} />
        <Son nom="jaillit" variante={2} a={t.lance + 3} volume={0.24} />
        <Son nom="tourne" a={t.sur(passage(COLLINES)) - 20} volume={0.32} />
        {[0, 1, 2].map((k) => <Son key={k} nom="note" a={t.fait(k)} volume={0.1 + 0.02 * k} />)}
        <Son nom="recule" a={t.gare - 4} volume={0.26} />
        <Son nom="pose" a={t.gare + 14} volume={0.34} />
        {[34, 58].map((d, i) => <Son key={d} nom="frappe" variante={i} a={t.gare + d + 20} volume={0.24} />)}
        <Son nom="clic" a={t.appuie} volume={0.4} />
        <Son nom="valide" a={t.appuie + 2} volume={0.26} />
        <Son nom="plonge" a={t.appuie + 18} volume={0.26} />
      </>
    );
  },
};
