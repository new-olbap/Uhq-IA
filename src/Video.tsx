import {loadFont} from '@remotion/fonts';
import {Audio} from '@remotion/media';
import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {AbsoluteFill, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame} from 'remotion';
import type {AMBIANCES} from './ambiances';
import {monter} from './film';
import {Son} from './sons';
import type {Contenu} from './types';

loadFont({family: 'Inter', url: staticFile('polices/Inter-Medium.otf')}).catch(cancelRender);

/** `echelle` et `prises` baissent la qualité pour un aperçu rapide. */
export type Reglages = {ambiance: keyof typeof AMBIANCES; echelle: number; prises: number};

export const Video = ({contenu, ambiance, echelle, prises}: Reglages & {contenu: Contenu}) => {
  const f = useCurrentFrame();
  const toile = useRef<HTMLCanvasElement>(null);
  const [film, setFilm] = useState<Awaited<ReturnType<typeof monter>>>();
  const [attente] = useState(() => delayRender('Montage du décor'));
  useEffect(() => {
    monter(toile.current!, contenu, ambiance, echelle, staticFile).then(setFilm).catch(cancelRender);
  }, []);
  useLayoutEffect(() => film?.dessine(f, prises), [film, f]);
  // Après le premier dessin, pour ne jamais capturer un écran vide.
  useLayoutEffect(() => {
    if (film) continueRender(attente);
  }, [film]);

  const plan = contenu.plans.find((p) => f < p.fin * 30);
  return (
    <AbsoluteFill>
      <canvas ref={toile} style={{width: '100%', height: '100%'}} />
      {plan?.mention && <div style={{position: 'absolute', left: 84, top: 1440, font: '30px Inter', color: '#fff', opacity: 0.8}}>{plan.mention}</div>}
      <Audio src={staticFile(`voix/video-${contenu.numero}.wav`)} />
      {film?.bruits.map((b, i) => <Son key={i} {...b} />)}
    </AbsoluteFill>
  );
};
