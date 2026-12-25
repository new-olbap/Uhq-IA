/** Les couleurs et la lumière, toutes au même endroit. */
export const AMBIANCE = {
  fond: '#1a35d8', // horizon
  sol: '#0c1fa8',
  // Des blancs un peu chauds : au milieu de tout ce bleu, ce sont eux qui paraissent vraiment blancs.
  lettre: '#fffbe8',
  plaque: '#fffbe8',
  tranche: '#6d86ff', // les côtés des lettres, et ce qui attend son tour
  encre: '#0b1a66',
  fil: '#c6f500', // la couleur vive : un seul élément par écran, celui à regarder
  bord: 0.4, // assombrit les bords, de 0 à 1
  cle: 5.2, // force de la lampe principale
  dome: 3, // force du ciel
  rebond: 1, // lumière renvoyée par le sol
  reflet: 0.45,
  halo: 0.35,
};
