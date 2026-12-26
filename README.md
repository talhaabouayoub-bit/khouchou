# Khouchou, version web
Comprendre ce que l'on dit en priant. Même contenu, mêmes règles et même style que l'app iPhone (`App Xcode/Khouchou`, 0.12.1).

- Ouvrir sur le Mac : double-clic sur `index.html`.
- `python3 outils/construire.py` : reprend les textes et les sons de l'app, et change la version de `sw.js`. **À lancer avant chaque mise en ligne.**
- `node --test tests/moteur.test.js` : textes identiques à l'app, séance, mémoire (mêmes valeurs que le moteur Swift), sauvegarde.

| Fichier | Rôle |
|---|---|
| `moteur.js` | règles, sans affichage |
| `app.js`, `style.css` | écrans |
| `textes.js`, `audio/` | fabriqués par `construire.py`, ne pas modifier |
| `sw.js` | hors réseau |

Réglages en attente d'un accord : `RECITATION` dans `app.js` (Quran Foundation) ; `construire.py --avec-explication` (Centre Tafsir).
Absents par nature : widgets, rappels avant la prière, sauvegarde iCloud automatique.
