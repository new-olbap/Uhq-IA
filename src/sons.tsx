import {Audio} from '@remotion/media';
import {Sequence, staticFile, useVideoConfig} from 'remotion';

/** Secondes entre le début du fichier et son pic, le moment qui doit tomber sur l'image. */
const PICS = {
  plonge: 0.42, aspire: 0.62, recule: 0.22, tourne: 0.38, jaillit: 0.12, houle: 0.6, maree: 0.55, titre: 0.05, trait: 0.35, tranche: 0.16,
  clic: 0, pose: 0, note: 0, frappe: 0, carte: 0, corde: 0, valide: 0, signature: 0,
};

// Ceux-là existent en plusieurs versions, pour ne pas répéter le même son : le numéro est obligatoire.
type Varie = 'carte' | 'frappe' | 'jaillit';
type Props = {a: number; volume: number} & ({nom: Varie; variante: number} | {nom: Exclude<keyof typeof PICS, Varie>; variante?: undefined});

/** Joue un bruitage dont le pic tombe à l'image `a` (à 30 i/s, depuis le début de la vidéo). */
export const Son = ({nom, variante, a, volume}: Props) => {
  const {fps} = useVideoConfig();
  return (
    <Sequence from={Math.round((a / 30 - PICS[nom]) * fps)} layout="none" name={nom}>
      <Audio src={staticFile(`sons/${nom}${variante === undefined ? '' : `-${variante}`}.wav`)} volume={volume} />
    </Sequence>
  );
};
