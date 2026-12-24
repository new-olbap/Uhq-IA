"""python scripts/voix.py <numéro> : dit la voix off de contenu/video-<numéro>.ts et relève le moment de chaque mot.

Écrit public/voix/video-<numéro>.wav et .json. Les modèles (libres de droits) sont dans travail/modeles, voir le README."""
import json
import re
import subprocess
import sys

import espeakng_loader
import numpy as np
import onnxruntime
import sherpa_onnx
from phonemizer.backend.espeak.wrapper import EspeakWrapper

EspeakWrapper.set_library(str(espeakng_loader.get_library_path()))
EspeakWrapper.set_data_path(str(espeakng_loader.get_data_path()))
from misaki import espeak  # noqa: E402 : après le réglage d'espeak

KOKORO = 'travail/modeles/kokoro-multi-lang-v1_0'
PARAKEET = 'travail/modeles/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8'
VOIX = 30  # ff_siwis, la voix française de Kokoro
F = 24000  # échantillons par seconde
VITESSES = [1.02, 1.1, 1.18, 1.26]  # la première qui tient dans la place prévue
POLI = 'highpass=f=70,acompressor=threshold=0.09:ratio=3:attack=4:release=90:makeup=2.4'  # une voix égale, qui passe devant les bruitages : −16 LUFS en stéréo
PAUSE = 0.28  # secondes entre deux phrases : seule, la voix les enchaîne trop vite
SIGNE = re.compile(r'[ˈˌ]?([^ˈˌ .,:?!])')  # un son, et l'accent tonique qui le précède

# Les mots que la règle française lit mal, écrits comme on les dit.
DIT = {r"\bIA\b": 'i a', r'\bprompt': 'prompte', r'\bchatbot\b': 'tchatbotte', r'\bskill\b': 'skil'}


def phonemes(texte, g=espeak.EspeakG2P(language='fr-fr')):
    for ecrit, dit in DIT.items():
        texte = re.sub(ecrit, dit, texte)
    r = g(re.sub(r'^(Un|Deux|Trois)\.', r'\1 !', texte))  # sinon le chiffre se colle à la suite
    return (r if isinstance(r, str) else r[0]).replace('ˈi ˈa', 'ijˈa').replace('i ˈa', 'ijˈa').replace('ˈi a', 'ijˈa').replace('mˈɛm ijˈa', 'mˈɛm ˈi a')


def trous(vide):
    """Les suites de vrais : [début, fin]."""
    return np.flatnonzero(np.diff(np.concatenate([[0], vide, [0]]))).reshape(-1, 2)


def dit(kokoro, signes, styles, ph, vitesse):
    """Le son de la phrase, et la place de chaque signe de `ph` dans ce son : le modèle donne la durée de chacun."""
    x, places = np.zeros(0, dtype=np.float32), []
    for bout in re.findall(r'.{4,}?[.,:?!]|.+$', ph):  # chaque bout à part : d'un trait, la voix avale les pauses
        a, durees = kokoro.run(None, {'tokens': [[0, *[signes[c] for c in bout], 0]], 'style': styles[len(bout)], 'speed': np.array([vitesse], dtype=np.float32)})
        ou = np.maximum(0, np.cumsum(durees)[:-2] * 600 - 1800)  # 600 échantillons par pas, et le son part 3 pas avant : comme dans le code de Kokoro
        ou[len(bout) - len(bout.lstrip())] = np.argmax(np.abs(a) > 0.02 * np.abs(a).max())  # le premier : là où on entend la voix
        garde = np.ones(len(a), dtype=bool)
        for i, j in trous(np.abs(a) <= 0.01):
            if j - i >= 0.2 * F:  # Kokoro met de longs silences autour de chaque bout : un cinquième suffit
                garde[i + (j - i) // 5 : j] = False
        places += [len(x) + garde[:o].sum() for o in ou]
        x = np.concatenate([x, a[garde]])
    return x, np.array(places)


def parole(x, places):
    """Coupe les silences du début et de la fin."""
    fort = np.flatnonzero(np.abs(x) > 0.02 * np.abs(x).max())
    debut = max(0, fort[0] - F // 100)
    x = x[debut : fort[-1] + int(0.08 * F)].copy()
    n = int(0.008 * F)
    x[:n] *= np.linspace(0, 1, n)
    x[-n:] *= np.linspace(1, 0, n)
    actif = np.abs(x) > 0.05 * np.abs(x).max()
    return x * 0.11 / np.sqrt(np.mean(x[actif] ** 2)), np.maximum(0, places - debut)  # toutes les phrases à la même force


def respire(x, places, ph):
    """Allonge le petit silence qui sépare deux phrases, sans toucher à la voix."""
    n = F // 100
    force = np.sqrt(np.mean(x[: len(x) // n * n].reshape(-1, n) ** 2, axis=1))
    creux = trous(force < 0.1 * force.max())
    for m in reversed(list(re.finditer(r'[.?!] ', ph))):
        a, b = min(creux, key=lambda c: abs(c[1] * n - places[m.end() - 1]))  # celui qui finit là où la phrase suivante commence
        ou, combien = (a + b) // 2 * n, max(0, int(PAUSE * F) - (b - a) * n)
        x = np.concatenate([x[:ou], np.zeros(combien, dtype=np.float32), x[ou:]])
        places[m.end() :] += combien
    return x, places


def moments(texte, ph, places):
    """Le début de chaque mot, en secondes : cherche les signes de chaque mot, lu seul, dans ceux de la phrase."""
    mots = [m for m in texte.split() if re.search(r'\w', m)]
    a = [(c, i) for i, m in enumerate(mots) for c in SIGNE.findall(phonemes(m))]
    b = [(m[1], places[m.start()] / F) for m in SIGNE.finditer(ph)]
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


def main(numero):
    source = f'contenu/video-{numero}.ts'
    js = f"import('./{source}').then((m) => console.log(JSON.stringify(m.default.voix)))"
    lignes = json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True, check=True).stdout)

    kokoro = onnxruntime.InferenceSession(f'{KOKORO}/model.onnx')
    signes = {l.split(' ')[0] or ' ': int(l.split()[-1]) for l in open(f'{KOKORO}/tokens.txt', encoding='utf8') if l.strip('\n')}
    styles = np.fromfile(f'{KOKORO}/voices.bin', dtype=np.float32).reshape(-1, 510, 1, 256)[VOIX]
    oreille = sherpa_onnx.OfflineRecognizer.from_transducer(
        encoder=f'{PARAKEET}/encoder.int8.onnx', decoder=f'{PARAKEET}/decoder.int8.onnx', joiner=f'{PARAKEET}/joiner.int8.onnx', tokens=f'{PARAKEET}/tokens.txt', num_threads=2, model_type='nemo_transducer')

    piste, mots = np.zeros(0, dtype=np.float32), []
    for (debut, texte), (suivant, _) in zip(lignes, [*lignes[1:], (99, '')]):
        ph = phonemes(texte)
        for vitesse in VITESSES:
            x, places = respire(*parole(*dit(kokoro, signes, styles, ph, vitesse)), ph)
            if debut + len(x) / F < suivant - 0.1:
                break
        else:
            raise SystemExit(f'« {texte} » ne tient pas avant la phrase suivante')
        ici = moments(texte, ph, places)
        assert all(a < b for (_, a), (_, b) in zip(ici, ici[1:])), f'mots dans le désordre : {ici}'
        mots += [{'mot': m, 't': round(debut + t, 2)} for m, t in ici]
        piste = np.concatenate([piste, np.zeros(int(debut * F) - len(piste), dtype=np.float32), x])

        s = oreille.create_stream()  # une machine réécoute : si « entendu » s'éloigne du texte, corriger DIT
        s.accept_waveform(F, np.concatenate([np.zeros(F // 2, dtype=np.float32), x, np.zeros(F // 2, dtype=np.float32)]))
        oreille.decode_stream(s)
        print(f'{debut:5.1f} à {debut + len(x) / F:5.1f} s  {texte}\n      entendu : {s.result.text}')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(F), '-ac', '1', '-i', '-', '-af', POLI, '-c:a', 'pcm_s16le', f'public/voix/video-{numero}.wav'],
                   input=np.tanh(piste * 1.1).astype('<f4').tobytes(), check=True)
    json.dump(mots, open(f'public/voix/video-{numero}.json', 'w'), ensure_ascii=False)


main(sys.argv[1])
