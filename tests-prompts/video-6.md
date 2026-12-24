# Vidéo 6 : test du prompt « Cette vidéo vient d'un prompt »

Réponses brutes, non retouchées. Conversation neuve, sans accès au brief, sans outil ni extension. Le 24/12/2026.

À retenir : dans le prompt du brief, les règles placées après « Mes phrases : » sont prises pour des phrases à afficher. Les mettre avant règle le problème.

Le prompt montré dans la vidéo est le troisième. Il demande la 3D et le fond bleu, comme la vidéo. Sa page, ouverte dans un navigateur, affiche les 3 phrases sur fond bleu, en lettres blanches en relief : chaque mot monte de flou à net, et une boule orange s'ouvre en anneau pour devenir le plan suivant. Elle est plus simple que la vidéo : pas de caméra qui bouge, pas de reflets au sol, pas de voix.

Les deux premières pages ont aussi été ouvertes : la première, regardée 10 secondes, affiche une règle comme une phrase ; la seconde affiche les 3 phrases, reliées par une même forme.

## Prompt du brief

~~~~text
Crée une page animée verticale, 1080 × 1920.
Mes phrases :
Une seule idée par phrase.
Un seul mouvement.
Chaque mot arrive quand tu le dis.
Un seul mouvement : chaque mot monte
et passe de flou à net.
Une forme de chaque plan devient le suivant.
Fond noir, texte blanc, une seule couleur vive.
Chaque phrase reste lisible 1 seconde.
~~~~

## Réponse

~~~~text
Voici la page complète. Je n'ai pas d'outil pour créer des fichiers ici : copie ce code dans `index.html`, puis ouvre-le dans un navigateur. Je ne l'ai pas testé à l'écran.

```html
<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Une seule idée par phrase</title>
<style>
  :root { --vif: #ff3d00; }
  * { box-sizing: border-box; margin: 0; }
  html, body { height: 100%; background: #000; overflow: hidden; }
  #scene {
    position: absolute; left: 50%; top: 50%;
    width: 1080px; height: 1920px;
    background: #000; color: #fff; overflow: hidden;
    transform-origin: 0 0;
  }
  svg { position: absolute; inset: 0; }
  #forme {
    fill: var(--vif); stroke: var(--vif);
    stroke-width: 24; stroke-linejoin: round;
  }
  .phrase {
    position: absolute; left: 96px; top: 850px; width: 900px;
    font: 700 120px/1.08 "Inter", "Helvetica Neue", Arial, sans-serif;
    letter-spacing: -0.035em;
  }
  .mot { display: inline-block; opacity: 0; will-change: transform, filter, opacity; }
</style>
</head>
<body>
<main id="scene">
  <svg viewBox="0 0 1080 1920" aria-hidden="true"><path id="forme"/></svg>
</main>

<script>
/* ---------- À MODIFIER ----------
   \n = retour à la ligne, \u00a0 = espace insécable.
   temps (facultatif) : seconde d'arrivée de chaque mot, depuis le début
   de la phrase. Exemple : temps: [0, 0.3, 0.7, 1.1, 1.4]            */
const PHRASES = [
  { texte: "Une seule idée par phrase.", forme: "point" },
  { texte: "Un seul mouvement.", forme: "fleche" },
  { texte: "Chaque mot arrive quand tu le dis.", forme: "bulle" },
  { texte: "Un seul mouvement\u00a0: chaque mot monte\net passe de flou à net.", forme: "marches" },
  { texte: "Une forme de chaque plan devient le suivant.", forme: "hybride" },
  { texte: "Fond noir, texte blanc, une seule couleur vive.", forme: "carre" },
  { texte: "Chaque phrase reste lisible 1\u00a0seconde.", forme: "un" },
];
const ENTREE = 0.55;  // durée d'arrivée d'un mot
const LECTURE = 1;    // phrase entière, nette et immobile
const SORTIE = 0.2;   // disparition du texte
const MORPH = 0.65;   // transformation de la forme
const REPRISE = 0.35; // délai avant le premier mot du plan suivant

/* ---------- Formes : x vers la droite, y négatif vers le haut ---------- */
const arc = (cx, cy, r, a0, a1, n = 60) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });

const FORMES = {
  point:   arc(80, -80, 80, -90, 270),
  fleche:  [[150,-440],[300,-270],[200,-270],[200,0],[100,0],[100,-270],[0,-270]],
  bulle:   [[260,-400],[520,-400],[520,-110],[210,-110],[90,0],[90,-110],[0,-110],[0,-400]],
  marches: [[320,-450],[480,-450],[480,0],[0,0],[0,-150],[160,-150],[160,-300],[320,-300]],
  hybride: [...arc(200, -200, 200, -90, 90), [0,0], [0,-400]],
  carre:   [[220,-440],[440,-440],[440,0],[0,0],[0,-440]],
  un:      [[110,-460],[210,-460],[210,0],[100,0],[100,-320],[0,-270],[0,-380]],
};

// Même nombre de points partout : chaque forme peut devenir la suivante.
function echantillonner(pts, n = 360) {
  const cotes = pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length];
    return { p, q, l: Math.hypot(q[0] - p[0], q[1] - p[1]) };
  });
  const total = cotes.reduce((s, c) => s + c.l, 0);
  const res = [];
  let k = 0, avant = 0;
  for (let i = 0; i < n; i++) {
    const d = total * i / n;
    while (k < cotes.length - 1 && avant + cotes[k].l <= d) avant += cotes[k++].l;
    const { p, q, l } = cotes[k];
    const u = l ? (d - avant) / l : 0;
    res.push([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]);
  }
  return res;
}

/* ---------- Construction et minutage ---------- */
const scene = document.getElementById("scene");
const forme = document.getElementById("forme");
const borner = x => Math.min(1, Math.max(0, x));
const ralentir = x => 1 - Math.pow(1 - x, 4);
const adoucir = x => x < .5 ? 4 * x ** 3 : 1 - Math.pow(-2 * x + 2, 3) / 2;

let curseur = REPRISE;
const plans = PHRASES.map(({ texte, forme, temps }) => {
  const bloc = document.createElement("p");
  bloc.className = "phrase";
  const mots = [];
  let retard = 0;

  texte.split("\n").forEach((ligne, i) => {
    if (i) bloc.append(document.createElement("br"));
    ligne.split(" ").forEach(m => {
      const el = document.createElement("span");
      el.className = "mot";
      el.textContent = m;
      bloc.append(el, " ");
      const debut = curseur + (temps?.[mots.length] ?? retard);
      mots.push({ el, debut });
      // Rythme de parole estimé : mot long = plus de temps, ponctuation = pause
      retard += 0.14 + 0.035 * m.length + (/[,:]$/.test(m) ? 0.25 : 0);
    });
  });
  scene.append(bloc);

  const fin = Math.max(...mots.map(m => m.debut)) + ENTREE + LECTURE;
  curseur = fin + REPRISE;
  return { mots, fin, points: echantillonner(FORMES[forme]) };
});
const DUREE = plans.at(-1).fin + MORPH;

/* ---------- Rendu : une image ne dépend que du temps t ---------- */
function rendre(t) {
  let a = plans[0].points, b = a, u = 0;
  plans.forEach((plan, i) => {
    const sortie = 1 - borner((t - plan.fin) / SORTIE);
    plan.mots.forEach(({ el, debut }) => {
      const e = ralentir(borner((t - debut) / ENTREE));
      el.style.opacity = e * sortie;
      el.style.transform = `translateY(${(1 - e) * 70}px)`;
      el.style.filter = e < 1 ? `blur(${(1 - e) * 20}px)` : "none";
    });
    if (t >= plan.fin) {
      a = plan.points;
      b = plans[(i + 1) % plans.length].points;
      u = adoucir(borner((t - plan.fin) / MORPH));
    }
  });
  forme.setAttribute("d", "M" + a.map((p, i) =>
    (108 + p[0] + (b[i][0] - p[0]) * u).toFixed(1) + " " +
    (748 + p[1] + (b[i][1] - p[1]) * u).toFixed(1)).join("L") + "Z");
}

/* ---------- Lecture ---------- */
let t = 0, precedent = null, pause = false;
function boucle(now) {
  if (precedent !== null && !pause) t = (t + (now - precedent) / 1000) % DUREE;
  precedent = now;
  rendre(t);
  requestAnimationFrame(boucle);
}
addEventListener("keydown", e => {
  if (e.code === "Space") { e.preventDefault(); pause = !pause; }
  if (e.key.toLowerCase() === "r") t = 0;
});
// Pour un export image par image : allerA(2.5)
window.allerA = s => { pause = true; t = s % DUREE; rendre(t); };

function ajuster() {
  const s = Math.min(innerWidth / 1080, innerHeight / 1920);
  scene.style.transform = `scale(${s}) translate(-50%, -50%)`;
}
addEventListener("resize", ajuster);
ajuster();
requestAnimationFrame(boucle);
</script>
</body>
</html>
```

J'ai affiché tes phrases telles quelles et je les ai aussi suivies comme règles :

- **Plans :** il y en a 7, un par phrase. « Un seul mouvement : chaque mot monte / et passe de flou à net. » forme un seul plan sur deux lignes.
- **Mouvement :** chaque mot monte et passe de flou à net. À la fin du plan, le texte s'efface simplement.
- **Forme :** une seule forme se transforme d'un plan à l'autre : point, flèche, bulle, marches, mi-carré mi-cercle, carré, puis le chiffre 1. Le 1 redevient le point, donc la boucle est continue.
- **Couleur :** le rouge-orangé `#ff3d00` est réservé à la forme. Tu peux le changer dans `--vif`.
- **Lecture :** chaque phrase reste entière, nette et immobile pendant 1 seconde.

La boucle dure un peu moins de 30 secondes. **Espace** met en pause et **R** relance au début.

**Synchronisation avec ta voix :** sans enregistrement, j'ai estimé le rythme selon la longueur des mots et la ponctuation. Pour que chaque mot arrive exactement quand tu le dis, ajoute `temps: [...]` à chaque phrase. Si tu m'envoies les temps de ta voix off, je les intègre.
~~~~

## Deuxième prompt : les phrases à la fin

~~~~text
Crée une page animée verticale, 1080 × 1920.
Un seul mouvement : chaque mot monte
et passe de flou à net.
Une forme de chaque plan devient le suivant.
Fond noir, texte blanc, une seule couleur vive.
Chaque phrase reste lisible 1 seconde.
Mes phrases :
Une seule idée par phrase.
Un seul mouvement.
Chaque mot arrive quand tu le dis.
~~~~

## Réponse

~~~~text
Je n'ai pas d'outil pour écrire de fichier ici : copie ce code dans `index.html` et ouvre-le dans un navigateur. Je n'ai pas pu le tester à l'écran.

```html
<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Une seule idée par phrase</title>
<style>
  :root { --vif: #ff4d00; }
  * { margin: 0; box-sizing: border-box; }
  html, body { height: 100%; background: #000; overflow: hidden; }
  #scene {
    position: absolute; left: 50%; top: 50%;
    width: 1080px; height: 1920px;
    background: #000; color: #fff; overflow: hidden;
    font: 700 150px/1.1 "Helvetica Neue", Helvetica, Arial, sans-serif;
    letter-spacing: -.03em;
  }
  .phrase { position: absolute; left: 96px; width: max-content; white-space: nowrap; }
  .ligne { display: block; }
  .mot { display: inline-block; position: relative; opacity: 0; will-change: transform, filter, opacity; }
  .base { display: inline-block; width: 0; height: 0; }
  #forme { position: absolute; left: 0; top: 0; background: var(--vif); }
</style>
</head>
<body>
<main id="scene"><div id="forme"></div></main>

<script>
// ---------- À régler ----------
// Chaque mot : [texte, moment où il est dit, en secondes depuis le début de la phrase]
// Chaque sous-tableau est une ligne à l'écran.
const PHRASES = [
  // Le point final de cette phrase est la forme colorée.
  { texte: "Une seule idée par phrase.", lignes: [
    [["Une", 0], ["seule", .25]],
    [["idée", .5], ["par", .75]],
    [["phrase", 1]] ] },
  { texte: "Un seul mouvement.", lignes: [
    [["Un", 0], ["seul", .3]],
    [["mouvement.", .6]] ] },
  { texte: "Chaque mot arrive quand tu le dis.", lignes: [
    [["Chaque", 0], ["mot", .25]],
    [["arrive", .5]],
    [["quand", .8], ["tu", 1]],
    [["le", 1.2], ["dis.", 1.4]] ] }
];
const MONTEE = .6;    // durée du passage flou -> net
const LECTURE = 1;    // temps de lecture, une fois le dernier mot net
const MORPH = .7;     // transformation de la forme
const REPRISE = .45;  // délai entre la fin d'une phrase et la suivante
// ------------------------------

const MARGE = 96, LARGEUR = 1080 - 2 * MARGE, EP = 40;
const scene = document.getElementById("scene");
const forme = document.getElementById("forme");
const borne = x => Math.min(1, Math.max(0, x));
const sortie = x => 1 - Math.pow(1 - borne(x), 4);
const douce = x => (x = borne(x)) < .5 ? 4 * x ** 3 : 1 - Math.pow(2 - 2 * x, 3) / 2;
const mix = (a, b, p) => a + (b - a) * p;

// Construction des phrases et de la chronologie
let debut = 0;
const plans = PHRASES.map(({ texte, lignes }) => {
  const el = document.createElement("div");
  el.className = "phrase";
  el.setAttribute("role", "img");
  el.setAttribute("aria-label", texte);
  const mots = [];
  lignes.forEach(ligne => {
    const l = document.createElement("span");
    l.className = "ligne";
    ligne.forEach(([mot, t], i) => {
      if (i) l.append(" ");
      const m = document.createElement("span");
      m.className = "mot";
      m.textContent = mot;
      l.append(m);
      mots.push({ el: m, t });
    });
    el.append(l);
  });
  scene.append(el);
  const net = debut + Math.max(...mots.map(m => m.t)) + MONTEE;
  const plan = { el, mots, debut, fin: net + LECTURE };
  debut = plan.fin + REPRISE;
  return plan;
});
const TOTAL = plans.at(-1).fin + MORPH;

// Mise en page : le texte rétrécit si la police locale est trop large
let taille = 150;
while (taille > 60 && plans.some(p => p.el.offsetWidth > LARGEUR)) {
  scene.style.fontSize = --taille + "px";
}
plans.forEach(p => {
  p.haut = (1920 - p.el.offsetHeight) / 2;
  p.bas = p.haut + p.el.offsetHeight;
  p.el.style.top = p.haut + "px";
});

// Position du point final de la première phrase
const dernier = plans[0].mots.at(-1).el;
const repere = document.createElement("i");
repere.className = "base";
dernier.append(repere);
const point = {
  x: MARGE + dernier.offsetLeft + dernier.offsetWidth + 10,
  y: plans[0].haut + dernier.offsetTop + repere.offsetTop - EP
};

// La forme de chaque plan (p = part de la phrase déjà dite)
const FORMES = [
  () => ({ x: point.x, y: point.y, w: EP, h: EP }),            // point
  p => {                                                       // barre qui monte
    const h = mix(EP, 480, p);
    return { x: MARGE, y: plans[1].haut - 60 - h, w: EP, h };
  },
  p => ({ x: MARGE, y: plans[2].bas + 50,                      // ligne qui avance
          w: mix(EP, LARGEUR, p), h: EP })
];

function rendre(t) {
  const formes = plans.map((plan, i) => {
    let somme = 0;
    plan.mots.forEach(m => {
      const e = sortie((t - plan.debut - m.t) / MONTEE);
      somme += e;
      m.el.style.opacity = e;
      m.el.style.transform = `translateY(${90 * (1 - e)}px)`;
      m.el.style.filter = e < 1 ? `blur(${24 * (1 - e)}px)` : "none";
    });
    plan.el.style.opacity = 1 - borne((t - plan.fin) / .3);
    return FORMES[i](somme / plan.mots.length);
  });

  let f = formes[0];
  plans.forEach((plan, i) => {
    if (t < plan.fin) return;
    const a = formes[i], b = formes[(i + 1) % formes.length];
    const p = douce((t - plan.fin) / MORPH);
    f = { x: mix(a.x, b.x, p), y: mix(a.y, b.y, p),
          w: mix(a.w, b.w, p), h: mix(a.h, b.h, p) };
  });
  forme.style.transform = `translate(${f.x}px, ${f.y}px)`;
  forme.style.width = f.w + "px";
  forme.style.height = f.h + "px";
  forme.style.borderRadius = Math.min(f.w, f.h) / 2 + "px";
}

function adapter() {
  const s = Math.min(innerWidth / 1080, innerHeight / 1920);
  scene.style.transform = `translate(-50%, -50%) scale(${s})`;
}
addEventListener("resize", adapter);
adapter();

let origine;
requestAnimationFrame(function boucle(maintenant) {
  origine ??= maintenant;
  rendre(((maintenant - origine) / 1000) % TOTAL);
  requestAnimationFrame(boucle);
});
</script>
</body>
</html>
```

**La forme orange relie les plans :**
1. **« Une seule idée par phrase. »** : elle est le point final de la phrase.
2. **« Un seul mouvement. »** : le point s'étire en une barre qui monte.
3. **« Chaque mot arrive quand tu le dis. »** : la barre se couche en une ligne qui avance à chaque mot, puis redevient le point du début.

La boucle dure environ 9,4 secondes. Chaque phrase reste entièrement nette pendant 1 seconde après son dernier mot, puis s'efface sans autre mouvement.

**À régler selon ta voix :** sans enregistrement, j'ai estimé le rythme des mots. Le nombre à côté de chaque mot, dans `PHRASES`, est le moment où tu le dis, en secondes depuis le début de la phrase. La suite se recale automatiquement.

Pour changer la couleur, modifie `--vif` en haut du fichier. La page s'adapte à la taille de la fenêtre. Pour une vidéo à la taille exacte, filme-la dans une fenêtre de 1080 × 1920.
~~~~

## Troisième prompt, celui de la vidéo : en 3D, sur fond bleu

~~~~text
Crée une page animée en 3D, 1080 × 1920.
Un seul mouvement : chaque mot monte
et passe de flou à net.
Une forme de chaque plan devient le suivant.
Fond bleu, texte blanc, une couleur vive.
Chaque phrase reste lisible 1 seconde.
Mes phrases :
Une seule idée par phrase.
Un seul mouvement.
Chaque mot arrive quand tu le dis.
~~~~

## Réponse

~~~~text
Voici la page complète. Copie le code dans un fichier `video.html`, puis ouvre-le dans ton navigateur : il n'y a rien à installer.

```html
<!doctype html>
<html lang="fr">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Une seule idée par phrase</title>
<style>
  /* 1rem = 100 px : un cadre de 1080 × 1920, réduit si la fenêtre est plus petite */
  :root { font-size: min(100px, 100vw / 10.8, 100dvh / 19.2); }
  body { margin: 0; height: 100dvh; display: grid; place-content: center; overflow: hidden; background: #040a3a; }
  main { position: relative; width: 10.8rem; height: 19.2rem; overflow: hidden; }
  p, canvas { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; }
  canvas { z-index: 3; }
  p {
    box-sizing: border-box; padding: 6.4rem .9rem 0;
    color: #fff; font-family: system-ui, sans-serif; font-weight: 800;
    line-height: 1.08; letter-spacing: -.02em; white-space: nowrap;
    background: radial-gradient(circle at 20% 10%, #fff3, transparent 60%),
                linear-gradient(transparent 40%, #0004), var(--bleu);
    perspective: 12rem; perspective-origin: 50% 100%;
    /* l'épaisseur des lettres, puis leur ombre */
    text-shadow: .01em .01em #0a1a8c, .02em .02em #0a1a8c, .03em .03em #0a1a8c, .04em .04em #0a1a8c,
                 .05em .05em #0a1a8c, .06em .06em #0a1a8c, .07em .07em #0a1a8c, .08em .08em #0a1a8c,
                 .14em .2em .18em #0207468c;
  }
  span { display: inline-block; }
  /* le point final garde sa place dans le texte ; la boule est dessinée par-dessus */
  i {
    display: inline-block; width: .45em; height: .45em; margin-left: .07em;
    overflow: hidden; color: transparent; text-shadow: none;
  }
</style>

<main>
  <!-- data-t : la seconde où tu dis le mot, comptée depuis le début de sa phrase (avec un point : 0.25).
       <i>.</i> : le point final, qui devient le plan suivant. -->
  <p style="--bleu: #1c3dff">
    <span data-t="0">Une</span> <span data-t="0.25">seule</span><br>
    <span data-t="0.6">idée</span><br>
    <span data-t="1">par</span> <span data-t="1.2">phrase<i>.</i></span>
  </p>
  <p style="--bleu: #0d2bc9">
    <span data-t="0">Un</span> <span data-t="0.2">seul</span><br>
    <span data-t="0.5">mouvement<i>.</i></span>
  </p>
  <p style="--bleu: #0a5cf5">
    <span data-t="0">Chaque</span> <span data-t="0.3">mot</span><br>
    <span data-t="0.55">arrive</span><br>
    <span data-t="1">quand</span> <span data-t="1.2">tu</span><br>
    <span data-t="1.35">le</span> <span data-t="1.5">dis<i>.</i></span>
  </p>
  <canvas width="1080" height="1920" aria-hidden="true"></canvas>
</main>

<script>
const MONTEE = .7, LISIBLE = 1, PASSAGE = .9;   // en secondes
const VIF = 16;                                 // la couleur vive : 16 orange, 50 jaune, 330 rose

const cadre = document.querySelector('main');
const toile = document.querySelector('canvas'), c = toile.getContext('2d');
const borne = x => Math.min(1, Math.max(0, x));

// Un plan = ses mots, 1 s de lecture, puis le passage au suivant.
let total = 0;
const plans = [...document.querySelectorAll('p')].map(el => {
  const mots = [...el.querySelectorAll('span')], debut = total;
  const passage = debut + Math.max(...mots.map(m => m.dataset.t)) + MONTEE + LISIBLE;
  total = passage + PASSAGE;
  return { el, mots, point: el.querySelector('i'), debut, passage };
});
console.assert(total > 0, 'data-t attend un nombre avec un point, par exemple 0.25');

// La ligne la plus longue remplit la largeur, quelle que soit la police de l'appareil.
const bord = Math.max(...plans.flatMap(p => p.mots).map(m => m.offsetLeft + m.offsetWidth));
cadre.style.fontSize = 9 / (bord / cadre.offsetWidth * 10.8 - .9) + 'rem';

// Le seul mouvement : le mot vient du fond, monte et passe de flou à net.
function monte(mot, x) {
  const reste = (1 - borne(x)) ** 3;
  mot.style.transform = `translate3d(0, ${.8 * reste}rem, ${-3 * reste}rem)`;
  mot.style.filter = reste ? `blur(${.3 * reste}rem)` : 'none';
  mot.style.opacity = 1 - reste;
}

// R = 0 : une boule. Quand R dépasse r, elle est devenue un anneau.
// Le volume vient de 60 couches, du bord sombre au reflet, décalées vers la lumière.
function dessine(x, y, R, r) {
  c.clearRect(0, 0, 1080, 1920);
  c.shadowColor = '#02074699'; c.shadowBlur = r; c.shadowOffsetX = r * .5; c.shadowOffsetY = r * .8;
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * Math.PI / 2, w = r * Math.cos(a), d = .4 * (r - w);
    const clarte = 32 + 26 * Math.sin(a) + 900 * Math.max(0, i / 60 - .8) ** 2;
    c.fillStyle = c.strokeStyle = `hsl(${VIF}, 100%, ${clarte}%)`;
    c.lineWidth = 2 * w;
    c.beginPath();
    c.arc(x - d, y - d, R > w ? R : R + w, 0, 2 * Math.PI);
    c.closePath();
    R > w ? c.stroke() : c.fill();
    c.shadowColor = 'transparent';              // seule la première couche fait de l'ombre
  }
}

let t0;
function image(ms) {
  const t = (ms - (t0 ??= ms)) / 1000 % total;
  const n = plans.findIndex(p => t < p.passage + PASSAGE);
  const plan = plans[n], suivant = plans[(n + 1) % plans.length];
  plan.mots.forEach(m => monte(m, (t - plan.debut - m.dataset.t) / MONTEE));
  suivant.mots.forEach(m => monte(m, 0));

  // Le point suit son mot, puis s'ouvre : l'intérieur de l'anneau est déjà le plan suivant.
  const ouvre = borne((t - plan.passage) / PASSAGE);
  const a = plan.point.getBoundingClientRect(), b = toile.getBoundingClientRect(), z = 1080 / b.width;
  const x = (a.left + a.width / 2 - b.left) * z, y = (a.top + a.height / 2 - b.top) * z;
  const r = a.width / 2 * z * (1 + 2 * ouvre);
  const R = ouvre ** 3 * (Math.hypot(Math.max(x, 1080 - x), Math.max(y, 1920 - y)) + 4 * r);
  dessine(x, y, R, r);

  const mot = plan.point.parentNode.style;
  toile.style.opacity = mot.opacity;
  toile.style.filter = mot.filter;
  plans.forEach(p => {
    p.el.style.zIndex = p === plan ? 1 : p === suivant ? 2 : 0;
    p.el.style.clipPath = p === suivant ? `circle(${R / 100}rem at ${x / 100}rem ${y / 100}rem)` : 'none';
  });
  requestAnimationFrame(image);
}
image(performance.now());
</script>
</html>
```

- **Le mouvement** : chaque mot part du fond, monte et devient net. Pendant la phrase, rien d'autre ne bouge.
- **Le passage** : le point final est une boule orange. Elle s'ouvre en anneau, et l'intérieur de l'anneau est déjà le plan suivant, dans un autre bleu. Le dernier point ramène à la première phrase : la page tourne en boucle, en 11 secondes.
- **La lecture** : la seconde commence quand le dernier mot est net.

Pour caler les mots sur ta voix, change les `data-t` : c'est le moment où tu dis chaque mot, en secondes depuis le début de sa phrase. La suite se décale toute seule. Pour une autre couleur vive, change `VIF`.

Je n'ai pas lancé la page dans un navigateur : regarde une boucle entière avant de filmer. La police est celle de ton appareil, donc l'allure change un peu d'un écran à l'autre.
Il n'y a ni son ni export vidéo : pour filmer en pleine définition, ajoute le fichier dans OBS comme source Navigateur de 1080 × 1920.
~~~~
