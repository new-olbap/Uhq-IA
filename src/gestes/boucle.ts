import * as T from 'three';
import {creerPlaque, teinte} from '../acteurs';
import {arc, type P} from '../fil';
import {plaque} from '../formes';
import {ARRIVEE, avance, CAMERA, CHUTE, mix, ressort} from '../mouvement';
import type {Geste} from '.';

/** Le fil encercle les mots forts. Derrière, une allée de champs de saisie se lève : la même ligne s'écrit dans chacun. Puis les mots la traversent et tombent dans le champ du plan suivant. */
export const boucle: Geste = (film, {de, a, mots, lignes}) => {
  const {x: ox, z: oz} = film.ici;
  const forts = mots.filter((m) => m.fort);
  const [m0, m1] = [forts[0], forts.at(-1)!];
  const milieu = m0.y + 0.35 * m0.taille;
  const [cx, rx, ry] = [(m0.x + m1.x + m1.l) / 2, (m1.x + m1.l - m0.x) / 2 + 0.95, 0.62 * m0.taille + 0.34];
  const [tire, pose] = [a - 24, a + 9];
  const serre = film.quand(m1.mot, de);
  const jaillit = (f: number) => ressort(f, serre + 11, 24, 0.3); // la boucle se ferme : les mots sautent en avant, les autres reculent

  // Devant le champ, chaque mot prend à son tour la couleur de ce qui y est écrit.
  const [blanche, encre] = [new T.Color('#ffffff'), new T.Color(film.s.ambiance.encre)];
  const trous = lignes[1].haut - lignes[1].y + 0.95;
  const ligne = [0.7 * (cx - m0.x) - 4, -0.4, 0]; // dans le champ du plan suivant, le début de la ligne où la phrase va s'écrire
  mots.forEach((m) => {
    if (m.fort) {
      const encrage = film.s.lettreAPart();
      const devant = pose - 15 + 6 * forts.indexOf(m);
      m.matiere = encrage;
      m.bouge = (f) => {
        encrage.color.lerpColors(blanche, encre, avance(f, devant, CAMERA, 8));
        const saut = {y: 0.36 * jaillit(f), z: 1.2 * jaillit(f), rx: -0.1 * jaillit(f)};
        if (f < tire) return saut;
        // En vol, les mots restent face à la caméra, au centre de l'image. Puis ils tombent sur leur ligne, à plat.
        const vue = film.vue(f);
        const part = avance(f, tire, CAMERA, 12);
        const entre = avance(f, pose - 8, CHUTE);
        const az = ((vue.azimut * Math.PI) / 180) * (1 - entre);
        const [bx, by, bz] = film.vue(a + 12).cible.map((c, j) => mix(vue.cible[j], c + ligne[j], entre));
        const e = 1 - 0.3 * part;
        const [u, z] = [(m.x - cx) * e, 5 * part * (1 - entre) - 1.5 * entre];
        const but = [bx - ox + u * Math.cos(az) + z * Math.sin(az), by - 0.35 * m.taille * e, bz - oz - u * Math.sin(az) + z * Math.cos(az)];
        return {x: (but[0] - m.x) * part, y: mix(saut.y, but[1] - m.y, part), z: mix(saut.z, but[2], part), rx: saut.rx * (1 - part), ry: az * part, e, o: f < pose + 1 ? 1 : 0};
      };
      return;
    }
    // Privée de son appui, la ligne du haut tombe sur celle du bas.
    if (m.y > milieu) m.bouge = (f) => {
      const t = f - tire - 3;
      const h = t < 0 ? 0 : Math.min(trous, 0.06 * t * t);
      return {y: -h, z: -1.2 * jaillit(f), rz: h >= trous ? 0.06 * (1 - ressort(f, tire + 3 + Math.sqrt(trous / 0.06), 9, 0.2)) : 0};
    };
  });

  const {s} = film;
  const [champ, vieille] = [teinte(s, 0.28), teinte(s, 0.6)];
  const leve = film.quand('prompts', de) + 4;
  const g = film.acte(de - 1, a + 24, (f) => {
    allee.forEach(({c, neuve, cote}, k) => {
      const rang = Math.floor(k / 2);
      const v = ressort(f, leve + 2 * k, 18, 0.5) * (1 - avance(f, a + rang, CHUTE)); // ils retombent quand on arrive : rien ne reste devant le champ suivant
      film.pose(c, {x: cote * 8, y: mix(-3, 2.6, v), z: -8 - 7 * rang, ry: -0.6 * cote, rx: 0.8 * (1 - v), o: f >= leve + 2 * k ? 1 : 0});
      neuve.scale.x = Math.max(1e-3, avance(f, tire - 4 + 2.5 * k, ARRIVEE));
    });
  });
  g.position.copy(film.ici);
  const allee = Array.from({length: 10}, (_, k) => {
    const c = creerPlaque(s, g, 6.4, 4.4, {rayon: 0.6, epaisseur: 0.45, matiere: champ});
    const barre = (l: number, y: number, matiere: T.Material) => {
      const b = new T.Mesh(plaque(l, 0.5, 0.25, 0.06).translate(l / 2, 0, 0), matiere);
      b.position.set(-2.6, y, 0.05);
      c.add(b);
      return b;
    };
    [4.6, 3.2].forEach((l, j) => barre(l - (k % 3) * 0.4, 1.1 - j, vieille));
    film.son('carte', leve + 2 * k, 0.16, k % 4);
    return {c, neuve: barre(5.2, -1, s.matieres.plaque), cote: k % 2 ? 1 : -1};
  });

  const haut = lignes[0].haut;
  film.camera.va(de - 1, {x: ox, y: haut / 2, z: oz, zoom: 0.96, azimut: 15, elevation: 7, roulis: -2.5, ouverture: 1});
  film.camera.va(a - 45, {azimut: 3, roulis: 0, zoom: 1, elevation: 5});
  film.camera.va(tire - 2, {azimut: -8, zoom: 1.03, elevation: 9});

  // Il arrive et repart par la droite, entre les lignes : rien ne passe devant les autres mots, ni devant ceux qui volent.
  const tour = arc([ox + cx, milieu, oz + 0.1], rx, ry, 52, 340, 12);
  const k = film.fil.par([ox + 30, 22, oz - 40], [ox + 10, milieu + 3.4, oz - 5], [ox + 6.4, milieu + 1.5, oz - 1], ...tour, [ox + cx + rx + 2.2, milieu - 0.1, oz - 0.6] as P, [ox + 10, haut + 1, oz - 6], [ox + 12, 9, oz - 16], [ox + 11, 8, oz - 26], [ox + 10, 7, oz - 38]);
  film.fil.va(de - 1, k + 0.6, k + 2.6, 0.2);
  film.fil.va(serre + 14, k + 1.4, k + 15.2, 0.2);
  film.fil.va(tire, k + 2.6, k + 16, 0.2);
  film.fil.va(a - 12, k + 15.6, k + 19, 0.31);
  film.son('trait', serre + 10, 0.4);
  film.son('aspire', a - 10, 0.5);
  film.son('pose', pose, 0.4);
  return () => {};
};
