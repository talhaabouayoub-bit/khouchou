/* Règles de Khouchou, reprises de l'app iPhone : contenu, séance, mémoire, mesure, sauvegarde. Aucun affichage ici.
 * Les dates sont en secondes depuis le 1er janvier 2001, comme dans les sauvegardes de l'app : les fichiers sont échangeables. */
(function (racine, fabrique) {
  if (typeof module === 'object' && module.exports) module.exports = fabrique(require('./lib/ts-fsrs.umd.js'));
  else racine.Moteur = fabrique(racine.FSRS);
})(typeof self !== 'undefined' ? self : this, function (FSRS) {
  'use strict';
  const EPOQUE = 978307200, JOUR = 86400;
  const versDate = (t) => new Date((t + EPOQUE) * 1000);
  const depuisDate = (d) => d.getTime() / 1000 - EPOQUE;
  const maintenant = () => depuisDate(new Date());

  // MARK: Contenu

  const ref = (s, v) => `v.${s}.${v}`;
  const lireRef = (id) => { const m = /^v\.(\d{1,3})\.(\d{1,3})$/.exec(id); return m ? { sourate: +m[1], verset: +m[2] } : null; };

  function creerCoran(T) {
    const arabe = new Map(), trad = new Map(), expl = new Map(), longueurs = {};
    for (const ligne of T.tanzil.split('\n')) {
      const m = /^(\d+)\|(\d+)\|(.*)$/.exec(ligne);
      if (!m) continue;
      arabe.set(ref(+m[1], +m[2]), m[3]);
      longueurs[m[1]] = Math.max(longueurs[m[1]] || 0, +m[2]);
    }
    if (arabe.size !== 6236) throw new Error('Le texte du Coran est incomplet.');
    for (const v of T.traduction.versets) trad.set(ref(v.s, v.a), v);
    if (T.explication) for (const v of T.explication.versets) expl.set(ref(v.s, v.a), v.t);
    // La basmala d'en-tête s'affiche au-dessus, sauf al-Fatiha (c'est son verset 1) et at-Tawba (aucune).
    const porteBasmala = (id) => { const r = lireRef(id); return r.verset === 1 && r.sourate !== 1 && r.sourate !== 9; };
    const mots = (id) => arabe.get(id).split(' ').filter(Boolean);
    return {
      sourates: T.sourates,
      edition: { version: T.traduction.version, miseAJour: T.traduction.miseAJour },
      editionExplication: T.explication && { version: T.explication.version, miseAJour: T.explication.miseAJour },
      existe: (id) => arabe.has(id),
      brut: (id) => arabe.get(id),
      sourate: (n) => T.sourates[n - 1],
      nombreVersets: (s) => longueurs[s] || 0,
      refs: (s) => Array.from({ length: longueurs[s] || 0 }, (_, i) => ref(s, i + 1)),
      texte: (id) => (porteBasmala(id) ? mots(id).slice(4).join(' ') : arabe.get(id)),
      basmala: (s) => (porteBasmala(ref(s, 1)) ? mots(ref(s, 1)).slice(0, 4).join(' ') : null),
      traduction: (id) => trad.get(id).t,
      notes: (id) => trad.get(id).n,
      explication: (id) => expl.get(id),
    };
  }

  /* Un moment : hadiths = [numéro, citation à mettre en valeur]. */
  const m = (id, nom, posture, position, plus) => ({ id, nom, posture, position, hadiths: [], ...plus });
  const MOMENTS = [
    m('m.ouverture', 'Ouverture', 'debout', 'Debout', { hadiths: [[3104, 0]], chapitre: { numero: 16, fichier: 'fr-chapitre16-islamhouse-ouverturepriereinvoc' } }),
    m('m.fatiha', 'Al-Fatiha', 'debout', 'Debout'),
    m('m.sourate', 'Récitation du Coran', 'debout', 'Debout'),
    m('m.inclinaison', 'Inclinaison', 'incline', 'Incliné', { hadiths: [[6015, 0], [3727, 0]], chapitre: { numero: 17, fichier: 'fr-chapitre17-islamhouse-inclinaisoninvoc' } }),
    m('m.redressement', 'Redressement', 'debout', 'De nouveau debout', { hadiths: [[65101, 0], [3727, 1]], chapitre: { numero: 18, fichier: 'fr-chapitre18-islamhouse-apresinclinaisoninvoc' } }),
    m('m.prosternation', 'Prosternation', 'prosterne', 'Prosterné', { hadiths: [[6015, 0], [3727, 2]], chapitre: { numero: 19, fichier: 'fr-chapitre19-islamhouse-prosternationinvoc' } }),
    m('m.entre', 'Entre les deux prosternations', 'assis', 'Assis', { hadiths: [[65104, 0], [10930, 0]], chapitre: { numero: 20, fichier: 'fr-chapitre20-islamhouse-entre2prosternationinvoc' } }),
    m('m.tachahhoud', 'Tachahhoud', 'assis', 'Assis pour le tachahhoud', { hadiths: [[3096, 0]], chapitre: { numero: 22, fichier: 'fr-chapitre22-islamhouse-tachahoudfinal' } }),
    m('m.prophete', 'Prière sur le Prophète ﷺ', 'assis', 'Assis pour le tachahhoud', { hadiths: [[5377, 0]] }),
    m('m.avantSalam', 'Avant le salam', 'assis', 'Assis pour le tachahhoud', { hadiths: [[3103, 0]] }),
    m('m.salam', 'Salam', 'assis', 'Assis pour le tachahhoud', { hadiths: [[10945, null]], hadithSeul: true }),
    m('m.apres', 'Après la prière', 'assis', 'Une fois la prière finie', { hadiths: [[65102, 0], [6203, 0]] }),
  ];

  const ETUDIABLES = Array.from({ length: 37 }, (_, i) => 78 + i);
  const PAR_DEFAUT = [112, 113, 114];
  const filtrerSourates = (l) => [...new Set(l)].filter((n) => ETUDIABLES.includes(n));
  const passages = (coran, sourates) => [1, ...sourates].flatMap((s) => coran.refs(s));

  /* Les invocations cochées, dans l'ordre du livre ; sans choix, la première. */
  function choisies(citadelle, moment, choix) {
    const liste = citadelle.invocations.filter((i) => i.moment === moment), c = liste.filter((i) => (choix || []).includes(i.n));
    return c.length ? c : liste.slice(0, 1);
  }
  /* La dernière cochée reste : un moment n'est jamais vide. */
  function basculer(citadelle, moment, choix, n) {
    const l = choisies(citadelle, moment, choix).map((i) => i.n);
    if (!l.includes(n)) l.push(n); else if (l.length > 1) l.splice(l.indexOf(n), 1);
    return l.sort((a, b) => a - b);
  }

  // MARK: Mémoire (FSRS-6, mêmes réglages que l'app)

  const NOTES = [[1, 'À revoir'], [2, 'Difficile'], [3, 'Bien'], [4, 'Facile']];
  const NOUVELLE = 0, REVISION = 2;
  const fsrs = FSRS.fsrs({ request_retention: 0.9, w: FSRS.default_w, enable_fuzz: true, learning_steps: ['10m'], relearning_steps: ['10m'] });
  const nouvelEtat = (t) => ({ echeance: t, stabilite: 0, difficulte: 0, joursEcoules: 0, joursPrevus: 0, etape: 0, repetitions: 0, oublis: 0, phase: NOUVELLE });
  const carte = (e) => ({
    due: versDate(e.echeance), stability: e.stabilite, difficulty: e.difficulte, elapsed_days: e.joursEcoules, scheduled_days: e.joursPrevus,
    learning_steps: e.etape, reps: e.repetitions, lapses: e.oublis, state: e.phase,
    last_review: e.derniereRevision == null ? undefined : versDate(e.derniereRevision),
  });
  function repondre(etat, note, t) {
    const quand = Math.max(t, etat.derniereRevision ?? t); // horloge reculée
    const c = fsrs.next(carte(etat), versDate(quand), note).card;
    return {
      echeance: depuisDate(c.due), stabilite: c.stability, difficulte: c.difficulty, joursEcoules: c.elapsed_days, joursPrevus: c.scheduled_days,
      etape: c.learning_steps, repetitions: c.reps, oublis: c.lapses, phase: c.state, derniereRevision: depuisDate(c.last_review),
    };
  }
  const rappel = (e, t) => fsrs.get_retrievability(carte(e), versDate(t), false);
  /* Due au jour près : une carte prévue ce soir se révise dès ce matin. */
  function estDue(e, t) {
    if (!e || e.phase === NOUVELLE) return false;
    const d = versDate(t);
    return e.echeance < depuisDate(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1));
  }
  /* Compris = en révision, et au moins 9 chances sur 10 de s'en souvenir dans 7 jours. */
  const estCompris = (e, t) => !!e && e.phase === REVISION && rappel(e, t + 7 * JOUR) >= 0.9;
  const estNouveau = (e) => !e || e.phase === NOUVELLE;

  // MARK: Séance

  const DUREES = { 2: { revisions: 5, nouveaux: 1 }, 5: { revisions: 12, nouveaux: 2 }, 10: { revisions: 24, nouveaux: 4 } };
  const EXERCICES = ['decouverte', 'carte', 'choix', 'inverse', 'ordre', 'sourateEntiere', 'ecoute'];
  function melanger(l, alea) {
    const r = [...l];
    for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(alea() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
    return r;
  }
  const squelette = (t) => t.replace(/[^\p{Lo}]/gu, '');
  const motsPleins = (t) => new Set(t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().split(/[^\p{L}]+/u).filter((x) => x.length > 3));

  function creerCompositeur(coran, alea = Math.random) {
    const candidats = [1, ...ETUDIABLES].flatMap((s) => coran.refs(s));
    function seRessemblent(a, b) {
      if (squelette(coran.texte(a)) === squelette(coran.texte(b))) return true;
      const x = motsPleins(coran.traduction(a)), y = motsPleins(coran.traduction(b));
      return [...x].filter((w) => y.has(w)).length >= 0.34 * Math.max(1, Math.min(x.size, y.size));
    }
    /* Deux vrais versets, de longueur voisine et de sens nettement différent. */
    function leurres(r) {
      const n = coran.traduction(r).length, ecart = (c) => Math.floor(Math.abs(coran.traduction(c).length - n) / 25), gardes = [];
      for (const c of melanger(candidats, alea).sort((a, b) => ecart(a) - ecart(b))) {
        if (c === r || seRessemblent(c, r) || gardes.some((g) => seRessemblent(g, c))) continue;
        gardes.push(c);
        if (gardes.length === 2) break;
      }
      return gardes;
    }
    const etape = (exercice, passage, estNotee = false, options = []) => ({ exercice, passage, options, estNotee });
    function choix(r, exercice, notee) {
      const l = leurres(r);
      return l.length === 2 ? etape(exercice, r, notee, melanger([...l, r], alea)) : etape('carte', r, notee);
    }
    const ordonnable = (s, connus) => { const r = coran.refs(s); return r.length >= 3 && r.length <= 7 && r.every((x) => connus.has(x)); };

    function composer({ passages, etats, jour, duree = 5, ecoute = false }) {
      const d = DUREES[duree], rang = new Map(passages.map((p, i) => [p, i]));
      const dus = passages.filter((p) => estDue(etats[p], jour)).sort((a, b) => etats[a].echeance - etats[b].echeance || rang.get(a) - rang.get(b));
      const consolidation = dus.length > d.revisions; // trop de retard : rien de nouveau
      const etapes = dus.slice(0, d.revisions).map((r, i) => {
        switch (i % (ecoute ? 4 : 3)) {
          case 0: return choix(r, 'choix', true);
          case 1: return etape('carte', r, true);
          case 2: return choix(r, 'inverse', true);
          default: return choix(r, 'ecoute', true);
        }
      });
      const connus = new Set(passages.filter((p) => !estNouveau(etats[p])));
      if (!consolidation) {
        const nouveaux = passages.filter((p) => !connus.has(p)).slice(0, d.nouveaux);
        etapes.push(...nouveaux.map((r) => etape('decouverte', r)), ...nouveaux.map((r) => choix(r, 'choix', false)), ...nouveaux.map((r) => etape('carte', r, true)));
        for (const s of [...new Set(nouveaux.map((r) => lireRef(r).sourate))].sort((a, b) => a - b))
          if (coran.refs(s).every((r) => connus.has(r) || nouveaux.includes(r))) etapes.push(etape('sourateEntiere', ref(s, 1)));
      }
      if (duree !== 2 && etapes.length) {
        const s = melanger([...new Set([...connus].map((r) => lireRef(r).sourate))].filter((x) => ordonnable(x, connus)), alea)[0];
        if (s) etapes.push(etape('ordre', ref(s, 1), false, melanger(coran.refs(s), alea)));
      }
      return { etapes, consolidation };
    }
    return { composer, leurres, seRessemblent };
  }

  const nouvelleSeance = (etapes, t) => ({ etapes, index: 0, resultats: [], commenceeLe: t });
  const estFinie = (s) => s.index >= s.etapes.length;
  /* Un passage raté revient UNE fois, en fin de séance, sans être noté de nouveau. `note` nulle : étape sans évaluation. */
  function avancer(s, note) {
    const e = s.etapes[s.index];
    if (!e) return;
    if (note != null && e.estNotee) {
      s.resultats.push({ passage: e.passage, reussi: note !== 1 });
      if (note === 1) s.etapes.push({ exercice: 'carte', passage: e.passage, options: [], estNotee: false });
    }
    s.index += 1;
  }

  // MARK: Sauvegarde (même fichier que l'app iPhone, version 1)

  const versSeance = (s) => s && { ...s, etapes: s.etapes.map((e) => ({ ...e, passage: lireRef(e.passage), options: e.options.map(lireRef) })), resultats: s.resultats.map((r) => ({ ...r, passage: lireRef(r.passage) })) };
  function depuisSeance(s, coran) {
    if (!s) return null;
    const id = (r) => { const i = ref(r.sourate, r.verset); if (!coran.existe(i)) throw 0; return i; };
    try {
      const l = {
        etapes: s.etapes.map((e) => { if (!EXERCICES.includes(e.exercice)) throw 0; return { exercice: e.exercice, passage: id(e.passage), options: e.options.map(id), estNotee: !!e.estNotee }; }),
        index: s.index, resultats: s.resultats.map((r) => ({ passage: id(r.passage), reussi: !!r.reussi })), commenceeLe: s.commenceeLe,
      };
      return Number.isInteger(l.index) && l.index >= 0 ? l : null;
    } catch { return null; } // une séance illisible se recompose : rien n'est perdu
  }

  function ecrireSauvegarde(E, t) {
    const preferences = { duree: E.duree, tailleArabe: E.tailleArabe, formules: {} };
    if (E.phonetique) preferences.phonetique = true;
    if (Object.keys(E.invocations).length) preferences.invocations = E.invocations;
    const s = { date: t, sourates: E.sourates, cartes: Object.keys(E.etats).sort().map((passage) => ({ passage, etat: E.etats[passage] })), reponses: E.reponses, preferences };
    if (E.seance) s.seance = versSeance(E.seance);
    const octets = new TextEncoder().encode(JSON.stringify(s));
    return JSON.stringify({ app: 'Khouchou', version: 1, empreinte: sha256(octets), donnees: base64(octets) });
  }

  const NOMBRES = ['echeance', 'stabilite', 'difficulte', 'joursEcoules', 'joursPrevus', 'etape', 'repetitions', 'oublis', 'phase'];
  /* Contrôle tout AVANT de rendre quoi que ce soit. */
  function lireSauvegarde(texte, coran) {
    const rien = ' Rien n\'a été modifié.';
    let e, s;
    try { e = JSON.parse(texte); } catch { e = null; }
    if (!e || typeof e.donnees !== 'string' || typeof e.version !== 'number') throw new Error('Ce fichier n\'est pas une sauvegarde lisible.' + rien);
    if (e.app !== 'Khouchou') throw new Error('Ce fichier ne vient pas de Khouchou.' + rien);
    if (e.version > 1) throw new Error('Cette sauvegarde vient d\'une version plus récente de Khouchou.' + rien);
    try {
      const octets = Uint8Array.from(atob(e.donnees), (c) => c.charCodeAt(0));
      if (sha256(octets) !== e.empreinte) throw 0;
      s = JSON.parse(new TextDecoder().decode(octets));
      const etats = {};
      for (const c of s.cartes) {
        if (!coran.existe(c.passage) || etats[c.passage] || !NOMBRES.every((k) => Number.isFinite(c.etat[k]))) throw 0;
        etats[c.passage] = c.etat;
      }
      const p = s.preferences, invocations = {};
      for (const k of MOMENTS) if (Array.isArray(p.invocations?.[k.id])) invocations[k.id] = p.invocations[k.id].filter(Number.isInteger);
      if (!Number.isFinite(s.date) || !s.reponses.every((r) => coran.existe(r.passage) && Number.isFinite(r.date))) throw 0;
      return {
        date: s.date, etats, reponses: s.reponses, sourates: filtrerSourates(s.sourates), seance: depuisSeance(s.seance, coran), invocations,
        duree: DUREES[p.duree] ? p.duree : 5, tailleArabe: Math.min(Math.max(Number(p.tailleArabe) || 1, 1), 1.4), phonetique: !!p.phonetique,
      };
    } catch { throw new Error('Cette sauvegarde est abîmée.' + rien); }
  }

  function base64(octets) {
    let t = '';
    for (let i = 0; i < octets.length; i += 0x8000) t += String.fromCharCode(...octets.subarray(i, i + 0x8000));
    return btoa(t);
  }

  /* SHA-256 (FIPS 180-4) : crypto.subtle n'existe pas quand la page est ouverte depuis un dossier. */
  const K = new Uint32Array(64), H0 = new Uint32Array(8);
  for (let n = 2, i = 0; i < 64; n++) {
    let premier = true;
    for (let d = 2; d * d <= n; d++) if (n % d === 0) { premier = false; break; }
    if (!premier) continue;
    if (i < 8) H0[i] = ((Math.sqrt(n) % 1) * 2 ** 32) | 0;
    K[i++] = ((Math.cbrt(n) % 1) * 2 ** 32) | 0;
  }
  function sha256(octets) {
    const n = octets.length, b = new Uint8Array(((n + 72) >> 6) << 6), v = new DataView(b.buffer), h = Uint32Array.from(H0), w = new Uint32Array(64);
    b.set(octets); b[n] = 0x80;
    v.setUint32(b.length - 8, Math.floor(n / 2 ** 29)); v.setUint32(b.length - 4, (n << 3) >>> 0);
    const rot = (x, k) => (x >>> k) | (x << (32 - k));
    for (let o = 0; o < b.length; o += 64) {
      for (let i = 0; i < 16; i++) w[i] = v.getUint32(o + i * 4);
      for (let i = 16; i < 64; i++) {
        const a = w[i - 15], c = w[i - 2];
        w[i] = w[i - 16] + (rot(a, 7) ^ rot(a, 18) ^ (a >>> 3)) + w[i - 7] + (rot(c, 17) ^ rot(c, 19) ^ (c >>> 10));
      }
      let [p, q, r, s, t, u, x, y] = h;
      for (let i = 0; i < 64; i++) {
        const t1 = (y + (rot(t, 6) ^ rot(t, 11) ^ rot(t, 25)) + ((t & u) ^ (~t & x)) + K[i] + w[i]) | 0;
        const t2 = ((rot(p, 2) ^ rot(p, 13) ^ rot(p, 22)) + ((p & q) ^ (p & r) ^ (q & r))) | 0;
        y = x; x = u; u = t; t = (s + t1) | 0; s = r; r = q; q = p; p = (t1 + t2) | 0;
      }
      [p, q, r, s, t, u, x, y].forEach((z, i) => { h[i] += z; });
    }
    return [...h].map((x) => x.toString(16).padStart(8, '0')).join('');
  }

  return {
    ref, lireRef, versDate, maintenant, creerCoran, MOMENTS, ETUDIABLES, PAR_DEFAUT, filtrerSourates, passages, choisies, basculer, squelette,
    NOTES, nouvelEtat, repondre, rappel, estDue, estCompris, estNouveau, DUREES, creerCompositeur, nouvelleSeance, estFinie, avancer,
    ecrireSauvegarde, lireSauvegarde, sha256,
  };
});
