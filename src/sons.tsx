import {Audio} from '@remotion/media';
import {Sequence, staticFile} from 'remotion';

/** Secondes entre le début du fichier et son pic, le moment qui doit tomber sur l'image. */
const PICS = {
  plonge: 0.42, aspire: 0.62, recule: 0.22, tourne: 0.38, jaillit: 0.12, houle: 0.6, maree: 0.55, titre: 0.05, trait: 0.35, tranche: 0.16, froisse: 0.18,
  clic: 0, pose: 0, note: 0, frappe: 0, carte: 0, corde: 0, valide: 0,
};

/** Un bruitage dont le pic tombe à l'image `a`. `carte`, `frappe` et `jaillit` existent en plusieurs variantes, pour ne pas répéter le même son. */
export type Bruit = {nom: keyof typeof PICS; a: number; volume: number; variante?: number};

export const Son = ({nom, variante, a, volume}: Bruit) => (
  <Sequence from={Math.round(a - PICS[nom] * 30)} layout="none" name={nom}>
    <Audio src={staticFile(`sons/${nom}${variante === undefined ? '' : `-${variante}`}.wav`)} volume={volume} />
  </Sequence>
);
