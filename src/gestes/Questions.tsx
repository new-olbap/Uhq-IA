import {contour, depuis, droite, enchainer, fondre, passe, type Forme, type P} from '../fil';
import {ARRIVEE, avance, CAMERA, mix, SORTIE} from '../mouvement';
import {Bloc, entreFormes, FIXE, Monde, Paragraphe, Texte, Titres, type Module} from '../scene';
import {Son} from '../sons';
import {ajuste, CENTRE, corps, couper, inverse, largeur, MONDES, titre} from '../style';
import type {PlanQuestions} from '../types';

// Une longue réponse défile. Le trait la tranche en trois, chaque morceau se retourne : une question.
// Trois réponses s'y collent, puis le trait se resserre et tout devient un seul texte.
const L = 860;
const BORD = 48;
const PAS = 270; // d'une carte à l'autre
const MILIEU = 1010;
const carte = (i: number): Forme => ({x: CENTRE.x, y: MILIEU + (i - 1) * PAS, l: L, h: PAS - 34, rayon: 36});
const FEUILLE: Forme = {x: CENTRE.x, y: MILIEU, l: L, h: 3 * PAS - 34, rayon: 36};
const RESULTAT: Forme = {x: CENTRE.x, y: 1000, l: L, h: 600, rayon: 40};
const LONG = corps(36);
const QUESTION = 42;

const temps = (plans: PlanQuestions[]) => {
  const [defile, tranche, repond, fusionne] = plans.map((p) => p.debut * 30);
  return {defile, coupe: tranche - 8, retourne: (i: number) => tranche + 2 + 4 * i, colle: (i: number) => repond + 3 + 10 * i, serre: fusionne - 8};
};

/** Les deux coupes, d'un seul trait : de droite à gauche en bas, demi-tour, de gauche à droite en haut. */
const zigzag = (pente: number): P[] => {
  const y = (x: number, signe: number) => MILIEU + signe * (PAS / 2 + pente * (x - CENTRE.x));
  return enchainer([droite([1140, y(1140, 1)], [86, y(86, 1)]), droite([86, y(86, -1)], [1140, y(1140, -1)])], 0.27);
};
const defilement = (t: ReturnType<typeof temps>, f: number) => avance(f, t.defile - 16, {duree: t.coupe - t.defile + 24, courbe: (x) => 1 - (1 - x) ** 1.6});

export const questions: Module<PlanQuestions> = {
  vue: (plans, f) => {
    const t = temps(plans);
    const choc = f - t.coupe - 9;
    return {
      ...FIXE,
      zoom: 1 + 0.0002 * (f - t.defile) - 0.02 * avance(f, t.serre, CAMERA),
      angle: 0.03 + (choc > 0 ? 0.9 * Math.exp(-choc / 7) * Math.sin(choc / 2.4) : 0),
    };
  },
  fil: (plans, f) => {
    const t = temps(plans);
    // La barre de défilement
    const y = mix(FEUILLE.y - FEUILLE.h / 2 + 40, 1010, defilement(t, f));
    const barre = droite([914, y], [914, y + 130]);
    const plat = avance(f, t.retourne(0), {...CAMERA, duree: 22});
    const z = zigzag(mix(0.075, 0, plat));
    const coupe = passe([barre, z], avance(f, t.coupe, {...CAMERA, duree: 17}), avance(f, t.coupe + 5, {...CAMERA, duree: 16}));
    const noeud = depuis(contour(RESULTAT, 13), [CENTRE.x + L / 2, RESULTAT.y + RESULTAT.h / 2]);
    return {pts: fondre(coupe, noeud, avance(f, t.serre, {...CAMERA, duree: 20})), e: 12};
  },
  porte: () => RESULTAT,
  Image: ({plans, f, vue, plan: fixe, quitte}) => {
    const t = temps(plans);
    const {fond, encre} = MONDES[plans[0].fond];
    const texte = MONDES[inverse(plans[0].fond)].encre;
    const [longue, posees, resultat] = [plans[0].longue!, plans[1].questions!, plans[3].resultat!];
    const lignes = couper(longue, LONG, L - 2 * BORD - 40);
    const roule = defilement(t, f) * (lignes.length * 52 - FEUILLE.h + 120);
    const serre = avance(f, t.serre, {...CAMERA, duree: 20});
    const part = avance(f, quitte, SORTIE);
    const police = corps(ajuste(posees.map((q) => q.texte), corps, QUESTION, L - 2 * BORD));
    const monte = avance(f, t.defile - 18, {...CAMERA, duree: 22});

    const feuille = (
      <Bloc forme={FEUILLE} couleur={encre} style={{overflow: 'hidden'}}>
        <div style={{position: 'absolute', transform: `translate(${BORD}px, ${70 - roule}px)`}}>
          {lignes.map((ligne, i) => (
            <Texte key={i} x={0} y={i * 52} police={LONG} couleur={texte}>
              {ligne}
            </Texte>
          ))}
        </div>
      </Bloc>
    );
    const entiere = f < t.coupe + 6; // avant le passage du trait
    return (
      <>
        <Monde vue={vue}>
          {entiere && <div style={{position: 'absolute', transform: `translateY(${900 * (1 - monte)}px)`}}>{feuille}</div>}
          {!entiere &&
            serre < 1 &&
            posees.map((question, i) => {
              const tourne = avance(f, t.retourne(i), {...CAMERA, duree: 18});
              const c = carte(i);
              // Les morceaux s'écartent dès que le trait est passé : celui du bas d'abord, il est coupé le premier.
              const ecart = avance(f, t.coupe + [13, 8, 8][i], ARRIVEE) * (1 - tourne);
              const coupe = (x: number, signe: number) => (PAS / 2 + 0.075 * (x - CENTRE.x)) * signe + FEUILLE.h / 2;
              const haut = i ? [coupe(80, i === 1 ? -1 : 1), coupe(940, i === 1 ? -1 : 1)] : [-20, -20];
              const bas = i < 2 ? [coupe(80, i ? 1 : -1), coupe(940, i ? 1 : -1)] : [FEUILLE.h + 20, FEUILLE.h + 20];
              const colle = f - t.colle(i);
              const secoue = colle > 0 ? Math.exp(-colle / 5) * Math.sin(colle / 1.8) : 0;
              const y = mix((i - 1) * 14 * ecart + 5 * tourne * Math.sin(f / 13 + 2 * i), MILIEU - c.y, serre);
              const largeurReponse = largeur(question.reponse, titre(50)) + 64;
              const arrive = avance(f, t.colle(i) - 9, {duree: 10, courbe: (x) => x ** 2.2});
              return (
                <div key={i} style={{position: 'absolute', transformOrigin: `${c.x}px ${c.y}px`, transform: `translateY(${y + 5 * secoue}px) rotate(${[-1.2, 0.5, 1.4][i] * ecart + 0.9 * secoue}deg) scale(${1 - 0.1 * serre})`, zIndex: i === 1 ? 1 : 0, opacity: 1 - Math.max(0, serre - 0.8) / 0.2}}>
                  {tourne < 0.5 ? (
                    <div style={{position: 'absolute', transformOrigin: `${c.x}px ${c.y}px`, transform: `perspective(1500px) rotateX(${180 * tourne}deg)`}}>
                      <div style={{position: 'absolute', clipPath: `polygon(${80}px ${FEUILLE.y - FEUILLE.h / 2 + haut[0]}px, 940px ${FEUILLE.y - FEUILLE.h / 2 + haut[1]}px, 940px ${FEUILLE.y - FEUILLE.h / 2 + bas[1]}px, 80px ${FEUILLE.y - FEUILLE.h / 2 + bas[0]}px)`, width: 1080, height: 1920}}>
                        {feuille}
                      </div>
                    </div>
                  ) : (
                    <div style={{position: 'absolute', transformOrigin: `${c.x}px ${c.y}px`, transform: `perspective(1500px) rotateX(${180 * tourne - 180}deg)`}}>
                      <Bloc forme={c} couleur={encre} />
                      <Texte x={c.x - L / 2 + BORD} y={c.y - 62} police={titre(58)} couleur={texte}>{question.titre}</Texte>
                      <Texte x={c.x - L / 2 + BORD} y={c.y + 6} police={police} couleur={texte}>{question.texte}</Texte>
                    </div>
                  )}
                  {arrive > 0 && (
                    <div style={{position: 'absolute', transformOrigin: `${900 - largeurReponse / 2}px ${c.y + 66}px`, transform: `translate(${(1 - arrive) * 90}px, ${(1 - arrive) * 330}px) rotate(${[-2.2, 1.6, -1.4][i] + 14 * (1 - arrive)}deg) scale(${mix(1.5, 1, arrive)})`}}>
                      <Bloc forme={{x: 900 - largeurReponse / 2, y: c.y + 66, l: largeurReponse, h: 82, rayon: 41}} couleur={fond} opacite={Math.min(1, arrive * 4)} />
                      <Texte x={900 - largeurReponse / 2} y={c.y + 66} police={titre(50)} couleur={encre} ancre={0.5} opacite={Math.min(1, arrive * 4)}>{question.reponse}</Texte>
                    </div>
                  )}
                </div>
              );
            })}
          {serre > 0.35 && (
            <>
              <Bloc forme={entreFormes(carte(1), RESULTAT, (serre - 0.35) / 0.65)} couleur={encre} opacite={Math.min(1, (serre - 0.35) / 0.2)} style={{zIndex: 2}} />
              <div style={{position: 'absolute', zIndex: 3}}>
              <Paragraphe lignes={resultat.titre.split('\n')} x={CENTRE.x - L / 2 + BORD} y={RESULTAT.y - 215} pas={74} police={titre(68)} couleur={texte} f={f} debut={t.serre + 10} opacite={1 - part} />
              <Paragraphe lignes={couper(resultat.texte, corps(42), L - 2 * BORD)} x={CENTRE.x - L / 2 + BORD} y={RESULTAT.y - 50} pas={62} police={corps(42)} couleur={texte} f={f} debut={t.serre + 14} opacite={1 - part} />
              </div>
            </>
          )}
        </Monde>
        <Monde vue={fixe}>
          <Titres plans={plans} f={f} quitte={quitte} bas={560} max={124} />
        </Monde>
      </>
    );
  },
  Sons: ({plans}) => {
    const t = temps(plans);
    return (
      <>
        <Son nom="tranche" a={t.coupe + 8} volume={0.34} />
        {[0, 1, 2].map((i) => <Son key={i} nom="carte" variante={i} a={t.retourne(i) + 13} volume={0.26} />)}
        {[0, 1, 2].map((i) => <Son key={i} nom="pose" a={t.colle(i) + 1} volume={0.3} />)}
        <Son nom="aspire" a={t.serre + 14} volume={0.26} />
        <Son nom="note" a={t.serre + 15} volume={0.14} />
      </>
    );
  },
};
