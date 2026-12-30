# Khouchou, version web
Comprendre ce que l'on dit en priant. Même contenu, mêmes règles et même style que l'app iPhone (`App Xcode/Khouchou`, 0.14.0).

- Ouvrir sur le Mac : double-clic sur `index.html`.
- `python3 outils/construire.py` : reprend les textes et les sons de l'app, et change la version de `sw.js`. **À lancer avant chaque mise en ligne.**
- `node --test tests/moteur.test.js` : textes identiques à l'app, séance, mémoire (mêmes valeurs que le moteur Swift), sauvegarde.

| Fichier | Rôle |
|---|---|
| `moteur.js` | règles, sans affichage |
| `app.js`, `style.css` | écrans |
| `textes.js`, `audio/` | fabriqués par `construire.py`, ne pas modifier |
| `sw.js` | hors réseau |

Récitation (9 récitateurs, lecture de Hafs, liste `RECITATEURS` dans `app.js`) : activée le 2026-12-27 ; pour la couper, `RECITATION = false` dans `app.js`, puis `construire.py`.
Voix des invocations (`VOIX` dans `app.js`) : Muhammad Jumah (OpenDua, CC BY 4.0) dans `audio/` ; seconde voix, Hamad al-Duraihim (hisnmuslim.com) : coupé en ligne (`VOIX_DURAIHIM = false`) tant qu'il n'y a pas d'accord écrit ; les n° 31 et 32 n'ont donc pas de son.
En attente d'un accord : `construire.py --avec-explication` (Centre Tafsir).
Absents par nature : widgets, rappels avant la prière, sauvegarde iCloud automatique.
