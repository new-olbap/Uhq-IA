import {avance, bosse, CHUTE} from '../mouvement';
import type {Geste} from '.';

/** La mauvaise question se pose avant qu'on la dise. Le fil la raye quand la voix dit « pas », puis elle tombe en arrière. */
export const barre: Geste = (film, {de, a, mots, lignes}) => {
  film.ici.z -= 44;
  const {x: ox, z: oz} = film.ici;
  const raye = film.quand('pas', de);
  mots.forEach((m, k) => {
    m.vient = de + 5 + 5 * k;
    film.son('carte', m.vient, 0.4, k);
    m.bouge = (f) => {
      const tombe = avance(f, a - 24 + 3 * k, CHUTE, 13);
      const coup = bosse(f, raye + 3 * Math.floor(k / 2), 9);
      return {z: -0.7 * coup, rz: 0.05 * (k % 2 ? 1 : -1) * coup, rx: -1.45 * tombe};
    };
  });

  const haut = lignes[0].haut;
  film.camera.va(de + 14, {x: ox, y: haut / 2 + 0.2, z: oz, zoom: 0.98, azimut: 14, elevation: 5, roulis: 0, champ: 40, ouverture: 0.6});
  film.camera.va(raye - 3, {azimut: 7});
  film.camera.va(raye + 12, {azimut: -7, zoom: 1.03});
  film.camera.va(a - 12, {azimut: -11, elevation: 9});

  // Un aller sur la première ligne, un retour sur la seconde : deux traits droits, au milieu des lettres.
  const [y1, y2] = lignes.map(({y, taille}) => y + 0.27 * taille);
  const k = film.fil.par(
    [ox - 9, haut + 4, oz - 6], [ox - 7, y1 + 1, oz + 0.6], [ox - 4.6, y1, oz + 0.4], [ox, y1, oz + 0.4], [ox + 4.4, y1, oz + 0.4], [ox + 5.4, (y1 + y2) / 2, oz + 0.4], [ox + 4.4, y2, oz + 0.4], [ox, y2, oz + 0.4], [ox - 4.6, y2, oz + 0.4],
    [ox - 6.8, y2 - 0.6, oz + 1.6], [ox - 5, 0.34, oz + 3.4], [ox + 2, 0.34, oz + 3], [ox + 6.6, 1.4, oz - 2], [ox + 6, 6, oz - 12]
  );
  film.fil.va(raye - 6, k - 0.2, k + 1.6, 0.24);
  film.fil.va(raye + 1, k + 0.9, k + 4.2, 0.24);
  film.fil.va(raye + 8, k + 1.4, k + 8.2, 0.24);
  film.fil.va(a - 26, k + 1.6, k + 8.5, 0.24);
  film.fil.va(a - 6, k + 8, k + 11.8);
  film.son('trait', raye, 0.5);
  film.son('tranche', raye + 5, 0.5);
  film.secoue(raye, 0.7);
  film.son('pose', a - 10, 0.5);
  film.son('plonge', a + 2, 0.4);
  return () => {};
};
