import * as T from 'three';
import {creerMot, creerPlaque, creerTexte, creerTrait, justifier} from '../acteurs';
import type {Film} from '../film';
import {largeur, plaque} from '../formes';
import {alea, avance, bosse, CAMERA, CHUTE, mix, piste, ressort, SORTIE} from '../mouvement';
import {creerBouton} from '../plans/bouton';
import {creerTitres} from '../plans/titres';
import type {PlanTri} from '../types';

// Le mur de messages : 5 colonnes, 8 rangs. 5 pubs, 5 messages pour toi, et les 30 autres disent la même chose.
const [COLONNES, RANGS] = [5, 8];
const [DX, DY, L, H] = [1.78, 1.2, 1.66, 1.06];
const SOL = 0.4;
const PUBS = [3, 11, 17, 26, 34];
const TOI = [7, 14, 20, 29, 38];
const GROS = 3.2; // une carte de la pile
const [LISTE, RANG] = [8.6, 1.72]; // un message pour toi, en grand

/** 40 messages tombent. 30 pareils, 5 inutiles, 5 pour toi. L'agent range les 30, prépare la réponse, et te laisse les 5. Tu valides, la pile s'envole. */
export const tri = (film: Film, i: number) => {
  const {s, police, camera, fil} = film;
  const plans = film.contenu.plans.slice(i, i + 7) as PlanTri[];
  const {pareil, reponse, inutile, toi, bouton: valider} = plans[0].cartes!;
  const a = plans[6].fin * 30;
  const suite = (depuis: number, ...mots: string[]) => mots.map((m) => (depuis = film.quand(m, depuis)));
  const [trente, , rien0, agent, range, reponses, reste, ceux, besoin] = suite(80, 'trente', 'même', 'cinq', "L'agent", 'range', 'réponses', 'cinq', 'Ceux-là', 'toi');
  const [tu, , valide, cest, parti] = suite(besoin + 6, 'tu', 'tu', 'valides', "c'est", 'parti');
  const rien = film.quand('rien', rien0);
  const g = film.acte(-1, a + 10, (f) => joue(f));
  const debuts = [trente, rien0, agent, reste, tu, cest];
  const sorties = [rien0 - 5, rien + 22, reste - 26, tu - 5, cest - 5, a - 5]; // rien ne passe devant un titre : il est parti avant
  const titres = creerTitres(film, g, plans.slice(1).map((p, k) => ({texte: p.titre, d: debuts[k] - 3, sort: sorties[k]})));

  // Le premier titre, énorme, devant le mur qui se remplit.
  const rangs = justifier(police.titre, plans[0].titre.split('\n'), 8.2, {max: 3.9, ecart: 0.42}).map((r, k) => ({...r, dit: film.quand(['Quarante', 'messages', 'ce'][k], 0)}));
  const enormes = rangs.map((r) => creerMot(s, g, police.titre, r.texte, r.taille));

  const teinte = (c: string) => new T.Color(c);
  const {plaque: blanc, encre, fond, tranche, fil: vif} = s.ambiance;
  const neutre = [teinte(tranche).lerp(teinte(fond), 0.65), teinte(tranche).lerp(teinte('#ffffff'), 0.15)]; // discrètes, tant que le titre est devant
  const TEINTES = {pareil: [teinte(blanc), teinte(encre)], pub: [teinte(fond).multiplyScalar(0.35), teinte(tranche)], toi: [teinte(vif), teinte('#0b1a40')]};

  const geo = plaque(L, H, 0.2, 0.2);
  const ordre = Array.from({length: COLONNES * RANGS}, (_, j) => j).sort((p, q) => Math.floor(q / COLONNES) - Math.floor(p / COLONNES) || alea(p) - alea(q));
  let n = 0;
  const cartes = ordre
    .map((_, j) => {
      const [c, r] = [j % COLONNES, Math.floor(j / COLONNES)];
      const genre: keyof typeof TEINTES = PUBS.includes(j) ? 'pub' : TOI.includes(j) ? 'toi' : 'pareil';
      const rang = genre === 'pub' ? PUBS.indexOf(j) : genre === 'toi' ? TOI.indexOf(j) : n++;
      const papier = s.mat('#ffffff', {roughness: 0.4});
      // Les messages pour toi grandiront : ils ont leur propre plaque.
      const objet = genre === 'toi' ? creerPlaque(s, g, L, H, {rayon: 0.2, epaisseur: 0.2, matiere: papier}) : new T.Group().add(Object.assign(new T.Mesh(geo, papier), {castShadow: true, receiveShadow: true}));
      g.add(objet);
      const mot = {pareil, pub: inutile, toi: toi[rang]}[genre];
      const couleur = new T.MeshBasicMaterial();
      const centre = new T.Group();
      objet.add(centre);
      creerTexte(centre, police.corps, [mot], 0.36, couleur, -largeur(police.corps, mot, 0.36, -0.02) / 2, -0.13);
      // De plus en plus vite, du bas vers le haut.
      const tombe = -14 + 92 * (ordre.indexOf(j) / 39) ** 0.65;
      if (tombe > 0 && ordre.indexOf(j) % 2) film.son('carte', tombe, 0.16 + 0.004 * ordre.indexOf(j), j % 4);
      const tourne = {pareil: trente + 3 + 2 * (r + c), pub: rien0 - 3 + 3 * rang, toi: Infinity}[genre];
      return {objet, centre, papier, couleur, genre, rang, tombe, tourne, x: (c - 2) * DX, y: SOL + H / 2 + (RANGS - 1 - r) * DY, j};
    });
  // 30 + 5 + 5 = 40, le compte annoncé.
  if (n !== 30 || cartes.length !== 40 || toi.length !== 5) throw new Error('Le compte des messages est faux');

  const texte = largeur(police.corps, reponse, 0.66, -0.02);
  const prete = creerPlaque(s, g, texte + 1, 1.5, {rayon: 0.5, epaisseur: 0.35, matiere: s.mat(encre === '#ffffff' ? tranche : encre, {roughness: 0.4})});
  creerTexte(prete, police.corps, [reponse], 0.66, new T.MeshBasicMaterial({color: '#ffffff'}), -texte / 2, -0.24);
  const lit = creerTrait(s, prete, [[-texte / 2, -0.47, 0.06], [texte / 2, -0.47, 0.06]], 0.05, s.matieres.plaque);
  // Le compteur : une réponse prête, puis 30.
  const fois = Array.from({length: 30}, (_, k) => creerMot(s, g, police.titre, `×${k + 1}`, 1.2));
  const compter = {duree: 62, courbe: (w: number) => 1 - (1 - w) ** 1.6}; // vite, puis de moins en moins
  const compte = (f: number) => Math.round(mix(1, 30, avance(f, reponses, compter)));
  fil.vif(reste - 30, 0);
  const bouton = creerBouton(film, g, valider, {x: 0, y: 1.6, z: 1.6}, [tu - 2, valide, cest - 14]);

  // Où est la pile : devant, puis en retrait pendant qu'on parle des 5, puis au-dessus du bouton.
  const pile = piste({x: -0.95, y: 2.9, z: 0});
  pile.va(range);
  pile.va(reste - 26);
  pile.va(reste - 4, {x: -16, y: 3.4, z: -9});
  pile.va(tu - 16);
  pile.va(tu, {x: -0.95, y: 5.4, z: 0});
  const HAUT = (H * GROS) / 2 + 29 * 0.045;

  const joue = (f: number) => {
    const dernier = Math.max(...cartes.map((c) => c.tombe).filter((t) => t <= f));
    rangs.forEach(({y, dit}, k) => {
      const part = avance(f, trente - 14 + 2 * k, SORTIE, 11);
      film.pose(enormes[k], {x: -4.1, y: 1.7 + y + 12 * part, z: 1.5 + 0.9 * bosse(f, dit - 2, 16) + (k ? 0 : 0.35 * Math.exp((dernier - f) / 3)) + 5 * part, rx: 0.6 * part, o: part < 1 ? 1 : 0});
    });

    const p = pile.a(f);
    const ouvre = avance(f, reponses - 8, CAMERA, 24) - avance(f, reste - 34, CAMERA, 20); // la pile, comme un accordéon
    cartes.forEach(({objet, centre, papier, couleur, genre, rang, tombe, tourne, x, y, j}) => {
      const v = avance(f, tourne, CAMERA, 12);
      // Une carte arrive blanche, en tournoyant, et s'éteint une fois posée : le titre reste devant.
      const eteinte = avance(f, tombe, CAMERA, 16);
      [papier.color, couleur.color].forEach((c, k) => (v > 0.5 ? c.copy(TEINTES[genre][k]) : c.lerpColors(TEINTES.pareil[k], neutre[k], eteinte)));
      const vol = 1 - avance(f, tombe - 24, {duree: 24, courbe: (w) => w ** 1.4});
      const ry = Math.PI * (v > 0.5 ? v - 1 : v) + 5 * alea(j + 70) * vol;
      const mur = {x: x + 3 * alea(j + 30) * vol, y: y + 13 * vol + 0.2 * bosse(f, tombe, 8), z: 1.4 * bosse(f, tourne, 12) - 5 * Math.abs(alea(j + 60)) * vol, rz: 2.5 * alea(j) * vol, rx: 4 * alea(j + 50) * vol, ry, o: f >= tombe - 24 ? 1 : 0};
      if (f < range - 8) return film.pose(objet, mur);

      if (genre === 'pub') {
        const part = avance(f, range - 6 + 2 * rang, SORTIE, 20);
        return film.pose(objet, {...mur, x: x + 16 * part, y: y + 2 * Math.sin(Math.PI * part), z: 3 * part, rz: -4 * part, o: part < 1 ? 1 : 0});
      }
      if (genre === 'toi') {
        // Ils attendent au-dessus, puis viennent un par un devant toi.
        const [t, u] = [avance(f, range - 4 + 2 * rang, CAMERA, 22), avance(f, reste - 12 - (4 - rang) * 5, CAMERA, 13)];
        const part = avance(f, tu - 20 + rang, SORTIE, 12);
        [papier.color, couleur.color].forEach((c, k) => c.lerpColors(neutre[k], TEINTES.toi[k], u)); // ils s'allument quand la voix en parle
        const [l, h] = [mix(L, LISTE, u), mix(H, RANG - 0.2, u)];
        (objet as ReturnType<typeof creerPlaque>).taille(l, h);
        centre.scale.setScalar(mix(1, 2.7, u));
        const attente = {x: (rang - 2) * 1.62 - 1.2 * ouvre, y: 9.6 + 0.12 * Math.sin(f / 9 + rang), z: -4};
        const pas = bosse(f, ceux - 2 + 15 * rang, 20); // un par un, le temps de les lire
        return film.pose(objet, {x: mix(mix(x, attente.x, t), 0, u) - 15 * part, y: mix(mix(y, attente.y, t), SOL + RANG / 2 + (4 - rang) * RANG, u), z: mix(attente.z * t, 0, u) + 4 * Math.sin(Math.PI * u) + 2 * pas, rx: -0.1 * pas, rz: 0.3 * part, e: 1 - 0.08 * t * (1 - u), o: part < 1 ? 1 : 0});
      }
      const u = 29 - rang;
      const t = avance(f, range - 7 + 0.7 * rang, CAMERA, 18);
      const envol = avance(f, parti - 4 + 1.5 * u, {duree: 28, courbe: (w) => w ** 1.3});
      // Pendant le compte, chaque carte comptée saute et s'allume.
      const comptee = reponses + compter.duree * (1 - (1 - u / 29) ** (1 / 1.6)) - 2;
      papier.color.lerp(neutre[0], ouvre * (1 - avance(f, comptee, CAMERA, 8)));
      film.pose(objet, {
        x: mix(x, p.x + 0.12 * alea(j), t) + (5 + 13 * Math.sin(2.4 * u)) * envol, // chacune part de son côté : une volée, pas un bloc
        y: mix(y, p.y + (0.045 - 0.065 * ouvre) * u, t) + 0.5 * bosse(f, comptee, 13) + (12 + 11 * Math.cos(2.4 * u)) * envol,
        z: mix(0, p.z - (0.1 + 0.5 * ouvre) * u, t) + 5 * Math.sin(Math.PI * t) + 5 * bosse(envol, 0, 0.4) - 45 * envol,
        ry: ry + 2 * Math.PI * t + 4 * alea(j + 9) * envol,
        rz: 0.05 * alea(j + 3) * t + 3 * alea(j + 3) * envol,
        e: mix(1, GROS, t),
        o: envol < 1 ? 1 : 0,
      });
    });

    const pose = ressort(f, reponses - 5, 16, 0.5);
    const envol = avance(f, parti - 6, SORTIE, 16);
    film.pose(prete, {x: p.x + 1.3 + 10 * envol, y: p.y - 1.75 + 14 * envol, z: p.z + 0.75 + 9 * Math.abs(1 - pose) - 20 * envol, rx: 0.6 * (1 - pose), rz: -0.03 - envol, o: f >= reponses - 5 && envol < 1 ? 1 : 0});
    lit(0, avance(f, tu + 2, CAMERA, 22));
    // Le compteur arrive avec la première réponse : au-dessus de la pile qui s'ouvre, puis à côté du message quand tu relis.
    fois.forEach((m, k) => film.pose(m, {x: p.x + 2.8, y: p.y + (f < tu - 16 ? HAUT + 0.4 : 0.9), z: p.z + 0.9 * bosse(f, reponses + compter.duree - 2, 14), e: pose, o: k + 1 === compte(f) && f >= reponses - 5 && envol < 0.3 ? 1 : 0}));
    bouton(f);
    titres.joue(f, [SOL + RANGS * DY, SOL + RANGS * DY, mix(SOL + RANGS * DY, 2.9 + HAUT + 0.15, avance(f, range - 2, CAMERA)), SOL + 5 * RANG + 0.05, 5.4 + HAUT + 0.15, SOL]);
  };

  // La caméra : le mur, la pile, la liste, le bouton, puis elle lève les yeux.
  const cam = (f: number, haut: number, v: Parameters<typeof camera.va>[1]) => camera.va(f, {y: haut / 2 + 0.1, ...v});
  const mur = SOL + RANGS * DY + titres.haut(0);
  camera.va(-1, {y: 5.2, zoom: 0.94, azimut: -20, elevation: 9, roulis: -2.5, ouverture: 0.9});
  camera.va(44, {azimut: -5, elevation: 5, roulis: 0});
  camera.va(trente - 16, {azimut: 5, zoom: 0.97});
  cam(trente + 4, mur + 1.1, {azimut: 11, elevation: 3, zoom: 0.93, ouverture: 0.4}); // la mention reste au-dessus du titre, même quand il rebondit
  camera.va(rien0 - 4, {azimut: 3});
  camera.va(rien0 + 18, {azimut: -9});
  camera.va(agent - 4, {azimut: -5});
  camera.va(range - 4, {azimut: 1});
  cam(range + 24, 2.9 + HAUT + titres.haut(2) + 0.6, {azimut: 12, elevation: 6, zoom: 0.97, ouverture: 0.7});
  camera.va(reponses + 30, {azimut: 27, elevation: 9, zoom: 0.94}); // de côté, pour voir la pile s'ouvrir
  camera.va(reste - 26, {azimut: 16, elevation: 6, zoom: 0.98});
  cam(reste + 2, SOL + 5 * RANG + titres.haut(3) + 1.3, {azimut: -11, elevation: 4, zoom: 0.98, ouverture: 0.7});
  camera.va(besoin, {azimut: 7});
  camera.va(tu - 18, {azimut: 9});
  cam(tu + 4, 5.4 + HAUT + titres.haut(4), {azimut: 6, elevation: 5, zoom: 0.97});
  camera.va(valide, {azimut: -1, zoom: 1.03});
  camera.va(cest, {azimut: -4, zoom: 1});
  camera.va(parti + 26, {y: 6.8, azimut: -9, elevation: 1, zoom: 0.94});
  camera.va(a - 4, {y: 7.6, azimut: -4});

  // Le fil est l'agent : il lit tout le mur, puis fait deux fois le tour de la pile. À la fin il part avec elle.
  const tour: [number, number, number][] = [[3, 0.34, 3.1], [-2.6, 0.34, 3.1], [-5.6, 0.34, 0.6], [-4, 0.34, -4.4], [1, 0.34, -5.6], [5.2, 0.34, -3]];
  const k = fil.par(
    [-10, 13, 4], [-5, 9.6, 2.2], [4.7, 8, 2.2], [-4.6, 5.4, 2.2], [4.7, 2.9, 2.2], [6.4, 0.5, 1.4], ...tour, [5.9, 0.34, 0.4], ...tour,
    [7, 1.6, -3], [8.4, 6, -8], [5, 11.6, -18], [-3, 13, -28]
  );
  fil.va(agent - 6, k, k + 0.02);
  fil.va(range - 2, k + 2.4, k + 4.6);
  fil.va(range + 12, k + 5, k + 7);
  fil.va(reponses + 6, k + 5.6, k + 10.6);
  fil.va(reste - 26, k + 12.6, k + 17.6);
  fil.va(reste, k + 13, k + 18);
  fil.va(valide, k + 13.2, k + 18.2);
  fil.va(cest - 4, k + 18, k + 19.6); // au clic, il file : rien ne passe derrière « C'est parti »
  fil.va(parti + 8, k + 18.4, k + 20.2);
  fil.va(a - 2, k + 20.4, k + 22);

  film.son('maree', 40, 0.3);
  film.son('maree', trente + 16, 0.3);
  film.son('jaillit', agent, 0.35, 1);
  film.son('aspire', range + 8, 0.5);
  film.son('pose', reponses, 0.6);
  film.secoue(reponses, 0.5);
  for (let f = reponses; f < reponses + compter.duree; f++) if (Math.floor(compte(f) / 5) > Math.floor(compte(f - 1) / 5)) film.son('frappe', f, 0.25, f % 5);
  for (let r = 0; r < 5; r++) {
    film.son('carte', reste - 4 - (4 - r) * 5, 0.4, r % 4);
    film.son('carte', ceux + 15 * r, 0.22, r % 4);
  }
  film.son('trait', tu + 14, 0.3);
  film.son('jaillit', parti, 0.4, 0);
  film.son('aspire', parti + 14, 0.45);
  return plans.length;
};
