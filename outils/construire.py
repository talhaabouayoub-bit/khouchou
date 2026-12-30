#!/usr/bin/env python3
"""Reprend les textes et les sons de l'app iPhone, sans en changer un caractère, puis met à jour la version de sw.js.

À relancer avant chaque mise en ligne :  python3 outils/construire.py
--avec-explication : ajoute l'explication du Centre Tafsir (seulement une fois son accord écrit reçu).
"""
import hashlib, json, pathlib, re, shutil, sys

ICI = pathlib.Path(__file__).resolve().parent.parent
APP = ICI.parent.parent / "App Xcode/Khouchou/Khouchou/Ressources"
lire = lambda p: (APP / p).read_bytes().decode("utf-8")

textes = {
    "tanzil": lire("Coran/hafs-tanzil.txt"),
    "traduction": json.loads(lire("Coran/traduction.json")),
    "sourates": json.loads(lire("Coran/sourates.json")),
    "citadelle": json.loads(lire("Citadelle/citadelle.json")),
    "formules": json.loads(lire("Formules/formules.json")),
    "licences": {"amiri": lire("AmiriQuran-OFL.txt"), "fsrs": (ICI / "lib/ts-fsrs-LICENSE.txt").read_text("utf-8")},
}
if "--avec-explication" in sys.argv:
    textes["explication"] = json.loads(lire("Coran/explication.json"))
(ICI / "textes.js").write_text(
    "/* Fichier fabriqué par outils/construire.py : ne pas modifier à la main. */\n(typeof window === 'undefined' ? module.exports : window).TEXTES = "
    + json.dumps(textes, ensure_ascii=False, separators=(",", ":")) + ";\n", "utf-8")

sons = sorted((APP / "Voix").glob("jumah-*.mp3"))
assert sons, "aucun son trouvé dans l'app"
for vieux in (ICI / "audio").glob("*.mp3"):
    vieux.unlink()
shutil.copyfile(APP / "Voix/LICENCE.txt", ICI / "audio/LICENCE.txt")
for s in sons:
    shutil.copyfile(s, ICI / "audio" / s.name)
shutil.copyfile(APP / "AmiriQuran.ttf", ICI / "police/AmiriQuran.ttf")

def empreinte(noms):
    h = hashlib.sha256()
    for n in noms:
        h.update(n.encode()); h.update((ICI / n).read_bytes())
    return h.hexdigest()[:10]

FICHIERS = ["index.html", "style.css", "app.js", "moteur.js", "textes.js", "lib/ts-fsrs.umd.js", "police/AmiriQuran.ttf",
            "manifest.webmanifest", "icone-180.png", "icone-192.png", "icone-512.png"]
SONS = ["audio/" + s.name for s in sons]
sw = (ICI / "sw.js").read_text("utf-8")
for nom, valeur in [("VERSION", "khouchou-" + empreinte(FICHIERS)), ("VERSION_SONS", "khouchou-sons-" + empreinte(SONS)),
                    ("FICHIERS", ["./"] + FICHIERS), ("SONS", SONS)]:
    sw, n = re.subn(rf"^const {nom} = .*;$", lambda _: f"const {nom} = {json.dumps(valeur)};", sw, flags=re.M)
    assert n == 1, nom
(ICI / "sw.js").write_text(sw, "utf-8")
print("Textes repris", "avec" if "explication" in textes else "sans", "l'explication ;", len(sons), "sons ;",
      round((ICI / "textes.js").stat().st_size / 1e6, 1), "Mo de textes")
