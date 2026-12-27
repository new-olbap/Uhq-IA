"""Tests sans Internet : vraies vidéos fabriquées par ffmpeg, faux Buffer. Lancer : python test_agent.py -v"""
import io
import json
import shutil
import subprocess
import tempfile
import threading
import unittest
from contextlib import redirect_stdout
from datetime import datetime, timedelta
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from unittest import mock
from zoneinfo import ZoneInfo

import agent

PARIS = ZoneInfo("Europe/Paris")
VIDEOS = Path(tempfile.mkdtemp())


def fabriquer(nom, image="testsrc2=s=1080x1920:r=10", son="sine=f=440", duree=6, *options):
    f = VIDEOS / f"{nom}.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", image, *(["-f", "lavfi", "-i", son] if son else []),
                    "-t", str(duree), "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-c:a", "aac",
                    *options, str(f)], check=True)
    return f


class FauxBuffer:
    """Répond comme l'API documentée de Buffer."""

    def __init__(self):
        self.posts, self.envois, self.creations, self.requetes = [], 0, 0, 0
        self.compte, self.panne, self.refus, self.alterer = "uhq.ia", None, None, {}
        self.type_instagram, self.cible = "business", ("tiktok", "instagram")  # cible : réseaux touchés par la panne ou le refus

    def http(self, url, corps, entetes, essais=3):
        if url == agent.ENVOI:
            assert corps.stat().st_size == int(entetes["Upload-Length"])
            self.envois += 1
            return {"id": f"asset{self.envois}", "status": "ready"}
        self.requetes += 1
        q = json.loads(corps)
        return {"data": self.graphql(q["query"], q["variables"])}

    def graphql(self, q, v):
        if "account{" in q:
            return {"account": {"organizations": [{"id": "org"}]}}
        if "channels(" in q:
            return {"channels": [{"id": service, "name": self.compte, "service": service, "type": self.type_instagram,
                                  "isDisconnected": False, "isLocked": False, "isQueuePaused": False}
                                 for service in ("instagram", "tiktok", "youtube")]}
        if "posts(" in q:
            debut = agent.lire_date(v["i"]["filter"]["dueAt"]["start"])
            return {"posts": {"edges": [{"node": p} for p in self.posts if agent.lire_date(p["dueAt"]) >= debut
                                        and p["channel"]["service"] in v["i"]["filter"]["channelIds"]],
                              "pageInfo": {"hasNextPage": False}}}
        if "createPost(" in q:
            i = v["i"]
            service = i["channelId"]
            meta, touche = i["metadata"][service], service in self.cible
            if touche and self.panne == "avant":
                raise agent.Reseau("coupure")
            if touche and self.refus:
                return {"createPost": {"__typename": self.refus, "message": "non"}}
            self.creations += 1
            post = {"id": f"post{self.creations}", "status": "scheduled", "dueAt": i["dueAt"], "text": i["text"],
                    "externalLink": None, "error": None, "channel": {"name": self.compte, "service": service},
                    "metadata": meta} | self.alterer
            self.posts.append(post)
            if touche and self.panne == "apres":
                raise agent.Reseau("coupure")
            if touche and self.panne == "plantage":
                raise KeyboardInterrupt
            return {"createPost": {"__typename": "PostActionSuccess", "post": {"id": post["id"]}}}
        if "post(" in q:
            return {"post": next(p for p in self.posts if p["id"] == v["i"])}
        raise AssertionError(q)


class Base(unittest.TestCase):
    reglages = {"mode_test": False, "automatique": True, "ia_active": True}

    def setUp(self):
        self.racine = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.racine)
        self.buffer, self.alertes = FauxBuffer(), []
        self.heure = datetime(2026, 12, 28, 10, 0, tzinfo=PARIS)
        self.avis = {"publiable": True, "raison": "", "legende": "", "hashtags": []}
        shutil.copy(Path(__file__).with_name("reglages.json"), self.racine)
        for cible, valeur in {"RACINE": self.racine, "ATTENTE_COPIE": 0, "ATTENTES_RESEAU": (0, 0), "http": self.buffer.http,
                              "notifier": self.alertes.append, "maintenant": lambda: self.heure,
                              "demander_ia": lambda d, t, legende, r: self.avis | {"legende": legende or self.avis["legende"]}}.items():
            p = mock.patch.object(agent, cible, valeur)
            p.start()
            self.addCleanup(p.stop)
        agent.preparer()
        agent.regler(**self.reglages)

    def deposer(self, nom, video="bonne", legende="Ton prompt est trop vague. Donne un rôle. Tu testes ? #ia #prompt #agentia"):
        d = self.racine / "a-poster" / nom
        d.mkdir()
        shutil.copyfile(VIDEOS / f"{video}.mp4", d / "video.mp4")
        if legende is not None:
            (d / "legende.txt").write_text(legende, encoding="utf-8")
        return d

    def passage(self, *args):
        self.sortie = io.StringIO()
        with redirect_stdout(self.sortie):
            return agent.main(list(args) or ["passage"])

    def dans(self, dossier):
        return sorted(d.name for d in (self.racine / dossier).iterdir())

    def etats(self):
        return [l["etat"] for l in agent.lire_journal()]


class ModeTest(Base):
    reglages = {}

    def test_rien_ne_part(self):
        self.deposer("01-bonne")
        self.deposer("02-copie")
        self.deposer("03-large", "horizontale")
        self.passage()
        self.assertIn("lundi 28/12/2026 à 18:30", self.sortie.getvalue())
        self.assertEqual((self.buffer.requetes, self.buffer.envois), (0, 0))
        self.assertEqual(self.dans("a-poster"), ["01-bonne"])
        self.assertEqual(self.dans("a-corriger"), ["02-copie", "03-large"])
        self.assertEqual([(l["nom"], l["etat"]) for l in agent.lire_journal()],
                         [("01-bonne", "test"), ("02-copie", "refusé"), ("03-large", "refusé")])


class Controles(Base):
    def refus(self, video):
        with self.assertRaises(agent.Refus) as e:
            agent.controler_video(VIDEOS / f"{video}.mp4")
        return str(e.exception)

    def test_videos_refusees(self):
        for video, attendu in {"horizontale": "1920 × 1080", "abimee": "abîmé", "coupee": "abîmé", "courte": "Durée",
                               "muette": "pas de son", "silence": "silencieux", "noire": "écran noir",
                               "figee": "figée"}.items():
            with self.subTest(video):
                self.assertIn(attendu, self.refus(video))

    def test_videos_acceptees(self):
        for video in ("bonne", "fin_figee"):
            with self.subTest(video):
                agent.controler_video(VIDEOS / f"{video}.mp4")

    def test_legendes(self):
        for texte in ("", "Salut [À COMPLÉTER]", "a" * 2201, "🙂" * 1101, "Salut #a #b #c #d #e #f"):
            with self.assertRaises(agent.Refus):
                agent.controler_legende(texte)

    def test_couverture(self):
        d = self.deposer("01")
        subprocess.run(["ffmpeg", "-v", "error", "-ss", "3", "-i", str(d / "video.mp4"), "-frames:v", "1",
                        str(d / "couverture.png")], check=True)
        self.assertAlmostEqual(agent.instant_couverture(d), 3000, delta=400)


class Envoi(Base):
    def test_video_correcte_jusqu_a_publie(self):
        self.deposer("01-bonne")
        self.assertEqual(self.passage(), 0, self.alertes)
        self.assertEqual(self.buffer.posts[0]["dueAt"], "2026-12-28T17:30:00.000Z")
        self.assertEqual(self.buffer.posts[0]["metadata"], {"isAiGenerated": True, "isBrandOrganic": True})
        self.assertEqual(self.buffer.posts[1]["metadata"], {"isAiGenerated": True, "type": "reel", "shouldShareToFeed": True})
        self.assertEqual([p["channel"]["service"] for p in self.buffer.posts], ["tiktok", "instagram"])
        self.assertEqual(self.buffer.envois, 1, "le fichier n'est envoyé qu'une fois")
        self.assertEqual(self.dans("programme"), ["01-bonne"])
        self.heure += timedelta(hours=9)
        self.passage()
        self.assertEqual(self.etats(), ["programmé"])
        self.buffer.posts[0] |= {"status": "sent", "externalLink": "https://tiktok/1"}
        self.passage()
        self.assertEqual(self.etats(), ["programmé"], "Instagram n'est pas encore sorti")
        self.buffer.posts[1] |= {"status": "sent", "externalLink": "https://instagram/1"}
        self.passage()
        self.assertEqual(self.dans("publie"), ["01-bonne"])
        self.assertIn("Il te reste 0 vidéo.", self.alertes)
        self.passage("etat")
        self.assertIn("https://tiktok/1 https://instagram/1", self.sortie.getvalue())
        requetes = self.buffer.requetes
        self.passage()
        self.assertEqual(self.buffer.requetes, requetes, "un passage sans travail ne coûte aucune requête")

    def test_dix_videos(self):
        for i in range(10):
            d = self.deposer(f"{i:02}")
            with (d / "video.mp4").open("ab") as f:  # octets libres en fin de MP4 : empreintes différentes
                f.write(b"\0\0\0\x0cfree" + i.to_bytes(4, "big"))
        self.passage()
        self.assertEqual([p["dueAt"][:10] for p in self.buffer.posts[::2]],
                         [f"2026-12-{j}" for j in (28, 29, 30, 31)] + [f"2027-01-0{j}" for j in range(1, 6)])
        self.assertEqual(self.dans("a-poster"), ["09"])
        self.heure += timedelta(hours=9)
        for p in self.buffer.posts[:2]:
            p |= {"status": "sent", "externalLink": "https://lien/1"}
        self.passage()
        self.assertEqual(self.buffer.posts[-1]["dueAt"][:10], "2027-01-06")
        self.assertEqual(len(self.buffer.posts), 20)

    def test_doublon(self):
        self.deposer("01")
        self.passage()
        self.deposer("01-bis")
        self.passage()
        self.assertEqual(self.buffer.creations, 2)
        self.assertEqual(self.dans("a-corriger"), ["01-bis"])
        self.assertIn("Doublon", (self.racine / "a-corriger/01-bis/raison.txt").read_text(encoding="utf-8"))

    def test_copie_en_cours(self):
        self.deposer("01")
        with mock.patch.object(agent, "ATTENTE_COPIE", 120):
            self.passage()
        self.assertEqual((self.dans("a-poster"), self.buffer.requetes, self.etats()), (["01"], 0, []))

    def test_coupure_apres_creation(self):
        """Buffer a créé la publication, mais la réponse s'est perdue."""
        self.deposer("01")
        self.buffer.panne = "apres"
        self.passage()
        self.assertEqual((self.buffer.creations, self.etats()), (2, ["programmé"]))

    def test_plantage_pendant_envoi(self):
        self.deposer("01")
        self.buffer.panne = "plantage"
        with self.assertRaises(KeyboardInterrupt):
            self.passage()
        self.assertEqual((self.etats(), self.dans("a-poster")), (["envoi en cours"], ["01"]))
        self.buffer.panne = None
        self.passage()
        self.assertEqual((self.buffer.creations, self.etats(), self.dans("programme")), (2, ["programmé"], ["01"]))

    def test_coupure_avant_creation(self):
        self.deposer("01")
        self.buffer.panne = "avant"
        self.assertEqual(self.passage(), 1)
        self.assertEqual((self.buffer.creations, self.etats()[0]), (0, "envoi en cours"))
        self.buffer.panne = None
        self.passage()
        self.assertEqual((self.buffer.creations, self.etats()[0]), (2, "programmé"))

    def test_pause(self):
        self.deposer("01")
        self.passage("pause")
        self.passage()
        self.assertEqual((self.buffer.envois, self.dans("a-poster")), (0, ["01"]))
        self.passage("reprendre")
        self.passage()
        self.assertEqual(self.buffer.creations, 2)
        self.passage("pause")
        self.assertIn("lundi 28/12/2026 à 18:30", self.sortie.getvalue())

    def test_mauvais_compte(self):
        self.deposer("01")
        self.buffer.compte = "autre"
        self.assertEqual(self.passage(), 1)
        self.passage()
        self.assertEqual((self.buffer.envois, len(self.alertes)), (0, 1))

    def test_relecture_differente(self):
        self.deposer("01")
        self.buffer.alterer = {"text": "autre chose"}
        self.assertEqual(self.passage(), 1)
        self.assertTrue(agent.lire_reglages()["pause"])
        self.assertIn("la légende", self.alertes[0])

    def test_refus_buffer(self):
        self.deposer("01")
        self.buffer.refus = "InvalidInputError"
        self.passage()
        self.assertEqual((self.dans("a-corriger"), self.etats()), (["01"], ["refusé"]))

    def test_limite_buffer(self):
        self.deposer("01")
        self.buffer.refus = "LimitReachedError"
        self.assertEqual(self.passage(), 1)
        self.assertEqual((self.dans("a-poster"), self.etats()[0]), (["01"], "interrompu"))

    def test_publication_echouee(self):
        self.deposer("01")
        self.passage()
        self.heure += timedelta(hours=9)
        for p in self.buffer.posts:
            p |= {"status": "error", "error": {"message": "TikTok refuse"}}
        self.passage()
        self.assertEqual((self.dans("a-corriger"), self.etats()), (["01"], ["échec"]))
        self.assertIn("TikTok refuse", self.alertes[0])

    def test_un_reseau_refuse(self):
        """TikTok est programmé, Instagram refuse : jamais de deuxième envoi sur TikTok."""
        for refus in ("InvalidInputError", "LimitReachedError"):
            with self.subTest(refus):
                self.buffer.posts.clear()
                self.buffer.refus, self.buffer.cible = refus, ("instagram",)
                d = self.deposer(refus)
                with (d / "video.mp4").open("ab") as f:
                    f.write(b"\0\0\0\x0cfree" + refus[:4].encode())
                self.passage()
                self.passage()
                self.assertEqual([p["channel"]["service"] for p in self.buffer.posts], ["tiktok"])
                self.assertIn(refus, self.dans("programme"))
                self.assertIn("à la main sur Instagram", self.alertes[-1])

    def test_coupure_entre_les_deux_reseaux(self):
        self.deposer("01")
        self.buffer.panne, self.buffer.cible = "avant", ("instagram",)
        self.passage()
        self.assertEqual((self.buffer.creations, self.etats()[0]), (1, "envoi en cours"))
        self.buffer.panne = None
        self.passage()
        self.assertEqual([p["channel"]["service"] for p in self.buffer.posts], ["tiktok", "instagram"])
        self.assertEqual((self.etats()[0], self.dans("programme")), ("programmé", ["01"]))

    def test_un_reseau_echoue_a_la_sortie(self):
        self.deposer("01")
        self.passage()
        self.heure += timedelta(hours=9)
        self.buffer.posts[0] |= {"status": "sent", "externalLink": "https://tiktok/1"}
        self.buffer.posts[1] |= {"status": "error", "error": {"message": "refus"}}
        self.passage()
        self.assertEqual((self.dans("publie"), self.dans("a-corriger"), self.etats()[0]), (["01"], [], "publié"))
        self.assertIn("Instagram : publication échouée (refus)", self.alertes[0])

    def test_instagram_personnel(self):
        self.deposer("01")
        self.buffer.type_instagram = "profile"
        self.assertEqual(self.passage(), 1)
        self.assertEqual(self.buffer.envois, 0)
        self.assertIn("compte professionnel", self.alertes[0])


class PartieIA(Base):
    def test_sans_legende(self):
        self.deposer("01", legende=None)
        self.avis |= {"legende": "Ton prompt est flou. Donne un exemple. Tu essaies ?", "hashtags": ["ia", "#prompt", "pas bon"]}
        self.passage()
        self.assertEqual(self.buffer.posts[0]["text"],
                         "Ton prompt est flou. Donne un exemple. Tu essaies ?\n\n#ia #prompt #agentia")

    def test_sans_legende_ni_ia(self):
        agent.regler(ia_active=False)
        self.deposer("01", legende=None)
        self.passage()
        self.assertEqual(self.dans("a-corriger"), ["01"])

    def test_ne_reecrit_pas_ma_legende(self):
        for propose, attendu in {"Une toute autre phrase.": "Tu connais les agents IA et leurs outils",
                                 "Tu connais les agents IA et leurs outils ": "Tu connais les agents IA et leurs outils",
                                 "Tu connais les agent IA et leurs outils": "Tu connais les agent IA et leurs outils"}.items():
            d = self.deposer(f"d{len(propose)}-{len(attendu)}-{hash(propose)}")
            r = agent.lire_reglages()
            self.assertEqual(agent.appliquer_legende_ia(d, "Tu connais les agents IA et leurs outils",
                                                        {"legende": propose}, r)[0], attendu)

    def test_ia_indisponible_attend_accord(self):
        self.deposer("01")
        with mock.patch.object(agent, "demander_ia", side_effect=agent.Blocage("IA absente.")):
            self.passage()
            self.passage()
        self.assertEqual((self.buffer.envois, self.etats(), len(self.alertes)), (0, ["attend ton accord"], 1))

    def test_doute_puis_accord(self):
        self.deposer("01")
        self.avis |= {"publiable": False, "raison": "Logo visible."}
        self.passage()
        self.assertEqual(self.dans("a-corriger"), ["01"])
        shutil.move(self.racine / "a-corriger/01", self.racine / "a-poster/01")
        self.passage()
        self.assertEqual((self.etats(), self.buffer.envois), (["attend ton accord"], 0))
        with mock.patch("builtins.input", return_value="non"):
            self.passage("accord", "01")
        self.assertEqual(self.buffer.envois, 0)
        with mock.patch("builtins.input", return_value="oui"):
            self.passage("accord", "01")
        self.assertIn("Logo visible", self.sortie.getvalue())
        self.assertEqual((self.buffer.creations, self.etats()), (2, ["programmé"]))

    def test_automatique_coupe(self):
        agent.regler(automatique=False)
        self.deposer("01")
        self.passage()
        self.passage()
        self.assertEqual((self.buffer.requetes, len(self.alertes), self.etats()), (0, 1, ["attend ton accord"]))


class Calendrier(Base):
    def creneau(self, *quand, pris=(), **r):
        return agent.prochain_creneau(datetime(*quand, tzinfo=PARIS), set(pris), agent.lire_reglages() | r)

    def test_changement_d_heure(self):
        self.assertEqual(agent.utc(self.creneau(2027, 3, 27, 10)), "2027-03-27T17:30:00.000Z")
        self.assertEqual(agent.utc(self.creneau(2027, 3, 28, 10)), "2027-03-28T16:30:00.000Z")
        self.assertEqual(agent.utc(self.creneau(2027, 10, 30, 10)), "2027-10-30T16:30:00.000Z")
        self.assertEqual(agent.utc(self.creneau(2027, 10, 31, 10)), "2027-10-31T17:30:00.000Z")

    def test_limite_et_jours(self):
        self.assertEqual(self.creneau(2026, 12, 28, 17, 59).day, 28)
        self.assertEqual(self.creneau(2026, 12, 28, 18, 0).day, 29)
        self.assertEqual(self.creneau(2026, 12, 28, 10, jours=["mercredi"]).day, 30)
        self.assertEqual(self.creneau(2026, 12, 28, 10, heure="09:00").day, 29)


class VraiHttp(unittest.TestCase):
    """La vraie fonction réseau, contre un petit serveur local."""

    def test_essais_et_fichier(self):
        recus, codes = [], [500, 200, 503, 503, 503, 401]

        class Serveur(BaseHTTPRequestHandler):
            def do_POST(self):
                recus.append((self.headers["Authorization"], self.rfile.read(int(self.headers["Content-Length"]))))
                self.send_response(codes[len(recus) - 1])
                self.end_headers()
                self.wfile.write(b'{"ok": 1}')

            def log_message(self, *_):
                pass

        s = HTTPServer(("127.0.0.1", 0), Serveur)
        threading.Thread(target=s.serve_forever, daemon=True).start()
        self.addCleanup(s.server_close)
        self.addCleanup(s.shutdown)
        url, f = f"http://127.0.0.1:{s.server_port}", VIDEOS / "bonne.mp4"
        with tempfile.TemporaryDirectory() as t, mock.patch.object(agent, "RACINE", Path(t)), \
                mock.patch.object(agent, "ATTENTES_RESEAU", (0, 0)), mock.patch.dict("os.environ", no_proxy="127.0.0.1"):
            Path(t, ".env").write_text("BUFFER_API_KEY=secret\n")
            self.assertEqual(agent.http(url, f, {"Content-Length": str(f.stat().st_size)}), {"ok": 1})
            self.assertEqual(recus[1], ("Bearer secret", f.read_bytes()))
            with self.assertRaises(agent.Reseau):
                agent.http(url, b"{}", {})
            with self.assertRaises(agent.Blocage) as e:
                agent.http(url, b"{}", {})
            self.assertNotIn("secret", str(e.exception))
        self.assertEqual(len(recus), 6)


def setUpModule():
    mire = "testsrc2=s=1080x1920:r=10"
    bonne = fabriquer("bonne")
    fabriquer("horizontale", "testsrc2=s=1920x1080:r=10")
    fabriquer("courte", duree=3)
    fabriquer("muette", son=None)
    fabriquer("silence", son="anullsrc")
    fabriquer("noire", mire + ",drawbox=c=black:t=fill:enable='lt(t,1)'")
    fabriquer("figee", "testsrc2=s=1080x1920:r=10:d=2,tpad=stop_mode=clone:stop_duration=6[a];"
              "testsrc2=s=1080x1920:r=10:d=3,negate[b];[a][b]concat", duree=11)
    fabriquer("fin_figee", "testsrc2=s=1080x1920:r=10:d=3,tpad=stop_mode=clone:stop_duration=6", duree=9)
    (VIDEOS / "abimee.mp4").write_bytes(b"pas une video" * 1000)
    # Index au début, puis données coupées : le fichier s'ouvre mais ne se lit pas jusqu'au bout.
    entier = fabriquer("entier", mire, "sine=f=440", 6, "-movflags", "+faststart").read_bytes()
    (VIDEOS / "coupee.mp4").write_bytes(entier[:len(entier) // 2])
    assert bonne.stat().st_size


def tearDownModule():
    shutil.rmtree(VIDEOS)


if __name__ == "__main__":
    unittest.main()
