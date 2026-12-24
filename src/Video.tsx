import {useEffect, useState} from 'react';
import {AbsoluteFill, useDelayRender} from 'remotion';
import {useImage} from './mouvement';
import {Phrase} from './plans/Phrase';
import {entree, Prompt} from './plans/Prompt';
import {NOIR, polices} from './style';
import type {Contenu, Plan} from './types';

export const Video = ({contenu}: {contenu: Contenu; sous: number}) => {
  const [pret, setPret] = useState(false);
  const {delayRender, continueRender} = useDelayRender();
  const [attente] = useState(() => delayRender('polices'));
  useEffect(() => {
    polices.then(() => {
      setPret(true);
      continueRender(attente);
    });
  }, [attente, continueRender]);

  return <AbsoluteFill style={{background: NOIR}}>{pret && <Plans plans={contenu.plans} />}</AbsoluteFill>;
};

const Plans = ({plans}: {plans: Plan[]}) => {
  const f = useImage();
  return plans.map((plan, i) => {
    const suivant = plans[i + 1];
    const vers = suivant?.type === 'prompt' ? entree(suivant, f - suivant.debut * 30) : undefined;
    return (
      // Le plan qui s'en va reste au-dessus de celui qui arrive : son dernier objet s'y pose.
      <AbsoluteFill key={plan.debut} style={{zIndex: plans.length - i}}>
        {plan.type === 'phrase' && <Phrase plan={plan} f={f} vers={vers} />}
        {plan.type === 'prompt' && <Prompt plan={plan} f={f} />}
      </AbsoluteFill>
    );
  });
};
