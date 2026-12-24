import {Audio} from '@remotion/media';
import {Sequence, staticFile, useVideoConfig} from 'remotion';

/** Secondes entre le début du fichier et son pic, le moment qui doit tomber sur l'image. */
const PICS = {plonge: 0.42, aspire: 0.62, recule: 0.22, tourne: 0.38, jaillit: 0.12, clic: 0, pose: 0, note: 0, frappe: 0};

/** Joue un bruitage dont le pic tombe à l'image `a` (à 30 i/s, depuis le début de la vidéo). */
export const Son = ({nom, variante, a, volume}: {nom: keyof typeof PICS; variante?: number; a: number; volume: number}) => {
  const {fps} = useVideoConfig();
  return (
    <Sequence from={Math.round((a / 30 - PICS[nom]) * fps)} layout="none" name={nom}>
      <Audio src={staticFile(`sons/${nom}${variante === undefined ? '' : `-${variante}`}.wav`)} volume={volume} />
    </Sequence>
  );
};
