/* Affichage de Khouchou. Les règles sont dans moteur.js, les textes dans textes.js (jamais modifiés). */
(function () {
  'use strict';
  const VERSION = '1.4.0';
  /* Récitation en ligne. Activée le 2026-12-27 sur décision d'AbdAllah, sans réponse de Quran Foundation : false la coupe partout. */
  const RECITATION = true;
  /* Seconde voix des invocations, sans autorisation trouvée au 2026-12-30 : false la retire partout (les n° 31 et 32 n'ont alors plus de son). */
  const VOIX_DURAIHIM = false;

  const M = Moteur, T = TEXTES;
  const coran = M.creerCoran(T), citadelle = T.citadelle, compositeur = M.creerCompositeur(coran);
  const $ = (s, r = document) => r.querySelector(s);
  const app = $('#app');
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const s = (n, p = 's') => (n > 1 ? p : '');

  const LIVRE = 'https://islamhouse.com/fr/books/2846930/';
  const AUTEUR = 'Saïd ibn ‘Ali ibn Wahf Al-Qahtani', ISLAMHOUSE = 'Source : IslamHouse.com';
  const TRADUCTION = `Trad. Rachid Maach · QuranEnc.com · v${coran.edition.version}`;
  /* Lecture de Hafs, fichiers de Quran Foundation : [clé, nom, dossier des sourates, dossier des versets (null : versets seuls lus par le premier), chiffres du numéro de sourate]. */
  const SOURATES_SON = 'https://download.quranicaudio.com/', VERSETS_SON = 'https://verses.quran.foundation/';
  const RECITATEURS = [
    ['afasy', 'Mishari Rashid al-Afasy', 'mishari_al_afasy', VERSETS_SON + 'Alafasy/mp3/'],
    ['abdulbasit', 'Abdul Basit Abdul Samad', 'abdul_baset', VERSETS_SON + 'AbdulBaset/Murattal/mp3/'],
    ['husary', 'Mahmoud Khalil al-Husary', 'khalil_al_husary', 'https://mirrors.quranicaudio.com/everyayah/Husary_64kbps/'],
    ['minshawi', 'Mohamed Siddiq al-Minshawi', 'siddiq_minshawi', VERSETS_SON + 'Minshawi/Murattal/mp3/'],
    ['sudais', 'Abdur-Rahman as-Sudais', 'abdurrahmaan_as_sudais', VERSETS_SON + 'Sudais/mp3/'],
    ['shuraym', 'Saud ash-Shuraym', 'saud_ash-shuraym', VERSETS_SON + 'Shuraym/mp3/', 3],
    ['shatri', 'Abu Bakr ash-Shatri', 'abu_bakr_shatri', VERSETS_SON + 'Shatri/mp3/'],
    ['rifai', 'Hani ar-Rifai', 'hani_ar_rifai', VERSETS_SON + 'Rifai/mp3/'],
    ['doussari', 'Yasser ad-Doussari', 'quran/yasser_ad-dussary', null, 3],
  ].map(([cle, nom, sourates, versets, chiffres = 1]) => ({ cle, nom, sourates: sourates.includes('/') ? sourates : `qdc/${sourates}/murattal`, versets, chiffres }));
  const recitateur = () => RECITATEURS.find((x) => x.cle === E.recitateur) || RECITATEURS[0];
  const lecteurDe = (refs, qui = recitateur()) => (refs.length > 1 || qui.versets ? qui : RECITATEURS[0]);
  const credit = (refs) => `Récitation : ${lecteurDe(refs).nom} · Quran Foundation`;
  const EXPLIQUER_ECOUTE = 'Khouchou se connecte à Quran Foundation, qui reçoit ton adresse IP et le verset ou la sourate demandés. Cela peut révéler ta pratique religieuse.';

  /* Voix des invocations, une par une. Le texte annoncé par OpenDua pour 31 et 32 n'est pas exactement celui du livre : `sauf`. */
  const VOIX = [
    { cle: 'jumah', nom: 'Muhammad Jumah', site: 'OpenDua', sauf: [31, 32], url: (n) => `audio/jumah-${n}.mp3` },
    { cle: 'duraihim', nom: 'Hamad al-Duraihim', site: 'hisnmuslim.com', enLigne: true, sauf: [], url: (n) => `https://www.hisnmuslim.com/audio/ar/${n}.mp3` },
  ].filter((v) => VOIX_DURAIHIM || !v.enLigne);
  const voix = () => VOIX.find((v) => v.cle === E.voix) || VOIX[0];
  const voixPour = (n, v = voix()) => (v.sauf.includes(n) ? VOIX.find((x) => !x.sauf.includes(n)) : v);
  const EXPLIQUER_VOIX = 'Khouchou se connecte à hisnmuslim.com, qui reçoit ton adresse IP et l\'invocation demandée. Cela peut révéler ta pratique religieuse.';

  // MARK: Ce qui est gardé sur l'appareil

  const CLE = 'khouchou.etat';
  const vierge = () => ({
    v: 1, accueilVu: false, sourates: M.PAR_DEFAUT, etats: {}, reponses: [], seance: null, invocations: {}, duree: 5, tailleArabe: 1,
    phonetique: false, accordEcoute: false, recitateur: 'afasy', voix: 'jumah', accordVoix: false, derniereSourate: 0, niveau: 'tout', rappelVu: false, derniereSauvegarde: null,
  });
  let E = vierge(), illisible = false;
  function relire() {
    const t = localStorage.getItem(CLE);
    if (!t) return;
    try { E = { ...vierge(), ...JSON.parse(t) }; } catch { localStorage.setItem(CLE + '.abime', t); illisible = true; }
  }
  /* Une écriture ratée est annulée, puis annoncée. */
  function enregistrer(action) {
    const avant = JSON.stringify(E);
    try { action(); localStorage.setItem(CLE, JSON.stringify(E)); return true; } catch (e) {
      E = JSON.parse(avant);
      alerte('Enregistrement impossible', `Rien n'a été modifié. ${e.message}`);
      return false;
    }
  }
  try { relire(); } catch { /* stockage interdit : annoncé à la première écriture */ }

  const mesPassages = () => M.passages(coran, E.sourates);
  const compris = (id, t = M.maintenant()) => M.estCompris(E.etats[id], t);
  function mesurer(refs) { const t = M.maintenant(), n = refs.filter((r) => compris(r, t)).length; return { compris: n, total: refs.length, part: refs.length ? n / refs.length : 0 }; }
  const nomDe = (id) => coran.sourate(M.lireRef(id).sourate).francais;
  const versetDe = (id) => M.lireRef(id).verset;
  const affichage = (id) => { const r = M.lireRef(id); return `${r.sourate}:${r.verset}`; };
  const moment = (id) => M.MOMENTS.find((m) => m.id === id);
  const miennes = (m) => M.choisies(citadelle, m.id, E.invocations[m.id]);
  const hadith = (n) => T.formules.hadiths.find((h) => h.id === n);
  const ecoutePossible = () => RECITATION && navigator.onLine;

  // MARK: Morceaux d'écran

  const TRACES = {
    priere: '<path d="M4 6h.01M8 6h12M7 12h.01M11 12h9M7 18h.01M11 18h9"/>', apprendre: '<path d="M9 18h6M10 21h4M8.5 15a6 6 0 1 1 7 0v0H8.5z"/>',
    lire: '<path d="M12 6v14M12 6C10 4.500 6.500 4 3 4.500V18c3.500-.5 7 0 9 2 2-2 5.500-2.500 9-2V4.500C17.500 4 14 4.500 12 6z"/>',
    reglages: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    droite: '<path d="M9 5l7 7-7 7"/>', gauche: '<path d="M15 5l-7 7 7 7"/>', bas: '<path d="M5 9l7 7 7-7"/>', coche: '<path d="M5 13l4.500 4.500L19 7"/>',
    son: '<path d="M4 10v4h3l5 4V6L7 10zM16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11"/>', pause: '<path d="M8 5v14M16 5v14"/>', stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
    loupe: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4 4"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', minuteur: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.500 2M9 2h6"/>',
    etoile: '<path d="M12 3l2 6.500L20.500 12 14 14.500 12 21l-2-6.500L3.500 12 10 9.500z"/>', texte: '<path d="M3 19L9 5l6 14M5.200 14h7.600M16 19l2.500-6 2.500 6M17 17h3"/>',
    disque: '<path d="M12 3v11M8 10l4 4 4-4M4 16v4h16v-4"/>', info: '<path d="M12 11v7M12 6.500v.01"/>', points: '<circle cx="12" cy="12" r="9"/><path d="M8 12h.01M12 12h.01M16 12h.01"/>',
    carre: '<rect x="4" y="4" width="16" height="16" rx="3"/>', carrecoche: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12.500l3 3 5-6"/>', telephone: '<rect x="7" y="2.500" width="10" height="19" rx="2.500"/><path d="M11 18.500h2"/>',
    retour: '<path d="M6 4v8h12M14 8l4 4-4 4"/>', citation: '<path d="M5 6v12M9 8h11M9 12h11M9 16h7"/>',
  };
  const icone = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${TRACES[n]}</svg>`;
  /* La position du corps en un seul trait, sans personnage. */
  const POSTURES = { debout: '12,2 12,22', incline: '6,22 6,8.4 21,8.4', assis: '6.7,2.9 6.7,18.7 19.7,18.7', prosterne: '2,20.4 8.6,20.4 12.5,10.8 21.6,20.4' };
  const signe = (p, c) => `<svg viewBox="0 0 24 24" class="${c}" aria-hidden="true"><polyline points="${POSTURES[p]}"/></svg>`;

  const btn = (a, contenu, classe = '', donnees = {}) => `<button type="button" data-a="${a}" class="${classe}" ${Object.entries(donnees).map(([k, v]) => `${k}="${esc(v)}"`).join(' ')}>${contenu}</button>`;
  const arabe = (t, taille = 30, centre = false) => `<p class="ar${centre ? ' centre' : ''}" lang="ar" dir="rtl" style="--t:${taille}">${esc(t)}</p>`;
  const verset = (id, taille, centre) => arabe(coran.texte(id), taille, centre);
  const lienExterne = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`;
  const source = (t) => `<p class="source">${esc(t)}</p>`;
  /* La traduction telle quelle : les appels de note [1] ouvrent la note. */
  const francais = (id) => esc(coran.traduction(id)).replace(/\[\d+\]/g, (n) => `<a href="#" role="button" class="appel" data-a="notes" data-p="${id}" aria-label="Note ${n}">${n}</a>`);
  const traduit = (id, classe = '', avecSource = true) => `<div class="pile"><p class="${classe}">${francais(id)}</p>${avecSource ? source(TRADUCTION) : ''}</div>`;
  const partager = (p) => btn('partage', `${icone('points')} Partager`, 'lien', { 'data-p': p });
  const pastille = (n, fini) => `<span class="pastille${fini ? ' fini' : ''}">${fini ? icone('coche') : n}</span>`;
  const groupe = (titre, image, contenu) => `<section class="groupe"><h2>${image} ${esc(titre)}</h2><div class="carte">${contenu}</div></section>`;
  const ligne = (titre, a, classe = '', d = {}) => btn(a, `<span class="milieu">${esc(titre)}</span>${classe ? '' : `<span class="chevron">${icone('droite')}</span>`}`, `rang ${classe}`, d);
  const bascule = (titre, cle, explication) => `<div class="bloc"><label class="bascule"><span>${esc(titre)}</span><input type="checkbox" role="switch" data-c="bascule" data-p="${cle}" ${E[cle] ? 'checked' : ''}></label><p class="note-bas">${esc(explication)}</p></div>`;
  const basmala = (n) => { const b = coran.basmala(n); return b ? arabe(b, 28, true) : ''; };

  const suivi = (refs) => lecteur.refs === refs.join(',') && refs.length > 1;
  function ecoute(refs, titre = 'Écouter', avecCredit = true) {
    return RECITATION ? `<div class="pile ${suivi(refs) ? 'suit' : ''}" data-ecoute="${refs.join(',')}" data-titre="${esc(titre)}" ${avecCredit ? 'data-credit' : ''}>${corpsEcoute(refs, titre, avecCredit)}</div>` : '';
  }
  function corpsEcoute(refs, titre, avecCredit) {
    const p = refs.join(','), actif = lecteur.refs === p, enLigne = navigator.onLine, r = !actif && refs.length > 1 && positions[clePosition(refs)];
    const d = { 'data-p': p, ...(enLigne || actif ? {} : { disabled: '' }) };
    return `${btn('ecouter', `${icone(actif ? 'stop' : 'son')} ${actif ? 'Arrêter l\'écoute' : r ? `Reprendre à ${temps(r)}` : esc(titre)}`, refs.length > 1 ? 'bouton or' : 'lien', d)}
      ${r ? btn('ecouterDebut', 'Écouter depuis le début', 'lien', d) : ''}
      ${!enLigne ? '<p class="source">Écoute disponible avec Internet</p>' : lecteur.echec === p ? '<p class="source">La récitation n\'a pas pu être chargée. Vérifie ta connexion, puis réessaie.</p>' : avecCredit || lecteurDe(refs) !== recitateur() ? source(credit(refs)) : ''}`;
  }

  /* Une invocation seule, avec la voix choisie. */
  const ecouteVoix = (n, centre) => (voixPour(n) ? `<div class="pile large ${centre ? 'centre' : ''}" data-voix="${n}" ${centre ? 'data-centre' : ''}>${corpsVoix(n, centre)}</div>` : '');
  function corpsVoix(n, centre) {
    const v = voixPour(n), p = `i:${n}:${v.cle}`, actif = lecteur.refs === p, coupee = v.enLigne && !navigator.onLine;
    return `${btn('voixEcouter', `${icone(actif ? 'stop' : 'son')} ${actif ? 'Arrêter' : 'Écouter'}`, centre ? 'bouton' : 'lien', { 'data-p': p, ...(coupee && !actif ? { disabled: '' } : {}) })}
      <p class="source" role="status">${coupee ? `${v.nom} : écoute avec Internet` : lecteur.echec === p ? 'Le son n\'a pas pu être lu. Vérifie ta connexion, puis réessaie.' : `Lu par ${v.nom} · ${v.site}${v === voix() ? '' : `<br>${voix().nom} n'est pas proposé pour cette invocation.`}`}</p>`;
  }

  /* Une invocation du livre avec toutes les mentions demandées par IslamHouse. */
  function invocation(i, { fr = true, phon = true, centre = false } = {}) {
    const taille = !centre ? 28 : M.squelette(i.arabe).length <= 40 ? 40 : 32;
    return `<div class="pile large ${centre ? 'centre' : ''}">${arabe(i.arabe, taille, centre)}${ecouteVoix(i.n, centre)}
      ${E.phonetique && phon ? `<p class="second"><em>${esc(i.phonetique)}</em></p>` : ''}
      ${fr ? `<p class="${centre ? 'titre3' : ''}">${esc(i.francais)}</p>` : ''}
      <div class="pile source"><p>${esc(i.reference)}</p><p>La Citadelle du Musulman, n° ${i.n} · ${AUTEUR} · ${ISLAMHOUSE}</p><p>${lienExterne(LIVRE, 'Voir le livre')}</p></div>
      ${partager(`i:${i.n}`)}</div>`;
  }
  const lienHadith = (h) => `https://hadeethenc.com/${h.francais ? 'fr' : 'ar'}/browse/hadith/${h.id}`;
  /* Le hadith entier ; seule la formule du moment reste en couleur pleine. */
  function vueHadith([n, citation], centre = false) {
    const h = hadith(n);
    let k = -1;
    const texte = h.arabe.split(/(«[^»]*»)/).map((x, i) => (i % 2 && (k++, citation === null || k === citation) ? esc(x) : `<span class="estompe">${esc(x)}</span>`)).join('');
    return `<div class="pile large ${centre ? 'centre' : ''}"><p class="ar" lang="ar" dir="rtl" style="--t:28">${texte}</p>
      ${h.francais ? `<p>${esc(h.francais)}</p>` : '<p class="second">HadeethEnc n\'a pas encore traduit ce hadith en français.</p>'}
      <div class="pile source"><p>${esc(h.recueil)}. Degré : ${esc(h.degre)}.</p><p>HadeethEnc.com · hadith ${h.id} · copié le ${esc(T.formules.copieLe)}</p><p>${lienExterne(lienHadith(h), 'Voir sur HadeethEnc')}</p></div>
      ${partager(`h:${n}`)}</div>`;
  }

  // MARK: Onglets

  const entete = (titre, contenu, droite = '') => `<header class="entete sur-vert"><div><div class="ligne-titre"><h1 tabindex="-1">${titre}</h1>${droite}</div>${contenu}</div></header>`;
  let ouverte = null, recherche = '', invite = null;

  function etapesDePriere() {
    const g = [];
    let n = 0;
    for (const m of M.MOMENTS) {
      const lignes = m.id === 'm.fatiha' ? [{ sourate: 1, nom: m.nom }]
        : m.id !== 'm.sourate' ? [{ moment: m }]
        : E.sourates.length ? E.sourates.map((x) => ({ sourate: x, nom: coran.sourate(x).francais })) : [{ aucune: true }];
      if (g.at(-1)?.titre !== m.position) g.push({ titre: m.position, posture: m.posture, etapes: [] });
      g.at(-1).etapes.push(...lignes.map((l) => ({ ...l, numero: ++n })));
    }
    return g;
  }

  function vueEtape(e) {
    if (e.aucune) return btn('choisirSourates', `${pastille(e.numero)}<span class="milieu"><b>Récitation du Coran</b><span class="petit second">Choisir les sourates que tu récites</span></span>`, 'rang');
    const cle = e.moment ? e.moment.id : `s${e.sourate}`, ouvert = ouverte === cle;
    let nom, detail, part = null, corps = '';
    if (e.moment) {
      const liste = miennes(e.moment), n = liste.length;
      nom = e.moment.nom; detail = n ? `${n} invocation${s(n)}` : '1 hadith';
      if (ouvert) corps = e.moment.hadithSeul ? vueHadith(e.moment.hadiths[0])
        : liste.map((i) => invocation(i)).join('<hr>') + btn('moment', citadelle.invocations.filter((i) => i.moment === cle).length > 1 ? 'Choisir mes invocations' : 'Voir le détail', 'bouton accent', { 'data-p': cle });
    } else {
      const refs = coran.refs(e.sourate), m = mesurer(refs), r = refs.find((x) => !compris(x)) || refs[0];
      nom = e.nom; part = m.part; detail = `${m.compris} verset${s(m.compris)} compris sur ${m.total}`;
      if (ouvert) corps = `<p class="petit second">Verset ${versetDe(r)}${m.compris === m.total ? '' : ', à comprendre'}</p>${verset(r, 30)}${traduit(r)}${btn('etude', `Voir les ${m.total} versets`, 'bouton accent', { 'data-p': e.sourate })}`;
    }
    return btn('deplier', `${pastille(e.numero, part === 1)}<span class="milieu"><b>${esc(nom)}</b><span class="petit second">${detail}</span>${part === null ? '' : `<span class="jauge"><i style="width:${part * 100}%"></i></span>`}</span><span class="chevron bas">${icone('bas')}</span>`, 'rang', { 'data-p': cle, 'aria-expanded': ouvert })
      + (ouvert ? `<div class="deplie">${corps}</div>` : '');
  }

  function vuePriere() {
    const refs = mesPassages(), m = mesurer(refs), p = refs.find((r) => !compris(r)), tour = 2 * Math.PI * 38;
    return entete('Ma prière', `${btn('expliquerMesure', `<span class="anneau"><svg viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="38" stroke-opacity=".2"/>${m.part ? `<circle cx="42" cy="42" r="38" stroke="#e6bd6a" stroke-dasharray="${tour * m.part} ${tour}"/>` : ''}</svg><span aria-hidden="true">${m.compris}</span></span>
        <span class="pile"><span class="titre3 fort">${m.compris} passage${s(m.compris)} compris sur ${m.total}</span>${p ? `<span class="petit second">À comprendre : ${p.startsWith('v.1.') ? 'Al-Fatiha' : esc(nomDe(p))}, verset ${versetDe(p)}</span>` : ''}</span>`, 'mesure')}
      <div class="rangee">${btn('seance', 'Continuer', 'bouton or')}${btn('relecture', 'Relire ma prière', 'bouton')}</div>`, btn('choisirSourates', 'Mes sourates', 'capsule'))
      + `<main>${etapesDePriere().map((g) => groupe(g.titre, signe(g.posture, 'posture'), g.etapes.map(vueEtape).join(''))).join('')}</main>`;
  }

  function vueApprendre() {
    const d = M.DUREES[E.duree], enCours = E.seance && !M.estFinie(E.seance), t = M.maintenant();
    const n = mesPassages().filter((r) => M.estDue(E.etats[r], t)).length, p = mesPassages().find((r) => M.estNouveau(E.etats[r]));
    const detail = enCours ? 'Elle reprend exactement là où tu t\'es arrêté.' : n > d.revisions ? `${n} versets à revoir : on consolide, rien de nouveau cette fois.` : n ? `${n} verset${s(n)} à revoir.` : 'Aucune révision en attente.';
    return entete('Apprendre', `<div class="pile"><p class="titre3 fort">${enCours ? 'Ta séance t\'attend' : 'Quelques versets, à ton rythme'}</p><p class="petit second">${detail}</p></div>${btn('seance', enCours ? 'Reprendre' : 'Commencer', 'bouton or')}`)
      + `<main>${enCours ? '' : groupe('Durée de la séance', icone('minuteur'), `<div class="durees">${Object.entries(M.DUREES).map(([k, v]) => btn('duree', `${k} min<small>${v.nouveaux} nouveau${s(v.nouveaux, 'x')}</small>`, '', { 'data-p': k, 'aria-pressed': +k === E.duree })).join('')}</div>`)}
      ${p ? groupe('Prochain verset à découvrir', icone('etoile'), `<div class="bloc">${verset(p, 30)}<p class="petit second">${esc(nomDe(p))}, verset ${versetDe(p)}</p></div>`) : ''}</main>`;
  }

  /* « An-Nās » se trouve en tapant « nas ». */
  const simplifier = (t) => t.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '');
  function listeSourates() {
    const q = simplifier(recherche), r = coran.sourates.filter((x) => (!q && !recherche.trim()) || (q && (simplifier(x.francais).includes(q) || String(x.numero) === q)) || (!q && x.arabe.includes(recherche.trim())));
    if (!r.length) return `<p class="second centre" style="padding:32px">Aucune sourate pour « ${esc(recherche)} ».</p>`;
    return `<div class="carte" style="margin-top:20px">${r.map((x) => btn('lecture', `${pastille(x.numero)}<span class="milieu"><b>${esc(x.francais)}</b><span class="petit second">${coran.nombreVersets(x.numero)} versets</span></span><span class="nom-arabe" lang="ar" dir="rtl" aria-hidden="true">${esc(x.arabe)}</span><span class="chevron">${icone('droite')}</span>`, 'rang', { 'data-p': x.numero })).join('')}</div>`;
  }
  function vueLire() {
    const d = coran.sourate(E.derniereSourate);
    return entete('Lire', `<label class="champ">${icone('loupe')}<input type="search" data-i="recherche" value="${esc(recherche)}" placeholder="Nom ou numéro de sourate" aria-label="Nom ou numéro de sourate" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></label>
      ${d ? btn('lecture', `Reprendre ${esc(d.francais)}`, 'bouton or', { 'data-p': d.numero }) : ''}`) + `<main id="liste">${listeSourates()}</main>`;
  }

  const installee = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const surApple = () => /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const surTelephone = () => surApple() || /Android/.test(navigator.userAgent);
  const commentInstaller = () => (surApple()
    ? '<p>Dans Safari, touche le bouton <b>Partager</b>, puis <b>Sur l\'écran d\'accueil</b>, puis <b>Ajouter</b>.</p>'
    : invite ? btn('installer', 'Installer Khouchou', 'bouton accent') : '<p>Dans Chrome, touche le menu <b>⋮</b>, puis <b>Ajouter à l\'écran d\'accueil</b>.</p>');

  const curseurTaille = () => `<div class="pile large">${verset('v.1.2', 36, true)}<label class="curseur"><span class="source" aria-hidden="true">A</span><input type="range" min="1" max="1.4" step="0.1" value="${E.tailleArabe}" data-i="taille" aria-label="Taille de l'arabe"><span class="titre3" aria-hidden="true">A</span></label></div>`;

  function vueReglages() {
    return entete('Réglages', `<p class="petit second">Khouchou ${VERSION}, version web</p>`) + `<main>
      ${surTelephone() && !installee() ? groupe('Installer sur ton téléphone', icone('telephone'), `<div class="bloc petit">${commentInstaller()}<p class="note-bas">Khouchou s'ouvrira comme une appli, même sans réseau. Sur iPhone, l'appli installée ne reprend pas ce que tu as fait dans Safari : passe par « Sauvegarde ».</p></div>`) : ''}
      ${groupe('Ma prière', icone('priere'), ligne('Choisir mes sourates', 'choisirSourates'))}
      ${groupe('Lire et écouter', icone('texte'), `<div class="bloc"><p>Taille de l'arabe</p>${curseurTaille()}</div>
        ${bascule('Phonétique des invocations', 'phonetique', 'L\'arabe écrit en lettres françaises, tel que dans le livre. Il aide à démarrer, mais ne rend pas tous les sons.')}
        ${RECITATION ? btn('ouvrir', `<span class="milieu"><span>Récitateur</span><span class="petit second">${esc(recitateur().nom)}</span></span><span class="chevron">${icone('droite')}</span>`, 'rang', { 'data-p': 'recitateurs' }) : ''}
        ${btn('ouvrir', `<span class="milieu"><span>Voix des invocations</span><span class="petit second">${esc(voix().nom)}</span></span><span class="chevron">${icone('droite')}</span>`, 'rang', { 'data-p': 'voix' })}
        ${RECITATION ? bascule('Écoute en ligne', 'accordEcoute', `${EXPLIQUER_ECOUTE} Sans ton accord, rien ne lui est envoyé.`) : ''}`)}
      ${groupe('Ta progression', icone('disque'), ligne('Sauvegarde', 'ouvrir', '', { 'data-p': 'sauvegarde' }) + ligne('Effacer ma progression', 'effacer', 'rouge'))}
      ${groupe('À propos', icone('info'), ligne('Sources', 'ouvrir', '', { 'data-p': 'sources' }) + ligne('Licences', 'ouvrir', '', { 'data-p': 'licences' }))}
      <p class="note-bas" style="padding:16px 6px 0">Ta progression reste sur cet appareil : elle n'est envoyée à personne. ${RECITATION ? 'L\'écoute se connecte au site de Quran Foundation. ' : ''}${VOIX_DURAIHIM ? 'La voix de Hamad al-Duraihim se connecte à hisnmuslim.com. ' : ''}Comme tout site, l'hébergeur de la page (GitHub) reçoit l'adresse IP de l'appareil qui l'ouvre.</p></main>`;
  }

  const ONGLETS = [['Ma prière', 'priere', vuePriere], ['Apprendre', 'apprendre', vueApprendre], ['Lire', 'lire', vueLire], ['Réglages', 'reglages', vueReglages]];
  let onglet = 0;

  // MARK: Écrans ouverts par-dessus

  const barre = (titre, gauche = btn('retour', icone('gauche'), 'capsule', { 'aria-label': 'Retour' }), droite = '<span></span>') => `<header class="barre sur-vert">${gauche}<h1 tabindex="-1">${esc(titre)}</h1>${droite}</header>`;
  const blocSource = (titre, texte, lien) => `<section class="carte pleine"><h2 class="titre3">${titre}</h2><p class="petit">${texte}</p>${lien ? lienExterne(lien, new URL(lien).host) : ''}</section>`;

  const ECRANS = {
    etude: (e) => barre(coran.sourate(e.p).francais) + `<main>${basmala(e.p)}<div class="carte">${coran.refs(e.p).map((r) => btn('fiche', `<span class="milieu">${verset(r, 30)}${compris(r) ? `<span class="lien">${icone('coche')} Compris</span>` : ''}</span>`, 'rang', { 'data-p': r })).join('')}</div></main>`,

    moment: (e) => {
      const m = moment(e.p), liste = citadelle.invocations.filter((i) => i.moment === m.id), l = miennes(m);
      return barre(m.nom) + `<main>${liste.length > 1 ? '<p class="petit second" style="padding:6px">Le livre rapporte plusieurs invocations pour ce moment. Coche toutes celles que tu dis : ta relecture les montrera à la suite, dans l\'ordre du livre.</p>' : ''}
        ${liste.map((i) => { const c = l.includes(i); return `<div class="carte pleine">${invocation(i)}${liste.length > 1 ? btn('cocher', `${icone(c ? 'carrecoche' : 'carre')} ${c ? 'Je la dis' : 'Ajouter à ma prière'}`, 'lien', { 'data-p': m.id, 'data-n': i.n, 'aria-pressed': c, ...(c && l.length === 1 ? { disabled: '' } : {}) }) : ''}</div>`; }).join('')}
        ${m.hadithSeul ? `<div class="carte pleine">${vueHadith(m.hadiths[0])}</div>` : btn('ouvrir', `${icone('citation')} ${m.hadiths.length > 1 ? 'Voir les hadiths' : 'Voir le hadith'}`, 'lien', { 'data-p': 'hadiths', 'data-q': m.id })}</main>`;
    },

    hadiths: (e) => { const l = moment(e.p).hadiths; return barre(l.length > 1 ? 'Hadiths' : 'Hadith') + `<main>${l.map((h) => `<div class="carte pleine">${vueHadith(h)}</div>`).join('')}</main>`; },

    lecture: (e) => barre(coran.sourate(e.p).francais) + `<main>${ecoute(coran.refs(e.p), 'Écouter la sourate')}${basmala(e.p)}
      ${coran.refs(e.p).map((r) => `<article class="carte pleine" style="content-visibility:auto;contain-intrinsic-size:auto 300px"><span class="pastille" aria-label="Verset ${versetDe(r)}">${versetDe(r)}</span>${verset(r, 32)}${traduit(r)}${ecoute([r], 'Écouter', false)}${T.explication ? btn('fiche', 'Comprendre ce verset', 'lien', { 'data-p': r }) : partager(r)}</article>`).join('')}</main>`,

    recitateurs: () => barre('Récitateur') + `<main><p class="petit second" style="padding:6px">Touche un nom pour le choisir. Lecture de Hafs, comme le texte affiché.</p>
      <div class="carte" role="group" aria-label="Récitateurs">${RECITATEURS.map((x) => { const choisi = x === recitateur(), joue = lecteur.refs === `extrait:${x.cle}`; return `<div class="choix">${btn('recitateur', `<span class="milieu"><span>${esc(x.nom)}</span>${x.versets ? '' : `<span class="note-bas" style="font-weight:400">Versets seuls lus par ${esc(RECITATEURS[0].nom)}</span>`}</span>${choisi ? icone('coche') : ''}`, 'rang', { 'data-p': x.cle, 'aria-pressed': choisi })}${btn('extrait', `${icone(joue ? 'stop' : 'son')} ${joue ? 'Arrêter' : 'Extrait'}`, 'lien', { 'data-p': x.cle, 'aria-label': `${joue ? 'Arrêter l\'extrait' : 'Écouter un extrait'} de ${x.nom}`, ...(navigator.onLine || joue ? {} : { disabled: '' }) })}</div>`; }).join('')}</div>
      <p class="source" role="status" style="padding:0 6px">${!navigator.onLine ? 'Écoute disponible avec Internet' : lecteur.echec?.startsWith('extrait:') ? 'L\'extrait n\'a pas pu être chargé. Vérifie ta connexion, puis réessaie.' : 'Extrait : Al-Fatiha, verset 2 (entière pour Yasser ad-Doussari) · Quran Foundation'}</p></main>`,

    voix: () => barre('Voix des invocations') + `<main><p class="petit second" style="padding:6px">${VOIX.length > 1 ? 'Touche un nom pour le choisir. ' : ''}Les invocations sont lues une par une, en arabe.${VOIX_DURAIHIM ? '' : ' Les n° 31 et 32, à l\'ouverture, n\'ont pas encore de son.'}</p>
      <div class="carte" role="group" aria-label="Voix">${VOIX.map((v) => { const choisi = v === voix(), p = `i:33:${v.cle}`, joue = lecteur.refs === p; return `<div class="choix">${btn('voixChoisir', `<span class="milieu"><span>${esc(v.nom)}</span><span class="note-bas" style="font-weight:400">${v.enLigne ? 'En ligne' : 'Aussi sans Internet, une fois la page chargée'}</span></span>${choisi ? icone('coche') : ''}`, 'rang', { 'data-p': v.cle, 'aria-pressed': choisi })}${btn('voixEcouter', `${icone(joue ? 'stop' : 'son')} ${joue ? 'Arrêter' : 'Extrait'}`, 'lien', { 'data-p': p, 'aria-label': `${joue ? 'Arrêter l\'extrait' : 'Écouter un extrait'} de ${v.nom}`, ...(v.enLigne && !navigator.onLine && !joue ? { disabled: '' } : {}) })}</div>`; }).join('')}</div>
      <p class="source" role="status" style="padding:0 6px">${lecteur.echec?.startsWith('i:') ? 'L\'extrait n\'a pas pu être lu. Vérifie ta connexion, puis réessaie.' : 'Extrait : invocation n° 33, à l\'inclinaison.'}</p>
      ${VOIX_DURAIHIM ? `<div class="carte">${bascule('Connexion à hisnmuslim.com', 'accordVoix', `${EXPLIQUER_VOIX} Sans ton accord, rien ne lui est envoyé.`)}</div>` : ''}</main>`,

    sourates: (e) => barre('Mes sourates', btn('retour', 'Annuler', 'capsule'), btn('enregistrerSourates', 'Enregistrer', 'capsule')) + `<main><p class="petit second" style="padding:6px">Celles que tu récites après Al-Fatiha. En retirer une n'efface pas ce que tu as appris.</p>${casesSourates(e)}</main>`,

    sauvegarde: () => barre('Sauvegarde') + `<main>
      <div class="carte pleine"><p>Dernière : <b>${E.derniereSauvegarde ? jour(E.derniereSauvegarde) : 'jamais'}</b></p>${btn('exporter', 'Sauvegarder maintenant', 'bouton accent')}
        <p class="note-bas">Un fichier à garder dans Fichiers, iCloud Drive ou Google Drive. Le navigateur peut effacer ta progression, par exemple si tu vides ses données ou si tu restes longtemps sans ouvrir la page : pense à sauvegarder de temps en temps.</p></div>
      <div class="carte pleine"><label class="bouton accent" style="cursor:pointer">Restaurer une sauvegarde<input type="file" accept=".json,application/json" data-c="restaurer" style="position:absolute;width:1px;height:1px;opacity:0"></label>
        <p class="note-bas">Le même fichier marche dans l'app iPhone Khouchou et ici : tu peux passer ta progression de l'une à l'autre.</p></div></main>`,

    sources: () => barre('Sources') + `<main>
      ${blocSource('Texte arabe du Coran', 'Tanzil Project, Uthmani 1.1, lecture de Hafs. © 2007-2026 Tanzil Project, licence Creative Commons Attribution 3.0. Texte reproduit sans modification.', 'https://tanzil.net')}
      ${blocSource('Traduction et notes', `Traduction française, Rachid Maach. Source : QuranEnc.com, version ${coran.edition.version} du ${coran.edition.miseAJour}, avec son accord écrit du 26/12/2026. Texte reproduit sans modification.`, 'https://quranenc.com/fr/browse/french_rashid')}
      ${T.explication ? blocSource('Explication', `Traduction en français du Résumé de l'Exégèse du noble Coran, publiée par le Centre Tafsir pour les études coraniques. Source : QuranEnc.com, version ${coran.editionExplication.version} du ${coran.editionExplication.miseAJour}. Texte reproduit sans modification.`, 'https://quranenc.com/fr/browse/french_mokhtasar') : ''}
      ${blocSource('Invocations de la prière', `La Citadelle du Musulman, ${AUTEUR}. ${ISLAMHOUSE}, avec son accord écrit du 26/12/2026. ${citadelle.invocations.length} invocations copiées le ${citadelle.copieLe} : arabe, français, phonétique et références, sans modification.`, LIVRE)}
      ${blocSource('Voix des invocations', 'Récitation de Muhammad Jumah pour OpenDua (opendua.org), licence <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">Creative Commons Attribution 4.0</a>. Sons reproduits sans modification.', 'https://opendua.org/licence/audio')}
      ${VOIX_DURAIHIM ? blocSource('Seconde voix des invocations', 'Hamad al-Duraihim. Sons écoutés directement sur hisnmuslim.com : aucun n\'est copié ici.', 'https://www.hisnmuslim.com') : ''}
      ${blocSource('Hadiths', `HadeethEnc.com, ${T.formules.hadiths.length} hadiths copiés le ${T.formules.copieLe}. Textes arabes et français reproduits sans modification ; le n° 10945 (salam) n'est pas encore traduit en français.`, 'https://hadeethenc.com/fr')}
      ${RECITATION ? blocSource('Récitation', `Lecture de Hafs, par Quran Foundation. Récitateurs : ${RECITATEURS.map((x) => esc(x.nom)).join(', ')}. Écoutée en ligne : aucun son n'est gardé sur l'appareil.`, 'https://quran.foundation') : ''}
      ${blocSource('Police arabe', 'Amiri Quran, © 2010-2022 The Amiri Project Authors, licence SIL Open Font License 1.1.', 'https://openfontlicense.org')}
      ${blocSource('Révision espacée', 'ts-fsrs, licence MIT.', 'https://github.com/open-spaced-repetition/ts-fsrs')}
      <p class="petit second" style="padding:6px">Une traduction ne rend jamais tout le sens du Coran. Pour une question religieuse, adresse-toi à une personne de science.</p></main>`,

    licences: () => barre('Licences') + `<main><div class="carte">${Object.entries(LICENCES).map(([k, [nom]]) => ligne(nom, 'ouvrir', '', { 'data-p': 'licence', 'data-q': k })).join('')}</div></main>`,
    licence: (e) => barre(LICENCES[e.p][0]) + `<main><pre lang="en">${esc(LICENCES[e.p][1]())}</pre></main>`,

    seance: vueSeance, relecture: vueRelecture, accueil: vueAccueil,
  };
  const VERTS = ['seance', 'relecture', 'accueil'];

  const LICENCES = {
    fsrs: ['ts-fsrs (révision espacée)', () => T.licences.fsrs], amiri: ['Amiri Quran (police arabe)', () => T.licences.amiri],
    // La notice écrite à la fin du fichier de Tanzil, telle quelle.
    tanzil: ['Tanzil (texte arabe du Coran)', () => T.tanzil.split('\n').filter((l) => l.startsWith('#')).join('\n')],
  };
  const jour = (t) => M.versDate(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  const casesSourates = (e) => `<div class="carte">${[...M.ETUDIABLES].reverse().map((n) => `<label class="rang bascule"><span class="milieu"><span>${n}. ${esc(coran.sourate(n).francais)}</span><span class="note-bas">${coran.nombreVersets(n)} versets</span></span><input type="checkbox" role="switch" data-c="sourate" data-p="${n}" ${e.choix.has(n) ? 'checked' : ''}></label>`).join('')}</div>`;

  // MARK: Séance

  function vueSeance(e) {
    const S = E.seance;
    if (!S) return '';
    if (M.estFinie(S)) return vueFin(S);
    const x = S.etapes[S.index], r = x.passage, ex = x.exercice, nom = esc(nomDe(r));
    const cachee = ex === 'ecoute' && !e.choisi && !e.sansSon && ecoutePossible();
    const arabeCache = ex === 'ordre' || ex === 'sourateEntiere' || (ex === 'inverse' && !e.choisi) || cachee;
    const consigne = { decouverte: 'Un verset de ta prière', carte: 'Dis son sens, puis vérifie', choix: 'Que dit ce verset ?', ecoute: cachee ? 'Écoute, puis trouve le sens' : 'Que dit ce verset ?', inverse: 'Quel verset dit cela ?', ordre: `${nom} : touche les versets dans l'ordre`, sourateEntiere: `${nom}, en entier` }[ex];
    const sens = traduit(r, 'titre2');
    const verdict = () => { const ok = e.choisi === r; return `<p class="verdict ${ok ? 'juste' : ''}" role="status">${icone(ok ? 'coche' : 'retour')} ${ok ? 'C\'est bien ça' : ex === 'inverse' ? 'Pas tout à fait. C\'était ce verset :' : 'Pas tout à fait. Voici son sens :'}</p>`; };
    // Les appels de note ne sont pas des boutons dans une proposition : toucher la carte, c'est répondre.
    const carton = (o) => btn('repondreChoix', esc(coran.traduction(o)), 'proposition', { 'data-p': o });
    const propositions = () => (e.choisi ? verdict() + sens : x.options.map(carton).join('') + source(TRADUCTION));
    let corps = '', pret = true;
    if (ex === 'decouverte') corps = sens;
    else if (ex === 'carte') corps = e.visible ? sens : '';
    else if (ex === 'choix') { corps = propositions(); pret = !!e.choisi; }
    else if (ex === 'ecoute') { corps = (cachee ? ecoute([r], 'Écouter le verset') + btn('sansSon', 'Je ne peux pas écouter', 'lien') : '') + propositions(); pret = !!e.choisi; }
    else if (ex === 'inverse') { corps = (e.choisi ? verdict() : '') + sens + (e.choisi ? '' : x.options.map((o) => btn('repondreChoix', verset(o, 30), 'proposition', { 'data-p': o })).join('')); pret = !!e.choisi; }
    else if (ex === 'ordre') {
      const ranges = e.ranges || [], attendus = coran.refs(M.lireRef(r).sourate);
      pret = ranges.length === attendus.length;
      // Un verset n'est posé que s'il est à sa place : aucun ordre faux à l'écran.
      corps = ranges.map((o) => `<div class="pile">${verset(o, 28)}${traduit(o, '', false)}</div>`).join('') + (e.pasEncore ? `<p class="verdict" role="status">${icone('retour')} Pas encore celui-là</p>` : '')
        + x.options.filter((o) => !ranges.includes(o)).map((o) => btn('ranger', esc(coran.traduction(o)), 'proposition', { 'data-p': o })).join('') + source(TRADUCTION);
    } else corps = basmala(M.lireRef(r).sourate) + coran.refs(M.lireRef(r).sourate).map((o) => `<div class="pile">${verset(o, 32)}${traduit(o, '', false)}</div>`).join('') + source(TRADUCTION);

    let boutons = '';
    if (pret) {
      if (ex === 'carte' && !e.visible) boutons = btn('voirSens', 'Voir le sens', 'bouton or');
      else if (ex === 'carte' && x.estNotee) boutons = `<p class="petit second centre">Tu l'avais ?</p><div class="rangee">${M.NOTES.map(([n, t]) => btn('noter', t, 'bouton', { 'data-p': n })).join('')}</div>`;
      else boutons = btn('noter', 'Continuer', 'bouton or', { 'data-p': e.choisi ? (e.choisi === r ? 3 : 1) : '' });
    }
    const part = Math.round((S.index / S.etapes.length) * 100);
    return barre('', btn('retour', 'Arrêter', 'capsule')) + `<div class="avancement"><i class="plein" role="progressbar" aria-label="Avancement de la séance" aria-valuenow="${part}"><b style="width:${part}%"></b></i></div>
      <main><h2 class="fort second" style="font-size:1rem" tabindex="-1">${consigne}</h2>${arabeCache ? '' : `${verset(r, 38)}<p class="petit second">${nom}, verset ${versetDe(r)}</p>${ecoute([r])}<hr>`}${corps}</main>${boutons ? `<footer class="pied"><div>${boutons}</div></footer>` : ''}`;
  }

  function vueFin(S) {
    const p = mesPassages().find((r) => M.estNouveau(E.etats[r]));
    const liste = (t, l) => (l.length ? `<h2 class="fort second" style="font-size:1rem">${t}</h2><div class="carte pleine">${l.map((x) => verset(x.passage, 28)).join('<hr>')}</div>` : '');
    return `<main style="padding-top:calc(48px + env(safe-area-inset-top))"><h1 tabindex="-1">Séance terminée</h1>${liste('Tu l\'avais', S.resultats.filter((x) => x.reussi))}${liste('À revoir bientôt', S.resultats.filter((x) => !x.reussi))}
      ${p ? `<h2 class="fort second" style="font-size:1rem">Prochain passage</h2><div class="carte pleine">${verset(p, 28)}<p class="second">${esc(nomDe(p))}, verset ${versetDe(p)}</p></div>` : ''}</main><footer class="pied"><div>${btn('retour', 'Terminer', 'bouton or')}</div></footer>`;
  }

  // MARK: Relecture

  const pagesRelecture = () => etapesDePriere().flatMap((g) => g.etapes.filter((e) => !e.aucune).map((e) => ({ ...e, posture: g.posture, titre: e.moment ? e.moment.nom : coran.sourate(e.sourate).francais })));
  function vueRelecture(e) {
    const pages = pagesRelecture(), i = (e.i = Math.min(e.i, pages.length - 1)), p = pages[i], n = pages.length;
    const voir = (cle) => E.niveau === 'tout' || (E.niveau === 'cache' && e.vus.has(cle));
    let corps;
    if (p.sourate) corps = ecoute(coran.refs(p.sourate), 'Écouter la sourate') + basmala(p.sourate) + coran.refs(p.sourate).map((r) => `<div class="pile centre">${verset(r, 36, true)}${voir(r) ? traduit(r, 'titre3') : E.niveau === 'cache' ? btn('devoiler', 'Voir le sens', 'lien', { 'data-p': r }) : ''}</div>`).join('');
    else if (p.moment.hadithSeul) corps = vueHadith(p.moment.hadiths[0], true);
    else corps = miennes(p.moment).map((x) => (E.niveau === 'cache' ? btn('devoiler', voir(`i${x.n}`) ? 'Cacher le sens' : 'Voir le sens', 'lien', { 'data-p': `i${x.n}` }) : '') + invocation(x, { fr: voir(`i${x.n}`), phon: E.niveau !== 'arabe', centre: true })).join('<hr>');
    const traits = n <= 20 ? pages.map((_, k) => `<i class="${k === i ? 'ici' : k < i ? 'fait' : ''}"></i>`).join('') : `<i class="plein"><b style="width:${((i + 1) / n) * 100}%"></b></i>`;
    return barre(`Étape ${i + 1} sur ${n}`, btn('retour', 'Fermer', 'capsule'), btn('etapes', icone('priere'), 'capsule', { 'aria-label': 'Toutes les étapes' })) + `<div class="avancement" aria-hidden="true">${traits}</div>
      <main class="centre" style="gap:20px"><div class="segments" style="width:100%" role="group" aria-label="Affichage">${[['tout', 'Tout'], ['cache', 'Sens caché'], ['arabe', 'Arabe seul']].map(([k, t]) => btn('niveau', t, '', { 'data-p': k, 'aria-pressed': E.niveau === k })).join('')}</div>
      ${signe(p.posture, 'signe')}<h2 style="font-size:2rem;line-height:1.15">${esc(p.titre)}</h2>${corps}</main>
      <footer class="pied"><div><div class="rangee" style="flex-wrap:nowrap">${i ? btn('page', `${icone('gauche')} ${esc(pages[i - 1].titre)}`, 'bouton', { 'data-p': i - 1 }) : ''}${i + 1 < n ? btn('page', `${esc(pages[i + 1].titre)} ${icone('droite')}`, 'bouton or', { 'data-p': i + 1 }) : btn('retour', 'Terminer', 'bouton or')}</div></div></footer>`;
  }

  // MARK: Première ouverture

  function vueAccueil(e) {
    const etapes = surTelephone() && !installee() ? ['installer', 'taille', 'sourates', 'verset'] : ['taille', 'sourates', 'verset'], x = etapes[e.i];
    const titre = { installer: 'Garde Khouchou sur ton téléphone', taille: 'Lis-tu bien ce verset ?', sourates: 'Que récites-tu après Al-Fatiha ?', verset: 'Ton premier verset' }[x];
    const corps = {
      installer: () => `<div class="carte pleine">${commentInstaller()}</div><p class="petit second">Installe-la avant de commencer : elle s'ouvrira comme une appli, même sans réseau. Sur iPhone, ce que tu fais dans Safari ne suit pas dans l'appli installée.</p>`,
      taille: curseurTaille, sourates: () => casesSourates(e), verset: () => verset('v.1.1', 40) + traduit('v.1.1', 'titre2'),
    }[x]();
    return `<main style="padding-top:calc(36px + env(safe-area-inset-top));gap:20px"><h1 tabindex="-1">${titre}</h1>${corps}</main><footer class="pied"><div>${btn('accueilSuite', x === 'verset' ? 'Voir ma prière' : x === 'installer' ? 'Continuer sans installer' : 'Continuer', 'bouton or', { 'data-p': x })}</div></footer>`;
  }

  // MARK: Affichage et navigation

  const pile = [];
  const noeuds = ONGLETS.map(() => null);
  let nav;

  function peindre(noeud, html) {
    const a = document.activeElement, d = noeud.contains(a) && a !== noeud ? a.dataset : null;
    const cle = d && Object.entries(d).map(([k, v]) => `[data-${k}="${CSS.escape(v)}"]`).join('');
    noeud.innerHTML = html;
    if (cle) $(cle, noeud)?.focus({ preventScroll: true });
  }
  const dessinerOnglet = () => { if (noeuds[onglet]) peindre(noeuds[onglet], ONGLETS[onglet][2]()); };
  function dessinerNav() { peindre(nav, ONGLETS.map(([t, i], k) => btn('onglet', `${icone(i)}<span>${t}</span>`, '', { 'data-p': k, ...(k === onglet ? { 'aria-current': 'page' } : {}) })).join('')); }
  const dessiner = (e = pile.at(-1)) => { if (e) peindre(e.noeud, ECRANS[e.nom](e)); else dessinerOnglet(); };
  const titreSiPossible = (n) => ($('h1:not(:empty)', n) || $('h2[tabindex]', n))?.focus({ preventScroll: true });
  function inertie() {
    const haut = pile.at(-1)?.noeud;
    for (const n of [...noeuds.filter(Boolean), nav, ...pile.map((e) => e.noeud)]) n.inert = !!haut && n !== haut;
  }

  function allerOnglet(k) {
    arreterSon();
    if (k === onglet && noeuds[k]) { noeuds[k].scrollTo({ top: 0, behavior: 'smooth' }); return; }
    onglet = k;
    if (!noeuds[k]) { noeuds[k] = document.createElement('div'); noeuds[k].className = 'ecran onglet'; app.insertBefore(noeuds[k], nav); }
    noeuds.forEach((n, i) => { if (n) n.hidden = i !== k; });
    dessinerOnglet(); dessinerNav();
  }

  function ouvrir(nom, p, plus = {}) {
    const e = { nom, p, ...plus, noeud: document.createElement('div') };
    e.noeud.className = `ecran entre${VERTS.includes(nom) ? ' vert' : ''}`;
    arreterSon();
    pile.push(e); app.append(e.noeud);
    if (nom !== 'accueil') history.pushState({ n: pile.length }, '');
    dessiner(e); inertie(); titreSiPossible(e.noeud);
  }
  function depiler() {
    const e = pile.pop();
    if (!e) return;
    arreterSon();
    e.noeud.remove();
    if (e.nom === 'seance' && E.seance && M.estFinie(E.seance)) enregistrer(() => { E.seance = null; });
    dessiner(); inertie(); titreSiPossible(pile.at(-1)?.noeud || noeuds[onglet]);
  }
  function retour() { depiler(); history.back(); }
  addEventListener('popstate', (ev) => { $('dialog[open]')?.close(); while (pile.length > (ev.state?.n || 0)) depiler(); });

  function dialogue(classe, html, reponse) {
    const d = document.createElement('dialog');
    d.className = classe; d.innerHTML = html;
    d.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-r]');
      if (ev.target === d && classe === 'feuille') d.close(); else if (b) d.close(b.dataset.r);
    });
    d.addEventListener('close', () => { d.remove(); reponse?.(d.returnValue); });
    document.body.append(d); d.showModal();
    return d;
  }
  const alerte = (titre, texte, boutons = [['', 'OK', 'accent']], reponse) => dialogue('alerte', `<h2>${esc(titre)}</h2><p class="petit">${esc(texte)}</p><div class="actions">${boutons.map(([r, t, c]) => `<button type="button" class="bouton ${c || ''}" data-r="${r}" ${r ? '' : 'autofocus'}>${esc(t)}</button>`).join('')}</div>`, reponse);
  const feuille = (titre, corps, reponse) => dialogue('feuille', `<header><h2>${esc(titre)}</h2><button type="button" class="capsule" data-r="">Fermer</button></header><div class="pile large">${corps}</div>`, reponse);

  // MARK: Sons

  const audio = new Audio();
  const lecteur = { refs: null, echec: null };
  audio.preload = 'none';
  const temps = (t) => { const p2 = (n) => String(Math.floor(n)).padStart(2, '0'); return t >= 3600 ? `${Math.floor(t / 3600)}:${p2((t % 3600) / 60)}:${p2(t % 60)}` : `${Math.floor(t / 60)}:${p2(t % 60)}`; };

  /* Où l'on s'est arrêté dans chaque sourate, en secondes. À part de la progression : n'entre pas dans la sauvegarde. */
  const CLE_POSITIONS = 'khouchou.positions';
  let positions = {};
  try { positions = JSON.parse(localStorage.getItem(CLE_POSITIONS)) || {}; } catch { /* illisible : on repart du début */ }
  function ecrirePositions() { try { localStorage.setItem(CLE_POSITIONS, JSON.stringify(positions)); } catch { /* la lecture continue sans reprise */ } }
  /* Une position par récitateur, car ils n'ont pas le même rythme. Celles d'al-Afasy, les premières, n'ont pas de préfixe. */
  const clePosition = (refs) => { const n = M.lireRef(refs[0]).sourate, x = recitateur().cle; return x === 'afasy' ? n : `${x}:${n}`; };
  function garderPosition() {
    const n = lecteur.position; // fixée au départ : le récitateur peut changer dans un autre onglet
    if (!lecteur.refs?.includes(',')) return;
    if (audio.ended) delete positions[n];
    else if (audio.currentTime >= 5) positions[n] = Math.floor(audio.currentTime); // avant : pas encore chargé, on garde l'ancienne
    else return;
    ecrirePositions();
  }

  function rafraichirSon() {
    const e = pile.at(-1);
    if (['recitateurs', 'voix'].includes(e?.nom)) dessiner(e); else rafraichirEcoutes(e ? e.noeud : noeuds[onglet]);
  }
  /* Seulement les boutons d'écoute : redessiner tout l'écran ferait sauter la page dans une longue sourate. */
  function rafraichirEcoutes(noeud) {
    for (const z of noeud.querySelectorAll('[data-ecoute]')) {
      const refs = z.dataset.ecoute.split(',');
      z.classList.toggle('suit', suivi(refs));
      peindre(z, corpsEcoute(refs, z.dataset.titre, 'credit' in z.dataset));
    }
    for (const z of noeud.querySelectorAll('[data-voix]')) peindre(z, corpsVoix(+z.dataset.voix, 'centre' in z.dataset));
  }
  function arreterSon() {
    garderPosition();
    lecteur.refs = lecteur.echec = null;
    audio.pause();
  }
  const lancer = (url, debut = 0) => {
    audio.src = url;
    audio.onloadedmetadata = debut ? () => { audio.currentTime = debut; } : null;
    audio.play().catch((e) => { if (e.name !== 'AbortError') echouer(); });
  };
  function echouer() {
    const quoi = lecteur.refs;
    if (!quoi) return;
    arreterSon(); lecteur.echec = quoi; rafraichirSon();
  }
  /* Une sourate entière est un seul fichier : en arrière-plan, l'iPhone gèle la page et ne lancerait pas le verset suivant. */
  function reciter(refs, extrait) {
    const qui = lecteurDe(refs, extrait);
    const r = M.lireRef(refs[0]), p3 = (n) => String(n).padStart(3, '0'), entiere = refs.length > 1, nom = coran.sourate(r.sourate).francais;
    lecteur.position = clePosition(refs);
    lancer(entiere ? `${SOURATES_SON}${qui.sourates}/${String(r.sourate).padStart(qui.chiffres, '0')}.mp3` : `${qui.versets}${p3(r.sourate)}${p3(r.verset)}.mp3`, (entiere && !extrait && positions[lecteur.position]) || 0);
    titrerSon(entiere ? nom : `${nom}, verset ${r.verset}`, qui.nom);
  }
  /* Titre montré sur l'écran verrouillé. */
  const titrerSon = (title, artist) => { if ('mediaSession' in navigator && window.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({ title, artist, album: 'Khouchou' }); };
  audio.addEventListener('error', echouer);
  audio.addEventListener('ended', () => { arreterSon(); rafraichirSon(); });
  audio.addEventListener('pause', () => { if (lecteur.refs?.startsWith('i:') && !audio.ended) { arreterSon(); rafraichirSon(); } }); // casque débranché, appel
  audio.addEventListener('pause', garderPosition);
  addEventListener('pagehide', garderPosition);
  document.addEventListener('visibilitychange', garderPosition);
  let derniere = 0;
  audio.addEventListener('timeupdate', () => {
    if (Math.abs(audio.currentTime - derniere) >= 5) { derniere = audio.currentTime; garderPosition(); } // si l'iPhone ferme l'appli
  });

  // MARK: Partage

  function passage(p) {
    if (p.startsWith('i:')) { const i = citadelle.invocations.find((x) => x.n === +p.slice(2)); return { reference: `La Citadelle du Musulman, n° ${i.n}`, arabe: i.arabe, francais: i.francais, source: `${AUTEUR} · ${ISLAMHOUSE} · copié le ${citadelle.copieLe}\n${LIVRE}` }; }
    if (p.startsWith('h:')) { const h = hadith(+p.slice(2)); return { reference: `${h.recueil}. Degré : ${h.degre}.`, arabe: h.arabe, francais: h.francais || '', source: `HadeethEnc.com · hadith ${h.id} · copié le ${T.formules.copieLe}` }; }
    return { reference: `${nomDe(p)} ${affichage(p)}`, arabe: coran.texte(p), francais: coran.traduction(p), source: TRADUCTION };
  }

  /* 1080 pixels de large. Un très long texte est rendu moins finement, jamais coupé. */
  async function image(p) {
    await document.fonts.load('34px "Amiri Quran"', p.arabe);
    const c = document.createElement('canvas'), x = c.getContext('2d'), L = 360, G = 40, D = 24, large = L - G - D;
    const sys = '-apple-system, "Segoe UI", Roboto, sans-serif';
    const blocs = [
      { t: p.arabe, f: '34px "Amiri Quran"', h: 72, rtl: true, c: '#000' }, { t: p.francais, f: `17px ${sys}`, h: 23, c: '#000' },
      { t: p.reference, f: `500 13px ${sys}`, h: 18, c: '#000' }, { t: p.source, f: `11px ${sys}`, h: 15, c: '#5a6664', serre: true },
    ].filter((b) => b.t);
    let y = 32;
    for (const b of blocs) {
      x.font = b.f; x.direction = b.rtl ? 'rtl' : 'ltr';
      b.lignes = b.t.split('\n').flatMap((para) => {
        const l = [];
        let ici = '';
        // Un signe de pause isolé reste avec le mot qui le précède.
        for (const mot of para.split(/ (?=\S*\p{L})/u)) { const essai = ici ? `${ici} ${mot}` : mot; if (ici && x.measureText(essai).width > large) { l.push(ici); ici = mot; } else ici = essai; }
        return [...l, ici];
      });
      if (y > 32) y += b.serre ? 2 : 16;
      b.y = y; y += b.lignes.length * b.h;
    }
    const H = y + 32, e = Math.min(3, 12000 / H);
    c.width = L * e; c.height = H * e; x.scale(e, e);
    x.fillStyle = '#f6f8f7'; x.fillRect(0, 0, L, H);
    x.fillStyle = '#0b5b55'; x.beginPath(); x.roundRect(18, 32, 6, H - 64, 3); x.fill();
    x.textBaseline = 'middle';
    for (const b of blocs) { x.font = b.f; x.fillStyle = b.c; x.direction = b.rtl ? 'rtl' : 'ltr'; x.textAlign = b.rtl ? 'right' : 'left'; b.lignes.forEach((l, i) => x.fillText(l, b.rtl ? L - D : G, b.y + (i + 0.5) * b.h)); }
    return new Promise((ok, non) => { c.toBlob((o) => (o ? ok(o) : non(new Error('image vide'))), 'image/png'); });
  }

  /* Feuille de partage du téléphone ; ailleurs, téléchargement. Rend faux si l'utilisateur a renoncé. */
  async function donner(contenu, nom, type) {
    const f = new File([contenu], nom, { type });
    if (surTelephone() && navigator.canShare?.({ files: [f] })) {
      try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f); a.download = nom;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    return true;
  }

  function ouvrirPartage(p) {
    const x = passage(p);
    // L'image est prête avant le toucher : Safari refuse le partage si l'on attend trop après.
    const prete = image(x); prete.catch(() => {});
    const d = feuille(x.reference, `<button type="button" class="bouton" id="partager">Partager en image</button>`);
    $('#partager', d).onclick = async () => { try { if (await donner(await prete, 'Khouchou.png', 'image/png')) d.close(); } catch { alerte('Partage impossible', 'L\'image n\'a pas pu être préparée.'); } };
  }

  // MARK: Actions

  const local = () => pile.at(-1);
  function preparerSeance() {
    if (E.seance && !M.estFinie(E.seance)) return true;
    const plan = compositeur.composer({ passages: mesPassages(), etats: E.etats, jour: M.maintenant(), duree: E.duree, ecoute: ecoutePossible() && E.accordEcoute });
    if (!plan.etapes.length) { alerte('Tout est à jour', 'Rien à revoir aujourd\'hui. Tu peux relire ta prière, ou ajouter une sourate dans « Mes sourates ».'); return false; }
    return enregistrer(() => { E.seance = M.nouvelleSeance(plan.etapes, M.maintenant()); });
  }
  function choisirSourates(liste) {
    return enregistrer(() => {
      E.sourates = M.filtrerSourates(liste).sort((a, b) => b - a);
      // Une séance composée pour d'autres sourates n'a plus de sens.
      const g = new Set(mesPassages());
      if (E.seance && !E.seance.etapes.every((x) => g.has(x.passage))) E.seance = null;
    });
  }
  function changerPage(i) { const e = local(); arreterSon(); e.i = i; e.vus.clear(); dessiner(e); e.noeud.scrollTop = 0; }
  const reglerTaille = () => document.documentElement.style.setProperty('--reglage', E.tailleArabe);

  const ACTIONS = {
    retour, onglet: (p) => allerOnglet(+p), ouvrir: (p, d) => ouvrir(p, d.q),
    deplier: (p) => { arreterSon(); ouverte = ouverte === p ? null : p; dessinerOnglet(); },
    choisirSourates: () => ouvrir('sourates', null, { choix: new Set(E.sourates) }),
    enregistrerSourates: () => { if (choisirSourates([...local().choix])) retour(); },
    expliquerMesure: () => alerte('Comment c\'est calculé', 'On compte les versets dont tu devrais encore connaître le sens dans une semaine, d\'après tes réponses. Ce nombre peut baisser si tu ne révises pas : c\'est normal.'),
    seance: () => { if (preparerSeance()) ouvrir('seance'); },
    relecture: () => {
      ouvrir('relecture', null, { i: 0, vus: new Set() });
      if (!E.rappelVu) alerte('À lire en dehors de la prière', 'Cet écran sert à te préparer ou à réviser, pas à suivre pendant que tu pries.', [['', 'Compris', 'accent']], () => enregistrer(() => { E.rappelVu = true; }));
    },
    etude: (p) => ouvrir('etude', +p), moment: (p) => ouvrir('moment', p),
    lecture: (p) => { enregistrer(() => { E.derniereSourate = +p; }); ouvrir('lecture', +p); },
    duree: (p) => { enregistrer(() => { E.duree = +p; }); dessinerOnglet(); },
    notes: (p) => feuille(`Notes du verset ${affichage(p)}`, `<p class="notes">${esc(coran.notes(p))}</p>${source(TRADUCTION)}`),
    fiche: (p) => feuille(`${nomDe(p)} ${affichage(p)}`, `${verset(p, 34)}${traduit(p, 'titre3')}${coran.explication(p) ? `<details class="carte pleine"><summary class="fort">Comprendre ce verset</summary><p>${esc(coran.explication(p))}</p>${source(`Résumé de l'Exégèse · Centre Tafsir pour les études coraniques · QuranEnc.com · v${coran.editionExplication.version}`)}</details>` : ''}${partager(p)}`),
    partage: ouvrirPartage,
    cocher: (p, d) => { enregistrer(() => { E.invocations = { ...E.invocations, [p]: M.basculer(citadelle, p, E.invocations[p], +d.n) }; }); dessiner(); },
    voixEcouter: (p) => {
      const [, n, cle] = p.split(':'), v = VOIX.find((x) => x.cle === cle);
      const jouer = () => { arreterSon(); lecteur.refs = p; lancer(v.url(n)); titrerSon(`Invocation n° ${n}`, v.nom); rafraichirSon(); };
      if (lecteur.refs === p) { arreterSon(); rafraichirSon(); } else if (!v.enLigne || E.accordVoix) jouer();
      else alerte('Écouter cette voix en ligne ?', `${EXPLIQUER_VOIX} Tu peux changer d'avis dans Réglages, « Voix des invocations ».`, [['oui', 'Accepter et écouter', 'accent'], ['', 'Ne pas écouter']], (r) => { if (r === 'oui') { enregistrer(() => { E.accordVoix = true; }); jouer(); } });
    },
    voixChoisir: (p) => { enregistrer(() => { E.voix = p; }); dessiner(); },
    ecouter: (p) => {
      const x = p.startsWith('extrait:') && RECITATEURS.find((y) => p === `extrait:${y.cle}`);
      const jouer = () => { arreterSon(); lecteur.refs = p; if (x) reciter(x.versets ? ['v.1.2'] : coran.refs(1), x); else reciter(p.split(',')); rafraichirSon(); };
      if (lecteur.refs === p) { arreterSon(); rafraichirSon(); } else if (E.accordEcoute) jouer();
      else alerte('Écouter la récitation ?', `${EXPLIQUER_ECOUTE} Tu peux changer d'avis dans Réglages.`, [['oui', 'Accepter et écouter', 'accent'], ['', 'Ne pas écouter']], (r) => { if (r === 'oui') { enregistrer(() => { E.accordEcoute = true; }); jouer(); } });
    },
    ecouterDebut: (p) => { delete positions[clePosition(p.split(','))]; ecrirePositions(); rafraichirSon(); ACTIONS.ecouter(p); },
    extrait: (p) => ACTIONS.ecouter(`extrait:${p}`),
    recitateur: (p) => { enregistrer(() => { E.recitateur = p; }); dessiner(); },
    // Séance
    voirSens: () => { local().visible = true; dessiner(); },
    sansSon: () => { arreterSon(); local().sansSon = true; dessiner(); },
    repondreChoix: (p) => { const e = local(); arreterSon(); e.choisi = p; dessiner(); e.noeud.scrollTop = 0; titreSiPossible(e.noeud); },
    ranger: (p) => {
      const e = local(), r = (e.ranges ||= []), suivant = coran.refs(M.lireRef(E.seance.etapes[E.seance.index].passage).sourate)[r.length];
      e.pasEncore = coran.traduction(p) !== coran.traduction(suivant); // deux versets au texte identique se valent
      if (!e.pasEncore) r.push(p);
      dessiner();
    },
    noter: (p) => {
      const e = local(), note = p ? +p : null;
      const ok = enregistrer(() => {
        const x = E.seance.etapes[E.seance.index];
        if (note && x.estNotee) {
          const t = M.maintenant(), avant = E.etats[x.passage] || M.nouvelEtat(t);
          E.etats[x.passage] = M.repondre(avant, note, t);
          E.reponses.push({ passage: x.passage, date: t, note, exercice: x.exercice, stabiliteAvant: avant.stabilite });
        }
        M.avancer(E.seance, note);
      });
      if (!ok) return;
      arreterSon();
      Object.assign(e, { visible: false, choisi: null, ranges: null, pasEncore: false, sansSon: false });
      dessiner(e); e.noeud.scrollTop = 0; titreSiPossible(e.noeud);
    },
    // Relecture
    niveau: (p) => { enregistrer(() => { E.niveau = p; }); local().vus.clear(); dessiner(); },
    devoiler: (p) => { const v = local().vus; if (!v.delete(p)) v.add(p); dessiner(); },
    page: (p) => { changerPage(+p); titreSiPossible(local().noeud); },
    etapes: () => { const i = local().i; feuille('Toutes les étapes', `<div class="carte">${pagesRelecture().map((x, k) => `<button type="button" class="rang" data-r="${k}">${pastille(k + 1, false)}<span class="milieu ${k === i ? 'fort' : ''}">${esc(x.titre)}</span></button>`).join('')}</div>`, (r) => { if (r) changerPage(+r); }); },
    // Première ouverture et installation
    accueilSuite: (p) => {
      const e = local();
      if (p === 'sourates' && !choisirSourates([...e.choix])) return;
      if (p !== 'verset') { e.i++; dessiner(); e.noeud.scrollTop = 0; titreSiPossible(e.noeud); return; }
      if (enregistrer(() => { E.accueilVu = true; })) { navigator.storage?.persist?.().catch(() => {}); depiler(); }
    },
    installer: async () => { const i = invite; invite = null; await i.prompt(); dessiner(); },
    // Sauvegarde
    exporter: async () => {
      const t = M.maintenant(), d = new Date(), nom = `Khouchou_sauvegarde_${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
      if (await donner(M.ecrireSauvegarde(E, t), nom, 'application/json')) { enregistrer(() => { E.derniereSauvegarde = t; }); dessiner(); }
    },
    effacer: () => alerte('Effacer toute ta progression ?', 'Tes révisions et tes réponses seront supprimées pour de bon. Tes sourates choisies restent.', [['oui', 'Tout effacer', 'danger'], ['', 'Annuler']], (r) => {
      if (r === 'oui' && enregistrer(() => { E.etats = {}; E.reponses = []; E.seance = null; })) { positions = {}; ecrirePositions(); dessiner(); }
    }),
  };

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-a]');
    if (b?.tagName === 'A') ev.preventDefault();
    if (b && !b.disabled) ACTIONS[b.dataset.a](b.dataset.p, b.dataset);
  });
  document.addEventListener('input', (ev) => {
    const c = ev.target, i = c.dataset.i;
    if (i === 'recherche') { recherche = c.value; $('#liste').innerHTML = listeSourates(); }
    if (i === 'taille') { enregistrer(() => { E.tailleArabe = +c.value; }); reglerTaille(); }
  });
  document.addEventListener('change', async (ev) => {
    const c = ev.target, p = c.dataset.p;
    if (c.dataset.c === 'bascule') { enregistrer(() => { E[p] = c.checked; }); c.checked = E[p]; if (p === 'accordVoix' && !E[p] && lecteur.refs?.endsWith(':duraihim')) { arreterSon(); rafraichirSon(); } }
    if (c.dataset.c === 'sourate') local().choix[c.checked ? 'add' : 'delete'](+p);
    if (c.dataset.c === 'restaurer' && c.files[0]) {
      const texte = await c.files[0].text();
      c.value = '';
      let r;
      try { r = M.lireSauvegarde(texte, coran); } catch (e) { alerte('Sauvegarde refusée', e.message); return; }
      const { date, ...reste } = r;
      alerte('Remplacer ta progression ?', `Sauvegarde du ${jour(date)} : ${Object.keys(r.etats).length} versets vus, ${r.reponses.length} réponses. Ce que tu as fait depuis sera perdu.`, [['oui', 'Remplacer', 'danger'], ['', 'Annuler']], (x) => {
        if (x === 'oui' && enregistrer(() => { Object.assign(E, reste); })) { reglerTaille(); dessiner(); alerte('Sauvegarde restaurée.', ''); }
      });
    }
  });

  /* Glisser d'une étape à l'autre en relecture, sans gêner le défilement vertical. */
  let doigt = null;
  document.addEventListener('touchstart', (ev) => { doigt = ev.touches.length === 1 ? ev.touches[0] : null; }, { passive: true });
  document.addEventListener('touchend', (ev) => {
    const e = local(), f = ev.changedTouches[0];
    if (!doigt || e?.nom !== 'relecture' || $('dialog[open]')) return;
    const x = f.clientX - doigt.clientX, y = f.clientY - doigt.clientY, i = e.i + (x < 0 ? 1 : -1);
    // Le bord gauche reste au geste « retour » de Safari.
    if (doigt.clientX > 30 && Math.abs(x) > 80 && Math.abs(x) > 2.5 * Math.abs(y) && i >= 0 && i < pagesRelecture().length) changerPage(i);
  }, { passive: true });

  addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); invite = ev; if (!pile.length || local().nom === 'accueil') dessiner(); });
  if (RECITATION) ['online', 'offline'].forEach((n) => addEventListener(n, () => { if (pile.at(-1)?.nom === 'lecture') rafraichirSon(); else dessiner(); }));
  // Un autre onglet du navigateur a écrit : on repart de ce qui est enregistré.
  addEventListener('storage', (ev) => { if (ev.key === CLE) { relire(); reglerTaille(); if (local()?.nom === 'seance' && !E.seance) retour(); else dessiner(); } });
  // Le lendemain, l'appli restée ouverte recompte ce qui est à revoir.
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !pile.length) dessinerOnglet(); });

  // MARK: Démarrage

  history.replaceState({ n: 0 }, '');
  app.innerHTML = '';
  nav = document.createElement('nav');
  nav.className = 'onglets'; nav.setAttribute('aria-label', 'Rubriques');
  app.append(nav);
  reglerTaille();
  onglet = -1;
  allerOnglet(0);
  if (illisible) alerte('Progression illisible', 'Ce qui était enregistré est abîmé. Une copie est gardée. Si tu as une sauvegarde, restaure-la dans Réglages.');
  if (!E.accueilVu) ouvrir('accueil', null, { i: 0, choix: new Set(E.sourates) });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then((r) => r.active.postMessage('completer')).catch(() => {});
  }
})();
