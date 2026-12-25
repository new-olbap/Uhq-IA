import {creerMot, justifier} from '../acteurs';
import type {Film} from '../film';
import {largeur} from '../formes';
import {GESTES, type Phrase} from '../gestes';
import {ARRIVEE, avance, bosse} from '../mouvement';
import type {PlanPhrase} from '../types';

/** Une phrase énorme en relief. Chaque mot avance d'un pas vers la caméra quand la voix le dit ; le geste fait le reste. */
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
      const m: Phrase['mots'][number] = {mot, taille, x, y, z: 0, dit, l: largeur(titre, mot, taille), fort: p.motFort.split(' ').includes(mot)};
      x += largeur(titre, `${mot} `, taille);
      return m;
    });
  });
  const geste = GESTES[p.geste](film, {plan: p, de, a, lignes, mots});
  const {x, y, z} = film.ici;
  const g = film.acte(de - 14, a + 24, (f) => {
    const az = (film.vue(f).azimut * Math.PI) / 180;
    acteurs.forEach(({m, objet}) => {
      // La première phrase est déjà posée à l'image 0 ; les autres tombent mot à mot.
      const v = i ? avance(f, (m.vient ?? m.dit) - 6, ARRIVEE) : 1;
      const pas = bosse(f, m.dit - 2, 16);
      const b = m.bouge?.(f) ?? {};
      film.pose(objet, {...b, x: m.x + 1.1 * pas * Math.sin(az) + (b.x ?? 0), y: m.y + 0.05 * pas + (1 - v) * 1.5 + (b.y ?? 0), z: m.z + 1.1 * pas * Math.cos(az) + (1 - v) * 9 + (b.z ?? 0), rx: -0.12 * pas - (1 - v) * 0.6 + (b.rx ?? 0), o: Math.min(v * 4, b.o ?? 1)});
    });
    geste(f);
  });
  g.position.set(x, y, z);
  const acteurs = mots.filter((m) => !m.pris).map((m) => ({m, objet: creerMot(film.s, g, titre, m.mot, m.taille, {matiere: m.matiere})}));
  return 1;
};
