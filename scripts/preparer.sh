#!/bin/bash
# bash scripts/preparer.sh : installe tout ce qu'il faut pour fabriquer une vidéo, sur un Linux neuf (Ubuntu, x86-64) avec 10 Go de disque libres.
# À relancer sans risque, même après une coupure.
set -euo pipefail
cd "$(dirname "$0")/.."

# Les images. Mesa calcule la 3D sans carte graphique.
apt-get update -qq
apt-get install -y -qq ffmpeg bzip2 libegl1 libegl-mesa0 libgl1-mesa-dri >/dev/null
[ -e node_modules/.package-lock.json ] || npm ci --no-audit --no-fund

# La voix. Les versions exactes de chaque outil : c'est ce qui garde la même voix d'une vidéo à l'autre.
# PyTorch vient de conda-forge, car celui de pip apporte des gigaoctets d'outils pour carte graphique.
if [ ! -e travail/modeles/pret ]; then
  mkdir -p travail/modeles
  curl -fsSL --retry 4 -o travail/micromamba.tar.bz2 https://conda.anaconda.org/conda-forge/linux-64/micromamba-2.10.0-1.tar.bz2
  echo 'ac4e93e4e20c41525042e7c789efc6a3a615a954dfed52afebe83ddafe4199ad  travail/micromamba.tar.bz2' | sha256sum -c --quiet
  tar -xjf travail/micromamba.tar.bz2 -C travail bin/micromamba
  travail/bin/micromamba create -y -q -r travail/micromamba -p travail/python -f scripts/voix-conda.txt
  travail/python/bin/python -m pip install -q --no-input --root-user-action=ignore --no-deps -r scripts/voix-pip.txt
  # Hugging Face refuse les demandes trop rapprochées (erreur 429) : une minute plus tard, on reprend là où on en était.
  hf() {
    for _ in 1 2 3 4 5; do
      travail/python/bin/hf download "$1" --revision "$2" --local-dir "travail/modeles/$3" --exclude pytorch_model.bin --max-workers 2 --quiet && return
      sleep 60
    done
    return 1
  }
  hf openbmb/VoxCPM2 7936080b41163874f38610f46f438e2c0757f9fd voxcpm2
  hf Cnam-LMSSC/wav2vec2-french-phonemizer 12cd9dbad43d19ccebfe89041a7aad2df7133230 wav2vec2-french-phonemizer
  sed -i 's/bfloat16/float32/' travail/modeles/voxcpm2/config.json # sans carte graphique, bfloat16 est lent
  touch travail/modeles/pret
fi
echo 'Tout est prêt.'
