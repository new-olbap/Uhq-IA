import * as T from 'three';
import {creerPlaque, creerTexte} from '../acteurs';
import type {Film} from '../film';
import {couper, largeur} from '../formes';
import {avance, bosse, CAMERA, CHUTE, mix, ressort, SORTIE} from '../mouvement';
import {creerBouton} from '../plans/bouton';
import {creerTitres} from '../plans/titres';
import type {PlanTaches} from '../types';
import {BARRE} from './different';

const LARGE = 9;
const SOL = 0.7;
const [H, PAS] = [1.24, 1.4]; // une tâche dans la liste, et l'écart avec la suivante
const [L2, H2] = [7.4, 3]; // une tâche sur la route
const ROUTE = [8.2, 16.4, 24.6, 37.5]; // où elles attendent ; la dernière est plus loin
const TAS = [[0.25, 0.02], [-0.3, -0.03], [0.2, 0.025], [-0.15, -0.02]]; // retombées de travers

/** Le chatbot répond et laisse quatre tâches : elles tombent sur « toi ». L'agent, lui, est le fil : il les emporte, les fait l'une après l'autre, les range cochées, et s'arrête devant la dernière. */
export const taches = (film: Film, i: number) => {
  const {s, police, camera, fil} = film;
  const plans = film.contenu.plans.slice(i, i + 4) as PlanTaches[];
  const [de, d3, d4, a] = [plans[0].debut * 30, plans[2].debut * 30, plans[3].debut * 30, plans[3].fin * 30];
  const {x: ox, z: oz} = film.ici;
  const g = film.acte(de - 8, a + 12, (f) => joue(f));
  g.position.copy(film.ici);

  const repond = film.quand('répond', de);
  const apres = film.quand('après', repond);
  const cest = film.quand("c'est", apres);
  const tombe = ['toi', 'qui', 'fais', 'tout'].map((m) => film.quand(m, cest));
  const agent = film.quand("L'agent", d3);
  const lui = film.quand('lui', agent);
  const fait = ['lit', 'trie', 'prépare'].map((m) => film.quand(m, agent));
  const il = film.quand('il', d4);
  const stop = film.quand("s'arrête", il);
  const envoyer = film.quand("d'envoyer", stop);
  const toi = film.quand("C'est", envoyer);
  const valide = film.quand('valides', toi);
  const debuts = [de + 3, cest, film.quand('avance', lui), il]; // « L'agent » se pose quand le tas a quitté l'image
  const titres = creerTitres(film, g, plans.map((p, k) => ({texte: p.titre, d: debuts[k] - 3, sort: k < 3 ? debuts[k + 1] - 5 : a - 3})));

  const [blanc, citron] = [new T.Color(s.ambiance.plaque), new T.Color(s.ambiance.fil)];
  const papier = () => s.mat(s.ambiance.plaque, {roughness: 0.45, envMapIntensity: 0.6});

  const reponse = couper(police.corps, plans[0].reponse!, 0.6, 7.8);
  const hb = 0.8 + reponse.length * 0.6 * 1.45;
  const matiere = papier();
  const bulle = creerPlaque(s, g, LARGE, hb, {rayon: BARRE.h / 2, epaisseur: 0.45, matiere});
  const texte = creerTexte(bulle, police.corps, reponse, 0.6, s.matieres.encre, -3.9, hb / 2 - 0.95, 1.45);
  const yBulle = SOL + 4 * PAS + 0.1 + hb / 2;

  const noms = plans[0].taches!;
  const long = Math.max(...noms.map((n) => largeur(police.titre, n, 1, -0.02)));
  const blocs = noms.map((nom, k) => {
    const c = creerPlaque(s, g, LARGE, H, {rayon: 0.45, epaisseur: 0.8, matiere: papier()});
    // Au dos, la tâche faite.
    const dos = new T.Group();
    dos.rotation.x = Math.PI;
    dos.position.z = -0.9;
    c.add(dos);
    const textes = [creerTexte(c, police.titre, [nom], 1, s.matieres.encre, 0, 0), creerTexte(dos, police.titre, [nom], 1, s.matieres.sombre, 0, 0)];
    const coche = creerTexte(dos, police.corps, ['✓'], 1.2, s.matieres.sombre, 0, 0);
    film.son('carte', repond + 5 + 4 * k, 0.35, k);
    film.son('pose', tombe[k], 0.5 + 0.1 * k);
    film.secoue(tombe[k], 0.5 + 0.2 * k);
    return {c, textes, coche, vers: k < 3 ? fait[k] : valide + 11};
  });
  fait.forEach((t, k) => {
    film.son('note', t + 1, 0.4 + 0.05 * k);
    film.son('carte', t + 14, 0.4, k);
  });
  // Une case vide par tâche, entre la route et le titre : elles attendent d'être cochées.
  const caseVide = (k: number) => SOL + H2 + 0.45 + (2 - k) * PAS + H / 2;
  const vides = fait.map(() => creerPlaque(s, g, 8.2, H, {rayon: 0.45, epaisseur: 0.2, matiere: s.mat('#' + new T.Color(s.ambiance.fond).lerp(new T.Color(s.ambiance.tranche), 0.35).getHexString(), {roughness: 0.5})}));

  vides[0].fond.receiveShadow = false; // l'ombre du titre la salirait

  fil.vif(agent - 20, 1);
  const X = ROUTE[3];
  const bouton = creerBouton(film, g, plans[3].bouton!, {x: X, y: 1.75, z: 1.6}, [toi - 3, valide, a - 20]);

  const joue = (f: number) => {
    // La barre du « ≠ » se couche, s'élargit et devient la bulle.
    const m = avance(f, de - 8, CAMERA, 16);
    const leve = avance(f, apres, SORTIE, 11);
    bulle.taille(mix(BARRE.l, LARGE, m), mix(BARRE.h, hb, m));
    matiere.color.lerpColors(citron, blanc, avance(f, de - 2, CAMERA, 10));
    film.pose(bulle, {y: mix(BARRE.y, yBulle, m) + 14 * leve, z: 0.62 * (1 - m), rz: BARRE.angle * (1 - m), rx: -0.8 * leve, o: leve < 1 ? 1 : 0});
    texte.ecrit(Math.min(1, Math.max(0, (f - de - 8) / 18)));

    const monte = 2.8 * ressort(f, toi - 5, 20, 0.5);
    const envoi = avance(f, a - 24, SORTIE, 30);
    const x = film.vue(f).cible[0] - ox;
    // Une tâche faite saute sur le titre, sous les précédentes, et reste en arrière quand l'agent repart.
    const range = [...fait.map((t) => avance(f, t + 1, CAMERA, 15)), 0];
    const quitte = avance(f, il - 19, SORTIE, 13);
    blocs.forEach(({c, textes, coche, vers}, k) => {
      const nait = ressort(f, repond + 3 + 4 * k, 15, 0.6);
      const chute = avance(f, tombe[k] - 9, CHUTE);
      const route = avance(f, agent - 3 + 3 * (3 - k), CAMERA, 25);
      const v = avance(f, vers - 9, CAMERA, 16);
      const tas = titres.haut(1) + 0.2 + k * PAS + H / 2;
      const y = f < tombe[k] - 9 ? mix(yBulle, SOL + (3 - k) * PAS + H / 2, nait) + 14 * avance(f, apres - 1 + k, SORTIE, 9) : tas + 13 * (1 - chute);
      const u = range[k];
      const [l, h] = [mix(mix(LARGE, L2, route), 8.2, u), mix(mix(H, H2, route), H, u)];
      c.taille(l, h);
      textes.forEach((x, dos) => {
        const t = mix(0.74, (L2 - (dos ? 2.4 : 1)) / long, route * (1 - u));
        x.scale.setScalar(t);
        x.position.set(0.5 - l / 2, -0.35 * t, 0.012);
      });
      coche.scale.setScalar(1 - 0.4 * u);
      coche.position.set(l / 2 - 1.55 * (1 - 0.4 * u), -0.4 * (1 - 0.4 * u), 0.012);
      // L'agent lui donne sa couleur le temps de la retourner : faite, elle redevient calme.
      (c.fond.material as T.MeshStandardMaterial).color.lerpColors(blanc, citron, v > 0.5 ? 1 - avance(f, vers + 4, CAMERA, 14) : 0);
      film.pose(c, {
        x: mix(mix(f < tombe[k] - 9 ? 0 : TAS[k][0], ROUTE[k], route), x - 15 * quitte, u),
        y: mix(mix(y, SOL + H2 / 2 + (k === 3 ? monte : 0), route), caseVide(k), u) + 3.4 * Math.sin(Math.PI * route) + 5 * (k === 3 ? envoi : 0),
        z: -0.6 * (1 - Math.min(1, nait)) + 3 * Math.sin(Math.PI * u) - 0.5 * u - (k === 3 ? 75 * envoi : 0),
        rx: -Math.PI * v,
        rz: f < tombe[k] - 9 ? 0 : mix(TAS[k][1], -2 * Math.PI, route) + (k === 3 ? 0.04 * bosse(f, envoyer - 1, 10) : 0),
        e: k === 3 ? 1 - 0.95 * envoi : 1,
        o: f >= repond + 3 + 4 * k && (k === 3 || quitte < 1) ? 1 : 0,
      });
    });

    vides.forEach((c, k) => {
      const nait = ressort(f, lui + 4 + 4 * k, 16, 0.5);
      film.pose(c, {x: x - 15 * quitte, y: caseVide(k), z: -1.1, rx: 1.4 * (1 - nait), o: f >= lui + 4 + 4 * k && quitte < 1 ? 1 : 0});
    });

    titres.joue(f, [yBulle + hb / 2 + 0.1, 0, caseVide(0) + H / 2 + 0.2, SOL + H2 + 0.1 + monte], -0.22, x);
    bouton(f);
  };

  // La caméra : la liste, le tas, puis elle suit l'agent sans s'arrêter jusqu'à la dernière tâche.
  const [t1, t2, t3, t4] = [yBulle + hb / 2 + titres.haut(0), titres.haut(1) + 4 * PAS, caseVide(0) + H / 2 + titres.haut(2), SOL + H2 + titres.haut(3)];
  camera.va(de + 12, {x: ox, y: t1 / 2 + 0.2, z: oz, zoom: 0.97, azimut: 9, elevation: 4, roulis: 0, ouverture: 0.5});
  camera.va(apres, {azimut: 3});
  camera.va(cest + 6, {x: ox - 0.3, y: t2 / 2 + 0.4, azimut: -9, zoom: 1.02, elevation: 2});
  camera.va(agent - 2, {azimut: -2, zoom: 1.05});
  camera.va(agent + 24, {y: t3 / 2 + 0.3, azimut: -12, elevation: 4, zoom: 0.97, x: ox + 3.2});
  fait.forEach((t, k) => camera.va(t, {x: ox + ROUTE[k], azimut: k === 1 ? 8 : -8}));
  camera.va(stop, {x: ox + X, y: t4 / 2 + 0.8, zoom: 1.02, azimut: 5});
  camera.va(toi, {azimut: 8, zoom: 1.12}); // il s'arrête : la caméra se rapproche, on retient son souffle
  camera.va(Math.min(toi + 14, valide - 3), {y: t4 / 2 + 1.9, zoom: 1, elevation: 6}); // « C'est toi qui valides » peut être dit très vite
  camera.va(valide, {azimut: -2, zoom: 1.07});
  camera.va(valide + 14, {azimut: -8, zoom: 1.02});
  camera.va(a - 10, {azimut: -4});
  camera.va(a + 3, {y: 5, z: oz - 20, azimut: 0, elevation: 4, roulis: 4, champ: 58});
  film.ici.x += X;

  // Le fil est l'agent : il fauche le tas, court devant la caméra et s'arrête net devant la dernière tâche.
  const R = ROUTE.map((r) => ox + r);
  const k = fil.par(
    [ox - 14, 9, oz + 4], [ox - 5, 6.2, oz + 2.6], [ox + 3, 4.4, oz + 2], [ox + 6, 1, oz + 2], [R[0], 0.34, oz + 2.4], [R[1], 0.34, oz + 1.6], [R[2], 0.34, oz + 2.4], [R[3] - 5.2, 0.34, oz + 2], [R[3] - 1.9, 1.15, oz + 2.2],
    [R[3] - 0.5, 0.34, oz + 4.4], [R[3] + 4, 0.34, oz + 4], [R[3] + 6.5, 3, oz - 4], [R[3] + 3, 6.6, oz - 16], [R[3] - 5, 7.4, oz - 28]
  );
  fil.va(agent - 8, k, k + 0.02);
  fil.va(agent + 3, k + 0.3, k + 3);
  fil.va(lui - 3, k + 2.6, k + 3.9);
  fait.forEach((t, j) => fil.va(t, k + 2.9 + 0.95 * j, k + 4.35 + j));
  fil.va(stop, k + 5.4, k + 8);
  fil.va(toi - 8, k + 5.5, k + 8.02);
  fil.va(toi + 5, k + 5.6, k + 7.1); // il laisse la place au bouton
  fil.va(valide + 10, k + 5.8, k + 7.12);
  fil.va(a - 14, k + 7.4, k + 10.4);
  fil.va(a + 2, k + 10, k + 13);
  film.son('jaillit', agent, 0.4, 1);
  film.son('aspire', agent + 14, 0.45);
  film.son('recule', stop, 0.4);
  film.son('plonge', a + 1, 0.5);
  return plans.length;
};
