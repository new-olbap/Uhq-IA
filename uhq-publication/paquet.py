# Fabrique le zip à donner : l'agent et les six vidéos. python3 paquet.py <sortie.zip>
import json, pathlib, subprocess, sys, zipfile

agent = pathlib.Path(__file__).resolve().parent
depot = agent.parent
NOMS = ['01-prompt-vague', '02-une-phrase-en-plus', '03-tout-reexpliquer', '04-agent-pas-chatbot', '05-quarante-messages', '06-video-dun-prompt']
TEXTES = ['agent.mjs', 'guide.mjs', 'demarrer.cmd', 'etat.cmd', 'pause.cmd', 'reprendre.cmd', 'reglages.json', 'LISEZMOI.txt']

# seulement ce qui est enregistré dans git : jamais un .env ou un journal d'essai
git = lambda *mots: subprocess.run(['git', '-C', depot, *mots], capture_output=True, text=True, check=True).stdout
assert {f'uhq-publication/{f}' for f in TEXTES + ['logo.png']} <= set(git('ls-files', 'uhq-publication').split())
assert not git('status', '--short', 'uhq-publication', 'livraison'), 'des fichiers ne sont pas enregistrés'
reglages = json.loads((agent / 'reglages.json').read_text('utf8'))
assert reglages['mode'] == 'test' and reglages['regard_ia'] is False and reglages['pause'] is False and reglages['nouvelles_videos'] is True, reglages

with zipfile.ZipFile(sys.argv[1], 'w') as z:
    for f in TEXTES:
        t = (agent / f).read_bytes().replace(b'\r\n', b'\n')
        if not f.endswith('.mjs'):
            t = t.replace(b'\n', b'\r\n')
        if f.endswith('.cmd'):
            t.decode('ascii')
        z.writestr(zipfile.ZipInfo.from_file(agent / f, f), t, zipfile.ZIP_DEFLATED)
    z.write(agent / 'logo.png', 'logo.png')
    for i, nom in enumerate(NOMS, 1):
        for f in sorted((depot / f'livraison/video-{i}').iterdir()):
            z.write(f, f'videos-pretes/{nom}/{f.name}')
