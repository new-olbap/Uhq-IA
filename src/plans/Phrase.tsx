import type {PlanPhrase} from '../types';
import {ASPIRE, avance, CAMERA, mix, RACCORD, SORTIE} from '../mouvement';
import {Bloc, ecran, Liquide, SANS_ACCROCHE, type Forme, type Vue} from '../scene';
import {Son} from '../sons';
import {BLANC, CENTRE, CORAIL, encre, largeur, PHRASE} from '../style';

const GAUCHE = 80;
const INTERLIGNE = 134;
const PLONGEE = {...CAMERA, duree: 24};
const FLOU_PERDU = 13;

const placer = ({texte}: PlanPhrase) => {
  const lignes = texte.split('\n');
  return lignes.flatMap((ligne, i) => {
    let x = GAUCHE;
    return ligne.split(' ').map((mot) => {
      const place = {mot, x, y: CENTRE.y + (i - (lignes.length - 1) / 2) * INTERLIGNE};
      x += largeur(`${mot} `, PHRASE);
      return place;
    });
  });
};

const motFort = (plan: PlanPhrase) => {
  const {mot, x, y} = placer(plan).find((m) => m.mot === plan.motFort)!;
  const {l, haut, bas} = encre(mot, PHRASE);
  return {x: x + l / 2, y: y + (haut + bas) / 2, l, h: bas - haut};
};

/** Image où la caméra quitte la phrase pour plonger sur le mot fort. */
const plongee = (plan: PlanPhrase) => plan.fin * 30 - RACCORD.duree - 36;

const vue = (plan: PlanPhrase, f: number): Vue => {
  const fort = motFort(plan);
  const p = avance(f, plongee(plan), PLONGEE);
  const lent = 1 + 0.0013 * (f - plan.debut * 30);
  return {
    x: mix(GAUCHE + (CENTRE.x - GAUCHE) / lent, fort.x, p), // la marge gauche ne bouge pas pendant la lecture
    y: mix(CENTRE.y, fort.y, p),
    zoom: lent * (760 / fort.l) ** p,
  };
};

/** `vers` : la première forme du plan suivant, celle que devient le mot fort. */
export const Phrase = ({plan, f, vers}: {plan: PlanPhrase; f: number; vers?: Forme}) => {
  const v = vue(plan, f);
  const plonge = plongee(plan);
  const raccord = plan.fin * 30 - RACCORD.duree;
  // La mise au point cherche le mot, s'en approche, puis le perd.
  const cherche = avance(f, plonge + 6, {...CAMERA, duree: 14});
  const perd = avance(f, plonge + 21, {...CAMERA, duree: 15});

  // Raccord : les lettres fondent, se rejoignent en goutte, et la goutte s'affine en curseur.
  const cible = vers ?? {...ecran(v, motFort(plan).x, motFort(plan).y), l: 0, h: 0};
  const gonfle = avance(f, raccord + 6, {...CAMERA, duree: 11});
  const affine = avance(f, raccord + 14, {...CAMERA, duree: 10});
  const goutte = {l: mix(190 * gonfle, cible.l, affine), h: mix(165 * gonfle, cible.h, affine)};

  let rang = 0;
  const lettres = placer(plan).map(({mot, x, y}, i) => {
    const fort = mot === plan.motFort;
    const part = fort ? 0 : avance(f, plonge + 2 + i * 1.5, SORTIE);
    return [...mot].map((lettre, j) => {
      // Une onde traverse la phrase dès la première image. Dans un mot flou, elle reste.
      const passage = Math.exp(-(((f - plan.debut * 30 - 4 - 1.3 * rang++) / 3.4) ** 2));
      const onde = fort && plan.flou ? Math.sin(f / 6.5 - j * 0.95) : 0;
      const l = largeur(lettre, PHRASE);
      const p = ecran(v, x + largeur(mot.slice(0, j), PHRASE) + l / 2, y - 40 * part - 13 * passage + onde * mix(6, 11, perd));
      const aspire = fort ? avance(f, raccord + 1 + Math.abs(p.x - cible.x) / 130, ASPIRE) : 0;
      return (
        <Lettre
          key={`${i}-${j}`}
          x={mix(p.x, cible.x, aspire)}
          y={mix(p.y, cible.y, aspire)}
          taille={v.zoom * mix(1, 0.3, aspire)}
          flou={fort ? (plan.flou ? mix(mix(8 + 1.5 * onde, 5.2, cherche), FLOU_PERDU, perd) : FLOU_PERDU * perd) : 12 * part}
          couleur={fort ? CORAIL : BLANC}
          opacite={aspire === 1 ? 0 : 1 - part}
        >
          {lettre}
        </Lettre>
      );
    });
  });
  const iFort = placer(plan).findIndex((m) => m.mot === plan.motFort);

  return (
    <>
      {f < plan.fin * 30 && (
        <>
          {lettres.filter((_, i) => i !== iFort)}
          <Liquide prise={avance(f, raccord, {...CAMERA, duree: 9})}>
            {lettres[iFort]}
            {gonfle > 0 && <Bloc {...cible} {...goutte} flou={Math.min(22, goutte.l / 3.4) * (1 - affine)} couleur={CORAIL} />}
          </Liquide>
        </>
      )}
      <Son nom="plonge" a={plonge + PLONGEE.duree / 2} volume={0.28} />
      <Son nom="aspire" a={raccord + 18} volume={0.34} />
    </>
  );
};

const Lettre = ({x, y, taille, flou, couleur, opacite, children}: {x: number; y: number; taille: number; flou: number; couleur: string; opacite: number; children: string}) => (
  <div
    style={{
      position: 'absolute',
      left: 0,
      top: 0,
      transformOrigin: '0 0',
      transform: `translate(${x}px, ${y}px) ${SANS_ACCROCHE} scale(${taille}) translate(-50%, 0)`,
      font: PHRASE.replace('px', 'px/0'),
      textRendering: 'geometricPrecision',
      color: couleur,
      opacity: opacite,
      filter: flou > 0.05 ? `blur(${flou}px)` : undefined,
    }}
  >
    {children}
  </div>
);
