import {Composition, registerRoot} from 'remotion';
import video1 from '../contenu/video-1';
import {Video} from './Video';

const videos = [video1];

// `sous` : sous-images calculées par image, fondues ensemble par scripts/rendre.mjs pour faire les traînées.
registerRoot(() =>
  videos.map((contenu) => (
    <Composition
      key={contenu.numero}
      id={`video-${contenu.numero}`}
      component={Video}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={1}
      defaultProps={{contenu, sous: 1}}
      calculateMetadata={({props: {contenu: c, sous}}) => ({
        fps: 30 * sous,
        durationInFrames: Math.round(c.plans.at(-1)!.fin * 30 * sous),
      })}
    />
  ))
);
