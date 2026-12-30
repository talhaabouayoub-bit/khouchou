/* node --test tests/moteur.test.js */
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const M = require('../moteur.js'), { TEXTES: T } = require('../textes.js');
const coran = M.creerCoran(T), C = M.creerCompositeur(coran);
const APP = path.join(__dirname, '../../../App Xcode/Khouchou/Khouchou/Ressources');
const lire = (f) => fs.readFileSync(path.join(APP, f), 'utf8');
const t0 = 820000000;

test('les textes sont ceux de l\'app, au caractère près', { skip: !fs.existsSync(APP) }, () => {
  assert.strictEqual(T.tanzil, lire('Coran/hafs-tanzil.txt'));
  for (const [k, f] of [['traduction', 'Coran/traduction.json'], ['sourates', 'Coran/sourates.json'], ['citadelle', 'Citadelle/citadelle.json'], ['formules', 'Formules/formules.json']])
    assert.deepStrictEqual(T[k], JSON.parse(lire(f)), k);
  const sons = (d) => fs.readdirSync(d).filter((x) => x.endsWith('.mp3')).sort();
  assert.deepStrictEqual(sons(path.join(__dirname, '../audio')), sons(path.join(APP, 'Voix')));
  for (const f of sons(path.join(APP, 'Voix')))
    assert.ok(fs.readFileSync(path.join(APP, 'Voix', f)).equals(fs.readFileSync(path.join(__dirname, '../audio', f))), f);
  assert.ok(fs.readFileSync(path.join(APP, 'AmiriQuran.ttf')).equals(fs.readFileSync(path.join(__dirname, '../police/AmiriQuran.ttf'))));
});

test('chaque verset a son arabe et sa traduction ; basmala + verset = la ligne de Tanzil', () => {
  let n = 0;
  for (const s of coran.sourates) for (const r of coran.refs(s.numero)) {
    n++;
    assert.ok(coran.texte(r) && coran.traduction(r), r);
    const b = r.endsWith('.1') ? coran.basmala(s.numero) : null;
    assert.strictEqual(b ? `${b} ${coran.texte(r)}` : coran.texte(r), coran.brut(r), r);
  }
  assert.strictEqual(n, 6236);
  assert.strictEqual(coran.basmala(1), null); assert.strictEqual(coran.basmala(9), null);
});

test('chaque invocation a sa voix hors ligne, sauf les n° 31 et 32', () => {
  const sans = T.citadelle.invocations.map((i) => i.n).filter((n) => !fs.existsSync(path.join(__dirname, '../audio', `jumah-${n}.mp3`)));
  assert.deepStrictEqual(sans, [31, 32]);
});

test('moments : chaque invocation et hadith existe', () => {
  const ids = new Set(M.MOMENTS.map((m) => m.id));
  assert.ok(T.citadelle.invocations.every((i) => ids.has(i.moment)));
  for (const m of M.MOMENTS) {
    for (const [h] of m.hadiths) assert.ok(T.formules.hadiths.some((x) => x.id === h), String(h));
    if (m.hadiths.length && !m.hadithSeul) assert.ok(M.choisies(T.citadelle, m.id).length === 1, m.id);
  }
  const u = M.choisies(T.citadelle, 'm.ouverture')[0].n;
  assert.deepStrictEqual(M.basculer(T.citadelle, 'm.ouverture', [], u), [u]);
  assert.deepStrictEqual(M.basculer(T.citadelle, 'm.ouverture', [], 28), [27, 28]);
});

test('mémoire : mêmes valeurs que le moteur Swift de l\'app (le hasard des jours mis à part)', () => {
  for (const suite of require('./reference-app.json')) {
    let e = null;
    for (const p of suite) {
      const r = M.repondre(e || M.nouvelEtat(p.date), p.note, p.date);
      for (const k of ['stabilite', 'difficulte', 'phase', 'etape', 'repetitions', 'oublis', 'joursEcoules']) assert.strictEqual(r[k], p.etat[k], k);
      assert.ok(Math.abs(M.rappel(p.etat, p.date + 7 * 86400) - p.rappel7) < 1e-9);
      e = p.etat;
    }
  }
});

test('première séance : découvrir, reconnaître, dire', () => {
  const passages = M.passages(coran, M.PAR_DEFAUT);
  assert.strictEqual(passages.length, 22);
  const { etapes } = C.composer({ passages, etats: {}, jour: t0, duree: 5 });
  assert.deepStrictEqual(etapes.map((e) => e.exercice), ['decouverte', 'decouverte', 'choix', 'choix', 'carte', 'carte']);
  for (const e of etapes.filter((x) => x.exercice === 'choix')) { assert.strictEqual(new Set(e.options).size, 3); assert.ok(e.options.includes(e.passage)); }
});

test('en retard : on consolide ; un raté revient une fois ; une séance va à son terme', () => {
  const passages = M.passages(coran, [114, 113, 112]), etats = {};
  passages.forEach((p, i) => { etats[p] = { ...M.nouvelEtat(t0 - 86400 * (i + 1)), stabilite: 5, difficulte: 5, phase: 2, repetitions: 2, derniereRevision: t0 - 86400 * 9 }; });
  const plan = C.composer({ passages, etats, jour: t0, duree: 2, ecoute: true });
  assert.ok(plan.consolidation); assert.strictEqual(plan.etapes.length, 5); assert.ok(plan.etapes.every((e) => e.estNotee));
  assert.strictEqual(plan.etapes[3].exercice, 'ecoute'); assert.strictEqual(plan.etapes[0].passage, passages.at(-1));
  const s = M.nouvelleSeance(plan.etapes, t0);
  M.avancer(s, 1);
  assert.strictEqual(s.etapes.length, 6); assert.strictEqual(s.etapes[5].estNotee, false);
  while (!M.estFinie(s)) M.avancer(s, s.etapes[s.index].estNotee ? 3 : null);
  assert.strictEqual(s.resultats.length, 5);
  assert.ok(C.composer({ passages, etats, jour: t0, duree: 10 }).etapes.some((e) => e.exercice === 'ordre'));
});

test('leurres : jamais un sens voisin', () => {
  for (const r of M.passages(coran, M.ETUDIABLES)) for (const l of C.leurres(r)) assert.ok(l !== r && !C.seRessemblent(l, r), `${r} ${l}`);
});

test('due au jour près', () => {
  const midi = new Date(2026, 11, 26, 12).getTime() / 1000 - 978307200, e = (h) => ({ ...M.nouvelEtat(midi + h * 3600), phase: 2 });
  assert.ok(M.estDue(e(11), midi)); assert.ok(!M.estDue(e(13), midi)); assert.ok(!M.estDue(undefined, midi));
});

test('sha256', () => {
  for (const n of [0, 1, 55, 56, 63, 64, 65, 1000, 200001]) { const b = crypto.randomBytes(n); assert.strictEqual(M.sha256(b), crypto.createHash('sha256').update(b).digest('hex'), String(n)); }
});

const exemple = () => {
  const p = M.passages(coran, [114, 112]), etats = {}, reponses = [];
  p.slice(0, 5).forEach((r, i) => { etats[r] = M.repondre(M.nouvelEtat(t0), 1 + (i % 4), t0); reponses.push({ passage: r, date: t0 + i, note: 1 + (i % 4), exercice: 'carte', stabiliteAvant: 0 }); });
  return { sourates: [114, 112], etats, reponses, seance: M.nouvelleSeance(C.composer({ passages: p, etats, jour: t0 }).etapes, t0), invocations: { 'm.ouverture': [27, 28] }, duree: 10, tailleArabe: 1.2, phonetique: true };
};
test('sauvegarde : aller-retour, et refus de tout fichier douteux', () => {
  const E = exemple(), f = M.ecrireSauvegarde(E, t0), { date, ...r } = M.lireSauvegarde(f, coran);
  assert.strictEqual(date, t0); assert.deepStrictEqual(r, E);
  assert.throws(() => M.lireSauvegarde('bonjour', coran), /lisible/);
  assert.throws(() => M.lireSauvegarde(f.replace('"Khouchou"', '"Lisan"'), coran), /ne vient pas/);
  assert.throws(() => M.lireSauvegarde(f.replace('"version":1', '"version":2'), coran), /plus récente/);
  assert.throws(() => M.lireSauvegarde(f.replace(/"empreinte":"./, '"empreinte":"z'), coran), /abîmée/);
});
module.exports = { exemple, coran, t0 };
