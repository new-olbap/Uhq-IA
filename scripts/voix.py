"""python scripts/voix.py <numéro> : dit la voix off de contenu/video-<numéro>.ts et relève le moment de chaque mot.

Écrit public/voix/video-<numéro>.wav et .json. Les modèles (libres de droits) sont dans travail/modeles, voir le README."""
import json
import re
import subprocess
import sys
import unicodedata

import espeakng_loader
import numpy as np
import sherpa_onnx
from phonemizer.backend.espeak.wrapper import EspeakWrapper

EspeakWrapper.set_library(str(espeakng_loader.get_library_path()))
EspeakWrapper.set_data_path(str(espeakng_loader.get_data_path()))
from misaki import espeak  # noqa: E402 : après le réglage d'espeak

KOKORO = 'travail/modeles/kokoro-multi-lang-v1_0'
PARAKEET = 'travail/modeles/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8'
VOIX = 30  # ff_siwis, la voix française de Kokoro
VITESSES = [1.02, 1.1, 1.18, 1.26]  # la première qui tient dans la place prévue
POLI = 'highpass=f=70,acompressor=threshold=0.09:ratio=3:attack=4:release=90:makeup=2.4'  # une voix égale, qui passe devant les bruitages : −16 LUFS en stéréo
PAUSE = 0.28  # secondes entre deux phrases : seule, la voix les enchaîne trop vite

# Les mots que la règle française lit mal, écrits comme on les dit.
DIT = {r"\bIA\b": 'i a', r'\bprompt': 'prompte', r'\bchatbot\b': 'tchatbotte', r'\bskill\b': 'skil'}
CHIFFRES = {'1': 'un', '2': 'deux', '3': 'trois', '5': 'cinq', '30': 'trente', '40': 'quarante'}


def phonemes(texte, g=espeak.EspeakG2P(language='fr-fr')):
    for ecrit, dit in DIT.items():
        texte = re.sub(ecrit, dit, texte)
    r = g(re.sub(r'^(Un|Deux|Trois)\.', r'\1 !', texte))  # sinon le chiffre se colle à la suite
    return (r if isinstance(r, str) else r[0]).replace('ˈi ˈa', 'ijˈa').replace('i ˈa', 'ijˈa').replace('ˈi a', 'ijˈa').replace('mˈɛm ijˈa', 'mˈɛm ˈi a')


def parole(x, f, seuil=0.02):
    """Coupe les silences du début et de la fin."""
    fort = np.where(np.abs(x) > seuil * np.abs(x).max())[0]
    x = x[max(0, fort[0] - int(0.01 * f)) : fort[-1] + int(0.08 * f)].copy()
    n = int(0.008 * f)
    x[:n] *= np.linspace(0, 1, n)
    x[-n:] *= np.linspace(1, 0, n)
    actif = np.abs(x) > 0.05 * np.abs(x).max()
    return x * 0.11 / np.sqrt(np.mean(x[actif] ** 2))  # toutes les phrases à la même force


def silences(x, f, seuil=0.1):
    """Les silences à l'intérieur d'une phrase : [début, fin], en centièmes de seconde."""
    n = int(0.01 * f)
    force = np.array([np.sqrt(np.mean(x[i : i + n] ** 2)) for i in range(0, len(x) - n, n)])
    creux = np.flatnonzero(np.diff(np.concatenate([[0], force < seuil * force.max(), [0]]))).reshape(-1, 2)
    return [c for c in creux if c[0] > 0 and c[1] < len(force) and c[1] - c[0] >= 3]


def respire(x, f, ph):
    """Allonge le petit silence qui sépare deux phrases, sans toucher à la voix."""
    n, creux, coupes = int(0.01 * f), silences(x, f), []
    for m in re.finditer(r'[.?!] ', ph):
        attendu = len(x) / n * m.start() / len(ph)
        # Le plus long des silences proches : un « ch » ou un « p » en cache un aussi, plus court.
        a, b = max((c for c in creux if abs((c[0] + c[1]) / 2 - attendu) < 45), key=lambda c: c[1] - c[0])
        coupes.append((int((a + b) / 2) * n, max(0, int(PAUSE * f) - (b - a) * n)))
    for ou, combien in reversed(coupes):
        x = np.concatenate([x[:ou], np.zeros(combien, dtype=np.float32), x[ou:]])
    return x


def simple(t):
    t = re.sub(r'\d+', lambda m: CHIFFRES.get(m[0], m[0]), t.lower())
    return [c for c in unicodedata.normalize('NFD', t) if c.isalnum()]


def moments(texte, morceaux, duree):
    """Aligne les lettres écrites sur les lettres entendues, et rend le début de chaque mot en secondes."""
    mots = [m for m in texte.split() if simple(m)]
    a = [(c, i) for i, m in enumerate(mots) for c in simple(m)]
    b = []
    for (m, t), (_, fin) in zip(morceaux, [*morceaux[1:], ('', duree)]):
        l = simple(m)
        b += [(c, t + (fin - t) * k / len(l)) for k, c in enumerate(l)]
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
    return [(m, debut.get(k)) for k, m in enumerate(mots)]


def main(numero):
    source = f'contenu/video-{numero}.ts'
    js = f"import('./{source}').then((m) => console.log(JSON.stringify(m.default.voix)))"
    lignes = json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True, check=True).stdout)

    voix = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(
        kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(model=f'{KOKORO}/model.onnx', voices=f'{KOKORO}/voices.bin', tokens=f'{KOKORO}/tokens.txt', data_dir=f'{KOKORO}/espeak-ng-data'), num_threads=2)))
    connus = {l.split(' ')[0] or ' ' for l in open(f'{KOKORO}/tokens.txt', encoding='utf8') if l.strip('\n')}
    oreille = sherpa_onnx.OfflineRecognizer.from_transducer(
        encoder=f'{PARAKEET}/encoder.int8.onnx', decoder=f'{PARAKEET}/decoder.int8.onnx', joiner=f'{PARAKEET}/joiner.int8.onnx', tokens=f'{PARAKEET}/tokens.txt', num_threads=2, model_type='nemo_transducer')

    piste, mots, f = np.zeros(0, dtype=np.float32), [], 24000
    for (debut, texte), (suivant, _) in zip(lignes, [*lignes[1:], (99, '')]):
        ph = phonemes(texte)
        assert set(ph) <= connus, f'phonèmes inconnus : {set(ph) - connus}'
        for vitesse in VITESSES:
            g = sherpa_onnx.GenerationConfig()
            g.sid, g.speed, g.tokens = VOIX, vitesse, [list(ph)]
            a = voix.generate('', g)
            f = a.sample_rate
            x = respire(parole(np.array(a.samples, dtype=np.float32), f), f, ph)
            if debut + len(x) / f < suivant - 0.1:
                break
        else:
            raise SystemExit(f'« {texte} » ne tient pas avant la phrase suivante')

        # L'oreille avance par pas de 80 ms : on la décale huit fois de 10 ms et on garde le milieu, à moins d'une image près.
        ecoutes = []
        for avant in np.arange(0.5, 0.575, 0.01):
            s = oreille.create_stream()
            s.accept_waveform(f, np.concatenate([np.zeros(int(avant * f), dtype=np.float32), x, np.zeros(f // 2, dtype=np.float32)]))
            oreille.decode_stream(s)
            ecoutes.append(moments(texte, [(m, max(0, t - avant)) for m, t in zip(s.result.tokens, s.result.timestamps)], len(x) / f))
        ici = np.nanmedian(np.array([[t for _, t in e] for e in ecoutes], dtype=float), axis=0)
        assert not np.isnan(ici).any(), f'mot introuvable dans « {s.result.text} » : {ecoutes[-1]}'
        # Après une pause, l'oreille se trompe parfois de 0,2 s : le mot commence là où la voix reprend.
        reprises = np.array([c[1] / 100 for c in silences(x, f, 0.03) if c[1] - c[0] >= 10])
        for k in range(1, len(ici)):
            if ecoutes[-1][k - 1][0][-1] in '.,:?!' and len(reprises) and np.abs(reprises - ici[k]).min() < 0.3:
                ici[k] = reprises[np.abs(reprises - ici[k]).argmin()]
        assert (np.diff(ici) >= 0).all(), f'mots dans le désordre : {ici}'
        mots += [{'mot': m, 't': round(debut + float(t), 2)} for (m, _), t in zip(ecoutes[-1], ici)]

        piste = np.concatenate([piste, np.zeros(int(debut * f) - len(piste), dtype=np.float32), x])
        print(f'{debut:5.1f} à {debut + len(x) / f:5.1f} s  {texte}\n      entendu : {s.result.text}')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(f), '-ac', '1', '-i', '-', '-af', POLI, '-c:a', 'pcm_s16le', f'public/voix/video-{numero}.wav'],
                   input=np.tanh(piste * 1.1).astype('<f4').tobytes(), check=True)
    json.dump(mots, open(f'public/voix/video-{numero}.json', 'w'), ensure_ascii=False)


main(sys.argv[1])
