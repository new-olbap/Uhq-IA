import {contour, depuis, droite, enchainer, longueur, passe, type Forme, type P} from '../fil';
import {ARRIVEE, avance, CAMERA, mix, RACCORD, SORTIE} from '../mouvement';
import {Bloc, entreFormes, FIXE, Monde, Mots, Paragraphe, Texte, Titres, type Depuis, type Module} from '../scene';
import {Son} from '../sons';
import {ajuste, CENTRE, corps, couper, inverse, MONDES, titre} from '../style';
import type {PlanFiche} from '../types';

// Une fiche qu'on écrit une fois, qui se ferme, puis s'ouvre toute seule quand la demande tombe dessus.
const L = 860;
const H = 480;
const BORD = 56;
const PAS = 116;
const Y = 906;

const temps = ([ecrit, ouvre]: PlanFiche[]) => {
  const [a, b] = [ecrit.debut * 30, ouvre.debut * 30];
  return {entre: a - RACCORD.avance, ligne: (i: number) => a + 8 + 11 * i, ferme: b - 44, frappe: b + 9, ouvre: b + 15};
};

const forme = (plans: PlanFiche[], f: number, avant?: Depuis): Forme => {
  const t = temps(plans);
  const choc = f - t.frappe;
  // La demande arrive par en dessous et pousse la fiche.
  const pose: Forme = {x: CENTRE.x, y: Y - (choc > 0 ? 40 * Math.exp(-choc / 6) * Math.sin(choc / 3) : 0), l: L, h: H, rayon: 48};
  return avant ? entreFormes(avant.forme, pose, avance(f, t.entre, {...CAMERA, duree: RACCORD.duree})) : pose;
};
const hauteur = (c: Forme, i: number, n: number) => c.y + (i - (n - 1) / 2) * PAS + 34; // sous le titre de la fiche

/** L'IA suit les règles : le trait quitte le cadre, souligne la première, fait demi-tour, souligne la deuxième… */
const suivre = (plans: PlanFiche[], f: number) => {
  const c = forme(plans, f);
  const n = plans[0].lignes!.length;
  const cadre = depuis(contour(c, 13), [c.x - L / 2 - 13, hauteur(c, 0, n) + 110]);
  const lignes = Array.from({length: n}, (_, i): P[] => {
    const y = hauteur(c, i, n) + 46;
    const [a, b]: P[] = [[c.x - L / 2 + BORD, y], [c.x + L / 2 - BORD - 40, y]];
    return i % 2 ? droite(b, a) : droite(a, b);
  });
  const but = enchainer(lignes, 0.3);
  const t = temps(plans);
  const tete = avance(f, t.ouvre + 2, {duree: 62, courbe: (x) => 1 - (1 - x) ** 1.5});
  // Une règle s'allume quand le trait passe dessous.
  const total = longueur(enchainer([cadre, but])) - longueur(cadre);
  const allume = lignes.map((_, i) => {
    const reste = longueur(but) - longueur(enchainer(lignes.slice(0, i + 1), 0.3)) + 0.6 * (L - 2 * BORD);
    return Math.min(1, Math.max(0, (tete * total - (total - reste)) / 260));
  });
  return {pts: passe([cadre, but], tete, avance(f, t.ouvre + 4, {...CAMERA, duree: 22})), allume};
};
/** L'image où la règle i s'allume. */
const instant = (plans: PlanFiche[], i: number) => {
  let f = temps(plans).ouvre;
  while (suivre(plans, f).allume[i] < 0.5) f++;
  return f;
};

export const fiche: Module<PlanFiche> = {
  vue: (plans, f) => ({...FIXE, zoom: 1 + 0.00022 * (f - temps(plans).entre)}),
  fil: (plans, f, avant) => {
    if (!avant) return {pts: suivre(plans, f).pts, e: 9};
    // Le trait descend à gauche des bulles et finit vers la droite : il continue autour de la fiche.
    const c = forme(plans, f, avant);
    const p = avance(f, temps(plans).entre + 2, {...CAMERA, duree: RACCORD.duree - 2});
    return {pts: passe([avant.trait, depuis(contour(c, 13).reverse(), [c.x - c.l / 2 + 70, c.y + c.h / 2 + 13])], p, avance(f, temps(plans).entre + 6, {...CAMERA, duree: RACCORD.duree - 6})), e: mix(14, 9, p)};
  },
  porte: (plans, f) => forme(plans, f),
  Image: ({plans, f, vue, plan: fixe, quitte, depuis: avant}) => {
    const t = temps(plans);
    const [{nom, lignes, fond}, {demande}] = plans;
    const c = forme(plans, f, avant);
    const {encre, gris} = MONDES[fond];
    const papier = MONDES[inverse(fond)];
    const n = lignes!.length;
    const police = titre(ajuste(lignes!, titre, 62, L - 2 * BORD - 30));
    const tache = nom!.replace('\n', ' ');
    const part = avance(f, quitte, SORTIE);
    const {allume} = suivre(plans, f);
    // La couverture se rabat comme celle d'un livre, puis se rouvre toute seule.
    const ouverte = f < t.ouvre ? 1 - avance(f, t.ferme, {...CAMERA, duree: 22}) : avance(f, t.ouvre, {...CAMERA, duree: 22});
    const chute = avance(f, t.frappe - 12, {duree: 12, courbe: (x) => x ** 1.6});
    const recul = avance(f, t.frappe, {...ARRIVEE, duree: 16});
    const yBulle = Y + H / 2 + 118 + 34 * recul + 900 * (1 - chute);
    return (
      <>
        <Monde vue={vue}>
          <Bloc forme={c} couleur={encre} />
          <Paragraphe lignes={[tache]} x={c.x - L / 2 + BORD} y={c.y - H / 2 + BORD + 14} pas={0} police={titre(ajuste([tache], titre, 44, L - 2 * BORD))} couleur={papier.encre} f={f} debut={t.ligne(0) - 8} opacite={0.6 * (1 - part)} />
          {lignes!.map((ligne, i) => (
            <Paragraphe key={ligne} lignes={[ligne]} x={c.x - L / 2 + BORD} y={hauteur(c, i, n)} pas={0} police={police} couleur={papier.encre} f={f} debut={t.ligne(i)} opacite={mix(1, 0.3, avance(f, t.ferme, CAMERA) * (1 - allume[i])) * (1 - part)} />
          ))}
          {f >= t.ferme && ouverte < 1 && (
            <div style={{position: 'absolute', transformOrigin: `${c.x - L / 2}px ${c.y}px`, transform: `perspective(2200px) rotateY(${-180 * ouverte}deg)`}}>
              <Bloc forme={c} couleur={ouverte > 0.5 ? papier.gris : encre} style={{boxShadow: `inset 0 0 0 3px ${papier.gris}`}} />
              {ouverte <= 0.5 && (
                <>
                  <Bloc forme={{x: c.x - L / 2 + BORD + 70, y: c.y - H / 2 + BORD + 34, l: 140, h: 68, rayon: 34}} couleur={papier.encre} />
                  <Texte x={c.x - L / 2 + BORD + 70} y={c.y - H / 2 + BORD + 34} police={titre(40)} couleur={encre} ancre={0.5}>Skill</Texte>
                  <Mots texte={nom!} x={c.x - L / 2 + BORD} y={c.y + 20} police={titre(ajuste(nom!.split('\n'), titre, 104, L - 2 * BORD))} couleur={papier.encre} f={f} debut={-99} />
                </>
              )}
            </div>
          )}
          {chute > 0 && (
            <div style={{position: 'absolute', opacity: 1 - part}}>
              <Bloc forme={{x: CENTRE.x, y: yBulle, l: 780, h: 200, rayon: 44}} couleur={gris} />
              <Paragraphe lignes={couper(demande!, corps(44), 690)} x={CENTRE.x - 344} y={yBulle - 30} pas={60} police={corps(44)} couleur={encre} f={f} debut={-99} />
            </div>
          )}
        </Monde>
        <Monde vue={fixe}>
          <Titres plans={plans} f={f} quitte={quitte} bas={572} max={118} />
        </Monde>
      </>
    );
  },
  Sons: ({plans}) => {
    const t = temps(plans);
    return (
      <>
        <Son nom="aspire" a={t.entre + 14} volume={0.26} />
        <Son nom="pose" a={t.entre + 18} volume={0.32} />
        {plans[0].lignes!.map((_, i) => <Son key={i} nom="frappe" variante={i} a={t.ligne(i) + 3} volume={0.2} />)}
        <Son nom="tourne" a={t.ferme + 11} volume={0.22} />
        <Son nom="carte" variante={0} a={t.ferme + 20} volume={0.34} />
        <Son nom="pose" a={t.frappe} volume={0.32} />
        <Son nom="tourne" a={t.ouvre + 11} volume={0.26} />
        {plans[0].lignes!.map((_, i) => <Son key={i} nom="note" a={instant(plans, i)} volume={0.08 + 0.02 * i} />)}
      </>
    );
  },
};
