// Le film : le plateau commun à toutes les scènes, et l'ordre dans lequel elles jouent.
import * as T from 'three';
import {creerFil, type Plaque, type Pose, pose} from './acteurs';
import {AMBIANCES} from './ambiances';
import {chargePolice, type Police} from './formes';
import {piste} from './mouvement';
import {creerStudio, type Studio, type Vue} from './studio';
import type {Contenu, Mot} from './types';
import type {Bruit} from './sons';
import {PLANS} from './plans';

const rad = T.MathUtils.degToRad;

const creerFilm = (s: Studio, contenu: Contenu, voix: Mot[], police: {titre: Police; corps: Police}, logo: T.Texture) => {
  // zoom 1 : une unité de la scène fait 100 px à l'endroit que la caméra regarde. `vie` : léger mouvement permanent.
  const camera = piste({x: 0, y: 0, z: 0, zoom: 1, azimut: 0, elevation: 4, roulis: 0, champ: 40, ouverture: 1, net: 0, vie: 1});
  const scenes: {de: number; a: number; g: T.Group; joue: (f: number) => void}[] = [];
  const secousses: [number, number][] = [];
  const bruits: Bruit[] = [];
  const fil = creerFil(s);
  return {
    s,
    contenu,
    police,
    logo,
    camera,
    fil,
    scenes,
    bruits,
    /** Le décor en cours : chaque scène se place autour de ce point. */
    ici: new T.Vector3(),
    /** La plaque que la scène d'avant laisse à la suivante, voir src/plans/relais.ts. */
    relais: undefined as {c: Plaque; y: number; l: number; h: number} | undefined,
    /** Un groupe d'acteurs présent des images `de` à `a`, animé par `joue`. */
    acte: (de: number, a: number, joue: (f: number) => void) => {
      const g = new T.Group();
      s.monde.add(g);
      scenes.push({de, a, g, joue});
      return g;
    },
    pose: (g: T.Object3D, p: Pose) => pose(s, g, p),
    son: (nom: Bruit['nom'], a: number, volume: number, variante?: number) => void bruits.push({nom, a, volume, variante}),
    /** L'heure du film à l'image `f` : une scène peut l'arrêter. */
    temps: (f: number) => f,
    /** De 0 à 1, l'image perd ses couleurs. */
    gris: (_: number) => 0,
    /** Le décor tremble quand quelque chose de lourd tombe. */
    secoue: (f: number, force: number) => void secousses.push([f, force]),
    /** L'image où la voix dit `mot`, cherché à partir de l'image `depuis`. */
    quand: (mot: string, depuis: number) => {
      const simple = (m: string) => m.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
      const dit = voix.find((m) => m.t * 30 >= depuis - 3 && simple(m.mot) === simple(mot));
      if (!dit) throw new Error(`La voix ne dit pas « ${mot} » après l'image ${depuis}`);
      return Math.round(dit.t * 30);
    },
    vue: (f: number): Vue => {
      const c = camera.a(f);
      const distance = 9.6 / Math.tan(rad(c.champ / 2)) / c.zoom;
      const choc = secousses.reduce((x, [g, force]) => x + (f < g ? 0 : force * Math.exp((g - f) / 5) * Math.sin((f - g) * 1.9 + 0.6)), 0);
      return {
        cible: [c.x, c.y, c.z],
        distance,
        azimut: c.azimut + c.vie * 1.8 * Math.sin(f / 29),
        elevation: c.elevation + c.vie * 0.7 * Math.sin(f / 23 + 1) + choc,
        roulis: c.roulis + choc * 0.6,
        champ: c.champ,
        net: distance + c.net,
        ouverture: c.ouverture,
        soleil: c.vie * 18 * Math.sin(f / 37),
      };
    },
  };
};
export type Film = ReturnType<typeof creerFilm>;

export const monter = async (canvas: HTMLCanvasElement, contenu: Contenu, ambiance: keyof typeof AMBIANCES, echelle: number, fichier: (chemin: string) => string) => {
  const [voix, titre, corps, logo] = await Promise.all([
    fetch(fichier(`voix/video-${contenu.numero}.json`)).then((r) => r.json() as Promise<Mot[]>),
    chargePolice(fichier('polices/SpaceGrotesk-Bold.ttf')),
    chargePolice(fichier('polices/Inter-Medium.otf')),
    new T.TextureLoader().loadAsync(fichier('logo.png')),
  ]);
  logo.colorSpace = T.SRGBColorSpace;
  logo.anisotropy = 8;
  const s = creerStudio(canvas, AMBIANCES[ambiance], echelle);
  const film = creerFilm(s, contenu, voix, {titre, corps}, logo);
  for (let i = 0; i < contenu.plans.length; ) i += PLANS[contenu.plans[i].type](film, i);
  film.fil.tendre();
  const poser = (image: number) => {
    const f = film.temps(image);
    for (const {de, a, g, joue} of film.scenes) {
      g.visible = f >= de && f < a;
      if (g.visible) joue(f);
    }
    film.fil.joue(f);
    return {...film.vue(f), gris: film.gris(image)};
  };
  return {bruits: film.bruits, dessine: (f: number, prises: number) => s.image(poser, f, prises)};
};
