// Le studio : lumière, sol, caméra et pellicule. Chaque image est la somme de plusieurs prises très proches
// (l'instant, l'objectif, les lampes bougent un peu), ce qui donne ombres douces, flou de profondeur et traînées.
import * as T from 'three';

export const L = 1080;
export const H = 1920;

export type Vue = {
  cible: [number, number, number]; // ce que la caméra regarde, au centre de la zone libre
  distance: number;
  azimut: number; // en degrés : positif, la caméra passe à droite
  elevation: number;
  roulis?: number;
  champ: number; // angle vertical en degrés
  net?: number; // distance de mise au point, celle de la cible par défaut
  ouverture?: number; // diamètre de l'objectif, 0 = tout est net
  gris?: number; // 1 = noir et blanc
  soleil?: number; // de combien de degrés la lampe principale a tourné
};

export type Ambiance = {
  fond: string; // horizon
  sol?: string; // le sol, comme l'horizon par défaut
  bord: number; // assombrit les bords, de 0 à 1
  lettre: string;
  tranche: string; // les côtés des lettres
  fil: string;
  filBout?: string; // autre bout du dégradé quand le fil éclaire
  lueur: number; // 0 : fil laqué. Sinon c'est un tube de lumière
  plaque: string;
  encre: string;
  cle: number; // force de la lampe principale
  dome: number; // force du ciel
  rebond: number; // lumière renvoyée par le sol
  ciel: string; // teinte du ciel
  reflet: number;
  halo: number;
};

const halton = (i: number, b: number) => {
  let [r, f] = [0, 1];
  for (let k = i; k > 0; k = Math.floor(k / b)) {
    f /= b;
    r += f * (k % b);
  }
  return r;
};
const OR = Math.PI * (3 - Math.sqrt(5));
/** Dans le reflet, retourné, ce qui est sous le sol passerait au-dessus : on le coupe. */
const SOUS_SOL = [new T.Plane(new T.Vector3(0, -1, 0), 0)];
/** Le i-ème de n points bien répartis sur un disque de rayon 1. */
const disque = (i: number, n: number): [number, number] => [Math.sqrt((i + 0.5) / n) * Math.cos(i * OR), Math.sqrt((i + 0.5) / n) * Math.sin(i * OR)];

/** Un reflet très vif, une fois flou, ferait n points séparés au lieu d'une tache : on limite sa force, sans changer sa teinte. */
const RETIENT = 'vec3 retient(vec3 c, float m){ return c * min(1., m / max(max(c.r, max(c.g, c.b)), .001)); }';

const plein = (fragment: string, uniforms: Record<string, T.IUniform>, options: Partial<T.ShaderMaterialParameters> = {}) =>
  new T.ShaderMaterial({
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 u; ${fragment}`,
    uniforms,
    depthTest: false,
    depthWrite: false,
    ...options,
  });

/** Des panneaux lumineux autour de la scène, qui se reflètent dans ce qui brille. */
const panneaux = (r: T.WebGLRenderer, a: Ambiance) => {
  const s = new T.Scene();
  s.background = new T.Color(a.fond).multiplyScalar(a.lueur ? 0.25 : 0.55);
  const pose = (x: number, y: number, z: number, l: number, h: number, force: number, teinte = '#ffffff') => {
    const m = new T.Mesh(new T.PlaneGeometry(l, h), new T.MeshBasicMaterial({color: new T.Color(teinte).multiplyScalar(force), side: T.DoubleSide}));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  const k = a.lueur ? 0.35 : 1;
  pose(0, 9, 2, 9, 5, 9 * k);
  pose(-9, 3, 3, 2.2, 9, 7 * k, a.ciel);
  pose(9, 3, 3, 2.2, 9, 5 * k);
  pose(0, 3, 10, 8, 1.2, 3 * k);
  return new T.PMREMGenerator(r).fromScene(s, 0.01).texture;
};

export const creerStudio = (canvas: HTMLCanvasElement, a: Ambiance, echelle = 1) => {
  const [l, h] = [Math.round(L * echelle), Math.round(H * echelle)];
  const r = new T.WebGLRenderer({canvas, preserveDrawingBuffer: true});
  r.setSize(l, h, false);
  r.outputColorSpace = T.LinearSRGBColorSpace;
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.BasicShadowMap; // les bords doux viennent de la somme des prises
  r.shadowMap.autoUpdate = false;
  r.autoClear = false;

  const scene = new T.Scene();
  const monde = new T.Group();
  scene.add(monde);
  const fond = new T.Color(a.fond);
  scene.fog = new T.Fog(fond, 1, 2);
  scene.environment = panneaux(r, a);

  const camera = new T.PerspectiveCamera(30, L / H, 0.3, 300);
  const lampe = (force: number, teinte: string, taille: number) => {
    const d = new T.DirectionalLight(teinte, force);
    d.castShadow = true;
    d.shadow.mapSize.set(taille, taille);
    Object.assign(d.shadow.camera, {left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 90});
    d.shadow.normalBias = 0.03;
    scene.add(d, d.target);
    return d;
  };
  const cle = lampe(a.cle, '#ffffff', 2048);
  const dome = lampe(a.dome, a.ciel, 1024);
  const rebond = new T.HemisphereLight('#000000', fond, a.rebond);
  scene.add(rebond);
  // Le fil lumineux éclaire vraiment autour de lui : à chaque prise, deux lampes se posent ailleurs le long du tube.
  const lueurs = a.lueur ? [0, 1].map(() => new T.PointLight('#ffffff', 0, 0, 2)) : [];
  for (const p of lueurs) scene.add(p);
  const lumineux: {points: T.Vector3[]; couleurs: T.Color[]} = {points: [], couleurs: []};

  const cible = (type: T.TextureDataType, k = 1, profondeur = false) => new T.WebGLRenderTarget(Math.round(l * k), Math.round(h * k), {type, depthBuffer: profondeur});
  const prise = cible(T.HalfFloatType, 1, true);
  prise.depthTexture = new T.DepthTexture(l, h, T.UnsignedIntType);
  const miroir = cible(T.HalfFloatType, 0.5, true);
  const somme = cible(T.FloatType);
  const finie = cible(T.HalfFloatType);
  const flous = [0.25, 0.125, 0.0625].map((k) => [cible(T.HalfFloatType, k), cible(T.HalfFloatType, k)]);

  const sol = new T.Mesh(new T.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({color: new T.Color(a.sol ?? a.fond)}));
  sol.receiveShadow = true;
  sol.material.onBeforeCompile = (s) => {
    s.uniforms.miroir = {value: miroir.texture};
    s.uniforms.ecran = {value: new T.Vector2(l, h)};
    s.uniforms.reflet = {value: a.reflet};
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform sampler2D miroir; uniform vec2 ecran; uniform float reflet; ${RETIENT}`)
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
        vec4 vu = vec4(0.);
        for (int i = 0; i < 5; i++) { vec4 v = texture2D(miroir, (gl_FragCoord.xy + 5. * vec2(cos(float(i) * 2.4), sin(float(i) * 2.4)) * sqrt(float(i) / 4.)) / ecran); vu += vec4(retient(v.rgb, 2.), v.a) / 5.; }
        float rasant = reflet * (0.25 + 0.75 * pow(1. - abs(dot(normalize(vViewPosition), normal)), 3.));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vu.rgb / max(vu.a, .001), rasant * vu.a);`
      );
  };
  scene.add(sol);

  const quad = new T.Mesh(new T.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const plan = new T.Scene().add(quad);
  const passe = (m: T.ShaderMaterial, vers: T.WebGLRenderTarget | null) => {
    quad.material = m as unknown as T.MeshBasicMaterial;
    r.setRenderTarget(vers);
    r.render(plan, camera);
  };
  // En plus de la couleur, l'alpha garde de combien de pixels ce point est flou, au moins.
  const ajoute = plein(
    `uniform sampler2D t, d; uniform float k; uniform vec4 o; ${RETIENT}
    void main(){ float z = o.x * o.y / (o.y - texture2D(d, u).r * (o.y - o.x)); float flou = o.w * abs(1. - o.z / z);
      gl_FragColor = vec4(retient(texture2D(t, u).rgb, mix(16., 2.5, smoothstep(.5, 3., flou))) * k, flou); }`,
    {t: {value: prise.texture}, d: {value: prise.depthTexture}, k: {value: 1}, o: {value: new T.Vector4()}},
    {blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendEquation: T.AddEquation, blendEquationAlpha: T.MinEquation, transparent: true}
  );
  // Un flou est la somme de n images décalées : on comble les vides entre elles, sans toucher à ce qui est net.
  const comble = plein(
    `uniform sampler2D t; uniform vec2 px; uniform float part;
    void main(){ vec4 c = texture2D(t, u); float r = c.a * part; if (r > .7) { vec3 s = c.rgb; float n = 1.;
      for (int i = 1; i <= 20; i++) { float q = sqrt(float(i) / 20.) * r; float w = float(i) * 2.39996; vec4 v = texture2D(t, u + vec2(cos(w), sin(w)) * q * px);
        float p = smoothstep(q - 1.5, q, v.a * part); s += v.rgb * p; n += p; }
      c.rgb = s / n; } gl_FragColor = vec4(c.rgb, 1.); }`,
    {t: {value: somme.texture}, px: {value: new T.Vector2(1 / l, 1 / h)}, part: {value: 0}}
  );
  const floute = plein(
    `uniform sampler2D t; uniform vec2 pas; uniform float seuil; void main(){ vec3 c = vec3(0.); float s = 0.;
      for (int i = -6; i <= 6; i++) { float p = exp(-float(i * i) / 14.); c += clamp(texture2D(t, u + pas * float(i)).rgb - seuil, 0., 12.) * p; s += p; }
      gl_FragColor = vec4(c / s, 1.); }`,
    {t: {value: null}, pas: {value: new T.Vector2()}, seuil: {value: 0}}
  );
  const tirage = plein(
    `uniform sampler2D t, f0, f1, f2; uniform float halo, bord, gris;
    vec3 neutre(vec3 c){ float x = min(c.r, min(c.g, c.b)); float o = x < .08 ? x - 6.25 * x * x : .04; c -= o; float p = max(c.r, max(c.g, c.b));
      if (p < .76) return c; float d = .24; float q = 1. - d * d / (p + d - .76); c *= q / p; return mix(c, vec3(q), 1. - 1. / (.15 * (p - q) + 1.)); }
    void main(){
      vec3 c = texture2D(t, u).rgb;
      vec3 b = (texture2D(f0, u).rgb + texture2D(f1, u).rgb + texture2D(f2, u).rgb) / 3.;
      c += b * halo;
      vec2 d = (u - vec2(.47, .55)) * vec2(.8, 1.);
      c *= 1. - bord * smoothstep(.15, .75, length(d));
      c = neutre(mix(c, vec3(dot(c, vec3(.2126, .7152, .0722))), gris));
      c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.)), vec3(1. / 2.4)) - .055, step(.0031308, c));
      float g = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
      gl_FragColor = vec4(c + (g - .5) / 255., 1.); }`,
    {t: {value: finie.texture}, f0: {value: flous[0][0].texture}, f1: {value: flous[1][0].texture}, f2: {value: flous[2][0].texture}, halo: {value: a.halo}, bord: {value: a.bord}, gris: {value: 0}}
  );

  const [droite, haut, avant, centre] = [new T.Vector3(), new T.Vector3(), new T.Vector3(), new T.Vector3()];
  const cadrer = (v: Vue, i: number, n: number) => {
    const [az, el] = [T.MathUtils.degToRad(v.azimut), T.MathUtils.degToRad(v.elevation)];
    centre.set(...v.cible);
    tirage.uniforms.gris.value = v.gris ?? 0;
    avant.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    camera.position.copy(centre).addScaledVector(avant, v.distance);
    camera.up.set(0, 1, 0);
    camera.lookAt(centre);
    if (v.roulis) camera.rotateZ(T.MathUtils.degToRad(v.roulis));
    camera.fov = v.champ;
    camera.updateProjectionMatrix();
    droite.setFromMatrixColumn(camera.matrix.compose(camera.position, camera.quaternion, camera.scale), 0);
    haut.setFromMatrixColumn(camera.matrix, 1);
    // L'objectif se décale autour de son centre : seul le plan de mise au point reste fixe.
    const p = camera.projectionMatrix.elements;
    const net = v.net ?? v.distance;
    const [ox, oy] = disque(i, n).map((c) => (c * (v.ouverture ?? 0)) / 2);
    camera.position.addScaledVector(droite, ox).addScaledVector(haut, oy);
    // Le centre de la zone libre de TikTok est en (510, 850), pas au milieu de l'image.
    // Largeur du flou en pixels, à la distance z : w × |1 − net / z|.
    ajoute.uniforms.o.value.set(camera.near, camera.far, net, ((((v.ouverture ?? 0) / 2) * p[5]) / net) * (h / 2));
    p[8] += -(p[0] * ox) / net + 60 / L - ((halton(i + 1, 2) - 0.5) * 2) / l;
    p[9] += -(p[5] * oy) / net - 220 / H - ((halton(i + 1, 3) - 0.5) * 2) / h;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
  };

  const enCours = {seuil: 0.5}; // change à chaque prise : un objet à demi transparent n'est montré que dans la moitié d'entre elles
  const vers = new T.Vector3();
  const eclairer = (i: number, n: number, miroir: number, soleil = 0) => {
    const [jx, jy] = disque((i * 5 + 2) % n, n);
    vers.set(-0.5 + 0.16 * jx, 0.95 + 0.1 * jy, 0.75 - 0.12 * jx).normalize().applyAxisAngle(camera.up, T.MathUtils.degToRad(soleil));
    const pose = (d: T.DirectionalLight) => {
      d.target.position.set(centre.x, centre.y * miroir, centre.z);
      d.position.set(centre.x + vers.x * 45, (centre.y + vers.y * 45) * miroir, centre.z + vers.z * 45);
      d.castShadow = miroir > 0;
    };
    pose(cle);
    const j = (i * 7 + 3) % n;
    const y = 0.06 + (0.94 * (j + 0.5)) / n;
    const q = Math.sqrt(1 - y * y);
    vers.set(q * Math.cos(j * OR), y, q * Math.sin(j * OR));
    pose(dome);
    rebond.position.set(0, miroir, 0);
    lueurs.forEach((p, k) => {
      const {points, couleurs} = lumineux;
      const m = points.length;
      p.intensity = m ? (a.lueur * 14) / lueurs.length : 0;
      if (!m) return;
      const x = Math.floor((((i + (k * 0.5 + 0.25)) * 0.618034) % 1) * m);
      p.position.copy(points[x]);
      p.position.y *= miroir;
      p.color.copy(couleurs[x]);
    });
  };

  /** De combien de pixels l'image glisse entre deux instants, au plus : la caméra, ou l'objet le plus rapide. */
  const glisse = (poser: (f: number) => Vue, f: number, pose: number) => {
    enCours.seuil = 0;
    const [avant, apres] = [f, f + pose].map((t) => {
      cadrer({...poser(t), ouverture: 0}, 0, 1);
      monde.updateMatrixWorld();
      const vus = new Map<unknown, T.Vector3>([0, 1, 2, 3, 4].map((i) => [i, new T.Vector3((i % 2 ? 4 : -4) * (i ? 1 : 0), i > 2 ? 4 : -2, i % 3 ? 0 : 4).add(centre).project(camera)]));
      monde.traverseVisible((o) => {
        if (!(o instanceof T.Mesh)) return;
        const g = o.geometry as T.BufferGeometry;
        if (!g.boundingSphere) g.computeBoundingSphere();
        if (g.boundingSphere!.radius < 100) vus.set(o, g.boundingSphere!.center.clone().applyMatrix4(o.matrixWorld).project(camera));
      });
      return vus;
    });
    let pire = 0;
    for (const [o, p] of avant) {
      const q = apres.get(o);
      if (q && Math.min(Math.abs(p.x), Math.abs(q.x)) < 1.2 && Math.min(Math.abs(p.y), Math.abs(q.y)) < 1.2 && p.z < 1) pire = Math.max(pire, Math.hypot((q.x - p.x) * L, (q.y - p.y) * H) / 2);
    }
    return pire;
  };

  /** Calcule l'image `f`. `poser` place tout à un instant donné et dit d'où on regarde. `base` : nombre de prises, jusqu'au triple quand ça file. */
  const image = (poser: (f: number) => Vue, f: number, base: number, pose = 0.6) => {
    const n = base * Math.min(3, Math.max(1, Math.ceil(glisse(poser, f, pose) / (base * 4))));
    r.setRenderTarget(somme);
    r.setClearColor(0, 1e4);
    r.clear();
    for (let i = 0; i < n; i++) {
      enCours.seuil = (((i * 5) % n) + 0.5) / n;
      const v = poser(f + (pose * (((i * 3) % n) + 0.5)) / n);
      cadrer(v, i, n);
      const brume = scene.fog as T.Fog;
      [brume.near, brume.far] = [v.distance * 1.35 + 4, v.distance * 1.9 + 26];

      if (a.reflet) {
        // La scène vue dans le sol : retournée, à peine inclinée autrement à chaque prise, donc floue en s'éloignant du sol.
        const [ix, iz] = disque((i * 11 + 5) % n, n).map((c) => c * 0.022);
        monde.scale.y = -1;
        monde.rotation.set(ix, 0, iz);
        monde.position.set(0, -centre.z * Math.sin(ix) * -1 - centre.x * Math.sin(iz), 0);
        eclairer(i, n, -1, v.soleil);
        scene.environmentRotation.set(0, 0, Math.PI);
        sol.visible = false;
        r.setRenderTarget(miroir);
        r.setClearColor(0, 0);
        r.clear();
        r.clippingPlanes = SOUS_SOL;
        r.render(scene, camera);
        r.clippingPlanes = [];
        monde.scale.y = 1;
        monde.rotation.set(0, 0, 0);
        monde.position.set(0, 0, 0);
        scene.environmentRotation.set(0, 0, 0);
        sol.visible = true;
      }
      eclairer(i, n, 1, v.soleil);
      r.shadowMap.needsUpdate = true;
      r.setRenderTarget(prise);
      r.setClearColor(fond, 1);
      r.clear();
      r.render(scene, camera);
      ajoute.uniforms.k.value = 1 / n;
      passe(ajoute, somme);
    }
    comble.uniforms.part.value = 1.8 / Math.sqrt(n);
    passe(comble, finie);
    let source: T.Texture = finie.texture;
    for (const [x, y] of flous) {
      floute.uniforms.t.value = source;
      floute.uniforms.seuil.value = source === finie.texture ? 2.2 : 0; // le halo vient de ce qui brille, il ne voile pas les textes
      floute.uniforms.pas.value.set(1.6 / x.width, 0);
      passe(floute, y);
      floute.uniforms.t.value = y.texture;
      floute.uniforms.seuil.value = 0;
      floute.uniforms.pas.value.set(0, 1.6 / x.height);
      passe(floute, x);
      source = x.texture;
    }
    passe(tirage, null);
  };

  const lettre = new T.MeshPhysicalMaterial({color: '#ffffff', roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.12, envMapIntensity: 0.6});
  lettre.onBeforeCompile = (s) => {
    s.uniforms.dessus = {value: new T.Color(a.lettre)};
    s.uniforms.tranche = {value: new T.Color(a.tranche)};
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float face; varying float vFace;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace = face;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 dessus, tranche; varying float vFace;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(tranche, dessus, vFace);');
  };
  /** Une copie de la matière des lettres, pour changer la couleur d'un seul objet. `eteinte` : la couleur d'une lettre qui attend son tour. */
  const lettreAPart = () => Object.assign(lettre.clone(), {onBeforeCompile: lettre.onBeforeCompile});
  const eteinte = new T.Color(a.tranche).lerp(new T.Color(a.fond), 0.45);
  let fil: T.Material = new T.MeshPhysicalMaterial({color: a.fil, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1});
  if (a.lueur) {
    fil = new T.MeshBasicMaterial({color: '#ffffff', vertexColors: true});
    fil.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vN, vP;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvN = normalMatrix * normal; vP = -mvPosition.xyz;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vN, vP;')
        // Un néon : blanc au coeur, la couleur sur les bords.
        .replace('#include <opaque_fragment>', 'float coeur = pow(abs(dot(normalize(vN), normalize(vP))), 2.5); outgoingLight = mix(outgoingLight * .55, vec3(dot(outgoingLight, vec3(.4))) + outgoingLight * .7, coeur);\n#include <opaque_fragment>');
    };
  }
  const mat = (color: string, options: T.MeshStandardMaterialParameters = {}) => new T.MeshStandardMaterial({color, roughness: 0.5, envMapIntensity: 0.5, ...options});
  // `sombre` : le texte écrit sur la couleur du fil.
  const matieres = {lettre, fil, plaque: mat(a.plaque, {roughness: 0.45, envMapIntensity: 0.6}), encre: new T.MeshBasicMaterial({color: a.encre}), sombre: new T.MeshBasicMaterial({color: '#0b1a40'})};
  return {monde, image, lumineux, camera, r, ambiance: a, matieres, mat, lettreAPart, eteinte, prise: enCours};
};
export type Studio = ReturnType<typeof creerStudio>;
