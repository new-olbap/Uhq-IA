import {creerPlaque} from '../acteurs';
import {ARRIVEE, avance, bosse, CAMERA, CHUTE, ressort, SORTIE} from '../mouvement';
import type {Geste} from '.';

/** La barre oblique du « ≠ » : elle reste à l'écran et devient la bulle de la scène suivante. */
export const BARRE = {l: 2.9, h: 0.62, angle: 1.05, y: 0};

/** Un « ≠ » en relief. Sa barre se lève, puis frappe quand la voix dit « pas » : le choc fait reculer le chatbot et avancer l'agent. */
export const different: Geste = (film, {plan, de, a, mots, lignes}) => {
  const {s, camera, fil} = film;
  const {x: ox, z: oz} = film.ici;
  const [agent, signe, chatbot] = mots;
  signe.pris = true;
  const y = (BARRE.y = (lignes[1].haut + lignes[2].haut + plan.ecart!.ecart) / 2);
  const pas = film.quand('pas', de);

  const g = film.acte(de - 1, a - 8, (f) => {
    const leve = avance(f, pas - 19, CAMERA, 13) - avance(f, pas - 6, CHUTE, 6);
    const part = avance(f, a - 18, SORTIE, 11);
    const choc = 0.16 * bosse(f, pas, 9);
    // Les deux traits du « = » glissent l'un vers l'autre au départ, et s'écartent à la fin.
    traits.forEach((t, k) => film.pose(t, {x: (k ? -1 : 1) * (1.6 * (1 - avance(f, de - 5, ARRIVEE, 20)) + 13 * part), y: y + (k ? -1 : 1) * (0.5 + choc)}));
    film.pose(oblique, {x: 1.5 * leve, y: y + 1.6 * leve, z: 0.62 + 3 * leve, rz: BARRE.angle + 0.8 * leve});
  });
  g.position.copy(film.ici);
  const laque = () => s.mat(s.ambiance.fil, {roughness: 0.3});
  const traits = [0, 1].map(() => creerPlaque(s, g, 5, 0.6, {rayon: 0.3, epaisseur: 0.45, matiere: laque()}));
  const oblique = creerPlaque(s, g, BARRE.l, BARRE.h, {rayon: 0.31, epaisseur: 0.45, matiere: laque()});

  agent.bouge = (f) => {
    const [t, part] = [ressort(f, pas, 22, 0.3), avance(f, a - 16, SORTIE, 14)];
    return {y: 0.35 * t + 8 * part, z: 1.3 * t + 14 * part, rx: 0.7 * part};
  };
  // Le chatbot recule, se couche, puis s'enfonce dans le sol.
  chatbot.bouge = (f) => ({z: -1.6 * ressort(f, pas, 22, 0.3), rx: -0.32 * ressort(f, pas, 22, 0.3) - 1.2 * avance(f, a - 18, CHUTE, 12), y: -avance(f, a - 4, SORTIE, 14)});

  const haut = lignes[0].haut;
  camera.va(de - 1, {x: ox, y: haut / 2, z: oz, zoom: 0.95, azimut: 24, elevation: 6, roulis: 2.5, ouverture: 0.8});
  camera.va(pas - 3, {azimut: 12, roulis: 1, zoom: 0.98});
  camera.va(pas + 14, {azimut: -9, roulis: 0, zoom: 1.02});
  camera.va(a - 20, {azimut: -15, elevation: 5});

  const k = fil.par([ox - 26, 18, oz - 40], [ox - 8, haut + 3, oz - 8], [ox - 6, haut + 1.6, oz - 1.6], [ox + 0.5, haut + 1.2, oz - 0.4], [ox + 6.4, haut + 0.4, oz - 1.6], [ox + 7, 3, oz - 2], [ox + 5.2, 0.34, oz + 1.8], [ox, 0.34, oz + 2.4], [ox - 5.4, 0.34, oz + 1.8], [ox - 9, 2, oz + 1], [ox - 14, 7, oz + 2]);
  fil.vif(-14, 0); // le signe est vif, le fil attend son tour
  fil.va(de - 1, k + 1, k + 3.4);
  fil.va(pas, k + 1.8, k + 5.4);
  fil.va(a - 14, k + 5.2, k + 9);
  fil.va(a + 2, k + 9.9, k + 10);
  film.son('aspire', pas - 8, 0.3);
  film.son('tranche', pas, 0.6);
  film.son('pose', pas, 0.8);
  film.secoue(pas, 1.2);
  return () => {};
};
