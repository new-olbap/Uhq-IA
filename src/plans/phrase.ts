import {creerMot, justifier} from '../acteurs';
import type {Film} from '../film';
import {largeur} from '../formes';
import {GESTES} from '../gestes';
import {ARRIVEE, avance, bosse} from '../mouvement';
import type {PlanPhrase} from '../types';

/** Une phrase énorme en relief. Chaque mot avance d'un pas quand la voix le dit ; le geste fait le reste. */
export const phrase = (film: Film, i: number) => {
  const p = film.contenu.plans[i] as PlanPhrase;
  const [de, a] = [p.debut * 30, p.fin * 30];
  const {titre} = film.police;
  const lignes = justifier(titre, p.texte.split('\n'), 8.2, p.ecart);
  let depuis = de;
  const mots = lignes.flatMap(({texte, taille, y}) => {
    let x = -4.1;
    return texte.split(' ').map((mot) => {
      // Un signe qu'on ne prononce pas (« ≠ ») arrive avec le mot d'avant.
      const dit = /[\p{L}\p{N}]/u.test(mot) ? film.quand(mot, depuis) : depuis + 6;
      depuis = dit;
      const m = {mot, taille, x, y, z: 0, dit, l: largeur(titre, mot, taille), fort: p.motFort.split(' ').includes(mot)};
      x += largeur(titre, `${mot} `, taille);
      return m;
    });
  });
  const geste = GESTES[p.geste](film, {plan: p, de, a, lignes, mots});
  const {x, y, z} = film.ici;
  const g = film.acte(de - 14, a + 24, (f) => {
    acteurs.forEach(({m, objet}) => {
      // La première phrase est déjà posée à l'image 0 ; les autres tombent mot à mot.
      const v = i ? avance(f, m.dit - 6, ARRIVEE) : 1;
      const pas = bosse(f, m.dit - 2, 16);
      film.pose(objet, {x: m.x, y: m.y + 0.05 * pas + (1 - v) * 1.5, z: m.z + 0.6 * pas + (1 - v) * 9, rx: -0.1 * pas - (1 - v) * 0.6, o: v * 4});
    });
    geste(f);
  });
  g.position.set(x, y, z);
  const acteurs = mots.filter((m) => !(p.geste === 'vague' && m.fort)).map((m) => ({m, objet: creerMot(film.s, g, titre, m.mot, m.taille)}));
  return 1;
};
