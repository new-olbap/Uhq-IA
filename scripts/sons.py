"""Fabrique les bruitages dans public/sons. Tout est synthétisé ici : rien à créditer, rien à acheter.

Chaque son a un pic connu (PICS dans src/sons.tsx) : c'est ce pic qui tombe sur l'image du mouvement.
"""
import wave
from pathlib import Path

import numpy as np

SR = 48000
SORTIE = Path(__file__).parent.parent / "public/sons"
alea = np.random.default_rng(7)


def temps(duree):
    return np.arange(int(SR * duree)) / SR


def bruit_filtre(duree, freq, largeur):
    """Bruit dans une bande de fréquences qui bouge : freq et largeur sont des fonctions du temps (s)."""
    n, pas = 2048, 512
    total = int(SR * duree)
    source = alea.standard_normal(total + 2 * n)
    sortie = np.zeros(total + 2 * n)
    fenetre = np.hanning(n)
    f = np.fft.rfftfreq(n, 1 / SR)
    for i in range(0, total + n, pas):
        t = max(0, (i - n / 2) / SR)
        spectre = np.fft.rfft(source[i : i + n] * fenetre)
        spectre *= np.exp(-0.5 * ((f - freq(t)) / largeur(t)) ** 2) / (1 + (140 / np.maximum(f, 1)) ** 4)  # sans grondement
        sortie[i : i + n] += np.fft.irfft(spectre) * fenetre
    return sortie[n : n + total]


def cloche(t, pic, montee, descente):
    """Enveloppe qui monte jusqu'au pic puis redescend."""
    return np.exp(-(((t - pic) / np.where(t < pic, montee, descente)) ** 2))


def souffle(duree, pic, montee, descente, notes, balayage=0):
    """notes : hauteur en Hz au début, au pic et à la fin. balayage : passe de gauche à droite."""
    t = temps(duree)
    freq = lambda s: np.exp(np.interp(s, [0, pic, duree], np.log(notes)))
    largeur = lambda s: 0.5 * freq(s)
    commun = bruit_filtre(duree, freq, largeur)
    voies = np.stack([0.75 * commun + 0.5 * bruit_filtre(duree, freq, largeur) for _ in range(2)], 1)
    cote = balayage * np.sin(np.clip((t - pic) / 0.3, -1, 1) * np.pi / 2)
    return voies * np.stack([1 - cote, 1 + cote], 1) * cloche(t, pic, montee, descente)[:, None]


def frappe(corps, brillance):
    t = temps(0.09)
    touche = bruit_filtre(0.09, lambda s: brillance, lambda s: 900) * np.exp(-t / 0.004)
    bois = np.sin(2 * np.pi * corps * t) * np.exp(-t / 0.014)
    relache = np.roll(touche, int(0.038 * SR)) * 0.25
    relache[: int(0.038 * SR)] = 0
    return touche / abs(touche).max() * 0.7 + bois * 0.55 + relache


def clic():
    t = temps(0.08)
    attaque = bruit_filtre(0.08, lambda s: 3800, lambda s: 1500) * np.exp(-t / 0.0025)
    return attaque / abs(attaque).max() + 0.5 * np.sin(2 * np.pi * 1850 * t) * np.exp(-t / 0.009)


def pose():
    # L'harmonique vers 200 Hz garde la pose audible sur un haut-parleur de téléphone.
    t = temps(0.4)
    phase = 2 * np.pi * np.cumsum(52 + 70 * np.exp(-t / 0.035)) / SR
    choc = bruit_filtre(0.4, lambda s: 180, lambda s: 140) * np.exp(-t / 0.02)
    return np.sin(phase) * np.exp(-t / 0.11) + 0.45 * np.sin(3 * phase) * np.exp(-t / 0.05) + 0.6 * choc / abs(choc).max()


def note(freq):
    t = temps(1.6)
    son = sum(a * np.sin(2 * np.pi * freq * r * t) * np.exp(-t / d) for r, a, d in [(1, 1, 0.42), (2, 0.18, 0.3), (3.98, 0.22, 0.09), (9.1, 0.06, 0.03)])
    son *= np.minimum(1, t / 0.002)
    salle = alea.standard_normal((int(SR * 0.9), 2)) * np.exp(-temps(0.9) / 0.22)[:, None]
    n = 2 ** int(np.ceil(np.log2(len(son) + len(salle))))
    echo = np.fft.irfft(np.fft.rfft(son, n)[:, None] * np.fft.rfft(salle, n, axis=0), n, axis=0)[: len(son)]
    return son[:, None] + 0.35 * echo / abs(echo).max()


def carte(corps):
    """Une carte qu'on pose : un claquement de papier et un petit corps."""
    t = temps(0.16)
    papier = bruit_filtre(0.16, lambda s: 1500, lambda s: 1100) * np.exp(-t / 0.012)
    return papier / abs(papier).max() * 0.8 + 0.7 * np.sin(2 * np.pi * corps * t) * np.exp(-t / 0.03)


def corde():
    """Une corde qui se détend : la note tremble et retombe."""
    t = temps(0.9)
    phase = 2 * np.pi * np.cumsum(150 + 70 * np.exp(-t / 0.1) + 16 * np.sin(2 * np.pi * 11 * t) * np.exp(-t / 0.25)) / SR
    return (np.sin(phase) + 0.4 * np.sin(2 * phase) + 0.2 * np.sin(3 * phase)) * np.exp(-t / 0.2)


def accord(*notes):
    """Des notes claires qui se suivent de 80 ms : `accord(a, b)` monte si b est plus haut."""
    pas = int(0.08 * SR)
    sons = [note(n) for n in notes]
    total = np.zeros((len(sons[0]) + pas * len(sons), 2))
    for i, son in enumerate(sons):
        total[i * pas : i * pas + len(son)] += son * (1 - 0.18 * i)
    return total


def froisse():
    """Du papier qu'on froisse : des craquements serrés, puis de plus en plus rares."""
    t = temps(0.8)
    craque = sum(alea.random() ** 2 * np.where(t > d, np.exp(-(t - d) / alea.uniform(0.002, 0.012)), 0) for d in np.clip(alea.gamma(3, 0.075, 90), 0, 0.7))
    return bruit_filtre(0.8, lambda s: 3000, lambda s: 2000) * (craque + 0.15) * cloche(t, 0.18, 0.1, 0.24)


def ecrire(nom, son, force=1):
    """force : à pic égal, un son qui dure s'entend bien plus fort qu'un clic et couvrirait la voix."""
    son = np.atleast_2d(son.T).T
    if son.shape[1] == 1:
        son = np.repeat(son, 2, 1)
    fondu = int(0.004 * SR)
    son[-fondu:] *= np.linspace(1, 0, fondu)[:, None]
    son = son / abs(son).max() * 0.9 * force
    with wave.open(str(SORTIE / f"{nom}.wav"), "wb") as f:
        f.setnchannels(2), f.setsampwidth(2), f.setframerate(SR)
        f.writeframes((son * 32767).astype("<i2").tobytes())
    print(f"{nom:14} {len(son) / SR:.2f} s   pic à {np.argmax(abs(son).max(1)) / SR:.3f} s")


SORTIE.mkdir(parents=True, exist_ok=True)
ecrire("plonge", souffle(0.9, 0.42, 0.16, 0.17, [300, 1500, 600]))
ecrire("aspire", souffle(0.8, 0.62, 0.26, 0.05, [350, 2600, 2600]))
ecrire("recule", souffle(0.8, 0.22, 0.08, 0.24, [1700, 1100, 350]))
ecrire("tourne", souffle(0.8, 0.38, 0.15, 0.17, [500, 1900, 600], balayage=0.7), 0.4)
for i, haut in enumerate([2000, 2500, 3100]):
    ecrire(f"jaillit-{i}", souffle(0.45, 0.12, 0.045, 0.12, [700, haut, 900]), 0.5)
ecrire("clic", clic())
ecrire("pose", pose())
ecrire("note", note(784), 0.3)
for i, (corps, brillance) in enumerate([(250, 2600), (285, 3100), (230, 2300), (310, 2850), (265, 3500)]):
    ecrire(f"frappe-{i}", frappe(corps, brillance))
ecrire("houle", souffle(1.5, 0.6, 0.32, 0.42, [260, 620, 300]))
ecrire("maree", souffle(1.3, 0.55, 0.26, 0.34, [160, 900, 240]) + 0.5 * souffle(1.3, 0.55, 0.2, 0.3, [600, 2400, 700], balayage=0.4))
ecrire("titre", souffle(0.3, 0.05, 0.02, 0.06, [900, 1700, 700]))
ecrire("trait", souffle(0.9, 0.35, 0.2, 0.2, [1500, 3400, 2000], balayage=0.5), 0.45)
ecrire("tranche", souffle(0.5, 0.16, 0.05, 0.09, [900, 4800, 1500], balayage=0.8))
for i, corps in enumerate([190, 230, 210, 260]):
    ecrire(f"carte-{i}", carte(corps))
ecrire("corde", corde(), 0.35)
ecrire("valide", accord(784, 1175), 0.5)
ecrire("froisse", froisse(), 0.7)
