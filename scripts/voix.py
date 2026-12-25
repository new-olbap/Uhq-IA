"""python scripts/voix.py <numéro> : dit la voix off de contenu/video-<numéro>.ts et relève le moment de chaque mot.

Écrit public/voix/video-<numéro>.wav et .json. Les modèles (libres de droits) sont dans travail/modeles, voir le README."""
import hashlib
import json
import os
import re
import subprocess
import sys

import espeakng_loader
import numpy as np
import soundfile
import torch
import torchaudio
from phonemizer.backend.espeak.wrapper import EspeakWrapper
from transformers import Wav2Vec2ForCTC

EspeakWrapper.set_library(str(espeakng_loader.get_library_path()))
EspeakWrapper.set_data_path(str(espeakng_loader.get_data_path()))
from misaki import espeak  # noqa: E402 : après le réglage d'espeak

VOXCPM = 'travail/modeles/voxcpm2'
OREILLE = 'travail/modeles/wav2vec2-french-phonemizer'
MODELE = 'scripts/voix.wav'  # trois secondes d'une voix inventée : toutes les vidéos gardent son timbre et son ton
MODELE_DIT = "Écris un message à mon client. L'IA doit deviner tout le reste."
F = 48000  # échantillons par seconde
GRAINES = [61, 62, 63, 64]  # quatre lectures au plus : on relit tant qu'une phrase est mal dite ou trop longue
FAUX = 3  # sons différents de ceux attendus : jusque-là, c'est la façon de parler (« dis c'que tu veux »)
RETARD = 0.043  # secondes : l'oreille entend un son un peu après son début (médiane sur 293 mots dont le moment est connu)
POLI = 'highpass=f=70,acompressor=threshold=0.09:ratio=2.5:attack=5:release=90:makeup=2.9,alimiter=limit=0.7:level=0:latency=1'  # une voix égale, qui passe devant les bruitages
SIGNE = re.compile(r'[ˈˌ]?([^ˈˌ .,:?!])')  # un son, et l'accent tonique qui le précède

DIT = {r'\bvague\b': 'vag', r'\bchatbot\b': 'tchatbot'}  # les mots que la voix lit mal, écrits comme on les dit
LU = {r'\bIA\b': 'i a', r'\bprompt': 'prompte', r'\bchatbot\b': 'tchatbotte', r'\bskill\b': 'skil'}  # les mêmes, pour la règle qui donne les sons


def remplace(texte, mots):
    for ecrit, dit in mots.items():
        texte = re.sub(ecrit, dit, texte)
    return texte


def phonemes(texte, g=espeak.EspeakG2P(language='fr-fr')):
    r = g(remplace(re.sub(r'^(Un|Deux|Trois)\.', r'\1 !', texte), LU))  # sinon le chiffre se colle à la suite
    return r if isinstance(r, str) else r[0]


def lecture(texte, graine):
    """Tout le texte d'une traite, pour que le ton s'enchaîne. Gardé dans travail : un texte inchangé n'est pas redit."""
    texte = remplace(texte, DIT)
    ici = f"travail/lectures/{hashlib.sha1(open(MODELE, 'rb').read() + texte.encode()).hexdigest()[:12]}-{graine}.wav"
    if not os.path.exists(ici):
        from voxcpm import VoxCPM  # lourd : chargé seulement s'il faut parler

        global moteur
        moteur = globals().get('moteur') or VoxCPM(VOXCPM, enable_denoiser=False, optimize=False, device='cpu')
        torch.manual_seed(graine)
        x = moteur.generate(text=' ' + texte, reference_wav_path=MODELE, prompt_wav_path=MODELE, prompt_text=MODELE_DIT)
        os.makedirs('travail/lectures', exist_ok=True)
        soundfile.write(ici, x, F)
    return soundfile.read(ici, dtype='float32')[0]


def colle(e, t, blanc):
    """Alignement forcé : le premier et le dernier pas de chaque son de t dans e, la probabilité de chaque son à chaque pas."""
    n = 2 * len(t) + 1
    signe = np.full(n, blanc)
    signe[1::2] = t
    saut = np.zeros(n, dtype=bool)  # d'un son au suivant sans pause : permis s'ils sont différents
    saut[3::2] = signe[3::2] != signe[1:-2:2]
    d, venu = np.full(n, -np.inf), np.zeros((len(e), n), dtype=int)
    d[:2] = e[0, signe[:2]]
    for k in range(1, len(e)):
        c = np.stack([d, np.r_[-np.inf, d[:-1]], np.where(saut, np.r_[-np.inf, -np.inf, d[:-2]], -np.inf)])
        venu[k] = c.argmax(0)
        d = c.max(0) + e[k, signe]
    s = n - 1 if d[-1] > d[-2] else n - 2
    chemin = [s]
    for k in range(len(e) - 1, 0, -1):
        s -= venu[k, s]
        chemin.append(s)
    chemin = np.array(chemin[::-1])
    return [np.flatnonzero(chemin == 2 * i + 1)[[0, -1]] for i in range(len(t))]


def ecart(a, b):
    """Le nombre de sons qui diffèrent entre deux suites."""
    d = np.arange(len(b) + 1)
    for i, x in enumerate(a, 1):
        avant, d[0] = d.copy(), i
        for j, y in enumerate(b, 1):
            d[j] = min(avant[j] + 1, d[j - 1] + 1, avant[j - 1] + (x != y))
    return d[-1]


def parole(x):
    """Coupe les silences du début et de la fin. Rend aussi la place du premier son."""
    fort = np.flatnonzero(np.abs(x) > 0.02 * np.abs(x).max())
    debut = max(0, fort[0] - F // 100)
    x = x[debut : fort[-1] + int(0.08 * F)].copy()
    n = int(0.008 * F)
    x[:n] *= np.linspace(0, 1, n)
    x[-n:] *= np.linspace(1, 0, n)
    return x, debut


def apres_pause(x, mots):
    """Le mot qui suit une pause commence où le son revient : plus précis que l'oreille."""
    n = F // 200
    force = np.sqrt(np.mean(x[: len(x) // n * n].reshape(-1, n) ** 2, axis=1))
    bords = np.diff(np.concatenate([[1], force < 0.03 * force.max(), [0]]).astype(int))
    t = np.array([t for _, t in mots])
    for debut, fin in zip([-20, *np.flatnonzero(bords == 1)], np.flatnonzero(bords == -1)):
        k = np.abs(t - fin / 200).argmin()
        if fin - debut >= 20 and abs(t[k] - fin / 200) < 0.1:  # une vraie pause dure au moins 0,1 s
            t[k] = fin / 200
    return [(m, float(t)) for (m, _), t in zip(mots, t)]


def moments(texte, ph, places):
    """Le début de chaque mot, en secondes : cherche les signes de chaque mot, lu seul, dans ceux de la phrase."""
    mots = [m for m in texte.split() if re.search(r'\w', m)]
    a = [(c, i) for i, m in enumerate(mots) for c in SIGNE.findall(phonemes(m))]
    b = [(m[1], places[m.start(1)] / F) for m in SIGNE.finditer(ph)]
    d = np.zeros((len(a) + 1, len(b) + 1))
    d[:, 0], d[0] = np.arange(len(a) + 1), np.arange(len(b) + 1)
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            d[i, j] = min(d[i - 1, j] + 1, d[i, j - 1] + 1, d[i - 1, j - 1] + (a[i - 1][0] != b[j - 1][0]))
    debut, i, j = {}, len(a), len(b)
    while i and j:
        if d[i, j] == d[i - 1, j - 1] + (a[i - 1][0] != b[j - 1][0]):
            i, j = i - 1, j - 1
            debut[a[i][1]] = b[j][1]
        elif d[i, j] == d[i - 1, j] + 1:
            i -= 1
        else:
            j -= 1
    return [(m, debut[k]) for k, m in enumerate(mots)]


def decoupe(x, phrases, oreille, numeros):
    """Pour chaque phrase d'une lecture : son morceau de son, la place de chacun de ses signes, et ses sons mal dits."""
    y = torchaudio.functional.resample(torch.from_numpy(x), F, 16000)
    with torch.no_grad():
        e = torch.log_softmax(oreille(((y - y.mean()) / y.std())[None]).logits, -1)[0].numpy()
    pas, blanc, sons = len(x) / len(e), numeros['[PAD]'], {v: k for k, v in numeros.items()}
    ph = [phonemes(p) for p in phrases]
    signes = [(k, i) for k, p in enumerate(ph) for i, c in enumerate(p) if c in numeros]
    ou = dict(zip(signes, colle(e, [numeros[ph[k][i]] for k, i in signes], blanc)))
    force = np.convolve(x**2, np.ones(F // 10), 'same')
    bords = [0]
    for k in range(1, len(ph)):  # entre deux phrases, on coupe au moment le plus calme
        a, b = max(ou[s][1] for s in signes if s[0] == k - 1), min(ou[s][0] for s in signes if s[0] == k)
        a, b = int(a * pas), int(b * pas) + 1
        bords.append(a + int(np.argmin(force[a:b])))
    bords.append(len(x))
    for k, p in enumerate(ph):
        a, b = bords[k], bords[k + 1]
        places = np.full(len(p), b - a, dtype=float)
        for i in reversed(range(len(p))):  # un signe sans son (accent, espace) prend la place du suivant
            places[i] = ou[k, i][0] * pas - RETARD * F - a if (k, i) in ou else places[min(i + 1, len(p) - 1)]
        entendu = e[int(a / pas) : int(b / pas)].argmax(1)
        entendu = [sons[c] for c, avant in zip(entendu, [blanc, *entendu]) if c != avant and c != blanc and sons[c] != '|']
        yield x[a:b], places, ecart([c for c in p if c in numeros], entendu), ''.join(entendu)


def main(numero):
    js = f"import('./contenu/video-{numero}.ts').then((m) => console.log(JSON.stringify(m.default.voix)))"
    lignes = json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True, check=True).stdout)
    phrases = [ligne[1] for ligne in lignes]
    oreille, numeros = Wav2Vec2ForCTC.from_pretrained(OREILLE).eval(), json.load(open(f'{OREILLE}/vocab.json', encoding='utf8'))
    place = [b[0] - a[0] - 0.1 for a, b in zip(lignes, [*lignes[1:], [99]])]

    choix = [None] * len(lignes)
    for graine in GRAINES:
        for k, (x, places, faux, entendu) in enumerate(decoupe(lecture(' '.join(phrases), graine), phrases, oreille, numeros)):
            x, coupe = parole(x)
            autre = len(lignes[k]) > 2 and lignes[k][2] != graine  # la vidéo demande une lecture précise pour cette phrase
            essai = (autre, len(x) / F > place[k], faux, graine, x, places - coupe, entendu)
            choix[k] = min(choix[k] or essai, essai, key=lambda c: c[:4])
        if not any(autre or trop_long or faux > FAUX for autre, trop_long, faux, *_ in choix):
            break

    piste, mots = np.zeros(0, dtype=np.float32), []
    for (debut, texte, *_), (_, trop_long, _, graine, x, places, entendu), p in zip(lignes, choix, place):
        if trop_long:
            raise SystemExit(f'« {texte} » dure {len(x) / F:.1f} s, pour {p:.1f} s de place')
        ici = apres_pause(x, moments(texte, phonemes(texte), places))
        assert all(a < b for (_, a), (_, b) in zip(ici, ici[1:])), f'mots dans le désordre : {ici}'
        mots += [{'mot': m, 't': round(debut + t, 2)} for m, t in ici]
        x *= 10 ** ((-20 - torchaudio.functional.loudness(torch.from_numpy(x)[None], F).item()) / 20)  # toutes aussi fortes à l'oreille
        piste = np.concatenate([piste, np.zeros(int(debut * F) - len(piste), dtype=np.float32), x])
        print(f'{debut:5.1f} à {debut + len(x) / F:5.1f} s  {texte}\n      lecture {graine}, entendu : {entendu}')  # si les sons s'éloignent du texte, corriger DIT
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(F), '-ac', '1', '-i', '-', '-af', POLI, '-c:a', 'pcm_s16le', f'public/voix/video-{numero}.wav'],
                   input=np.tanh(piste).astype('<f4').tobytes(), check=True)
    json.dump(mots, open(f'public/voix/video-{numero}.json', 'w'), ensure_ascii=False)


if __name__ == '__main__':
    main(sys.argv[1])
