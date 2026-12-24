import type {Ambiance} from './studio';

const laque = {bord: 0.4, cle: 5.2, dome: 3, rebond: 1, reflet: 0.45, halo: 0.35, lueur: 0, ciel: '#ffffff'};
const neon = {bord: 0.3, cle: 2.6, dome: 1.1, rebond: 0.4, reflet: 0.95, halo: 0.25, lueur: 5, ciel: '#8fb0ff'};

/** Les couleurs, toutes au même endroit : changer d'ambiance change toute la vidéo. */
export const AMBIANCES = {
  citron: {...laque, fond: '#1a35d8', sol: '#0c1fa8', lettre: '#ffffff', tranche: '#6d86ff', fil: '#c6f500', plaque: '#ffffff', encre: '#0b1a66'},
  menthe: {...laque, fond: '#0a5c4a', sol: '#053c30', lettre: '#ffffff', tranche: '#4fae93', fil: '#ff7ab8', plaque: '#f3fff9', encre: '#06382d'},
  nuit: {...neon, fond: '#071033', sol: '#040a24', lettre: '#ffffff', tranche: '#5b74d6', fil: '#19d3ff', filBout: '#a8ff3e', plaque: '#16225e', encre: '#ffffff'},
} satisfies Record<string, Ambiance>;
