import {Img, staticFile} from 'remotion';
import {logo, LOGO, longueur, troncon} from '../fil';
import {avance, CAMERA} from '../mouvement';
import {FIXE, Monde, Mots, Paragraphe, type Module} from '../scene';
import {Son} from '../sons';
import {ajuste, corps, GAUCHE, MONDES, titre} from '../style';
import type {PlanFin} from '../types';

// Le logo, en petit, en bas à gauche : son bord gauche tombe sur la marge du texte.
const K = 170 / 548;
const SIGNE = {x: GAUCHE + 257 * K, y: 1330};
/** Le trait dessine le logo, puis le vrai fichier prend sa place. */
const dessine = (plan: PlanFin) => plan.debut * 30 + 30;

/** Le titre, puis le prompt, répartis entre le haut de la zone libre et le logo. */
const placer = (plan: PlanFin) => {
  const lignes = plan.titre.split('\n');
  const haut = titre(ajuste(lignes, titre, 150));
  const texte = plan.texte?.split('\n') ?? [];
  const note = plan.note?.split('\n') ?? [];
  const bas = corps(ajuste(texte, corps, 54, 856));
  const [h, pas] = [lignes.length * haut.taille * 1.04, bas.taille * 1.62];
  const y = 700 - (h + (texte.length ? 60 + texte.length * pas : 0) + (note.length ? 40 + 60 * note.length : 0)) / 2;
  return {haut, y: y + haut.taille / 2, texte, bas, yTexte: y + h + 60 + pas / 2, pas, note};
};

export const fin: Module<PlanFin> = {
  vue: () => FIXE,
  fil: ([plan], f) => {
    const trace = logo(SIGNE.x, SIGNE.y, K);
    return {pts: troncon(trace, 0, longueur(trace) * (0.05 + 0.95 * avance(f, plan.debut * 30, {...CAMERA, duree: 30}))), e: LOGO.epaisseur * K};
  },
  Image: ({plans: [plan], f, plan: fixe}) => {
    const debut = plan.debut * 30;
    const {encre} = MONDES[plan.fond];
    const {haut, y, texte, bas, yTexte, pas, note} = placer(plan);
    return (
      <Monde vue={fixe}>
        <Mots texte={plan.titre} x={GAUCHE} y={y} police={haut} couleur={encre} f={f} debut={debut - 10} pas={2} />
        <Paragraphe lignes={texte} x={GAUCHE} y={yTexte} pas={pas} police={bas} couleur={encre} f={f} debut={debut - 8} />
        <Paragraphe lignes={note} x={GAUCHE} y={yTexte + texte.length * pas + 36} pas={60} police={titre(50)} couleur={encre} f={f} debut={debut + 24} />
        <Mots texte="@uhq.ia" x={GAUCHE + 170 + 36} y={SIGNE.y + 4} police={titre(72)} couleur={encre} f={f} debut={dessine(plan) - 4} />
        <Img src={staticFile('logo.png')} style={{position: 'absolute', left: SIGNE.x - 540 * K, top: SIGNE.y - 540 * K, width: 1080 * K, height: 1080 * K, opacity: avance(f, dessine(plan) + 2, {...CAMERA, duree: 9})}} />
      </Monde>
    );
  },
  Sons: ({plans: [plan]}) => (
    <>
      <Son nom="trait" a={plan.debut * 30 + 15} volume={0.24} />
      <Son nom="signature" a={dessine(plan)} volume={0.3} />
    </>
  ),
};
