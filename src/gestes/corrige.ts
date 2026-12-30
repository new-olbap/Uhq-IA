import * as T from 'three';
import {creerFeuille, creerPlaque, creerTexte, creerTrait} from '../acteurs';
import {lisse, longueur, troncon, type P} from '../fil';
import type {Film} from '../film';
import {largeur} from '../formes';
import {ARRIVEE, avance, CAMERA, CHUTE, piste} from '../mouvement';
import {creerTitres} from '../plans/titres';
import type {PlanCorrige} from '../types';

const L = 9.4; // la feuille
const GAUCHE = -3.9; // le début des lignes
const [GROS, PAS] = [0.8, 1.24]; // ton message : sa taille, et d'une ligne à l'autre
const [PETIT, SERRE] = [0.5, 0.72]; // les remarques
const CARTE = 7.8;
const SIGNE = 2.3; // la place de la signature
// Une signature qui ne dit aucun nom : une grande boucle, des vagues, et un retour qui souligne.
const PARAPHE = [
  [1.15, 1.2], [0.6, 1.32], [0.12, 0.85], [0.3, 0.25], [0.95, 0.28], [1.4, 0.95], [1.28, 1.5], [1, 1.1], [1.06, 0.4], [1.4, 0.12], [1.78, 0.55],
  [1.84, 0.2], [2.2, 0.5], [2.28, 0.2], [2.62, 0.42], [2.76, 0.2], [3.3, 0.34], [4.2, 0.78], [4.02, 0.98], [3, 0.2], [1.5, -0.3], [0.2, -0.5],
];
const GRAIN = 12;
/** Couché face aux lampes, tout reçoit deux fois plus de lumière que debout : on part d'une couleur plus sombre. */
const couche = (c: string) => '#' + new T.Color(c).multiplyScalar(0.55).getHexString();

/** Ton message est posé à plat, comme une copie qu'on corrige. Le fil ondule sous les mots que la voix cite, en remontant depuis le bas ; les lignes s'écartent et la remarque de l'IA claque dessous. Puis on recule, et le fil signe : le message reste le tien. */
export const corrige = (film: Film, i: number) => {
  const {s, police, camera, fil} = film;
  const p = film.contenu.plans[i] as PlanCorrige;
  const [de, a] = [p.debut * 30, p.fin * 30];
  film.ici.z -= 44;
  const {x: ox, z: oz} = film.ici;

  // L'IA commence par la fin du message.
  let depuis = de;
  const dits = p.blocs.toReversed().map(({dit}) => dit.map((mot) => (depuis = film.quand(mot, depuis)))).reverse();
  const tu = film.quand('corriges', depuis) - 6;
  const reste = film.quand(p.titre.split('\n')[0].split(' ')[0], tu);

  // La mise en page, en descendant depuis le haut de la feuille : d'abord le message seul, puis `place`, ce que chaque remarque prend sous ses mots.
  let pied = 0;
  const blocs = p.blocs.map(({mots, note}, k) => {
    const lignes = mots.split('\n').map((texte) => ({texte, y: (pied += PAS)}));
    const rangs = note.split('\n');
    const h = 0.95 + (rangs.length - 1) * SERRE + 0.05;
    return {lignes, rangs, h, place: h + 0.73, y: pied + 0.72 + h / 2, souligne: dits[k][0], claque: dits[k][1]};
  });
  const ecarte = (f: number, k: number) => blocs.slice(0, k).reduce((x, {place, claque}) => x + place * avance(f, claque - 11, CAMERA, 12), 0);
  const H = pied + blocs.reduce((x, {place}) => x + place, 0) + SIGNE;
  const v = (y: number) => H / 2 - y;

  const g = film.acte(de - 8, a + 8, (f) => {
    const vient = avance(f, de - 6, ARRIVEE, 18);
    const air = blocs.reduce((x, {claque: t}) => x + (f < t ? 0 : Math.exp((t - f) / 6) * Math.cos((f - t) * 0.5)), 0);
    feuille.plie((x, y) => {
      const coin = Math.max(0, Math.abs((2 * x) / L) + Math.abs((2 * y) / H) - 1.7);
      return [x, y, 0.02 + (5 + 4 * air + 14 * (1 - vient)) * coin * coin];
    });
    film.pose(feuille, {z: 10 * (1 - vient), rx: 0.3 * (1 - vient), rz: -0.12 * (1 - vient)});
    const {queue} = vu.a(f);
    acteurs.forEach(({bloc, carte, vagues, claque, y}, k) => {
      bloc.position.y = -ecarte(f, k);
      const c = avance(f, claque - 9, CHUTE);
      film.pose(carte, {x: 0.05 + 4 * (1 - c), y: v(y) - 5 * (1 - c), z: 0.2 + 15 * (1 - c), rx: -0.5 * (1 - c), ry: -0.4 * (1 - c), rz: [0.012, -0.014, 0.01][k % 3] + 0.4 * (1 - c), o: f >= claque - 9 ? 1 : 0});
      vagues.forEach(({trait, d0, d1}) => trait(0, Math.min(1, Math.max(0, (queue - d0) / (d1 - d0)))));
    });
    titres.joue(f, H / 2 + 0.15, 0.5);
  });
  g.position.copy(film.ici);
  // Tout se construit debout, comme les autres scènes, puis se couche au sol : z devient la hauteur.
  const table = new T.Group();
  table.rotation.x = -Math.PI / 2;
  table.position.y = 0.03;
  g.add(table);
  const feuille = creerFeuille(s, table, L, H, [], {color: couche('#ffffff')});

  // Le chemin du fil, d'un seul trait : une vague sous chaque ligne en partant du bas, une fois vers la droite, une fois vers la gauche, et entre deux il remonte par la marge.
  const jalons: P[] = [[-8, v(pied) - 3, 0.4], [-5.6, v(pied) - 1.2, 0.2]];
  let n = 0;
  const ondes = blocs.toReversed().map(({lignes}) => lignes.toReversed().map(({texte, y}) => {
    const nu = texte.replace(/^«\u00a0|\u00a0»$/g, '');
    const [x0, l] = [GAUCHE + largeur(police.corps, texte.slice(0, texte.indexOf(nu)), GROS, -0.02), largeur(police.corps, nu, GROS, -0.02)];
    const demies = 2 * Math.round(l / 0.62);
    const pts = Array.from({length: demies + 1}, (_, j): P => [x0 + (l * j) / demies, v(y) - 0.4 + (j % 2 ? 0.1 : -0.1), 0.1]);
    if (n % 2) pts.reverse();
    if (n) jalons.push([n % 2 ? 4.3 : -4.3, jalons.at(-1)![1] + 0.55, 0.12], [n % 2 ? 4.3 : -4.3, pts[0][1] - 0.55, 0.12]);
    n++;
    const debut = jalons.push(...pts) - pts.length;
    return {debut, fin: jalons.length - 1};
  })).reverse();
  // Puis il passe au-dessus de la feuille, redescend par la droite, et signe en bas.
  jalons.push([-4.7, H / 2 - 0.5, 0.3], [-3.4, H / 2 + 0.22, 0.3], [3.6, H / 2 + 0.22, 0.3], [5.1, H / 2 - 1, 0.3], [5.1, 3.6 - H / 2, 0.3], [3, 2.3 - H / 2, 0.2]);
  const signe = jalons.push(...PARAPHE.map(([x, y], m): P => [x, y + 0.75 - H / 2, 0.1 + 0.004 * m])) - PARAPHE.length;
  const chemin = lisse(jalons, GRAIN);
  const jusque = (m: number) => longueur(chemin.slice(0, GRAIN * m + 1));

  const [bleu, blanc, passe] = [s.mat(couche(s.ambiance.fond)), new T.MeshBasicMaterial({color: s.ambiance.lettre}), s.mat(couche(s.ambiance.tranche), {roughness: 0.35})];
  const acteurs = blocs.map(({lignes, rangs, h, y, claque}, k) => {
    const bloc = new T.Group();
    feuille.add(bloc);
    lignes.forEach((ligne) => (creerTexte(bloc, police.corps, [ligne.texte], GROS, s.matieres.encre, GAUCHE, v(ligne.y)).position.z = 0.05));
    const carte = creerPlaque(s, bloc, CARTE, h, {rayon: 0.28, epaisseur: 0.1, matiere: bleu});
    creerTexte(carte, police.titre, [`${blocs.length - k}`], 1.2, blanc, 0.42 - CARTE / 2, -0.42);
    creerTexte(carte, police.corps, rangs, PETIT, blanc, 1.45 - CARTE / 2, h / 2 - 0.45 - 0.73 * PETIT + 0.12, SERRE / PETIT);
    film.son('carte', claque, 0.55, k);
    film.secoue(claque, 0.4);
    // Le fil parti, sa vague reste, en bleu.
    const vagues = ondes[k].map(({debut, fin}) => ({trait: creerTrait(s, bloc, chemin.slice(GRAIN * debut, GRAIN * fin + 1), 0.07, passe), d0: jusque(debut), d1: jusque(fin)}));
    return {bloc, carte, vagues, claque, y};
  });
  const titres = creerTitres(film, table, [{texte: p.titre, d: reste, sort: a + 30}]);

  const trace = blocs.at(-1)!.souligne - 9;
  const vu = piste({queue: 0, tete: 0.1});
  vu.va(trace - 1);
  let quitte = 0;
  blocs.toReversed().forEach(({souligne: t}, k) => {
    const siennes = ondes[blocs.length - 1 - k];
    const debut = jusque(siennes[0].debut);
    vu.va(t - 9);
    vu.va(t - 1, {queue: quitte, tete: debut});
    vu.va(t + 10, {queue: debut, tete: (quitte = jusque(siennes.at(-1)!.fin))});
    film.son('trait', t + 6, 0.35);
  });
  vu.va(tu - 6);
  vu.va(tu + 12, {queue: quitte, tete: jusque(signe)});
  vu.va(tu + 40, {queue: jusque(signe), tete: longueur(chemin)});
  film.son('trait', tu + 26, 0.35);
  fil.libre(trace, a + 6, (f) => {
    const {queue, tete} = vu.a(f);
    return troncon(chemin, queue, tete, 420).map(([x, y, z]): P => [ox + x, 0.05 + z, oz - y]);
  });
  const k = fil.par([ox - 12, 8, oz - 14], [ox - 10, 9, oz - 26]);
  fil.va(trace, k, k + 0.4, 0.085);
  fil.va(a + 5, k, k + 0.6, 0.085);
  fil.va(a + 10, k + 0.3, k + 1, 0.31);

  // Elle garde au milieu ce qui est déjà corrigé, et s'écarte à mesure que la copie s'allonge.
  const vers = (haut: number, bas: number) => ({x: ox, y: 0, z: oz - v((haut + bas) / 2)});
  const [un, deux, trois] = blocs.toReversed();
  const long = (f: number) => pied + 0.72 + un.h + ecarte(f, blocs.length - 1);
  camera.va(un.souligne - 2, {...vers(0, long(de)), zoom: 1.06, champ: 30, azimut: -7, elevation: 54, roulis: 4, ouverture: 0.45});
  camera.va(deux.souligne, {...vers(0, long(deux.claque)), zoom: 1.03, azimut: 4, elevation: 58, roulis: -2});
  camera.va(trois.souligne, {...vers(0, long(trois.claque)), zoom: 1, azimut: -4, elevation: 62, roulis: 2});
  camera.va(tu, {azimut: 0, roulis: 0});
  camera.va(tu + 18, {...vers(-titres.haut(0) - 0.5, H), zoom: 0.78, elevation: 60, azimut: 3, roulis: -2});
  camera.va(a - 8, {azimut: -1, roulis: 0});
  camera.va(a + 4, {y: 5, z: oz - 24, elevation: 14, champ: 52, zoom: 1, roulis: 3});
  film.son('recule', tu, 0.4);
  film.son('plonge', a + 3, 0.45);
  return 1;
};
