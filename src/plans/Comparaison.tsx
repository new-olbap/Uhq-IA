import {contour, depuis, droite, passe, type Forme} from '../fil';
import {ARRIVEE, avance, CAMERA, RACCORD, SORTIE} from '../mouvement';
import {Bloc, entreFormes, FIXE, Monde, Paragraphe, Texte, Titres, type Depuis, type Module} from '../scene';
import {Son} from '../sons';
import {CENTRE, corps, couper, inverse, largeur, MONDES, titre} from '../style';
import type {PlanComparaison} from '../types';

const TEXTE = corps(40);
const NOM = titre(46);
const LARGE = 860;
const BORD = 48;
const INTERLIGNE = 59;

/** Deux cartes à la bonne hauteur pour leur texte, avant en haut, après en bas. */
const cartes = (plan: PlanComparaison) => {
  const lignes = [plan.avant, plan.apres].map(({texte}) => couper(texte, TEXTE, LARGE - 2 * BORD));
  const h = lignes.map((l) => 2 * BORD + 66 + l.length * INTERLIGNE - 8);
  const haut = 960 - (h[0] + h[1] + 34) / 2;
  const forme = (y: number, i: number): Forme => ({x: CENTRE.x, y: y + h[i] / 2, l: LARGE, h: h[i], rayon: 40});
  return {lignes, formes: [forme(haut, 0), forme(haut + h[0] + 34, 1)]};
};
/** Si le plan dure plus de 3 s, on lit d'abord la première réponse seule : la seconde arrive plus tard, de tant d'images. */
const retard = (plan: PlanComparaison) => 25 * (plan.fin - plan.debut - 3);
/** L'image où la première réponse passe en gris. */
const eteint = (plan: PlanComparaison) => plan.debut * 30 + 28.8 + retard(plan);

const apres = (plan: PlanComparaison, f: number, avant?: Depuis): Forme => {
  const {formes} = cartes(plan);
  const arrive = avance(f, plan.debut * 30 - RACCORD.avance + retard(plan), {...CAMERA, duree: RACCORD.duree});
  const but = {...formes[1], y: formes[1].y - 14 * avance(f, eteint(plan), CAMERA)};
  return avant ? entreFormes(avant.forme, but, arrive) : {...but, y: but.y + 1500 * (1 - arrive)};
};

export const comparaison: Module<PlanComparaison> = {
  vue: ([plan], f) => ({...FIXE, zoom: 1 + 0.00025 * Math.max(0, f - plan.debut * 30)}),
  fil: ([plan], f, avant) => {
    const c = apres(plan, f, avant);
    const p = avance(f, eteint(plan) + 8, {...CAMERA, duree: 22});
    const {lignes, formes} = cartes(plan);
    const cadre = contour(c, 13);
    if (!p && !retard(plan)) return {pts: cadre, e: 9};
    if (!p) {
      // Le trait encadre la réponse à lire. Il descend de la première à la seconde par la droite.
      const [seule] = formes;
      const descend = plan.debut * 30 + retard(plan) - 13;
      const bord = CENTRE.x + LARGE / 2 + 13;
      return {pts: passe([depuis(contour(seule, 13), [bord, seule.y + seule.h / 2 - 40]), depuis(cadre, [bord, c.y - c.h / 2 + 40])], avance(f, descend, {...CAMERA, duree: 20}), avance(f, descend + 4, {...CAMERA, duree: 20})), e: 9};
    }
    const n = lignes[1].findIndex((l) => l.includes(plan.apres.fort));
    const x = c.x - LARGE / 2 + BORD + largeur(lignes[1][n].slice(0, lignes[1][n].indexOf(plan.apres.fort)), TEXTE);
    const y = c.y - formes[1].h / 2 + BORD + 82 + n * INTERLIGNE + 30;
    return {pts: passe([depuis(cadre, [c.x - c.l / 2 - 13, y + 60]), droite([x - 2, y], [x + largeur(plan.apres.fort, TEXTE), y])], p, avance(f, eteint(plan) + 11, {...CAMERA, duree: 22})), e: 9};
  },
  porte: ([plan], f) => apres(plan, f),
  Image: ({plans: [plan], f, vue, plan: fixe, quitte, depuis: avant}) => {
    const debut = plan.debut * 30;
    const {lignes, formes} = cartes(plan);
    const {fond, encre} = MONDES[plan.fond];
    const papier = MONDES[inverse(plan.fond)];
    const gris = avance(f, eteint(plan), {...CAMERA, duree: 16});
    const tombe = avance(f, debut - 12, {...ARRIVEE, duree: 18});
    const bas = apres(plan, f, avant);
    const part = avance(f, quitte, SORTIE);
    const contenu = (i: 0 | 1, forme: Forme, couleur: string, des: number) => (
      <>
        <Texte x={forme.x - LARGE / 2 + BORD} y={forme.y - formes[i].h / 2 + BORD + 18} police={NOM} couleur={couleur} opacite={avance(f, des - 3, ARRIVEE) * (1 - part)}>
          {[plan.avant, plan.apres][i].nom}
        </Texte>
        <Paragraphe lignes={lignes[i]} x={forme.x - LARGE / 2 + BORD} y={forme.y - formes[i].h / 2 + BORD + 82} pas={INTERLIGNE} police={TEXTE} couleur={couleur} f={f} debut={des} opacite={1 - part} />
      </>
    );
    return (
      <>
        <Monde vue={vue}>
          <div style={{position: 'absolute', transformOrigin: `${formes[0].x}px ${formes[0].y}px`, transform: `translateY(${-900 * (1 - tombe) - 12 * gris}px) rotate(${-5 * (1 - tombe)}deg) scale(${1 - 0.05 * gris})`, opacity: 1 - part}}>
            <Bloc forme={formes[0]} couleur={encre} opacite={1 - gris} />
            <Bloc forme={formes[0]} couleur={MONDES[plan.fond].gris} opacite={gris} />
            <div style={{opacity: 1 - gris}}>{contenu(0, formes[0], papier.encre, debut - 4)}</div>
            <div style={{opacity: 0.5 * gris}}>{contenu(0, formes[0], encre, debut - 4)}</div>
          </div>
          <Bloc forme={bas} couleur={encre} style={{boxShadow: `0 0 60px 10px ${fond}`}} />
          {contenu(1, bas, papier.encre, debut + 1 + retard(plan))}
        </Monde>
        <Monde vue={fixe}>
          <Titres plans={[plan]} f={f} quitte={quitte} bas={formes[0].y - formes[0].h / 2 - 60} max={110} />
        </Monde>
      </>
    );
  },
  Sons: ({plans: [plan]}) => (
    <>
      <Son nom="tourne" a={plan.debut * 30 - RACCORD.avance + 12 + retard(plan)} volume={0.26} />
      <Son nom="pose" a={plan.debut * 30 - 3} volume={0.28} />
      <Son nom="recule" a={eteint(plan) + 7} volume={0.24} />
      <Son nom="trait" a={eteint(plan) + 20} volume={0.26} />
    </>
  ),
};
