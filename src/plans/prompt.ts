import * as T from 'three';
import {creerMot, creerMots, creerPlaque, creerTrait, mettreEnPage} from '../acteurs';
import {arc, lisse, ovale, type P} from '../fil';
import type {Film} from '../film';
import {largeur, plaque} from '../formes';
import {ARRIVEE, avance, CAMERA, CHUTE, mix, piste, ressort, SORTIE} from '../mouvement';
import type {PlanPrompt} from '../types';
import {creerTitres} from './titres';

const LARGE = 9;
const MARGE = 0.55;
export const BAS = 1.7;

/** Le champ de saisie. Le texte s'y écrit, le champ grandit et ses mots se réorganisent. Les titres tombent debout sur son bord, les questions flottent autour. */
export const prompt = (film: Film, i: number) => {
  const {s, police, camera, fil, contenu} = film;
  const suite = contenu.plans.slice(i);
  const plans = suite.slice(0, suite.findIndex((p) => p.type !== 'prompt')) as PlanPrompt[];
  const [de, a] = [plans[0].debut * 30, plans.at(-1)!.fin * 30];
  film.ici.z -= 46;
  const {x: ox, z: oz} = film.ici;
  const g = film.acte(de - 4, a + 16, (f) => joue(f));
  g.position.copy(film.ici);

  const titres = creerTitres(film, g, plans.flatMap((p) => (p.titre ? [{texte: p.titre, d: p.debut * 30, sort: p.fin * 30 === a ? a + 6 : p.fin * 30 - 3}] : [])));

  // Chaque nouvelle ligne s'écrit en grand, puis va se ranger, petite et pâle, à sa place dans le prompt entier.
  const compte = (t: string) => t.replace(/[ \n]/g, '').length;
  const deja = plans[0].deja ?? '';
  const textes = plans.map((p) => p.texte);
  const morceaux = [...(deja ? [deja] : []), ...textes];
  const entier = mettreEnPage(police.corps, morceaux.join('\n'), LARGE - 1, 6, 0.95, false);
  const pageDe = (k: number) => {
    if (!k) return mettreEnPage(police.corps, [deja, textes[0]].join('\n').trim(), LARGE - 1, 6, 0.95, !deja);
    const rangees = entier.mots.slice(0, morceaux.slice(0, k - plans.length).join('\n').split(/[ \n]/).length);
    const neuve = mettreEnPage(police.corps, textes[k], LARGE - 1, 3.9, 0.8);
    const y0 = rangees.at(-1)!.y - 0.55;
    return {h: neuve.h - y0, mots: [...rangees, ...neuve.mots.map((m) => ({...m, y: m.y + y0}))]};
  };
  let titre = 0;
  const frappes = plans.map((p, k) => {
    const [d, fin] = [p.debut * 30, p.fin * 30];
    const page = pageDe(k);
    const n = compte(p.texte);
    // La première demande s'écrit au rythme de la voix qui la lit, les suivantes plus vite.
    const etapes: [number, number][] = [];
    if (k) etapes.push([d + 18, 0], [Math.min(fin - 22, d + 18 + n * 1.3), n]);
    else {
      let [dit, lues] = [d, 0];
      const lus = p.texte.split(/[ \n]/).map((mot) => ({mot, t: (dit = film.quand(mot, dit))}));
      lus.forEach(({mot, t}, j) => etapes.push([t, lues], [Math.min(t + 12, lus[j + 1]?.t ?? Infinity), (lues += mot.length)]));
    }
    return {p, d, fin, page, h: 2 * MARGE + page.h, etapes, t0: etapes[0][0], t1: etapes.at(-1)![0], n, haut: p.titre ? titres.haut(titre++) : 0};
  });
  const ecrites = (f: number, etapes: [number, number][]) => {
    const j = etapes.findIndex(([t]) => t > f);
    if (j < 1) return j ? etapes.at(-1)![1] : 0;
    const [[t0, n0], [t1, n1]] = [etapes[j - 1], etapes[j]];
    return mix(n0, n1, (f - t0) / (t1 - t0));
  };
  const forme = piste({h: frappes[0].h, haut: 0});
  forme.va(de - 30);
  frappes.slice(1).forEach(({d, h, haut}) => (forme.va(d - 9), forme.va(d - 1, {haut}), forme.va(d + 15, {h})));

  const joue = (f: number) => {
    const {h, haut} = forme.a(f);
    // À la fin, le champ tombe en arrière comme un pont-levis et la caméra passe au-dessus.
    const tombe = avance(f, a - 9, CHUTE, 15);
    carte.taille(LARGE, h);
    film.pose(carte, {y: BAS * (1 - tombe) + 0.55 * tombe + (h / 2) * Math.cos((tombe * Math.PI) / 2), z: (-h / 2) * Math.sin((tombe * Math.PI) / 2), rx: (-tombe * Math.PI) / 2});

    const k = Math.max(0, frappes.findLastIndex(({d}) => f >= d - 1));
    const n = frappes.reduce((x, t) => x + ecrites(f, t.etapes), compte(deja));
    const [p, q] = [frappes[Math.max(0, k - 1)], frappes[k]];
    const t = k ? avance(f, q.d - 1, CAMERA, 16) : 1;
    const c = mots.place(n, p.page, q.page, t, -LARGE / 2 + 0.5, h / 2 - MARGE);
    const rallume = deja ? 0 : avance(f, frappes.at(-1)!.t1, ARRIVEE); // le prompt est complet
    encres.forEach((x, j) => {
      const rang = k + encres.length - frappes.length - j; // depuis combien de lignes elle est écrite
      x.lerpColors(encre, pale, (1 - rallume) * (rang > 1 ? 1 : rang === 1 ? t : 0));
    });
    curseur.position.set(c.x + 0.1 * c.e + 0.05, c.y + 0.36 * c.e, 0.06);
    curseur.scale.setScalar(c.e);
    curseur.visible = (f >= q.t0 - 4 && f < q.t1 + 2) || Math.floor(f / 15) % 2 === 0;
    cercle?.(f);

    questions.forEach(({g: m, d, sens, couleur}, j) => {
      // Elles jaillissent devant, blanches, puis reculent et flottent. Au premier titre, elles attendent au fond, en rang, qu'une ligne y réponde : alors elles plongent dans le champ.
      const w = sens * (f - de) * 0.05 + j * 2;
      const part = avance(f, frappes[j + 1].d - 12, SORTIE, 14);
      const [elan, rang] = [1 - avance(f, d + 3, CAMERA, 24), avance(f, frappes[1].d - 16, CAMERA)];
      couleur.lerpColors(new T.Color(s.ambiance.tranche), new T.Color(s.ambiance.lettre), Math.max(elan, part));
      film.pose(m, {
        x: mix(mix([-1.9, 0.8, -0.7][j], [0, -2.95, 1.45][j], rang) + mix(0.3, 0.12, rang) * Math.sin(w), -2.6, part),
        y: mix(BAS + h + mix(0.7 + 1.65 * j, haut + 1.2, rang) + 0.12 * Math.sin(w * 1.3), BAS + h * 0.4, part),
        z: mix(3 * elan - mix(1.6, 3.5, rang), 0.2, part),
        ry: -0.3 * Math.sin(w) * (1 - part),
        rz: 0.05 * Math.sin(w * 1.7),
        e: ressort(f, d, 18) * mix(1, 0.55, rang) * (1 - 0.85 * part),
        o: part < 1 ? 1 : 0,
      });
    });
    titres.joue(f, BAS + h);
  };
  const carte = creerPlaque(s, g, LARGE, 3, {rayon: 0.6, epaisseur: 0.5});
  const mots = creerMots(carte, police.corps, morceaux.join('\n'), s.matieres.encre);
  // Ce qui est déjà écrit pâlit quand la suite arrive : l'œil va droit à la nouvelle ligne.
  const encre = new T.Color(s.ambiance.encre);
  const pale = encre.clone().lerp(new T.Color(s.ambiance.plaque), 0.18);
  let mis = 0;
  const encres = morceaux.map((texte) => {
    const matiere = new T.MeshBasicMaterial();
    texte.split(/[ \n]/).forEach(() => (mots.mots[mis++].g.material = matiere));
    return matiere.color;
  });
  const curseur = new T.Mesh(plaque(0.1, 1.15, 0.05, 0.1), s.matieres.encre);
  carte.add(curseur);

  const fort = plans[0].entoure;
  const cercle = fort ? (() => {
    // Un trait fait le tour des mots, comme au feutre, quand la voix finit de les dire.
    const {page, h} = frappes[0];
    const n = mots.mots.findIndex((_, k) => mots.mots.slice(k, k + fort.split(' ').length).map((m) => m.mot).join(' ') === fort);
    const dernier = n + fort.split(' ').length - 1;
    const {x: x0, y: pied, e} = page.mots[n];
    const x1 = page.mots[dernier].x + largeur(police.corps, mots.mots[dernier].mot, e, -0.02);
    const y = h / 2 - MARGE + pied + 0.3 * e;
    const trait = creerTrait(s, carte, lisse(ovale([-LARGE / 2 + 0.5 + (x0 + x1) / 2, y, 0.14], (x1 - x0) / 2 + 0.3, 0.76 * e, 100, -290), 4), 0.075);
    const t = film.quand(fort.split(' ').at(-1)!, de);
    film.son('trait', t + 10, 0.35);
    fil.vif(t - 4, 0);
    fil.vif(a - 14, 1);
    return (f: number) => trait(0, avance(f, t, ARRIVEE, 20));
  })() : undefined;

  const appels = ["L'IA", 'deviner', 'reste'];
  const questions = (plans[0].questions ?? []).map((q, k) => {
    const m = new T.Group();
    const matiere = s.mat(s.ambiance.tranche, {roughness: 0.35});
    creerMot(s, m, police.titre, q, 1.4, {centre: true, matiere});
    g.add(m);
    const d = film.quand(appels[k], de);
    film.son('jaillit', d, 0.3, k);
    return {g: m, d, sens: k % 2 ? -1 : 1, couleur: matiere.color};
  });

  film.son('pose', a + 6, 0.6);
  film.secoue(a + 6, 0.8);

  // La caméra commence tout près de la frappe, s'écarte assez pour garder ce qui est écrit dans le cadre, puis revient de face.
  const rang = (combien: number) => Math.max(0, ...frappes[0].page.mots.slice(0, combien).map(({x, e}, k) => x + largeur(police.corps, mots.mots[k].mot, e, -0.02)));
  const annonce = frappes[0].haut > 0; // un titre dès le premier plan : elle part d'assez loin pour qu'on le lise, et le fil ne passe pas derrière
  const cadre = (l: number) => (annonce ? {zoom: 1.02, x: ox - 0.05} : {zoom: 8.7 / l, x: ox - 4 + l / 2});
  frappes.forEach((t, k) => {
    const cote = k % 2 ? 1 : -1;
    const y = BAS + (t.h + t.haut) / 2;
    if (k === 0) {
      camera.va(t.d + 12, {...cadre(Math.max(4.6, rang(deja.split(/[ \n]/).length) + 0.4)), y: y + 0.4, z: oz, champ: 40, azimut: -32, elevation: 8, roulis: -2, ouverture: 1.1});
      camera.va(mix(t.t0, t.t1, 0.55), {...cadre(Math.max(5.1, rang(99))), y, azimut: -20, roulis: -1});
      camera.va(t.t1 + 12, {x: ox, y: questions.length ? BAS + 3 : y, zoom: 0.98, azimut: 8, elevation: 5, roulis: 0, ouverture: questions.length ? 1.1 : 0.6});
      camera.va(t.fin - 6, {azimut: 14, zoom: 1.01});
    } else {
      camera.va(t.d + 12, {y: y + (k === 1 ? 0.6 : 0), zoom: 1, azimut: 24 * cote, elevation: 4 + 3 * (k % 2), roulis: 1.5 * cote, ouverture: 0.6});
      camera.va(t.t1 + 8, {azimut: 4 * cote, elevation: 4, roulis: 0});
      camera.va(t.fin - 5, {azimut: -3 * cote, zoom: 1.02, ...(k === frappes.length - 1 && {ouverture: 0.3})});
    }
    for (let f = t.t0, v = k; f < t.t1; f += 4, v++) film.son('frappe', Math.round(f), 0.16, v % 5);
  });

  const k = fil.par([ox + 6.4, 8, oz - 8], [ox + 2, 11.4, oz - 7], [ox - 5, 11, oz - 6.4], [ox - 7.6, 6.4, oz - 4.4], [ox - 6.4, 1.8, oz - 1], [ox - 2.8, 0.34, oz + 0.9], [ox + 2.4, 0.34, oz + 1.2], [ox + 5.8, 1.4, oz], [ox + 7, 5, oz - 3.4], [ox + 4.6, 11, oz - 8], [ox - 1, 13, oz - 11]);
  fil.va(de + 14, k + (annonce ? 2.4 : -2), k + 3.6);
  fil.va(de + 66, k + (annonce ? 2.6 : 0.8), k + 6);
  if (a - de > 200) fil.va(mix(de, a, 0.7), k + 3.4, k + 7.4);
  fil.va(a - 6, k + 3.8, k + 8.6);
  return plans.length;
};
