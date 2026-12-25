import * as T from 'three';
import {creerMot, creerPlaque, creerTexte, grains, justifier} from '../acteurs';
import {arc, lisse, longueur, troncon, type P} from '../fil';
import type {Film} from '../film';
import {aPlat, largeur} from '../formes';
import {alea, avance, bosse, CAMERA, mix, piste, ressort} from '../mouvement';
import {mesurer} from '../plans/fin';
import type {PlanDiaporama, PlanPhrase, PlanPrompt} from '../types';

const BAS = 1.7;
const SOLS = [0.35, 0.95, 2.1]; // le pied de chaque phrase : la dernière laisse la place à la corde
const FIN = 0.24; // rayon du fil, pour qu'il se glisse entre les lignes
/** Le nombre en chiffre se dit en lettres. */
const oral = (mot: string) => (mot === '1' ? 'un' : mot);

/** Les lettres du prompt s'écartent, attendent devant, floues, et montent former chaque phrase quand la voix la dit. Puis tout se fige en diapositives, et repart. */
export const voyage = (film: Film, i: number) => {
  const {s, police, camera, fil} = film;
  const [p0, ...reste] = film.contenu.plans.slice(i, i + 5) as [PlanPrompt, ...PlanPhrase[]];
  const phrases = reste.slice(0, 3);
  const diapos = (reste[3] as unknown as PlanDiaporama).diapos;
  const [tire, un, deux, trois] = [film.quand('prompt', 0), ...phrases.map((p) => film.quand(['Un', 'Deux', 'Trois'][phrases.indexOf(p)], p.debut * 30))];
  const enleve = film.quand('Enlève', trois);
  const [ces, diapo2, repart] = [film.quand('ces', enleve), film.quand('un', enleve), reste[3].fin * 30 - 14];

  // Tout se fige et perd ses couleurs, comme un diaporama : trois images fixes, coupées net. Puis ça repart.
  film.temps = (f) => (f < enleve || f >= repart ? f : [enleve, ces, diapo2].findLast((c) => f >= c)!);
  film.gris = (f) => (f < enleve ? 0 : 1 - avance(f, repart, CAMERA, 12));

  const g = film.acte(-1, ces, (f) => joue(f));

  // Les phrases, lettre par lettre : leur place, et l'image où la voix dit leur mot.
  const lignes = phrases.map((p) => justifier(police.titre, p.texte.split('\n'), 8.2, {max: 3.1, ...p.ecart}));
  const places = lignes.map((rangs, k) => {
    let dit = phrases[k].debut * 30;
    return rangs.flatMap(({texte, taille, y}) => {
      let avant = 0;
      return texte.split(' ').flatMap((mot) => {
        dit = film.quand(oral(mot), dit);
        film.son(k < 2 ? 'jaillit' : 'corde', dit, k < 2 ? 0.22 : 0.4, k < 2 ? avant % 3 : undefined);
        const debut = avant;
        avant += mot.length + 1;
        return [...mot].map((c, n) => ({c, n, dit, e: taille, x: -4.1 + largeur(police.titre, texte.slice(0, debut + n + 1), taille) - largeur(police.titre, c, taille), y: SOLS[k] + y}));
      });
    });
  });

  // Le début du prompt, en grand, sur sa plaque : une lettre, un objet.
  const texte = p0.texte.split('\n');
  const page = mesurer(police.corps, texte, 0.8);
  const recul = new T.Group();
  g.add(recul);
  const plaque = creerPlaque(s, recul, 9, page.h, {rayon: 0.55, epaisseur: 0.45});
  plaque.position.y = BAS + page.h / 2;
  let dit = 0;
  const titre = justifier(police.titre, p0.titre!.split('\n'), 8.2, {max: 1.9}).map((r, k) => ({r, m: creerMot(s, recul, police.titre, r.texte, r.taille), dit: (dit = film.quand(['Cette', 'commencé'][k], dit))}));
  const [encre, envolee] = [s.ambiance.encre, s.ambiance.lettre].map((color) => new T.MeshBasicMaterial({color, side: T.DoubleSide}));
  const formes = new Map([...new Set(texte.join('').replaceAll(' ', ''))].map((c) => [c, aPlat(police.corps, [c], page.taille).geo]));
  const imprimees = texte.flatMap((ligne, r) =>
    // Trois exemplaires de chacune, l'un sur l'autre : de quoi remplir l'image quand elles s'envolent.
    [...ligne].flatMap((c, n) => Array.from({length: c === ' ' ? 0 : 3}, () => {
      const o = new T.Mesh(formes.get(c), encre);
      g.add(o);
      return {c, o, prise: false, x: page.x + largeur(police.corps, ligne.slice(0, n + 1), page.taille, -0.02) - largeur(police.corps, c, page.taille, -0.02), y: BAS + page.h / 2 + page.y(r)};
    }))
  );

  // Le fil, d'un seul tenant : il détache les lettres, entoure le « 1 », passe au-dessus de chaque ligne, puis devient la corde que la voix fait vibrer.
  const seul = places[0][0];
  const [cx, cy] = [seul.x + 0.22 * seul.e, seul.y + 0.35 * seul.e];
  // Penchée vers l'arrière : le bas de la boucle passe derrière la ligne suivante.
  const boucle = arc([cx, cy, 0.3], 0.35 * seul.e, 0.36 * seul.e + 0.42, 450, 90, 16).map(([x, y, z]): P => [x, y, z + 0.6 * (y - cy)]);
  const [h1, h2, h3] = lignes[1].map((r) => SOLS[1] + r.haut + 0.5);
  const points: P[] = [
    [-10, 2, 5], [-4.6, 3.2, 2.4], [0, 4.4, 2.1], [4.6, 5.8, 2], [9, 8.6, -1], [7, 13.4, -8], [0, 14, -11], [-6, 12.4, -7], [cx - 2.4, boucle[0][1] + 0.9, -1.4],
    ...boucle,
    [-0.6, h1, 0], [3.2, h1, 0], [4.1, h1, 0], [5, (h1 + h2) / 2, 0], [4.1, h2, 0], [3.2, h2, 0], [-3.2, h2, 0], [-4.1, h2, 0], [-5, (h2 + h3) / 2, 0], [-4.1, h3, 0], [-3.2, h3, 0], [3.2, h3, 0], [4.1, h3, 0],
    [6.6, h3 / 2 + 0.3, 1.3], [4.4, FIN, 2.6], [3.2, FIN, 2.6], [-10, FIN, 2.6],
  ];
  const chemin = lisse(points);
  const en = (k: number) => longueur(chemin.slice(0, Math.round(k * 20) + 1));
  const ou = (d: number) => troncon(chemin, d, d + 0.01, 2)[0];
  const [noue, total, coude] = [en(9 + boucle.length - 1), longueur(chemin), en(points.length - 4)];
  const vitesse = (total - noue) / (trois - deux);
  const voie = piste({queue: 0, tete: 0});
  voie.va(tire - 4);
  voie.va(tire + 13, {queue: en(1.6), tete: en(4)});
  voie.va(un + 4, {queue: en(6), tete: en(8)});
  voie.va(un + 26, {queue: en(9), tete: noue});
  voie.va(deux - 8);
  voie.va(deux + 4, {tete: noue + 4 * vitesse}); // à partir d'ici, toujours à la même vitesse
  voie.va(trois, {queue: coude, tete: total});
  voie.va(trois + 30, {tete: total + 30 * vitesse});
  const bille = new T.Mesh(new T.SphereGeometry(0.62, 48, 32), s.matieres.fil);
  bille.castShadow = true;
  g.add(bille);
  // « Trois », puis chaque mot de l'endroit où il est, fait courir une onde le long de la corde.
  const pincees = [{dit: trois, x: 0}, ...places[2].filter((l) => !l.n).map((l) => ({dit: l.dit, x: l.x + l.e * 0.8}))];
  const onde = (f: number, x: number) => pincees.reduce((y, p) => y + (f < p.dit ? 0 : 0.8 * Math.exp((p.dit - f) / 5 - Math.abs(x - p.x) / 4) * Math.cos(1.9 * Math.abs(x - p.x) - 1.1 * (f - p.dit))), 0);
  fil.libre(-1, ces, (f) => {
    const {queue, tete} = voie.a(f);
    const l = Math.min(total, tete) - queue;
    const tendue = 0.8 * avance(f, trois + 2, CAMERA, 16);
    return l < 0.05 ? [] : troncon(chemin, queue, queue + l, grains(l, FIN)).map(([x, y, z]): P => [x, y + tendue + onde(f, x), z]);
  });
  // Une lettre se détache quand la tête du fil passe devant elle.
  const passe = (x: number) => {
    let f = tire - 4;
    while (f < tire + 20 && ou(voie.a(f).tete)[0] < x) f += 0.5;
    return f + 1;
  };

  // La réserve : assez de lettres pour la phrase la plus gourmande. Entre deux phrases, elles attendent au premier plan.
  const reserve = [...new Set(places.flat().map((l) => l.c))].flatMap((c) => {
    const roles = places.map((p) => p.filter((l) => l.c === c));
    return Array.from({length: Math.max(...roles.map((r) => r.length))}, (_, n) => roles.map((r) => r[n]));
  });
  const sorties = [deux - 12, trois - 9];
  const lettres = reserve.map((roles, n) => {
    const c = roles.find(Boolean)!.c;
    const source = imprimees.find((l) => l.c === c && !l.prise) ?? imprimees[n];
    source.prise = true;
    // Au sol, devant la phrase, en quinconce : assez loin les unes des autres pour qu'on les voie une à une.
    const [colonne, rang] = [(n * 5) % 7, Math.floor(n / 7)];
    const z = 4.5 + 2.1 * rang + 0.5 * alea(n + 20);
    const attente = {x: (1.75 * (colonne - 3 + (rang % 2 ? 0.25 : -0.25)) + 0.4 * alea(n)) * (1 - z / 34) - 0.4, y: 0, z, e: 0.95, ry: 0.7 * alea(n), rz: 0};
    const etapes = [{...attente, t: passe(source.x), d: 42, saut: 6}]; // en l'air jusqu'à ce que le « 1 » arrive
    roles.forEach((r, k) => {
      if (!r) return;
      etapes.push({x: r.x, y: r.y, z: 0, e: r.e, ry: 0, rz: 0, t: r.dit - 16 + 0.7 * Math.min(5, r.n), d: 14, saut: k === 1 && r === places[1][0] ? 0 : 1.2});
      // Le « 1 » reste à l'écran : il sert aussi à la phrase d'après.
      if (k < 2 && r !== places[0][0]) etapes.push({...attente, t: sorties[k] + 6 * Math.abs(alea(n + 80)), d: 17, saut: 1.6});
    });
    const matiere = s.lettreAPart();
    return {objet: creerMot(s, g, police.titre, c, 1, {matiere}), matiere, premier: roles[0] === seul, source, dits: roles.flatMap((r) => (r ? [r.dit] : [])), etapes};
  });

  const joue = (f: number) => {
    const part = avance(f, tire + 3, CAMERA, 24);
    recul.position.set(0, 3 * part, -70 * part);
    recul.rotation.x = -0.5 * part;
    recul.visible = part < 1;
    titre.forEach(({r, m, dit: d}) => film.pose(m, {x: -4.1, y: BAS + page.h + 0.35 + r.y, z: -0.2 + 0.7 * bosse(f, d - 2, 16)}));

    const objectif = film.vue(f).distance;
    imprimees.forEach(({o, prise, x, y}, n) => {
      // Une explosion au ralenti : les lettres remplissent l'image jusqu'à ce que le « 1 » arrive.
      const t = avance(f, passes[n], {duree: 50, courbe: (u) => 1 - (1 - u) ** 2.4});
      o.material = t > 0.04 ? envolee : encre;
      // En attendant, elles frémissent : une vague les soulève à tour de rôle.
      const fremit = (1 - t) * Math.max(0, Math.sin(f / 4 - 0.7 * x - 0.5 * y)) ** 6;
      const z = 0.014 + 0.45 * fremit + (2 + 17 * Math.abs(alea(n + 600))) * t;
      film.pose(o, {x: x * (1 + 1.2 * t) + 4 * alea(n) * t, y: y + (1.4 * (y - BAS - page.h / 2) + 5 * alea(n + 300) + 1) * t, z, rx: 4 * alea(n + 900) * t - 0.5 * fremit, ry: 3 * alea(n + 1200) * t, rz: 2 * alea(n + 1500) * t, e: 1 + 1.8 * t, o: prise && t ? 0 : Math.min(3.4 * (1 - t), (objectif - z) / 5)}); // trop près de l'objectif, une lettre voilerait l'image
    });
    const piece = 2 * Math.PI * avance(f, un + 70, CAMERA, 24); // le « 1 » fait un tour sur lui-même, comme une pièce
    lettres.forEach(({objet, matiere, premier, source, dits, etapes}) => {
      const q = {x: source.x, y: source.y, z: 0.05, e: page.taille, ry: 0, rz: 0, rx: 0};
      for (const n of etapes) {
        const u = avance(f, n.t, CAMERA, n.d);
        if (!u) break;
        const [x, y, z, e, ry, rz] = (['x', 'y', 'z', 'e', 'ry', 'rz'] as const).map((k) => mix(q[k], n[k], u));
        Object.assign(q, {x, y: y + n.saut * Math.sin(Math.PI * u), z, e, ry, rz, rx: n.saut ? 2 * Math.PI * (1 - u) : 0});
      }
      if (premier) Object.assign(q, {ry: q.ry + piece, x: q.x + (cx - seul.x) * (1 - Math.cos(piece)), z: q.z + (cx - seul.x) * Math.sin(piece)});
      const pas = dits.reduce((v, d) => v + bosse(f, d - 2, 16), 0);
      // Au sol, une vague les fait sautiller : elles attendent leur tour.
      const saut = q.z > 3 && q.y < 0.01 ? 0.5 * Math.max(0, Math.sin(f / 5 - 0.7 * q.x - 0.3 * q.z)) ** 2 : 0;
      matiere.color.lerpColors(blanche, s.eteinte, Math.min(1, q.z / 4.5)); // seule la phrase brille
      film.pose(objet, {...q, y: q.y + saut, z: q.z + 0.9 * pas, o: f >= etapes[0].t ? 1 : 0});
    });

    const [x, y, z] = ou(Math.min(total, voie.a(f).tete));
    film.pose(bille, {x, y, z, e: f < deux - 8 || f > trois + 6 ? 0 : ressort(f, deux - 8, 14, 0.4)});
  };
  const passes = imprimees.map((l) => passe(l.x));
  const blanche = new T.Color('#ffffff');

  // Les diapositives : une plaque au format d'un écran, posée bien droite. C'est elle qui se retourne pour devenir l'écran de fin.
  const [L, H, Y] = [9, 5.06, 4.6];
  const ecran = film.acte(ces, repart + 40, (f) => {
    film.pose(diapo, {y: Y, z: 1.4 * bosse(f, repart, 14), rz: -0.05 * bosse(f, repart, 14)});
    vues.forEach((v, k) => (v.visible = k === (f < diapo2 ? 0 : 1)));
  });
  const diapo = creerPlaque(s, ecran, L, H, {rayon: 0.12, epaisseur: 0.45});
  const vues = diapos.map((d) => {
    const rangs = d.split('\n');
    const taille = 7.4 / Math.max(...rangs.map((r) => largeur(police.titre, r, 1, -0.02)));
    return creerTexte(diapo, police.titre, rangs, taille, s.matieres.encre, -3.7, ((rangs.length - 1) * 1.15 * taille) / 2 - 0.34 * taille, 1.15);
  });
  film.relais = {c: diapo, y: Y, l: L, h: H};

  const milieu = (k: number) => (SOLS[k] + lignes[k][0].haut + (k === 1 ? 0.8 : 0)) / 2 + 0.2;
  camera.va(-1, {y: 6, zoom: 0.93, azimut: -17, elevation: 7, roulis: -2, ouverture: 0.6});
  camera.va(tire - 6, {azimut: -3, zoom: 1, elevation: 4, roulis: 0});
  camera.va(tire + 16, {azimut: 9, zoom: 0.94});
  camera.va(un + 1, {x: cx, y: cy, azimut: 13, zoom: 2.5, ouverture: 0.8}); // « Un. » : d'abord lui tout seul, en grand
  camera.va(un + 9, {});
  camera.va(un + 27, {x: 0, y: milieu(0), azimut: 7, zoom: 1});
  camera.va(un + 50, {azimut: 2});
  camera.va(deux - 14, {azimut: -9});
  camera.va(deux + 14, {y: milieu(1), azimut: -11});
  camera.va(trois - 14, {azimut: 11});
  camera.va(trois + 14, {y: milieu(2), azimut: 9});
  camera.va(enleve, {azimut: -11, elevation: 6});
  camera.va(ces, {y: Y, zoom: 1.08, azimut: 0, elevation: 0, ouverture: 0, vie: 0});
  camera.va(repart, {});

  const k = fil.par([-14, 9, -9], [-12, 8, -8]);
  fil.va(ces, k, k, FIN);
  fil.va(repart + 10, k, k, 0.31);

  film.son('trait', tire + 6, 0.5);
  film.son('maree', tire + 24, 0.4);
  film.son('trait', un + 20, 0.35);
  film.son('tourne', un + 80, 0.35);
  film.son('houle', deux + 6, 0.4);
  film.son('corde', trois, 0.4);
  for (const c of [enleve, ces, diapo2]) film.son('clic', c, 0.8);
  film.son('aspire', repart + 6, 0.45);
  return 5;
};
