import * as T from 'three';
import {creerMot, creerPlaque, creerTexte, creerTrait, justifier, teinte} from '../acteurs';
import {lisse, longueur, troncon, type P} from '../fil';
import type {Film} from '../film';
import {largeur} from '../formes';
import {ARRIVEE, avance, bosse, CAMERA, CHUTE, ressort} from '../mouvement';
import type {Studio} from '../studio';
import type {PlanDevine} from '../types';

const X = 4.55; // les deux poteaux
const HAUT = 12.5; // le haut de l'enseigne
const MARGE = 0.42;
const FIL = 4.75; // la hauteur du fil tendu
const [ZF, RAYON] = [0.6, 0.12];
const [L, H, AXE] = [8.3, 3.3, 1.98]; // le panneau tournant
const PAS = 1.4;
const GROS = 1.2; // les trois objets, plus grands que nature

/** Ce qui tombe sur le fil. */
const OBJETS = {
  bouton: (s: Studio, g: T.Group) => {
    const rond = new T.Shape().absarc(0, 0, 1.1, 0, 2 * Math.PI, false) as T.Shape;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) rond.holes.push(new T.Path().absarc(0.31 * x, 0.31 * y, 0.16, 0, 2 * Math.PI, true));
    met(g, new T.ExtrudeGeometry(rond, {depth: 0.16, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 3, curveSegments: 32}).translate(0, 0, -0.08), s.matieres.plaque);
    met(g, new T.TorusGeometry(1.05, 0.17, 20, 64), s.matieres.plaque);
  },
  mousqueton: (s: Studio, g: T.Group) => {
    const corps: P[] = [[0.86, 0.62, 0], [0.74, 1.08, 0], [0.1, 1.32, 0], [-0.62, 1.1, 0], [-0.82, 0.4, 0], [-0.7, -0.7, 0], [-0.36, -1.18, 0], [0.18, -1.2, 0], [0.56, -0.8, 0]];
    creerTrait(s, g, lisse(corps), 0.17, s.matieres.plaque)(0, 1);
    const bleu = s.mat(s.ambiance.tranche, {roughness: 0.35});
    creerTrait(s, g, [[0.86, 0.62, 0], [0.56, -0.8, 0]], 0.13, bleu)(0, 1);
    met(g, new T.CylinderGeometry(0.23, 0.23, 0.6, 32), bleu, 0.68, -0.22, -0.21);
  },
  micro: (s: Studio, g: T.Group) => {
    const penche = new T.Group();
    penche.rotation.z = -0.5;
    g.add(penche);
    const bleu = s.mat(s.ambiance.tranche, {roughness: 0.35});
    met(penche, new T.CylinderGeometry(0.36, 0.24, 1.75, 32), s.matieres.plaque, 0, -0.75);
    met(penche, new T.CylinderGeometry(0.5, 0.4, 0.3, 32), bleu, 0, 0.22);
    met(penche, new T.SphereGeometry(0.68, 40, 28), bleu, 0, 0.86);
    for (const [rx, ry] of [[Math.PI / 2, 0], [0, Math.PI / 4], [0, -Math.PI / 4]]) met(penche, new T.TorusGeometry(0.68, 0.045, 12, 64).rotateX(rx).rotateY(ry), s.matieres.plaque, 0, 0.86);
  },
};
const met = (g: T.Object3D, geo: T.BufferGeometry, matiere: T.Material, x = 0, y = 0, rz = 0) => {
  const m = new T.Mesh(geo, matiere);
  m.position.set(x, y, 0);
  m.rotation.z = rz;
  m.castShadow = m.receiveShadow = true;
  g.add(m);
};
// L'écran fêlé : tout part du point d'impact, et un bout de toile autour.
const FELURES = [
  [[0.25, 0.7], [0.5, 1.05], [0.52, 1.4]], [[0.25, 0.7], [0.73, 0.6]], [[0.25, 0.7], [0.42, 0.1], [0.72, -0.5]], [[0.25, 0.7], [-0.13, 0.27], [-0.2, -0.5], [-0.5, -1.3]],
  [[0.25, 0.7], [-0.3, 0.84], [-0.72, 0.66]], [[0.25, 0.7], [-0.02, 1.07], [-0.25, 1.42]], [[-0.02, 1.07], [0.5, 1.05], [0.6, 0.63], [0.42, 0.1], [-0.13, 0.27], [-0.3, 0.84], [-0.02, 1.07]],
];

/** La hauteur d'un objet, `t` images après avoir touché le fil : il l'enfonce, repart, retombe, et finit posé dessus. */
const rebond = (t: number) => {
  for (const [d, h] of [[6, -0.85], [14, 1.5], [6, -0.5], [9, 0.45]]) {
    if (t < d) return h < 0 ? h * Math.sin((Math.PI * t) / d) : 4 * h * (t / d) * (1 - t / d);
    t -= d;
  }
  return -0.22 * (1 - Math.exp(-t / 3) * Math.cos(t * 0.55));
};
const CHUTE_LIBRE = 12; // images

/** Un stand : l'enseigne en haut, le fil tendu entre les poteaux, un panneau qui tourne en bas. Ce que l'IA devine tombe sur le fil, rebondit, et le panneau donne sa réponse. Puis tombe la vérité ; deux mots claquent sur l'enseigne, et elle trouve. */
export const devine = (film: Film, i: number) => {
  const {s, police, camera, fil} = film;
  const p = film.contenu.plans[i] as PlanDevine;
  const [de, a] = [p.debut * 30, p.fin * 30];
  film.ici.z -= 44;
  const {x: ox, z: oz} = film.ici;
  let depuis = de;
  const quand = (mot: string) => (depuis = film.quand(mot, depuis));
  const touche = p.chutes.map(({dit}) => quand(dit));
  const [rate, tombe] = [0, -1].map((k) => quand(p.verite.split(/[ \n]/).at(k)!)); // « Raté » jette le dernier objet, « téléphones » fait tomber le bon
  const claque = [quand('Deux'), quand('mots')];
  const trouve = quand(p.trouve.dit);

  // Le stand se redresse quand la caméra arrive, et retombe en arrière pour la laisser passer.
  const penche = (f: number) => -1.5 * (1 - avance(f, de - 9, ARRIVEE, 20) + avance(f, a - 12, CHUTE, 13));
  const g = film.acte(de - 9, a + 8, (f) => {
    g.rotation.x = penche(f);
    const ouvre = avance(f, claque[0] - 12, CAMERA, 12);
    const h = H3 - pas * (1 - ouvre);
    enseigne.taille(8.8, h);
    enseigne.position.y = HAUT - h / 2;
    bas.position.y = pied + rangs[2].y + pas * (1 - ouvre);
    ajouts.forEach(({m, x}, k) => {
      const v = avance(f, claque[k] - 9, CHUTE);
      film.pose(m, {x: x + [-3, 3][k] * (1 - v), y: pied + rangs[1].y - 4 * (1 - v), z: ZL + 15 * (1 - v), rz: [0.5, -0.4][k] * (1 - v), o: f >= claque[k] - 9 ? 1 : 0});
    });
    vive.color.lerpColors(citron, blanche, avance(f, trouve - 4, ARRIVEE));

    const tour = tours.reduce((x, t) => x + ressort(f, t - 2, 18, 0.6), 0);
    cartes.forEach((c, k) => film.pose(c, {y: AXE, rx: Math.PI * (k - tour), o: Math.abs(k - tour) < 0.5 ? 1 : 0}));

    objets.forEach((o, k) => {
      const [t, sens] = [f - o.t, Math.sign(o.x)];
      const u = Math.min(1, Math.max(0, 1 + t / CHUTE_LIBRE));
      const parti = Math.max(0, f - o.part);
      const saut = k < 3 ? 0 : bosse(f, trouve - 3, 16);
      film.pose(o.g, {
        x: o.x + 3 * sens * (1 - u) + 0.5 * sens * parti,
        y: FIL + RAYON + o.pied + hauteur(o, f) + 10 * (1 - u * u) + 0.6 * parti - 0.04 * parti * parti + 1.3 * saut,
        z: ZF + 6 * (1 - u) + 0.16 * parti + saut,
        rx: k < 3 ? 0 : 3 * (1 - u),
        ry: k < 3 ? 0.35 * sens : -0.3 + 2 * Math.PI * avance(f, trouve - 3, CAMERA, 16),
        rz: (k < 3 ? 0 : 0.1) + 2.4 * (sens || 1) * (1 - u) + (t > 0 ? 0.24 * Math.sin(t * 0.33) * Math.exp(-t / 14) : 0) - 0.25 * sens * parti,
        e: k < 3 ? GROS : 1,
        o: t >= -CHUTE_LIBRE && parti < 20 ? 1 : 0,
      });
    });
    felures.visible = f < trouve + 5; // réparé pendant qu'il tourne
  });
  g.position.copy(film.ici);

  // L'enseigne a deux lignes, puis trois : celle du bas descend pour laisser la place.
  const rangs = justifier(police.titre, [p.enseigne[0], p.ajout, p.enseigne[1]], 7.9, {ecart: 0.22, max: 1.4});
  const pas = rangs[1].haut - rangs[2].haut;
  const H3 = rangs[0].haut + 2 * MARGE;
  const pied = HAUT - MARGE - rangs[0].haut;
  const ZL = 0.14; // les lettres sortent un peu de l'enseigne
  const [bleu, montant] = [teinte(s, 0.14), teinte(s, 0.55)];
  for (const x of [-X, X]) creerPlaque(s, g, 0.36, HAUT + 0.5, {rayon: 0.18, epaisseur: 0.3, matiere: montant}).position.set(x, HAUT / 2, -0.05);
  met(g, new T.CylinderGeometry(0.11, 0.11, 2 * X, 20).rotateZ(Math.PI / 2), montant, 0, AXE);
  const enseigne = creerPlaque(s, g, 8.8, H3, {rayon: 0.4, epaisseur: 0.3, matiere: bleu});
  creerMot(s, g, police.titre, rangs[0].texte, rangs[0].taille).position.set(-3.95, pied + rangs[0].y, ZL);
  const bas = creerMot(s, g, police.titre, rangs[2].texte, rangs[2].taille);
  bas.position.set(-3.95, 0, ZL);
  const vive = s.lettreAPart();
  const [citron, blanche] = [new T.Color(s.ambiance.fil), new T.Color('#ffffff')];
  let debut = -3.95;
  const ajouts = p.ajout.split(' ').map((mot) => {
    const x = debut;
    debut += largeur(police.titre, `${mot} `, rangs[1].taille);
    return {m: creerMot(s, g, police.titre, mot, rangs[1].taille, {matiere: vive}), x};
  });

  // Les faces du panneau, dans l'ordre : ce que tu demandes et ce que tu sais sont en bleu, ce que dit l'IA est numéroté.
  const faces = [{texte: p.question, n: 0}, ...p.chutes.map(({texte}, k) => ({texte, n: k + 1})), {texte: p.verite, n: 0}, {texte: p.trouve.texte, n: 1}];
  const cartes = faces.map(({texte, n}, k) => {
    const axe = new T.Group();
    g.add(axe);
    const trouvee = k === faces.length - 1;
    const face = creerPlaque(s, axe, L, H, {rayon: 0.4, epaisseur: 0.2, matiere: n ? (trouvee ? s.mat(s.ambiance.fil, {roughness: 0.45}) : s.matieres.plaque) : bleu});
    face.position.z = 0.15;
    const lignes = texte.split('\n');
    if (!n) {
      const mots = justifier(police.titre, lignes, L - 1.1, {ecart: 0.28, max: 1.25});
      for (const m of mots) creerMot(s, face, police.titre, m.texte, m.taille).position.set(0.55 - L / 2, m.y - mots[0].haut / 2, ZL);
      return axe;
    }
    const encre = trouvee ? s.matieres.sombre : s.matieres.encre;
    const taille = Math.min(0.7, (L - 2.25) / Math.max(...lignes.map((l) => largeur(police.corps, l, 1, -0.02))));
    creerTexte(face, police.corps, lignes, taille, encre, 1.85 - L / 2, ((lignes.length - 1) * PAS * taille) / 2 - 0.36 * taille, PAS);
    creerTexte(face, police.titre, [`${n}`], 2, encre, 0.45 - L / 2, -0.7);
    return axe;
  });
  const tours = [...touche, rate, trouve];

  const objets = [...p.chutes.map(({objet}) => OBJETS[objet]), undefined].map((construit, k) => {
    const o = new T.Group();
    g.add(o);
    construit?.(s, o);
    return {g: o, x: [-1.5, 1.5, -1.5, 0][k], t: [...touche, tombe][k], part: [touche[1], touche[2], rate, Infinity][k], pied: 0};
  });
  const tel = objets[3].g;
  creerPlaque(s, tel, 1.76, 3.1, {rayon: 0.3, epaisseur: 0.2, matiere: s.mat(s.ambiance.tranche, {roughness: 0.3})});
  creerPlaque(s, tel, 1.68, 3.02, {rayon: 0.27, epaisseur: 0.02, matiere: s.mat(s.ambiance.encre)}).position.z = 0.03;
  creerPlaque(s, tel, 1.46, 2.8, {rayon: 0.18, epaisseur: 0.02}).position.z = 0.05;
  const felures = new T.Group();
  tel.add(felures);
  for (const f of FELURES) creerTrait(s, felures, f.map(([x, y]): P => [x, y, 0.055]), 0.026, s.matieres.encre)(0, 1);
  objets.forEach((o, k) => (o.pied = -new T.Box3().setFromObject(o.g).min.y * (k < 3 ? GROS : 1)));

  /** Le fil vibre, `t` images après un choc. */
  const onde = (t: number, force: number) => (t < 0 ? 0 : force * Math.exp(-t / 8) * Math.sin(t * 1.1));
  /** Combien l'objet est au-dessus du fil au repos : en dessous de 0, il l'enfonce. */
  const hauteur = (o: (typeof objets)[number], f: number) => (f < o.t || f > o.part ? 0 : (o.x ? 1 : 0.5) * rebond(f - o.t));
  const trace = de + 1;
  fil.libre(trace, a + 6, (f) => {
    const [c, d] = [Math.cos(penche(f)), Math.sin(penche(f))];
    const pts = Array.from({length: 81}, (_, j): P => {
      const x = X * (j / 40 - 1);
      const y = objets.reduce((somme, o) => {
        const u = Math.abs(x - o.x) / (x < o.x ? X + o.x : X - o.x);
        const creux = 1 - (Math.hypot(u, 0.1) - 0.1) / (Math.hypot(1, 0.1) - 0.1);
        return somme + Math.min(0, hauteur(o, f)) * creux + onde(f - o.t, 0.12) * Math.sin((Math.PI * 3 * j) / 80);
      }, FIL + onde(f - rate, 0.7) * Math.sin((Math.PI * j) / 80));
      return [x, y, ZF];
    });
    const tendu: P[] = [[-X - 0.3, FIL, -0.4], [-X - 0.34, FIL, 0.1], ...pts, [X + 0.34, FIL, 0.1], [X + 0.3, FIL, -0.4]];
    return troncon(tendu, 0, longueur(tendu) * avance(f, trace, ARRIVEE, 14), 260).map(([x, y, z]): P => [ox + x, y * c - z * d, oz + y * d + z * c]);
  });
  const k = fil.par([ox - 12, 8, oz - 14], [ox - 10, 9, oz - 26]);
  fil.va(trace, k, k + 0.4, RAYON);
  fil.va(a + 5, k, k + 0.6, RAYON);
  fil.va(a + 10, k + 0.3, k + 1, 0.31);
  fil.vif(claque[0] - 14, 0);
  fil.vif(a - 8, 1);

  // Tout reste dans le cadre : elle tourne autour du stand, du côté où l'objet va tomber.
  camera.va(touche[0] - 2, {x: ox, y: 6.65, z: oz, zoom: 1, champ: 40, azimut: -11, elevation: 3, roulis: -1.5, ouverture: 0.5});
  camera.va(touche[1], {azimut: 8, roulis: 1.2});
  camera.va(touche[2], {azimut: -8, roulis: -1.2});
  camera.va(rate + 2, {azimut: 3, roulis: 1.2});
  camera.va(tombe, {azimut: 9, elevation: 4, roulis: 0});
  camera.va(claque[1], {azimut: 5});
  camera.va(trouve, {azimut: -3, elevation: 3});
  camera.va(a - 9, {azimut: -8});
  camera.va(a + 4, {y: 5, z: oz - 24, elevation: 14, champ: 52, zoom: 1, azimut: 0, roulis: 3});
  tours.forEach((t, j) => film.son('carte', t + 3, 0.35, j % 4));
  for (const t of [...touche, rate, tombe]) film.son('corde', t, 0.4);
  film.son('pose', tombe, 0.5);
  film.secoue(rate, 0.6);
  film.secoue(tombe, 0.8);
  for (const t of claque) film.son('clic', t, 0.6);
  film.secoue(claque[1], 0.4);
  film.son('valide', trouve + 3, 0.5);
  film.son('plonge', a + 3, 0.45);
  return 1;
};
