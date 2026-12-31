import {Composition, registerRoot} from 'remotion';
import video1 from '../contenu/video-1';
import video2 from '../contenu/video-2';
import video3 from '../contenu/video-3';
import video4 from '../contenu/video-4';
import video5 from '../contenu/video-5';
import video6 from '../contenu/video-6';
import video7 from '../contenu/video-7';
import video8 from '../contenu/video-8';
import video9 from '../contenu/video-9';
import video10 from '../contenu/video-10';
import {type Reglages, Video} from './Video';

const videos = [video1, video2, video3, video4, video5, video6, video7, video8, video9, video10];
const reglages: Reglages = {echelle: 1, prises: 16};

registerRoot(() =>
  videos.map((contenu) => (
    <Composition
      key={contenu.numero}
      id={`video-${contenu.numero}`}
      component={Video}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={contenu.plans.at(-1)!.fin * 30}
      defaultProps={{contenu, ...reglages}}
    />
  ))
);
