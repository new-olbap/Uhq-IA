import * as T from 'three';
import {creerMot, creerMots, creerPlaque, mettreEnPage, PAS} from '../acteurs';
import type {Film} from '../film';
import {largeur, plaque} from '../formes';
import {ARRIVEE, avance, CAMERA, mix, piste, ressort, SORTIE} from '../mouvement';
import type {PlanPrompt} from '../types';

const LARGE = 9;
const MARGE = 0.55;
const BAS = 1.7;

/** Le champ de saisie. Le texte s'y écrit, le champ grandit et ses mots se réorganisent. Les titres tombent debout sur son bord, les questions flottent autour. */
export const prompt = (film: Film, i: number) => {
  const {s, police, camera, fil, contenu} = film;
  const suite = contenu.plans.slice(i);
  const plans = suite.slice(0, suite.findIndex((p) => p.type !== 'prompt')) as PlanPrompt[];
  const [de, a] = [plans[0].debut * 30, plans.at(-1)!.fin * 30];
  film.ici.z -= 46;
  const {x: ox, z: oz} = film.ici;

  // À chaque plan, le texte s'allonge et trouve une nouvelle mise en page.
  const compte = (t: string) => t.replace(/[ \n]/g, '').length;
  const frappes = plans.map((p, k) => {
    const [d, fin] = [p.debut * 30, p.fin * 30];
    const texte = plans.slice(0, k + 1).map((q) => q.texte).join('\n');
    const page = mettreEnPage(police.corps, texte, LARGE - 1, 6, 0.95);
    const h = 2 * MARGE + ((page.rangs - 1) * PAS + 0.8) * page.taille;
    const n = compte(p.texte);
    const t0 = d + (k ? 18 : 10);
    return {p, d, fin, page, h, t0, t1: Math.min(fin - 22, t0 + n * (k ? 1.3 : 1.9)), n, avant: compte(texte) - n};
  });
  const forme = piste({h: frappes[0].h, haut: 0});
  forme.va(de - 30);
  frappes.slice(1).forEach(({d, h}) => (forme.va(d - 1), forme.va(d + 15, {h})));

  const g = film.acte(de - 20, a + 30, (f) => {
    const {h} = forme.a(f);
    // À la fin, le champ tombe en arrière comme un pont-levis et la caméra passe au-dessus.
    const tombe = avance(f, a - 9, {duree: 15, courbe: (t) => t * t});
    carte.taille(LARGE, h);
    film.pose(carte, {y: BAS * (1 - tombe) + 0.55 * tombe + (h / 2) * Math.cos((tombe * Math.PI) / 2), z: (-h / 2) * Math.sin((tombe * Math.PI) / 2), rx: (-tombe * Math.PI) / 2});

    const k = Math.max(0, frappes.findLastIndex(({d}) => f >= d - 1));
    const n = frappes.reduce((x, t) => x + t.n * Math.min(1, Math.max(0, (f - t.t0) / (t.t1 - t.t0))), 0);
    const [p, q] = [frappes[Math.max(0, k - 1)], frappes[k]];
    const t = k ? avance(f, q.d - 1, CAMERA, 16) : 1;
    const c = mots.place(n, p.page, q.page, t, -LARGE / 2 + 0.5, h / 2 - MARGE - 0.73 * mix(p.page.taille, q.page.taille, t));
    curseur.position.set(c.x + 0.1 * c.taille + 0.05, c.y + 0.36 * c.taille, 0.06);
    curseur.scale.setScalar(c.taille);
    curseur.visible = (f >= q.t0 - 4 && f < q.t1 + 2) || Math.floor(f / 15) % 2 === 0;

    questions.forEach(({g: m, d, sens}, j) => {
      // Elles tournent chacune à leur étage, floues, jusqu'à ce qu'une ligne y réponde.
      const w = sens * (f - de) * 0.045 + j * 2;
      const part = frappes[j + 1] ? avance(f, frappes[j + 1].d - 4, CAMERA, 18) : 0;
      const etage = [BAS + frappes[0].h + 3.3, BAS + h + 0.9 + 1.7 * avance(f, frappes[1].d - 4, CAMERA), 0.3][j];
      const [x, z] = [1.3 * Math.sin(w), (j === 2 ? 3.4 : -1) + (j === 2 ? 1 : 2) * Math.cos(w)];
      film.pose(m, {x: mix(x, -2.6, part), y: mix(etage, BAS + 0.8, part), z: mix(z, 0.2, part), ry: -0.35 * Math.sin(w) * (1 - part), rz: 0.05 * Math.sin(w * 1.7), e: ressort(f, d, 18) * (1 - 0.8 * part), o: 1 - avance(f, (frappes[j + 1]?.d ?? 1e6) + 10, SORTIE, 4)});
    });
    titres.forEach(({g: m, d, sort}) => {
      const chute = avance(f, d - 5, ARRIVEE, 8);
      const part = avance(f, sort - 13, SORTIE, 12);
      film.pose(m, {y: BAS + h + (1 - chute) * 5 + 0.05, z: -0.22 - 5 * part, rx: -1.5 * part, rz: f > d + 3 ? 0.05 * (1 - ressort(f, d + 3, 9, 0.25)) : 0, o: f >= d - 5 ? 1 : 0});
    });
  });
  g.position.copy(film.ici);
  const carte = creerPlaque(s, g, LARGE, 3, {rayon: 0.6, epaisseur: 0.5});
  const mots = creerMots(carte, police.corps, plans.map((p) => p.texte).join('\n'), s.matieres.encre);
  const curseur = new T.Mesh(plaque(0.13, 1.15, 0.06, 0.1), s.mat(s.ambiance.fil, {roughness: 0.3, emissive: s.ambiance.fil, emissiveIntensity: 0.3}));
  carte.add(curseur);

  const appels = ['deviner', 'tout', 'reste'];
  const questions = (plans[0].questions ?? []).map((q, k) => {
    const m = new T.Group();
    creerMot(s, m, police.titre, q, 1.4, {centre: true, matiere: s.mat(s.ambiance.tranche, {roughness: 0.35})});
    g.add(m);
    const d = film.quand(appels[k], de);
    film.son('jaillit', d, 0.3, k);
    return {g: m, d, sens: k % 2 ? -1 : 1};
  });

  const titres = frappes.flatMap(({p, d, fin}) => {
    if (!p.titre) return [];
    const m = new T.Group();
    const rangs = p.titre.split('\n');
    const e = Math.min(1.35, 8.2 / Math.max(...rangs.map((r) => largeur(police.titre, r, 1))));
    rangs.toReversed().forEach((r, k) => creerMot(s, m, police.titre, r, e).position.set(-4.1, (0.24 + k * 1.05) * e, 0));
    g.add(m);
    film.son('pose', d + 3, 0.55);
    film.secoue(d + 3, 0.5);
    return [{g: m, d, sort: fin === a ? a + 6 : fin, rangs: rangs.length * e}];
  });

  film.son('pose', a + 6, 0.6);
  film.secoue(a + 6, 0.8);

  // La caméra accompagne la frappe, de côté, puis revient de face pour laisser lire.
  frappes.forEach((t, k) => {
    const cote = k % 2 ? 1 : -1;
    const total = t.h + (titres.find(({d}) => d === t.d)?.rangs ?? 0);
    const y = BAS + total / 2;
    if (k === 0) {
      camera.va(t.d + 12, {x: ox - 1.9, y: y + 0.3, z: oz, zoom: 1.75, champ: 40, azimut: -30, elevation: 7, roulis: -2, ouverture: 1.1});
      camera.va(t.t1 - 8, {x: ox + 0.9, y: y - 0.3, zoom: 1.6, azimut: -14, roulis: 0});
      camera.va(t.t1 + 14, {x: ox, y: BAS + 3, zoom: 0.98, azimut: 8, elevation: 5, ouverture: 1.6});
      camera.va(t.fin - 6, {azimut: 14, zoom: 1.01});
    } else {
      camera.va(t.d + 12, {y: y + (k === 1 ? 0.6 : 0), zoom: 1.02, azimut: 24 * cote, elevation: 4 + 3 * (k % 2), roulis: 1.5 * cote, ouverture: k === 3 ? 0.8 : 1.2});
      camera.va(t.t1 + 8, {zoom: 1, azimut: 4 * cote, elevation: 4, roulis: 0});
      camera.va(t.fin - 5, {azimut: -3 * cote, zoom: 1.02, ...(k === frappes.length - 1 && {ouverture: 0.3})});
    }
    for (let f = t.t0, v = k; f < t.t1; f += 4, v++) film.son('frappe', Math.round(f), 0.16, v % 5);
  });

  const k = fil.par([ox + 6.4, 8, oz - 8], [ox + 2, 11.4, oz - 7], [ox - 5, 11, oz - 6.4], [ox - 7.6, 6.4, oz - 4.4], [ox - 6.4, 1.8, oz - 1], [ox - 2.8, 0.34, oz + 0.9], [ox + 2.4, 0.34, oz + 1.2], [ox + 5.8, 1.4, oz], [ox + 7, 5, oz - 3.4], [ox + 4.6, 11, oz - 8], [ox - 1, 13, oz - 11]);
  fil.va(de + 14, k - 2, k + 3.6);
  fil.va(de + 66, k + 0.8, k + 6);
  fil.va(a - 6, k + 3, k + 8.6);
  return plans.length;
};
