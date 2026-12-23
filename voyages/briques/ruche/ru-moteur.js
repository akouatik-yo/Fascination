/* Ruche — le moteur : état, économie à pas fixe, conditions et effets du contrat (CONTRAT.md), saisons, reine, faux-bourdons,
   essaimages, reprise au dernier jalon, hors ligne, sauvegarde (brique coffre), printemps suivant. Aucune interface ici :
   les vues lisent RU.etat et écoutent RU.on(…). Tout nombre « à régler » est dans RU_EQUILIBRE (calé par ru-simu.mjs). */
(function (g) {
  'use strict';
  const D = () => g.RU_RECIT || {};
  const cl = (x, a, b) => (x < a ? a : x > b ? b : x);
  const PAS = 0.25;                       // pas fixe, secondes réelles
  const JOUR_S = { 1: 12, 2: 10, 3: 15 };  // durée d'un jour de ruche
  const SAISONS = ['printemps', 'ete', 'automne', 'hiver'];

  /* Équilibrage : coefficients globaux et facteurs par amélioration (coûts du récit × k). Réglés par la simulation (ru-simu.mjs). */
  const EQ = (g.RU_EQUILIBRE = g.RU_EQUILIBRE || {
    global: { ponteK: 4, placesK: 26, mielK: 40, clic: 1, butinage: 0.02, transfo: 0.03, ponte: 1, coutGlobal: 1, conso: 1, desynchro: 1, voler: 1, froid: 1, horsLigne: 0.5 },
    ameliorations: {},   // { id: { cout: k } }
    fleurs: {},
  });
  const G = EQ.global;

  /* ───────── hasard à graine (reproductible en simulation) ───────── */
  function graine(n) { let f = n >>> 0; return () => { f += 1831565813; let l = f; l = Math.imul(l ^ (l >>> 15), l | 1); l ^= l + Math.imul(l ^ (l >>> 7), l | 61); return ((l ^ (l >>> 14)) >>> 0) / 4294967296; }; }
  let alea = graine(Date.now() & 0xffffff);

  /* ───────── bus ───────── */
  const abonnes = {};
  const on = (e, f) => { (abonnes[e] = abonnes[e] || []).push(f); return () => { abonnes[e] = (abonnes[e] || []).filter((x) => x !== f); }; };
  const emettre = (e, d) => { (abonnes[e] || []).slice().forEach((f) => { try { f(d); } catch (x) { if (g.console) console.error('RU.on(' + e + ')', x); } }); };

  /* ───────── formats ───────── */
  const FINE = '\u202f';
  const nbsp = (s) => String(s).replace(/ ([;:!?»])/g, FINE + '$1').replace(/« /g, '«' + FINE);
  function fmt(n) {
    if (!isFinite(n)) return '∞';
    const a = Math.abs(n), s = n < 0 ? '−' : '';
    if (a < 1000) return s + (a < 10 && a % 1 ? (Math.round(a * 10) / 10).toString().replace('.', ',') : Math.floor(a).toString());
    if (a < 1e10) return s + Math.floor(a).toString().replace(/\B(?=(\d{3})+(?!\d))/g, FINE);
    const mots = [[1e18, 'trillions'], [1e15, 'billiards'], [1e12, 'billions'], [1e9, 'milliards']];
    for (const [v, m] of mots) if (a >= v) return s + (Math.round((a / v) * 10) / 10).toString().replace('.', ',') + ' ' + m;
    return s + Math.floor(a);
  }
  function duree(s) {
    s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
    if (h && m) return h + ' h ' + (m < 10 ? '0' : '') + m; if (h) return h + ' h'; if (m) return m + ' min'; return s + ' s';
  }

  /* ───────── état ───────── */
  let E = null, META = null, K = null;
  const META0 = () => ({ finsVues: [], derniereFin: null, drapeaux: {}, champs: [], heritages: [], heritageActif: null, parties: 0, clicsTotal: 0, reglages: { son: true } });
  function neuf() {
    return {
      v: 1, partie: (META ? META.parties : 0) + 1, graine: (Math.random() * 1e9) | 0,
      acte: 1, jour: 1, saison: 'printemps', heure: 6, temps: 0, vitesse: 1,
      nectar: 0, miel: 0, cire: 0, distance: 0, froid: 714, etape: 0,
      pop: 0, fb: 0, reine: 1, reineAbsente: 0, chants: 0, garde: 0.04, curseurGarde: false,
      achats: {}, debloque: {}, fleursSignees: {}, catalogue: false, drapeaux: {}, vus: {}, choixFaits: {}, jours: {}, compteurs: {},
      mods: {}, tempo: [], clicMode: 'butiner', fatigue: 0, chaleur: 0, clics: 0, bugTouches: 0, carnetTouches: 0, reclamations: 0,
      meteo: 'beau', sigma: 0, sigmaBruit: 0, stockAlerte: 0,
      choixEnCours: null, fin: null, champs: [], danse: null, journal: [], morts: 0, mortsJour: 0, nes: 0,
      dernierJalon: null, effondrements: 0, scene: 'prairie', peinture: 'printemps', revelations: [], seqs: {},
      prochainEvt: 15, horsLigne: false, vieux: 'aucun', pctSurvie: 0, pertesEvitees: 0, pertesTotales: 0, accueilFait: false,
    };
  }

  /* ───────── modificateurs ───────── */
  function mod(cle) {
    let mul = 1, add = 0, fixe = null; const m = E.mods[cle];
    if (m) { mul *= m.mul; add += m.add; if (m.fixe != null) fixe = m.fixe; }
    for (const t of E.tempo) if (t.cle === cle) { if (t.mul != null) mul *= t.mul; if (t.add) add += t.add; if (t.fixe != null) fixe = t.fixe; }
    return { mul, add, fixe };
  }
  const val = (cle, base) => { const m = mod(cle); return m.fixe != null ? m.fixe * m.mul + m.add : base * m.mul + m.add; };
  function ajouterMod(x) {
    if (x.jours) { E.tempo.push({ cle: x.cle, mul: x.mul, add: x.add, fixe: x.fixe, fin: E.jour + x.jours }); return; }
    const m = (E.mods[x.cle] = E.mods[x.cle] || { mul: 1, add: 0, fixe: null });
    if (x.mul != null) m.mul *= x.mul; if (x.add != null) m.add += x.add; if (x.fixe != null) m.fixe = x.fixe;
  }

  /* ───────── conditions ───────── */
  const OPS = { '>=': (a, b) => a >= b, '<=': (a, b) => a <= b, '>': (a, b) => a > b, '<': (a, b) => a < b, '==': (a, b) => a === b, '=': (a, b) => a === b };
  const lecture = (k) => {
    switch (k) {
      case 'pop': return E.pop; case 'fb': return E.fb; case 'reine': return E.reine; case 'froid': return E.froid; case 'clics': return E.clics;
      case 'champs': return E.champs.length; case 'etape': return E.etape; case 'distance': return E.distance; case 'chants': return E.chants;
      case 'jour': return E.jour; case 'nectar': case 'miel': case 'cire': return E[k]; default: return E[k] != null ? E[k] : 0;
    }
  };
  function evaluer(c) {
    if (c == null || c === true) return true; if (c === false) return false;
    if (Array.isArray(c)) return c.every(evaluer);
    for (const k of Object.keys(c)) {
      const v = c[k]; let ok = true;
      switch (k) {
        case 'acte': ok = E.acte === v; break;
        case 'saison': ok = (Array.isArray(v) ? v : [v]).includes(E.saison); break;
        case 'drapeau': ok = Array.isArray(v) ? E.drapeaux[v[0]] === v[1] || (v.length === 1 && !!E.drapeaux[v[0]]) : !!E.drapeaux[v]; break;
        case 'achat': ok = (E.achats[v] || 0) > 0; break;
        case 'achats': ok = (E.achats[v[0]] || 0) >= v[1]; break;
        case 'vu': ok = !!(E.vus[v] || E.choixFaits[v]); break;
        case 'finVue': ok = META.finsVues.includes(v); break;
        case 'finsVues': ok = OPS[v[0]](META.finsVues.length, v[1]); break;
        case 'partie': ok = OPS[v[0]](E.partie, v[1]); break;
        case 'hasard': ok = alea() < v; break;
        case 'tout': ok = v.every(evaluer); break;
        case 'un': ok = v.some(evaluer); break;
        case 'non': ok = !evaluer(v); break;
        case 'compteur': ok = OPS[v[1]]((E.compteurs[v[0]] || 0), v[2]); break;
        default: ok = Array.isArray(v) && OPS[v[0]] ? OPS[v[0]](lecture(k), v[1]) : lecture(k) === v;
      }
      if (!ok) return false;
    }
    return true;
  }

  /* ───────── textes ───────── */
  const dernierTirage = {};
  function tirerVariante(tab) {
    const cle = tab.length + ':' + String(tab[0]).slice(0, 24); if (tab.length === 1) return tab[0];
    let i; do { i = Math.floor(alea() * tab.length); } while (i === dernierTirage[cle]); dernierTirage[cle] = i; return tab[i];
  }
  function habiller(s, ctx) {
    ctx = ctx || {};
    const t = { jour: Math.floor(E.jour), n: ctx.n != null ? fmt(ctx.n) : '', pct: Math.round(E.pctSurvie), duree: ctx.duree || '', clics: fmt(META.clicsTotal + 0), j: ctx.j != null ? ctx.j : '',
      champs: E.champs.length, heures: Math.round(E.froid), fb: Math.round(E.fb) };
    if (ctx.j == null) for (const k of Object.keys(E.jours)) if (s.includes('{j}')) { t.j = E.jours[k]; break; }
    return nbsp(s.replace(/\{(\w+)\}/g, (m, k) => (t[k] != null ? t[k] : m)));
  }
  // → { t, voix } ou null (TEXTE : chaîne | variantes | { t, voix, si })
  function resoudre(x, voix, ctx) {
    if (x == null) return null;
    if (typeof x === 'string') return { t: habiller(x, ctx), voix: voix || 'recit' };
    if (Array.isArray(x)) return resoudre(tirerVariante(x), voix, ctx);
    if (x.si && !evaluer(x.si)) return null;
    return resoudre(x.t, x.voix || voix, ctx);
  }
  function dire(x, voix, ctx) {
    const r = resoudre(x, voix, ctx); if (!r || !r.t) return null;
    const e = { j: Math.floor(E.jour), t: r.t, v: r.voix, id: (ctx && ctx.id) || null };
    E.journal.push(e); if (E.journal.length > 400) E.journal.splice(0, E.journal.length - 400);
    E.dernierMsgT = E.temps; if (!E.horsLigne) emettre('message', e); return e;
  }
  const REDEMARRABLES = /^(naissance|mort|burnout|frelon|sortie|horsLigne|reprise|frisson)/;
  function pool(cle, ctx) {
    const p = (D().pools || {})[cle]; if (!p || !p.length) return null; E.pu = E.pu || {}; const used = (E.pu[cle] = E.pu[cle] || []);
    const ok = (i) => { const x = p[i]; return !used.includes(i) && !(x && x.actes && !x.actes.includes(E.acte)) && !(x && x.si && !evaluer(x.si)); };
    let c = p.map((_, i) => i).filter(ok); if (!c.length && REDEMARRABLES.test(cle)) { used.length = 0; c = p.map((_, i) => i).filter(ok); } if (!c.length) return null;
    const i = c[Math.floor(alea() * c.length)]; used.push(i); return dire(p[i], null, ctx);
  }
  function sequence(cle, ctx) {
    const q = (D().sequences || {})[cle]; if (!q || !q.length) return null;
    const i = E.seqs[cle] || 0; if (i >= q.length) return null; const x = q[i]; if (x && x.si && !evaluer(x.si)) return null; E.seqs[cle] = i + 1; return dire(x, null, ctx);
  }
  const marge = (id) => {
    if (!E.vus['a1-fauxbourdons'] || E.drapeaux.vieux === 'mort' && false) return; const r = D();
    const m = (E.drapeaux.zone === 'oui' && r.margesZone && r.margesZone[id]) || (r.marges || {})[id]; if (m) dire(m, 'marge', { id });
  };

  /* ───────── soleil (brique ciel, repli analytique) ───────── */
  const LAT = 46.6, LNG = 2.0, D2R = Math.PI / 180;
  /* L'horloge du ciel est découplée du calendrier du jeu. Le calendrier (E.jour) file : un jour de ruche dure 10 à 15 s, et toute l'économie
     s'y règle. Le ciel, lui, avance en secondes réelles de jeu : un jour de ciel dure CIEL_S, assez pour qu'une butineuse aille à la fleur et en
     revienne dans la même lumière. Sa DATE reste celle du calendrier, relevée à minuit (soleil sous l'horizon) et à midi pour la lune (invisible) :
     la part du jour et de la nuit, la hauteur et l'azimut du soleil sont donc toujours ceux de la saison. Rien ici n'entre dans l'économie. */
  const CIEL_S = 240, HEURE0 = 8;
  const dateDe = (j) => 60 + (Math.floor(j - 1) % 360) * (365 / 360);   // jour de l'année (1er mars = 60)
  let horloge = { de: null, minuit: null, midi: null, date: 60, dateLune: 60 }, cacheSol = { k: null, v: null };
  function ciel() {
    const H = HEURE0 + (E.temps / CIEL_S) * 24 + (E.cielPlus || 0), minuit = Math.floor(H / 24), midi = Math.floor((H - 12) / 24), C = horloge;
    // un saut du calendrier (partie chargée, reprise, saison sautée) remet la date tout de suite
    const saut = C.de !== E || Math.abs(E.jour - C.jour) > 45;
    if (saut || C.minuit !== minuit) { C.minuit = minuit; C.date = Math.floor(dateDe(E.jour)); C.jour = E.jour; }
    if (saut || C.midi !== midi) { C.midi = midi; C.dateLune = Math.floor(dateDe(E.jour)); }
    C.de = E; C.H = H; C.heure = ((H % 24) + 24) % 24; C.instantLune = C.dateLune + (H - midi * 24) / 24;   // jours de l'année, continu d'un midi à l'autre
    return C;
  }
  // La Dernière Fleur s'attend à l'aube : le ciel file jusqu'à une heure avant le lever, et le soleil se lève pendant qu'on ne touche à rien.
  function versAube() { const s = soleil(), but = 12 - s.dureeJour / 2 - 1.2; E.cielReste = (((but - s.heure) % 24) + 24) % 24; }
  const instant = (j) => new Date(Date.UTC(2027, 0, 1) + j * 86400000 - (LNG / 15) * 3600000);
  function heureSolaire() { return ciel().heure; }
  function soleil() {
    const C = ciel(), h = C.heure, dateJ = C.date, k = C.date + ':' + Math.round(C.H * 60);   // une minute de ciel : un sixième de seconde, un quart de degré
    if (cacheSol.k === k) return cacheSol.v;
    let r = null;
    if (g.CIEL_REEL && g.Astronomy && !E.horsLigne) {
      try { const e = g.CIEL_REEL.etat(instant(dateJ + h / 24), { nom: 'ruche', lat: LAT, lng: LNG }); if (e) r = { az: e.soleil.az, alt: e.soleil.alt }; } catch (x) { r = null; }
    }
    if (!r) {
      const dec = -23.44 * Math.cos(((dateJ + 10) / 365) * 2 * Math.PI) * D2R, H = (h - 12) * 15 * D2R, ph = LAT * D2R;
      const alt = Math.asin(Math.sin(ph) * Math.sin(dec) + Math.cos(ph) * Math.cos(dec) * Math.cos(H));
      const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(ph) - Math.tan(dec) * Math.cos(ph)) / D2R + 180;
      r = { az: (az + 360) % 360, alt: alt / D2R };
    }
    // durée du jour (heures) : repère de la saison pour la scène
    const dec2 = -23.44 * Math.cos(((dateJ + 10) / 365) * 2 * Math.PI) * D2R;
    const cosH0 = -Math.tan(LAT * D2R) * Math.tan(dec2); const dj = cosH0 >= 1 ? 0 : cosH0 <= -1 ? 24 : (2 * Math.acos(cosH0)) / D2R / 15;
    cacheSol = { k, v: { az: r.az, alt: r.alt, heure: h, dureeJour: dj, jourAnnee: dateJ } }; return cacheSol.v;
  }
  // la lune de cette nuit : { az, alt, fr, croissante } à l'heure du ciel ; null pendant un rattrapage
  function lune() {
    const C = ciel(); if (E.horsLigne) return null;
    if (g.CIEL_REEL && g.Astronomy) { try { const s = g.CIEL_REEL.etat(instant(C.instantLune), { nom: 'ruche', lat: LAT, lng: LNG }); if (s && s.lune) return { az: s.lune.az, alt: s.lune.alt, fr: s.lune.fraction, croissante: s.lune.croissante }; } catch (x) { /* repli */ } }
    const sol = soleil(), ph = ((C.instantLune / 29.53) % 1 + 1) % 1; return { az: (sol.az + 180 - ph * 360 + 720) % 360, alt: -sol.alt * 0.8, fr: (1 - Math.cos(ph * 2 * Math.PI)) / 2, croissante: ph < 0.5 };
  }

  /* ───────── fleurs : floraison selon le calendrier du soleil et celui du thermomètre ───────── */
  function sigmaDe(j) {
    if (E.acte === 1) return 5 * Math.exp(-Math.pow((j - 150) / 12, 2)) * G.desynchro;
    if (j < 280) return 5 * Math.exp(-Math.pow((j - 150) / 12, 2)) + Math.max(0, (j - 200) * 0.06) * G.desynchro;
    return cl(10 + (j - 280) * (50 / 280), 10, 60) * G.desynchro + E.sigmaBruit;
  }
  // Fl(t) : la saison fixe le niveau (printemps 1, été 1,4, automne 0,4, hiver 0,05) ; la concordance entre le calendrier du soleil
  // et celui des fleurs (fenêtres décalées de σ et rétrécies) le module. σ = 0 : la saison seule.
  const base = (d) => (d < 15 ? 0.45 + d * 0.037 : d < 90 ? 1 : d < 180 ? 1.4 : d < 270 ? 1.4 - ((d - 180) / 90) * 1.0 : 0.05 + (d >= 340 ? ((d - 340) / 20) * 0.4 : 0));
  function fleurs(d, sigma, rep) {
    let s = 0.05;
    for (const f of D().fleurs || []) {
      const [a0, b0] = f.fenetre; if (!f.nectar || f.secret || f.catalogue === false) continue;
      const long = (b0 - a0) * (rep ? 1 : 1 - 0.4 * cl(sigma / 60, 0, 1)), c = (a0 + b0) / 2 - (rep ? 0 : sigma), a = c - long / 2, b = c + long / 2;
      for (const dd of [d, d - 360, d + 360]) if (dd >= a && dd <= b && b > a) { s += f.nectar * Math.sin(((dd - a) / (b - a)) * Math.PI) * (E.fleursSignees[f.id] || !f.cout ? 1 : 0.6) * (EQ.fleurs[f.id] || 1) * (f.froid && E.froid < f.froid && E.acte >= 2 ? 0.15 : 1); break; }
    }
    return s;
  }
  function flore(j, sigma) {
    const d = ((j - 1) % 360 + 360) % 360, B = base(d); if (sigma < 0.5) return B;
    return B * cl(fleurs(d, sigma, false) / fleurs(d, 0, true), 0.08, 1.15);
  }

  /* ───────── saison, bouton ───────── */
  function saisonDe(j) {
    if (E.acte >= 2 && j >= 280) return 'hiver';
    return SAISONS[Math.floor((((j - 1) % 360) + 360) % 360 / 90)];
  }
  function etatBouton() {
    if (E.fin) return 'graines';
    if (E.meteo === 'gel') return 'givre';
    const f = E.flore;
    if (E.saison === 'hiver') return E.acte >= 2 && f < 0.12 ? 'ferme' : 'demi';
    if (f < 0.25) return 'ferme'; if (f < 0.7 || E.saison === 'automne') return 'demi'; return 'ouvert';
  }
  const coefBouton = (b) => (b === 'ouvert' ? 1 : b === 'demi' ? 0.5 : 0.1);

  /* ───────── limites ───────── */
  const mielMax = () => (200 + val('mielMax', 0) * G.mielK) * val('mMielMax', 1);
  const places = () => 50 + val('places', 0) * G.placesK;
  const achatCount = (re) => { let n = 0; for (const k of Object.keys(E.achats)) if (re.test(k)) n += E.achats[k]; return n; };

  /* ───────── effets ───────── */
  function appliquer(x) {
    if (Array.isArray(x)) { x.forEach(appliquer); return; }
    if (!x || E == null) return;
    for (const k of Object.keys(x)) {
      const v = x[k];
      switch (k) {
        case 'ajouter': for (const n of Object.keys(v)) ajouterRes(n, v[n]); break;
        case 'mod': ajouterMod(v); break;
        case 'drapeau': for (const n of Object.keys(v)) { E.drapeaux[n] = v[n]; if (n === 'vieux') E.vieux = v[n]; } break;
        case 'debloquer': for (const id of v) E.debloque[id] = true; break;
        case 'acte': changerActe(v); break;
        case 'saison': E.saison = v; break;
        case 'scene': E.scene = v; emettre('scene', v); break;
        case 'peindre': E.peinture = v; emettre('peindre', v); break;
        case 'son': emettre('son', v); break;
        case 'danse': lancerDanse(v.genre, v.champ); break;
        case 'evenement': lancerEvenement(v); break;
        case 'choix': presenterChoix(v); break;
        case 'clic': E.clicMode = v; emettre('clic', v); break;
        case 'curseur': E.curseurGarde = true; break;
        case 'catalogue': E.catalogue = true; break;
        case 'essaimage': essaimer(v); break;
        case 'tuer': for (const n of Object.keys(v)) tuer(n, v[n]); break;
        case 'reine': E.reine = cl(E.reine + v, 0, 1); break;
        case 'reineMeurt': E.reine = 0; E.reineAbsente = 16; emettre('reine', 'morte'); break;
        case 'nouvelleReine': E.reine = 0.7; E.reineAbsente = 0; emettre('reine', 'nouvelle'); break;
        case 'etape': avancerEtape(v); break;
        case 'fin': terminer(v === 'auto' ? (((D().fins || []).find((f) => evaluer(f.quand))) || {}).id : v); break;
        case 'fixer': for (const n of Object.keys(v)) E[n] = v[n]; break;
        case 'sequence': sequence(v, ctxCourant); break;
        case 'revelations': jouerRevelations(); break;
        case 'jalon': declencherJalon(v); break;
        case 'vieux': E.drapeaux.vieux = v; E.vieux = v; break;
        case 'compteur': for (const n of Object.keys(v)) E.compteurs[n] = (E.compteurs[n] || 0) + v[n]; break;
        default: break;
      }
    }
  }
  let ctxCourant = {};
  function ajouterRes(n, v) {
    if (n === 'miel' || n === 'cire' || n === 'nectar') { if (Math.abs(v) < 1 && v !== 0) v = E[n] * v; }
    if (n === 'miel' && v < 0 && /humain/.test(ctxCourant.id || '')) v *= val('pertesHumain', 1);
    if (n === 'pop') { E.pop = Math.max(0, E.pop + (Math.abs(v) < 1 && v !== 0 ? E.pop * v : v)); return; }
    if (n === 'fb') { E.fb = Math.max(0, E.fb + (Math.abs(v) < 1 && v !== 0 ? E.fb * v : v)); return; }
    E[n] = (E[n] || 0) + v; if (n === 'nectar' || n === 'miel' || n === 'cire') E[n] = Math.max(0, E[n]);
  }
  function tuer(n, f) {
    if (/frelon/.test(ctxCourant.id || '')) f *= val('frelons', 1) / (1 + val('defense', 1) * 0.3 * (E.garde * 8));
    const cible = n === 'fb' ? 'fb' : 'pop'; const part = Math.abs(f) < 1 ? f : f / Math.max(1, E[cible]);
    const m = E[cible] * part; E[cible] = Math.max(cible === 'pop' && E.acte === 1 ? 5 : 0, E[cible] - m);
    if (cible === 'pop') { E.morts += m; E.mortsJour += m; }
  }
  function essaimer(v) {
    const a = v.abeilles != null ? v.abeilles : 0.5, s = v.stock != null ? v.stock : 0.4;
    E.pop = Math.max(10, E.pop * (1 - a)); E.fb = E.fb * (1 - a * 0.5); E.nectar *= 1 - s; E.miel *= 1 - s; E.cire *= 1 - s;
    if (v.bonus) for (const c of Object.keys(v.bonus)) ajouterMod({ cle: c, mul: v.bonus[c] });
    emettre('essaimage', v);
  }
  function changerActe(n) {
    if (E.acte === n) return; E.acte = n; emettre('acte', n);
    if (n === 3) { E.etape = 0; E.distance = 0; if (E.drapeaux.voie === 'rester') E.froid = Math.max(E.froid, 0); }
  }
  function avancerEtape(k) {
    for (let i = 0; i < k; i++) {
      E.etape++; const liste = ((D().etapes || {})[E.drapeaux.voie === 'rester' ? 'siege' : 'traversee']) || []; const et = liste[E.etape - 1];
      emettre('etape', E.etape);
      if (et) {
        if (E.drapeaux.voie !== 'rester') E.distance = 0;
        if (et.scene) { E.scene = et.scene; emettre('scene', et.scene); } if (et.peindre) { E.peinture = et.peindre; emettre('peindre', et.peindre); }
        (et.textes || []).forEach((t) => dire(t, null, { id: et.id })); marge(et.id);
        if (et.choix) presenterChoix(et.choix);
      }
      if (E.drapeaux.voie !== 'rester') { tuer('pop', val('pertesVol', 0.07)); E.froid = Math.max(E.froid, 52 + 130 * E.etape); }
    }
  }

  /* ───────── danses ───────── */
  const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
  function lancerDanse(genre, champId) {
    genre = (genre || 'fretillante').replace('ron', 'ron');
    const cache = (D().cache || {}).champs || []; let champ = champId ? cache.find((c) => c.id === champId) : null;
    let az, dist, fleur = null;
    if (genre === 'fretillante') {
      if (champ) { az = 180 + champ.angle * 0.66; dist = champ.distance; fleur = champ.fleur; }
      else {
        const fl = (D().fleurs || []).filter((f) => f.nectar > 0 && bloom(f)); const f = fl.length ? fl[Math.floor(alea() * fl.length)] : null;
        az = 90 + hash((f && f.id) || 'x') * 180 + (alea() - 0.5) * 10; dist = 0.3 + hash('d' + ((f && f.id) || 'x')) * 3.2; fleur = f ? f.id : null;
      }
    } else if (genre === 'ronde' || genre === 'rond') { genre = 'ronde'; az = 90 + alea() * 180; dist = 0.05; }
    else { az = 90 + alea() * 180; dist = 0.5; }
    E.danse = { genre, az, dist, champ: champ ? champ.id : null, fleur, t0: E.temps, duree: genre === 'debat' ? 30 : 6 + Math.min(4, dist) };
    emettre('danse', E.danse);
  }
  const bloom = (f) => { const d = (((E.jour - 1) % 360) + 360) % 360, [a, b] = f.fenetre; return d >= a - E.sigma && d <= b - E.sigma; };

  /* ───────── jalons, choix, événements ───────── */
  function declencherJalon(id) {
    const j = (D().jalons || []).find((x) => x.id === id); if (!j || E.vus[id]) return;
    E.vus[id] = Math.floor(E.jour); E.dernierJalon = id; E.jours[id] = Math.floor(E.jour);
    emettre('jalon', j);
    ctxCourant = { id }; (j.textes || []).forEach((t) => dire(t, null, { id })); marge(id);
    appliquer(j.effets || []); ctxCourant = {};
  }
  function presenterChoix(id) {
    const c = (D().choix || []).find((x) => x.id === id); if (!c || E.choixFaits[id] || (E.choixEnCours && E.choixEnCours.id === id)) return;
    E.choixEnCours = { id, mode: c.mode || 'cartes', attente: c.attente || 40, depuis: E.temps, dernierClic: E.temps };
    const t = resoudre(c.texte); if (t) { E.journal.push({ j: Math.floor(E.jour), t: t.t, v: t.voix, id }); emettre('message', E.journal[E.journal.length - 1]); }
    if (E.choixEnCours.mode === 'attente' && !E.horsLigne) versAube();
    emettre('choix', { id, choix: c, mode: E.choixEnCours.mode });
  }
  function choisir(optId, choixId) {
    const ce = E.choixEnCours; if (!ce || (choixId && choixId !== ce.id)) return false;
    const c = (D().choix || []).find((x) => x.id === ce.id); const o = c && c.options.find((x) => x.id === optId); if (!o) return false;
    E.choixEnCours = null; E.choixFaits[c.id] = optId; E.jours[c.id] = Math.floor(E.jour); E.vus[c.id] = Math.floor(E.jour);
    if (c.id === 'plan-social') E.jours.planSocial = Math.floor(E.jour);
    ctxCourant = { id: c.id }; appliquer(o.effets || []); (o.suite || []).forEach((t) => dire(t, null, { id: c.id })); ctxCourant = {};
    marge(c.id); emettre('choisi', { choix: c.id, option: optId }); sauverMeta(); return true;
  }
  function lancerEvenement(id) {
    const ev = (D().evenements || []).find((x) => x.id === id); if (!ev) return;
    if (ev.unique && E.vus[id]) return; E.vus[id] = Math.floor(E.jour); E.jours[id] = Math.floor(E.jour); emettre('evenement', ev); ctxCourant = { id };
    if (ev.pool) pool(ev.pool, { id }); else if (ev.textes && ev.textes.length) { if (ev.enchainer) ev.textes.forEach((t) => dire(t, null, { id })); else dire(ev.textes, null, { id }); }
    marge(id); appliquer(ev.effets || []); ctxCourant = {}; if (ev.choix) presenterChoix(ev.choix);
  }
  const dernierEvt = {};
  function choisirEvenement() {
    const l = (D().evenements || []).filter((ev) => ev.poids > 0 && (!ev.actes || ev.actes.includes(E.acte)) && !(ev.unique && E.vus[ev.id]) && (!ev.quand || evaluer(ev.quand))
      && (!ev.intervalle || dernierEvt[ev.id] == null || E.jour - dernierEvt[ev.id] >= ev.intervalle[0]));
    if (!l.length) return null; let tot = 0; l.forEach((e) => { tot += e.poids || 1; }); let r = alea() * tot;
    for (const e of l) { r -= e.poids || 1; if (r <= 0) return e; } return l[0];
  }
  function verifierRevelations() { /* les révélations se jouent par l'effet { revelations: true } du jalon a3-revelations */ }
  function jouerRevelations() {
    for (const r of D().revelations || []) {
      if (E.revelations.includes(r.id)) continue; if (r.quand && !evaluer(r.quand)) continue;
      E.revelations.push(r.id); (r.textes || []).forEach((t) => dire(t, 'nous', { id: r.id, recolore: r.recolore })); emettre('revelation', r);
    }
  }

  /* ───────── fins, persistance ───────── */
  function terminer(id) {
    if (E.fin) return; const f = (D().fins || []).find((x) => x.id === id); if (!f) return;
    E.fin = { id, jour: Math.floor(E.jour) };
    if (!META.finsVues.includes(id)) META.finsVues.push(id);
    META.derniereFin = id; META.drapeaux.danse = E.drapeaux.danse; META.drapeaux.fauxBourdons = E.drapeaux.fauxBourdons;
    META.clicsTotal = META.clicsTotal || 0;
    for (const c of E.champs) if (!META.champs.includes(c)) META.champs.push(c);
    if (f.heritage && !META.heritages.includes(f.heritage.id)) META.heritages.push(f.heritage.id);
    if (!META.heritageActif) META.heritageActif = f.heritage && f.heritage.id;
    META.parties = Math.max(META.parties, E.partie);
    sauverMeta(); sauver(); emettre('fin', f);
  }
  const heritageDe = (id) => { for (const f of D().fins || []) if (f.heritage && f.heritage.id === id) return f.heritage; return null; };

  const SNAP_CLES = null;
  function instantane() { return JSON.parse(JSON.stringify(E)); }
  function sauver() {
    if (!K || !E) return Promise.resolve(false);
    try { return K.sauver('partie', { etat: instantane(), quand: Date.now() }, { nom: 'Partie en cours' }).then(() => true, () => false); } catch (x) { return Promise.resolve(false); }
  }
  function sauverMeta() { if (!K) return; try { K.sauver('meta', META, { nom: 'Carnet des fins' }); } catch (x) { /* sans coffre */ } }

  /* ───────── boucle de simulation (un pas) ───────── */
  function pas(dt) {
    const vit = E.acte === 1 && META.finsVues.length ? 1.6 : 1; E.vitesse = vit;
    const dtj = (dt * vit) / JOUR_S[E.acte]; const sec = dt * vit;
    if (E.cielReste > 0) { const f = Math.min(E.cielReste, dt * (0.4 + E.cielReste * 0.7)); E.cielPlus = (E.cielPlus || 0) + f; E.cielReste -= f; }
    E.temps += dt; const jourAvant = Math.floor(E.jour); E.jour += dtj; E.heure = heureSolaire();
    const s = saisonDe(E.jour); if (s !== E.saison) { E.saison = s; if (!E.horsLigne) emettre('saison', s); }
    E.sigma = sigmaDe(E.jour); E.flore = flore(E.jour, E.sigma) * (E.acte >= 2 && E.jour >= 280 ? 0.12 + 0.88 * cl(E.froid / 1000, 0, 1) : 1);
    if (E.acte === 3 && E.drapeaux.voie !== 'rester' && E.etape < 5) E.flore = Math.max(E.flore, 0.45);   // en route, il reste des bords de route fleuris
    // temporaires échus
    if (E.tempo.length) E.tempo = E.tempo.filter((t) => t.fin > E.jour);
    const N = E.pop;
    // météo (un tirage par demi-journée)
    if (Math.floor(E.jour * 2) !== Math.floor((E.jour - dtj) * 2)) tirerMeteo();
    const meteoF = E.meteo === 'pluie' ? 0 : E.meteo === 'canicule' ? (achatCount(/ventilation/) ? 1 : 0.5) : E.meteo === 'vent' ? 0.7 : E.meteo === 'gel' ? 0.25 : 1;
    // bouton
    E.bouton = etatBouton();
    // fatigue du clic
    E.fatigue = Math.max(0, E.fatigue - 0.1 * dt); E.chaleur = Math.max(0, E.chaleur - 0.15 * dt);
    // butinage → nectar
    const prod = val('prod', 1);
    const butineuses = (N / 3) * (1 + 0.2 * (val('orientation', 0) > 0 ? 1 : 0));
    const dynamique = !(E.acte === 3 && E.drapeaux.voie === 'partir' && E.etape < 5 && false);
    let nect = butineuses * G.butinage * val('mBut', 1) * E.flore * meteoF * prod * sec;
    if (E.acte === 3) nect *= 0.2;
    E.nectar += nect;
    // transformation → miel
    const Kt = Math.max(0.6, (N / 4) * G.transfo * val('mTrans', 1)) * (E.meteo === 'canicule' && !achatCount(/ventilation/) ? 0.6 : 1);
    const cap = mielMax(); E.stockNectar = Kt;
    const tr = Math.min(E.nectar, Kt * sec, Math.max(0, cap - E.miel) * 3);
    E.nectar -= tr; E.miel += tr / 3;
    E.debit = { nectar: nect / sec, miel: tr / 3 / sec };
    E.nectar = Math.min(E.nectar, Math.max(cap * 4, 40));
    // cire
    const mc = val('mCire', 0);
    if (mc > 0 && E.miel > cap * 0.2) { const c = 0.0015 * N * mc * sec, cout = c * 8; if (E.miel - cout > 0) { E.cire += c; E.miel -= cout; E.debit.cire = c / sec; } }
    // faux-bourdons : coût et multiplicateur secret
    const Dq = Math.min(1.5, E.fb / Math.max(1, 0.04 * N));
    E.D = Dq; E.miel = Math.max(0, E.miel - E.fb * 0.05 * val('coutFB', 1) * sec); E.chants += Dq * sec;
    // consommation (acte 2 et plus)
    if (E.acte >= 2) {
      const conso = N * 0.0014 * G.conso * (E.saison === 'hiver' ? val('consoHiver', 1) : 0.4) * (E.saison === 'hiver' ? 1 : 0.8) * sec * (E.drapeaux.fauxBourdons === 'gardes' ? 1 : 1);
      E.miel = Math.max(0, E.miel - conso); E.debit.conso = conso / sec;
    }
    // reine
    const nour = achatCount(/nourrisseuse/);
    if (E.reineAbsente > 0) { E.reineAbsente -= dtj; if (E.reineAbsente <= 0) { E.reine = 0.6; emettre('reine', 'nouvelle'); } }
    else {
      const plancher = E.acte === 1 ? Math.max(0.5, val('reinePlancher', 0)) : val('reinePlancher', 0);
      const dq = nour ? 0.015 * val('reineSante', 1) : -0.01; E.reine = cl(E.reine + dq * dtj, plancher, 1);
      if (!nour && E.acte >= 2 && E.reine <= 0.001 && N > 100) { E.reine = 0; E.reineAbsente = 16; emettre('reine', 'morte'); }
    }
    // naissances
    const lib = Math.max(0, places() - N), pondre = (E.achats.ponte || 0) > 0 && E.reineAbsente <= 0;
    let nes = 0;
    if (pondre) {
      const froidT = E.saison === 'hiver' ? 1 : 0; const sP = E.saison === 'hiver' ? (E.acte >= 2 ? 0.25 : 0.5) : E.saison === 'automne' ? 0.6 : 1;
      // la reine ne pond pas plus que les nourrices ne peuvent élever : 50 par jour au départ, puis 12 % de la colonie
      const plafond = Math.min(2000, val('ponteMax', 0) * G.ponteK) * val('mPonte', 1) * (0.5 + E.reine / 2), elevage = Math.max(50, N * 0.12 * G.ponte) * (1 + 0.1 * val('orientation', 0) * 10);
      nes = Math.min(Math.min(plafond, elevage) * sP * (1 + 0.15 * Dq * froidT) * dtj, lib);
    }
    // morts : fin de vie, désynchronisation, famine, burnout (ailleurs)
    const L = E.saison === 'hiver' ? val('vieHiver', 60) : val('vieEte', 35);
    let morts = (N / L) * dtj * val('morts', 1);
    let desync = 0; if (E.acte >= 2) desync = N * 0.0035 * (E.sigma / 60) * (E.flore < 0.5 ? 1.2 : 0.4) * dtj * G.desynchro * (1 - 0.3 * Math.min(Dq, 1)) * (1 - 0.5 * Math.min(1, E.chaleur));
    if (E.acte >= 2) { E.pertesTotales += desync + morts * 0.1; E.pertesEvitees += desync * (0.3 * Math.min(Dq, 1)) / Math.max(0.01, 1 - 0.3 * Math.min(Dq, 1)); }
    morts += desync;
    if (E.acte >= 2 && E.miel <= 0 && N > 0) morts += N * 0.015 * dtj;     // famine
    E.pop = Math.max(E.acte === 1 ? Math.min(5, N + nes) : 0, N + nes - morts);
    E.morts += morts; E.mortsJour += morts; E.nes += nes;
    if (E.acte >= 2) E.pctSurvie = cl((E.pertesEvitees / Math.max(1, E.pertesTotales + E.pertesEvitees)) * 100 * 3, 0, 60) * (E.fb > 0 ? 1 : 0);
    // froid : acte 2 rampe et recule, acte 3 selon la branche
    froidPas(dtj, dt);
    // garde : curseur
    // acte 3 : la Traversée brûle du miel pour gagner de la distance (une étape = un seuil), le Siège fabrique des heures de froid
    if (E.acte === 3 && !E.fin) {
      const R3 = D().etapes || {};
      if (E.drapeaux.voie === 'rester') {
        const liste = R3.siege || [], et = liste[E.etape]; if (et && E.froid >= et.froid) avancerEtape(1);
      } else if (E.etape < 5) {
        const liste = R3.traversee || [], et = liste[E.etape], cout = et ? et.cout * val('coutEtape', 1) : 1e12;
        const v = Math.max(N * 0.012, 400) * G.voler * (E.temps - (E.dernierClicT || 0) > 90 ? 1.35 : 1) * (E.meteo === 'vent' ? 0.8 : 1), carb = Math.max(Math.min(E.miel, v * 0.1 * sec), E.miel <= 0 ? v * 0.1 * sec * 0.7 : 0);   // 0,1 miel par unité ; à sec, on vole sur la graisse (70 % de la vitesse)
        E.distance += carb / 0.1; E.miel -= carb; E.debit.conso = (E.debit.conso || 0) + carb / sec;
        if (E.distance >= cout) avancerEtape(1);
      }
    }
    // choix « attente »
    const ce = E.choixEnCours;
    if (ce && ce.mode === 'attente' && E.temps - Math.max(ce.depuis, ce.dernierClic) >= ce.attente) {
      const c = (D().choix || []).find((x) => x.id === ce.id); const o = c.options.find((x) => x.declencheur === 'attente') || c.options[c.options.length - 1]; choisir(o.id);
    }
    if (!E.horsLigne) {
      E.horsLigneMsg = null;
      if (Math.floor(E.jour) !== jourAvant) jourNouveau();
      evenementsEtMessages(dt);
    }
    verifierJalons();
    verifierEffondrement();
  }
  function tirerMeteo() {
    const r = alea(); const s = E.saison;
    E.meteo = r < 0.12 ? 'pluie' : (s === 'ete' && r < 0.2) ? 'canicule' : r < 0.26 ? 'vent' : (s === 'hiver' && r < 0.34 && E.acte >= 2) ? 'gel' : 'beau';
    emettre('meteo', E.meteo);
  }
  let froidAcc = 0;
  function froidPas(dtj, dt) {
    if (E.acte === 1) { E.froid = 714; return; }
    const perte = val('froidPerte', 1);
    if (E.acte === 2) {
      froidAcc += dtj; if (froidAcc >= 1) { froidAcc = 0; const r = alea(); E.froid = Math.max(0, E.froid + (r < 0.5 ? 0.5 : -0.45 * perte) * G.froid); E.sigmaBruit = (alea() - 0.5) * 6; }
    } else if (E.acte === 3) {
      if (E.drapeaux.voie === 'rester') { E.froid += 1.8 * (E.temps - (E.dernierClicT || 0) > 90 ? 1.4 : 1) * val('froidClic', 1) * dtj * G.froid; }
      else if (E.etape >= 5) E.froid = Math.min(1000, E.froid + 40 * dtj * G.froid); else E.froid += 0.2 * dtj;
    }
  }
  let dernJour = 0;
  function jourNouveau() {
    E.mortsJour = 0;
    if (E.acte === 1 && E.nes > 0 && E.nes - (E.nesPrec || 0) > 3) { if (alea() < 0.35) pool('naissance'); } E.nesPrec = E.nes;
  }
  let tMsg = { mort: 0, burn: 0, bug: 0 };
  function evenementsEtMessages(dt) {
    if (E.mortsJour > 3 && E.temps - tMsg.mort > 28 + alea() * 20) { tMsg.mort = E.temps; pool(E.saison === 'hiver' ? 'mortHiver' : 'mort', { n: Math.round(E.mortsJour) }); E.mortsJour = 0; emettre('mort', { n: E.mortsJour }); }
    E.prochainEvt -= dt; if (E.prochainEvt <= 0 && !E.choixEnCours) {
      E.prochainEvt = 14 + alea() * 16; const ev = choisirEvenement(); if (ev) { dernierEvt[ev.id] = E.jour; lancerEvenement(ev.id); }
    }
    // remplissage d'ambiance : une ligne au plus toutes les 45 s quand rien d'autre n'a été dit
    if (E.temps - (E.dernierMsgT || 0) > 45 && !E.choixEnCours) { E.dernierMsgT = E.temps; const k = E.acte === 1 ? 'ambiance1' : E.acte === 2 ? 'ambiance2' : E.drapeaux.voie === 'rester' ? 'ambiance3s' : 'ambiance3t'; if (!(E.acte === 1 && E.temps < 60)) pool(k); }
    // danses régulières
    if (E.temps - (E.danse ? E.danse.t0 : -99) > 12 + alea() * 10 && E.fb !== undefined) {
      const rayon = (E.achats.danse || 0) > 0 || E.drapeaux.danse; if (rayon && !E.choixEnCours && E.flore > 0.15) {
        const sec = (D().cache || {}).champs || []; const restants = sec.filter((c) => !E.champs.includes(c.id)); const explo = E.drapeaux.danse === 'suivie' ? 2.2 : 0.7;
        const pS = 0.18 * explo * val('dansesSecretes', 1);
        if (restants.length && alea() < pS) lancerDanse('fretillante', restants[Math.floor(alea() * restants.length)].id); else lancerDanse(alea() < 0.2 ? 'ronde' : 'fretillante');
      } else if (E.stockNectar && E.nectar > 5 * E.stockNectar && alea() < 0.5) lancerDanse('tremblante');
    }
  }
  function verifierJalons() {
    for (const j of D().jalons || []) {
      if (E.vus[j.id] || !j.quand) continue;
      if (E.choixEnCours && E.choixEnCours.mode === 'cartes') return;
      if (evaluer(j.quand)) { declencherJalon(j.id); if (E.choixEnCours) return; }
    }
    for (const c of D().choix || []) {
      if (E.choixFaits[c.id] || E.choixEnCours || !c.quand) continue;
      if (evaluer(c.quand)) presenterChoix(c.id);
    }
  }
  function verifierEffondrement() {
    if (E.acte < 2 || E.fin || E.horsLigne) return; if (E.pop >= 12 && !(E.miel <= 0 && E.pop < 60)) { E.alerte = 0; return; }
    if (E.acte < 2 || !E.dernierJalon) return;
    E.effondrements++; const j = (D().jalons || []).find((x) => x.id === E.dernierJalon); const jr = j && j.gm ? j.gm.jour : E.jour;
    const fix = E.horsLigne;
    sauterInterne(E.dernierJalon, true);
    pool('reprise', { j: Math.floor(jr) });
    emettre('effondrement', { jour: jr });
  }

  /* ───────── actions du joueur ───────── */
  function cliquer() {
    if (!E || E.fin) return false;
    const ce = E.choixEnCours;
    if (ce && ce.mode === 'attente') { const c = (D().choix || []).find((x) => x.id === ce.id); const o = c.options.find((x) => x.declencheur === 'clic') || c.options[0]; choisir(o.id); return true; }
    if (ce && ce.mode === 'cartes') return false;
    E.clics++; E.dernierClicT = E.temps; META.clicsTotal++; E.fatigue += 0.02;
    if (E.fatigue > 1 && E.acte >= 1) { const tue = 0.002 * (E.fatigue - 1) * (E.pop / 3); if (tue > 0) { E.pop = Math.max(E.acte === 1 ? 5 : 0, E.pop - tue); E.morts += tue; } if (E.temps - tMsg.burn > 60) { tMsg.burn = E.temps; pool('burnout'); } }
    const m = val('mClic', 1) * G.clic, mode = E.clicMode;
    if (mode === 'butiner') { E.nectar += m * coefBouton(E.bouton) * val('prod', 1); }
    else if (mode === 'sortie') {
      const c = 0.3 * m; if (E.miel >= c) { E.miel -= c; if (E.flore > 0.12 || alea() < 0.5) { E.nectar += 3 * m * Math.max(0.2, E.flore) * val('sortie', 1) * 4; sortieMsg('sortieOk'); } else { tuer('pop', 0.003); sortieMsg('sortieRate'); } }
    } else if (mode === 'frisson') { if (E.miel > 0.1) { E.miel -= 0.1; E.chaleur = Math.min(2, E.chaleur + 0.5); } }
    else if (mode === 'voler') { const d = Math.max(1, Math.max(E.pop * 0.012, 400) * G.voler * 0.8) * m, c = d * 0.1; if (E.miel >= c) { E.miel -= c; E.distance += d; } }
    else if (mode === 'ventiler') { E.froid += 0.2 * val('froidClic', 1) * m * G.froid; E.fatigue += 0.01; }
    emettre('clic', { mode });
    return true;
  }
  function sortieMsg(k) { if (E.temps - (tMsg.sortie || -99) > 60) { tMsg.sortie = E.temps; pool(k); } }
  function coutDe(a, n) {
    const q = (n == null ? E.achats[a.id] || 0 : n); const eq = (EQ.ameliorations[a.id] || {}).cout || 1; const r = a.raison || 1; const f = Math.pow(r, q) * eq * G.coutGlobal;
    const c = {}; for (const k of Object.keys(a.cout || {})) c[k] = Math.ceil(a.cout[k] * f * (/etape/.test(a.id) ? val('coutEtape', 1) : 1)); return c;
  }
  const maxDe = (a) => (a.max != null ? a.max : a.raison ? 1e9 : 1);
  function visible(a) {
    if ((E.achats[a.id] || 0) >= maxDe(a)) return false;
    if (E.debloque[a.id]) return true; if (a.cache || !a.quand) return false; return evaluer(a.quand);   // sans `quand` : seulement après { debloquer }
  }
  function peutAcheter(id) {
    const a = (D().ameliorations || []).find((x) => x.id === id); if (!a) return false; const c = coutDe(a);
    return visible(a) && Object.keys(c).every((k) => E[k] >= c[k]) && !(E.choixEnCours && E.choixEnCours.mode === 'cartes');
  }
  function acheter(id) {
    if (!peutAcheter(id)) return false; const a = (D().ameliorations || []).find((x) => x.id === id), c = coutDe(a);
    for (const k of Object.keys(c)) E[k] -= c[k]; E.achats[id] = (E.achats[id] || 0) + 1; E.jours['a:' + id] = Math.floor(E.jour);
    appliquer(a.effets || []); emettre('achat', a); marge('a:' + id); return true;
  }
  function signerFleur(id) {
    const f = (D().fleurs || []).find((x) => x.id === id); if (!f || E.fleursSignees[id] || !E.catalogue) return false;
    const c = f.cout || 0; if (E.miel < c) return false; E.miel -= c; E.fleursSignees[id] = true; if (f.effet) appliquer(f.effet); emettre('fleur', f); return true;
  }
  function toucher(zone) {
    const ca = D().cache || {};
    if (zone === 'bug') {
      E.bugTouches++; const b = ca.bug || {}; const t = b[E.bugTouches] || (E.bugTouches === 7 ? b[7] : null); if (t) dire(t, null, { id: 'bug' }); return;
    }
    if (zone === 'carnet') { E.carnetTouches++; const n = ca.carnetTouches || 20; if (E.carnetTouches >= n) { const lst = ca.carnet || []; const i = E.carnetTouches - n; if (i < lst.length) dire(lst[i], 'carnet', { id: 'carnet' }); } return; }
    if (zone === 'reclamations') { E.reclamations++; const t = (ca.reclamations || {})[E.reclamations]; if (t) dire(t, null, { id: 'reclamations' }); return; }
  }
  function toucherPaysage(az, dist) {
    const d = E.danse; if (!d || !d.champ || E.champs.includes(d.champ) || E.temps - d.t0 > 60) return false;
    const da = Math.abs((((az - d.az) % 360) + 540) % 360 - 180); const rd = Math.abs(Math.log(Math.max(0.01, dist) / Math.max(0.01, d.dist)));
    if (da > 15 || rd > 0.5) return false;   // ± 27 px de large, ± 15 px de haut en portrait : la place d'un doigt
    const c = ((D().cache || {}).champs || []).find((x) => x.id === d.champ); E.champs.push(d.champ); if (!META.champs.includes(d.champ)) META.champs.push(d.champ);
    if (c) { if (c.fleur) E.debloque[c.fleur] = true; dire(c.texte, null, { id: c.id }); } emettre('champ', c); emettre('peindre', 'champ'); sauverMeta(); return true;
  }
  const curseurGarde = (v) => { E.garde = cl(v, 0, 0.15); };

  /* ───────── saut (reprise, god mode) ───────── */
  function sauterInterne(id, reprise) {
    const j = (D().jalons || []).find((x) => x.id === id); if (!j) return false; const gm = j.gm || {};
    if (!reprise) {
      const i = D().jalons.indexOf(j); E.vus = {}; for (let k = 0; k < i; k++) E.vus[D().jalons[k].id] = 1;
    } else { delete E.vus[id]; }
    E.choixEnCours = null; E.tempo = []; E.fin = null;
    const ap = (k, v) => { if (v != null) E[k] = v; };
    ap('jour', gm.jour); if (gm.acte != null) { E.acte = gm.acte; } ap('saison', gm.saison); ap('pop', gm.pop); ap('fb', gm.fb); ap('reine', gm.reine); ap('nectar', gm.nectar); ap('miel', gm.miel);
    ap('cire', gm.cire); ap('froid', gm.froid); ap('etape', gm.etape); E.reineAbsente = 0;
    if (gm.achats && !reprise) { E.achats = {}; E.mods = {}; E.debloque = {}; for (const k of Object.keys(gm.achats)) { const a = (D().ameliorations || []).find((x) => x.id === k); E.achats[k] = gm.achats[k]; if (a) for (let n = 0; n < gm.achats[k]; n++) appliquer(a.effets || []); } }
    if (gm.drapeaux) for (const k of Object.keys(gm.drapeaux)) E.drapeaux[k] = gm.drapeaux[k];
    if (gm.vus) for (const k of gm.vus) E.vus[k] = 1;
    if (!reprise) { E.scene = E.scene; }
    E.saison = saisonDe(E.jour); E.peinture = E.peinture;
    if (!reprise) E.journal = E.journal.filter((m) => m.j <= Math.floor(E.jour));   // ce qui n'a pas encore eu lieu n'est pas dans le journal
    emettre('saut', { id, reprise: !!reprise });
    return true;
  }
  function sauter(id) {
    if (!sauterInterne(id, false)) return false;
    // les effets de scène de tous les jalons précédents (fond, clic, acte) sont rejoués en silence
    const liste = D().jalons || [], i = liste.findIndex((x) => x.id === id);
    const muet = E.horsLigne; E.horsLigne = true; const mem = E.journal.length;
    for (let k = 0; k < i; k++) (liste[k].effets || []).forEach((ef) => { if (ef.scene || ef.peindre || ef.clic || ef.acte || ef.curseur || ef.catalogue) { const c = {}; for (const kk of Object.keys(ef)) if (['scene', 'peindre', 'clic', 'curseur', 'catalogue'].includes(kk)) c[kk] = ef[kk]; appliquer(c); } });
    E.horsLigne = muet; E.journal.length = Math.min(E.journal.length, mem);
    if (liste[i].gm && liste[i].gm.acte != null) E.acte = liste[i].gm.acte;
    delete E.vus[id]; E.dernierJalon = id; declencherJalon(id); sauver(); return true;
  }

  /* ───────── hors ligne ───────── */
  function horsLigne(sec) {
    sec = Math.min(sec, 7200); if (sec < 20) return null;
    const pop0 = E.pop, m0 = E.morts, tempo0 = E.temps; E.horsLigne = true;
    ajouterMod({ cle: 'prod', mul: G.horsLigne, jours: 1e9 });
    let t = 0; const grand = sec > 600 ? 2 : 1;
    while (t < sec && !E.choixEnCours && !E.fin) { pas(Math.min(PAS * 4 * grand, sec - t)); if (E.acte >= 2 && E.pop < 0.2 * pop0) E.pop = 0.2 * pop0; t += PAS * 4 * grand; }
    E.tempo = E.tempo.filter((x) => !(x.cle === 'prod' && x.fin >= 1e8)); E.horsLigne = false;
    const n = Math.round(Math.max(0, E.morts - m0)); const msg = { duree: duree(sec), n };
    return msg;
  }

  /* ───────── persistance et parties ───────── */
  function appliquerHeritage() {
    for (const id of META.heritages) { const h = heritageDe(id); if (h) appliquer(h.effets || []); }
  }
  function accueil() {
    if (E.accueilFait) return; E.accueilFait = true; const f = META.derniereFin && (D().fins || []).find((x) => x.id === META.derniereFin);
    if (E.partie > 1) pool('printemps');
    if (f && f.accueil) { const k = META.drapeaux.fauxBourdons === 'expulses' ? 'expulses' : 'gardes'; dire(f.accueil[k], 'nous'); }
  }
  function nouvellePartie() {
    META.parties = Math.max(META.parties, E ? E.partie : 0); alea = graine(Date.now() & 0xffffff);
    E = neuf(); E.partie = META.parties + 1; E.graine = (alea() * 1e9) | 0; if (META.finsVues.length) E.accueilFait = false;
    flore._ref = null; dernierEvt && Object.keys(dernierEvt).forEach((k) => delete dernierEvt[k]); froidAcc = 0;
    RU.etat = E; appliquerHeritage(); accueil(); emettre('nouvelle', E); sauver(); return E;
  }
  function exporter() { return JSON.stringify({ format: 'ruche', v: 1, meta: META, partie: instantane(), date: new Date().toISOString() }); }
  function importer(txt) {
    let o; try { o = JSON.parse(String(txt).trim()); } catch (x) { throw new Error('Ce texte n’est pas une sauvegarde de Ruche.'); }
    if (!o || o.format !== 'ruche' || !o.partie) throw new Error('Ce texte n’est pas une sauvegarde de Ruche.');
    META = Object.assign(META0(), o.meta || {}); E = Object.assign(neuf(), o.partie); RU.etat = E; flore._ref = null; sauverMeta(); sauver(); emettre('nouvelle', E); return true;
  }
  function charger(snap) { E = Object.assign(neuf(), snap.etat); RU.etat = E; E.choixEnCours = E.choixEnCours; }

  /* ───────── démarrage et boucle ───────── */
  let acc = 0, dernier = 0, marche = false, pause = false, arret = null;
  async function demarrer(opts) {
    opts = opts || {}; alea = graine(Date.now() & 0xffffff);
    META = META0(); K = null;
    if (g.COFFRE && !opts.sansCoffre) {
      try {
        K = g.COFFRE.creer({ cle: 'ruche', version: 1 });
        const m = await K.lire('meta'); if (m && m.donnees) META = Object.assign(META0(), m.donnees);
        const p = await K.lire('partie');
        if (p && p.donnees && p.donnees.etat && !p.donnees.etat.fin) { charger(p.donnees); const ecoule = (Date.now() - (p.donnees.quand || Date.now())) / 1000; const r = horsLigne(ecoule); RU.accueilHorsLigne = r; }
        else { E = neuf(); RU.etat = E; accueil(); }
        arret = setInterval(() => { if (E && !E.fin) sauver(); }, 20000);
      } catch (x) { K = null; }
    }
    if (!E) { E = neuf(); RU.etat = E; accueil(); }
    boucler(); emettre('pret', E); return E;
  }
  function boucler() {
    if (marche || typeof requestAnimationFrame === 'undefined') return; marche = true; dernier = performance.now();
    const f = (t) => {
      if (!marche) return; requestAnimationFrame(f); let dt = (t - dernier) / 1000; dernier = t; if (pause) return;
      if (dt > 3 && E && !E.fin) { const r = horsLigne(dt); if (r) { RU.accueilHorsLigne = r; emettre('horsligne', r); } return; }
      acc += Math.min(dt, 0.5); let n = 0; while (acc >= PAS && n++ < 8) { pas(PAS); acc -= PAS; }
    };
    requestAnimationFrame(f);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') sauver(); });
  }
  function avancer(s) { let t = 0; while (t < s) { pas(PAS); t += PAS; } }

  /* ───────── API ───────── */
  const RU = (g.RU = {
    etat: null, get donnees() { return D(); }, equilibre: EQ,
    on, emettre, dire: (x, v) => dire(x, v), evaluer, appliquer, sauter, sauver, exporter, importer, nouvellePartie,
    cliquer, acheter, peutAcheter, signerFleur, choisir, toucher, toucherPaysage, curseurGarde, demarrer, avancer, pas, soleil, lune, CIEL_S,
    get meta() { return META; }, set meta(m) { META = m; },
    cout: (id) => coutDe((D().ameliorations || []).find((x) => x.id === id)),
    amelioration: (id) => (D().ameliorations || []).find((x) => x.id === id),
    liste: () => (D().ameliorations || []).filter(visible),
    fleursListe: () => (D().fleurs || []).filter((f) => E.debloque[f.id] || (E.catalogue && f.catalogue !== false && !f.secret)),
    mielMax, places, val, fmt, duree, pool, sequence, heritageDe, resoudre,
    pause: (b) => { pause = !!b; }, lancerDanse,
    reglage: (k, v) => { if (v !== undefined) { META.reglages[k] = v; sauverMeta(); } return META.reglages[k]; },
    prepare: (rec, meta) => { META = meta || META0(); E = neuf(); RU.etat = E; accueil(); return E; },   // pour la simulation sans coffre
    _alea: () => alea(), _graine: (n) => { alea = graine(n); },
    acte3Mode: () => (E.drapeaux.voie === 'rester' ? 'siege' : 'traversee'),
    horsLigne,
  });
})(typeof window !== 'undefined' ? window : globalThis);
