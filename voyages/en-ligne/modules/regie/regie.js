/* Voyages — régie en direct (brique générique, indépendante de tout module)
   Une table de commande pour jouer un spectacle au doigt : des PADS (appeler un état avec le fondu choisi, ou
   déclencher une action), le fondu direct (de la coupe à 12 s) et son style, un CURSEUR A/B (mélanger la sortie
   avec un état B), les NIVEAUX et COUPES de groupes, le NIVEAU GÉNÉRAL, le NOIR GÉNÉRAL, la PRISE (tout ce que
   tu joues — appels, durées et mouvements des curseurs — devient un programme du compositeur), le CLAVIER
   physique et, si l'appareil le permet, le WEB MIDI (avec apprentissage « touche puis bouge »).
   La brique ne sait rien de ce qu'elle commande : l'hôte fournit les états, les mélange (ou laisse etats.js le
   faire) et les affiche. Écrit d'après la Console de Lumière, rendu générique. Interface complète : NOTES.md.

   const regie = REGIE.creer({
     hote,                                   // élément qui reçoit l'interface
     etats() → [{ id, nom, couleur?, sous?, etat | etat(), declencher?() }],   // les pads (etat : un état ; declencher : une action ; sous : petit texte)
     capturer() → etat,                      // l'état que montre l'hôte en ce moment (départ, prise)
     appliquer(etat, info),                  // l'hôte montre cet état ; info : { general, noir, groupes: { id: 0..1 }, pad, k, b, ab }
     melanger(a, b, k, style) → etat,        // facultatif : ETATS.transition(a, b, k, style, regles) par défaut
     regles,                                 // règles de mélange passées à etats.js (si melanger est absent)
     groupes() → [{ id, nom, couleur? }],    // facultatif
     memoriser(etat) → pad?,                 // facultatif : bouton « Mémoriser » (l'hôte range l'état en pad)
     cle: 'voyages-…',                       // préfixe de la sauvegarde locale (réglages, liaisons MIDI, prises)
     clavier: true, midi: true,              // clavier physique, bouton MIDI
     horloge: 'propre' | 'hote',             // 'hote' : l'hôte appelle regie.maj(dt) à chaque image
     continu: false,                         // true : appliquer() à chaque image (sinon seulement quand ça bouge)
     compacte: false, general: true,         // compacte (ou tous les pads sont des actions) : ni fondu ni A/B ; general: false : ni noir ni niveau général
     surPrise(programme), surNoir(on), surAppel(pad, fondu), surChange(),
   })
   regie.appeler(id, { fondu, style })  .suivant()  .noir(on?)  .general(v)  .groupe(id, { niveau, coupe })
   regie.choisirB(id | null)  .ab(k)  .fondu(s)  .style(id)  .etat()  .actualiser()  .maj(dt)
   regie.prise(on?) → programme | null   .prises()   .rejouer(programme)  .arreterLecture()
   regie.jouerElement(d, { retard })  .duree(d)   regie.midi() → Promise<bool>  .apprendre(cible | null)  .liaisons()
   regie.clavier(e) → bool  .activer(on)  .detruire()
   REGIE.FONDUS  REGIE.pistes(groupes)  REGIE.toucheDe(rang)  REGIE.simplifier(points, tolerance)
*/
(function () {
  'use strict';
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const virg = (x) => String(x).replace('.', ',');
  const FONDUS = [0, 0.3, 0.75, 1.5, 3, 6, 12];
  const nomFondu = (s) => (s <= 0 ? 'Coupe' : virg(s) + ' s');
  // 1–9 puis A–Z sans B (B = noir général)
  const LETTRES = 'ACDEFGHIJKLMNOPQRSTUVWXYZ';
  const toucheDe = (i) => (i < 9 ? String(i + 1) : i - 9 < LETTRES.length ? LETTRES[i - 9] : '');
  function rangDeTouche(k) {
    if (/^[1-9]$/.test(k)) return +k - 1;
    const i = LETTRES.indexOf(k.toUpperCase());
    return i >= 0 && k.length === 1 ? 9 + i : -1;
  }
  const STYLES_DEFAUT = [
    { id: 'velours', nom: 'Velours' }, { id: 'lineaire', nom: 'Linéaire' }, { id: 'accelere', nom: 'Accéléré' },
    { id: 'decelere', nom: 'Décéléré' }, { id: 'noir', nom: 'Passage au noir' }, { id: 'coupe', nom: 'Coupe franche' },
  ];
  const STYLES = () => (window.ETATS ? window.ETATS.STYLES : STYLES_DEFAUT);
  const maintenant = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;

  // Ramer-Douglas-Peucker : une courbe de curseur réduite à ses points utiles ([t, v])
  function simplifier(pts, tol) {
    if (pts.length < 3) return pts.slice();
    const e = tol == null ? 0.01 : tol, garde = new Uint8Array(pts.length);
    garde[0] = garde[pts.length - 1] = 1;
    const pile = [[0, pts.length - 1]];
    while (pile.length) {
      const [a, b] = pile.pop();
      const [ta, va] = pts[a], [tb, vb] = pts[b];
      let dmax = 0, imax = -1;
      for (let i = a + 1; i < b; i++) {
        const [t, v] = pts[i];
        const vl = tb > ta ? va + ((vb - va) * (t - ta)) / (tb - ta) : va;
        const d = Math.abs(v - vl);
        if (d > dmax) { dmax = d; imax = i; }
      }
      if (dmax > e && imax > 0) { garde[imax] = 1; pile.push([a, imax], [imax, b]); }
    }
    return pts.filter((p, i) => garde[i]);
  }
  // valeur d'une courbe [[t, v]…] à l'instant t (linéaire entre les points)
  function valeurCourbe(pts, t) {
    if (!pts.length) return 0;
    if (t <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      if (t <= pts[i][0]) { const [ta, va] = pts[i - 1], [tb, vb] = pts[i]; return tb > ta ? va + ((vb - va) * (t - ta)) / (tb - ta) : vb; }
    }
    return pts[pts.length - 1][1];
  }

  function pistes(groupes) {
    const p = [
      { id: 'etats', nom: 'États', court: 'États' },
      { id: 'actions', nom: 'Actions', court: 'Act.', facultative: true },
      { id: 'general', nom: 'Niveau général et noir', court: 'Gén.' },
      { id: 'ab', nom: 'Curseur A/B', court: 'A/B', facultative: true },
    ];
    for (const g of groupes || []) p.push({ id: 'g:' + g.id, nom: 'Groupe · ' + g.nom, court: g.nom.slice(0, 5), facultative: true });
    return p;
  }

  // ───── feuille de style (une fois par page ; reprend les variables de l'hôte si elles existent) ─────
  function styles() {
    if (document.getElementById('rg-style')) return;
    const s = document.createElement('style'); s.id = 'rg-style';
    s.textContent = `
.rg { --rg-accent: var(--accent, #e8c27a); --rg-encre: var(--encre, #f3eee6); --rg-doux: var(--doux, rgba(243,238,230,.66)); --rg-bord: var(--bord, rgba(243,238,230,.16)); --rg-fond: var(--verre2, rgba(10,11,16,.92));
  color: var(--rg-encre); font: 14px var(--sans, system-ui, sans-serif); display: flex; flex-direction: column; gap: 10px; padding: 10px 12px 12px; box-sizing: border-box; min-height: 0; overflow-y: auto; overscroll-behavior: contain; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
.rg *, .rg *::before { box-sizing: border-box; }
.rg button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; touch-action: manipulation; }
.rg button:disabled { opacity: .35; cursor: default; }
.rg-ligne { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.rg-titre { font: 400 12px var(--sans, system-ui, sans-serif); letter-spacing: .08em; text-transform: uppercase; color: var(--rg-doux); margin: 2px 0 -2px; }
.rg .rg-btn { min-height: 44px; padding: 0 14px; border-radius: 999px; border: 1px solid var(--rg-bord); display: inline-flex; align-items: center; gap: 8px; white-space: nowrap; }
.rg .rg-btn[aria-pressed="true"] { background: rgba(255,255,255,.14); border-color: transparent; }
.rg .rg-noir { background: #1b0d0d; border-color: rgba(255,110,90,.55); font-weight: 600; }
.rg .rg-noir[aria-pressed="true"] { background: #e0503c; color: #160606; border-color: #e0503c; }
.rg .rg-prise[aria-pressed="true"] { background: rgba(224,80,60,.22); border-color: rgba(255,120,100,.7); }
.rg .rg-prise i { width: 11px; height: 11px; border-radius: 50%; background: #e0503c; display: inline-block; }
.rg .rg-prise[aria-pressed="true"] i { animation: rg-clign 1s steps(2) infinite; }
@keyframes rg-clign { 50% { opacity: .2; } }
.rg .rg-suivant { background: var(--rg-accent); border-color: var(--rg-accent); color: #18130a; font-weight: 600; }
.rg .rg-apprendre[aria-pressed="true"] { background: rgba(120,170,255,.25); border-color: rgba(140,180,255,.8); }
.rg-curseur { display: flex; align-items: center; gap: 8px; flex: 1; min-width: 150px; }
.rg-curseur > span { flex: none; color: var(--rg-doux); font-size: 13px; min-width: 52px; }
.rg-curseur output { flex: none; min-width: 40px; text-align: right; font-size: 12.5px; color: var(--rg-doux); font-variant-numeric: tabular-nums; }
.rg input[type=range] { flex: 1; min-width: 60px; height: 32px; accent-color: var(--rg-accent); margin: 0; }
.rg-seg { display: inline-flex; flex-wrap: wrap; border: 1px solid var(--rg-bord); border-radius: 14px; overflow: hidden; }
.rg .rg-seg button { min-height: 40px; min-width: 44px; padding: 0 9px; font-size: 13px; color: var(--rg-doux); font-variant-numeric: tabular-nums; }
.rg .rg-seg button[aria-pressed="true"] { background: rgba(255,255,255,.16); color: var(--rg-encre); }
.rg select { font: inherit; font-size: 13.5px; color: var(--rg-encre); background: rgba(255,255,255,.07); border: 1px solid var(--rg-bord); border-radius: 12px; min-height: 40px; padding: 0 8px; }
.rg select option { background: #15161c; }
.rg-pads { display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 8px; }
.rg .rg-pad { position: relative; min-height: 72px; border-radius: 14px; background: rgba(255,255,255,.06); border: 1px solid var(--rg-bord); overflow: hidden; text-align: left; padding: 8px 9px 10px; display: flex; flex-direction: column; justify-content: space-between; }
.rg .rg-pad::before { content: ""; position: absolute; inset: 0 0 auto 0; height: 6px; background: var(--rg-c, #888); }
.rg .rg-pad b { font-weight: 500; font-size: 13.5px; line-height: 1.2; margin-top: 4px; overflow-wrap: anywhere; }
.rg .rg-pad small { color: var(--rg-doux); font-size: 11px; display: flex; justify-content: space-between; gap: 4px; }
.rg .rg-pad kbd { font: 11px ui-monospace, monospace; border: 1px solid var(--rg-bord); border-radius: 5px; padding: 0 4px; }
.rg .rg-pad.rg-actif { border-color: var(--rg-accent); box-shadow: inset 0 0 0 1px var(--rg-accent); background: rgba(255,255,255,.12); }
.rg .rg-pad.rg-b::after { content: "B"; position: absolute; right: 7px; top: 10px; font-size: 11px; font-weight: 700; color: #0e1424; background: #9cc0ff; border-radius: 6px; padding: 0 5px; }
.rg .rg-pad.rg-action { border-style: dashed; }
.rg .rg-pad.rg-eclair { background: rgba(255,255,255,.28); }
.rg .rg-pad.rg-cible, .rg .rg-cible { outline: 2px dashed #9cc0ff; outline-offset: 2px; }
.rg-jauge { position: absolute; left: 0; bottom: 0; height: 4px; background: var(--rg-accent); width: 0; }
.rg-groupes { display: flex; flex-direction: column; gap: 4px; }
.rg-groupe { display: flex; align-items: center; gap: 8px; }
.rg-groupe > span { flex: none; width: 96px; font-size: 13px; display: flex; align-items: center; gap: 6px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.rg-groupe > span i { flex: none; width: 10px; height: 10px; border-radius: 50%; background: var(--rg-c, #888); }
.rg .rg-coupe { flex: none; min-height: 40px; min-width: 64px; border-radius: 12px; border: 1px solid var(--rg-bord); font-size: 12.5px; }
.rg .rg-coupe[aria-pressed="true"] { background: #3a1410; border-color: rgba(255,110,90,.6); color: #ffb3a6; }
.rg-info { color: var(--rg-doux); font-size: 12.5px; min-height: 18px; }
.rg-aide { color: var(--rg-doux); font-size: 12px; line-height: 1.45; }
.rg-aide kbd { font: 11px ui-monospace, monospace; border: 1px solid var(--rg-bord); border-radius: 5px; padding: 0 4px; }
.rg-etroit .rg-groupe > span { width: 74px; }
.rg-etroit .rg-pads { grid-template-columns: repeat(auto-fill, minmax(78px, 1fr)); }
.rg-etroit .rg-curseur > span { min-width: 44px; }
`;
    document.head.appendChild(s);
  }

  function el(tag, attrs, enfants) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'texte') e.textContent = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'style' && typeof v === 'object') { for (const c in v) e.style.setProperty(c.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase()), v[c]); }
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of [].concat(enfants || [])) if (c != null) e.append(c);
    return e;
  }

  function creer(o) {
    if (!o || !o.hote) throw new Error('REGIE.creer : il faut un élément hote');
    styles();
    const cle = (o.cle || 'voyages-regie') + ':regie';
    const melanger = o.melanger || ((a, b, k, st) => (window.ETATS ? window.ETATS.transition(a, b, k, st, o.regles) : k < 0.5 ? a : b));

    // ───── sauvegarde locale ─────
    let memo = { fondu: 1.5, style: 'velours', liaisons: {}, prises: [], n: 0 };
    try { const s = JSON.parse(localStorage.getItem(cle) || 'null'); if (s && typeof s === 'object') memo = Object.assign(memo, s); } catch (e) { /* stockage indisponible */ }
    let minuteurSauve = 0;
    function sauver() {
      clearTimeout(minuteurSauve);
      minuteurSauve = setTimeout(() => { try { localStorage.setItem(cle, JSON.stringify(memo)); } catch (e) { /* plein ou interdit */ } }, 250);
    }

    // ───── état de la régie ─────
    let pads = [], groupes = [];
    const niveaux = {}, coupes = {};
    let general = 1, noir = false, actif = null, B = null, kAB = 0;
    let base = null, cible = null, trans = null, sortie = null, sale = true;
    let horloge = 0, dernierInstant = maintenant(), boucle = 0, actifInterface = true, detruit = false;
    let prise = null, lecture = null, apprendre = null, acces = null;
    const automations = [];      // courbes et retours programmés (rejouer, jouerElement)

    function lirePads() {
      try { pads = (o.etats() || []).slice(); } catch (e) { pads = []; }
      try { groupes = o.groupes ? (o.groupes() || []).slice() : []; } catch (e) { groupes = []; }
      for (const g of groupes) { if (!(g.id in niveaux)) niveaux[g.id] = 1; if (!(g.id in coupes)) coupes[g.id] = false; }
    }
    const pad = (id) => pads.find((p) => p.id === id);
    const etatDe = (p) => (p ? (typeof p.etat === 'function' ? p.etat() : p.etat) : null);
    const estAction = (p) => p && typeof p.declencher === 'function' && p.etat == null;
    function capturer() { try { return o.capturer ? o.capturer() : null; } catch (e) { return null; } }

    lirePads();
    base = cible = capturer();

    // ───── prise : tout ce qu'on joue, à son heure ─────
    function noterAppel(p, fondu, style) {
      if (!prise) return;
      const t = horloge - prise.t0;
      prise.appels.push({ t, pad: p.id, nom: p.nom, action: estAction(p), fondu, style });
    }
    function noterCourbe(cibleId, v, extra) {
      if (!prise) return;
      const t = horloge - prise.t0;
      let g = prise.gestes[cibleId];
      // un geste se termine après 1,5 s d'immobilité : le suivant fera un autre élément
      if (!g || t - (g.debut + g.pts[g.pts.length - 1][0]) > 1.5 || (extra && g.b !== extra.b)) {
        g = prise.gestes[cibleId] = { cible: cibleId, debut: t, pts: [], b: extra && extra.b };
        prise.finis.push(g);
        if (prise.valeursAvant[cibleId] != null) g.pts.push([0, prise.valeursAvant[cibleId]]);
      }
      const dt = t - g.debut, der = g.pts[g.pts.length - 1];
      if (der && dt - der[0] < 1 / 30) der[1] = v; else g.pts.push([dt, v]);
      prise.valeursAvant[cibleId] = v;
    }
    function noterBascule(type, cibleId, on) {
      if (!prise) return;
      const t = horloge - prise.t0;
      if (on) prise.ouverts[type + cibleId] = { type, cible: cibleId, t };
      else {
        const d = prise.ouverts[type + cibleId];
        if (d) { prise.bascules.push({ type, cible: cibleId, t: d.t, duree: Math.max(0.05, t - d.t) }); delete prise.ouverts[type + cibleId]; }
      }
    }

    function demarrerPrise() {
      prise = { t0: horloge, appels: [], gestes: {}, finis: [], bascules: [], ouverts: {}, valeursAvant: { general, ab: kAB } };
      for (const g of groupes) prise.valeursAvant['g:' + g.id] = niveaux[g.id];
      // l'état de départ : le pad actif, sinon rien (la prise commence sur ce que montre l'hôte)
      const p = pad(actif);
      if (p && !estAction(p)) prise.appels.push({ t: 0, pad: p.id, nom: p.nom, action: false, fondu: 0, style: 'coupe' });
      if (noir) prise.ouverts['noirgeneral'] = { type: 'noir', cible: 'general', t: 0 };
      for (const g of groupes) if (coupes[g.id]) prise.ouverts['coupeg:' + g.id] = { type: 'coupe', cible: 'g:' + g.id, t: 0 };
      dire('Prise : joue, je note tout (pads, durées, curseurs).');
    }
    function terminerPrise() {
      const pr = prise; prise = null;
      const fin = Math.max(0.5, horloge - pr.t0);
      for (const k in pr.ouverts) { const d = pr.ouverts[k]; pr.bascules.push({ type: d.type, cible: d.cible, t: d.t, duree: Math.max(0.05, fin - d.t) }); }
      const elements = []; let id = 1;
      const r2 = (x) => Math.round(x * 100) / 100;
      pr.appels.forEach((a, i) => {
        const suivant = pr.appels.slice(i + 1).find((x) => !x.action);
        const finEtat = a.action ? a.t : suivant ? suivant.t : fin;
        const fondu = a.style === 'coupe' ? 0 : Math.min(a.fondu, Math.max(0, finEtat - a.t));
        elements.push({
          id: id++, t: r2(a.t), piste: a.action ? 'actions' : 'etats', ancre: 'debut',
          d: a.action ? { type: 'action', pad: a.pad, nom: a.nom }
            : { type: 'etat', pad: a.pad, nom: a.nom, fondu: r2(fondu), style: a.style, maintien: r2(Math.max(0, finEtat - a.t - fondu)) },
        });
      });
      for (const g of pr.finis) {
        const pts = simplifier(g.pts, 0.01).map(([t, v]) => [r2(t), Math.round(v * 1000) / 1000]);
        if (!pts.length) continue;
        const d = { type: 'courbe', cible: g.cible, points: pts };
        if (g.b != null) d.b = g.b;
        elements.push({ id: id++, t: r2(g.debut), piste: g.cible, ancre: 'debut', d });
      }
      for (const b of pr.bascules) {
        elements.push({ id: id++, t: r2(b.t), piste: b.cible, ancre: 'debut', d: b.type === 'noir' ? { type: 'noir', duree: r2(b.duree) } : { type: 'coupe', groupe: b.cible.slice(2), duree: r2(b.duree) } });
      }
      elements.sort((a, b) => a.t - b.t || a.id - b.id);
      memo.n = (memo.n || 0) + 1;
      const programme = {
        format: 'voyages-compositeur', version: 1, titre: 'Prise ' + memo.n, duree: r2(fin),
        tempo: null, musique: null, elements, marqueurs: [], sections: [],
        hote: { regie: { version: 1, pistes: pistes(groupes) } },
      };
      memo.prises = [programme].concat(memo.prises || []).slice(0, 6);
      sauver();
      dire('Prise enregistrée : ' + elements.length + ' élément' + (elements.length > 1 ? 's' : '') + ', ' + virg(r2(fin)) + ' s.');
      if (o.surPrise) o.surPrise(programme);
      return programme;
    }

    // ───── actions ─────
    function appeler(id, opt) {
      const p = typeof id === 'object' ? id : pad(id);
      if (!p) return false;
      const f = opt && opt.fondu != null ? opt.fondu : memo.fondu;
      const st = (opt && opt.style) || memo.style;
      eclair(p.id);
      if (estAction(p)) {
        try { p.declencher(); } catch (e) { console.error(e); }
        noterAppel(p, 0, 'coupe');
        if (o.surAppel) o.surAppel(p, 0);
        return true;
      }
      const vers = etatDe(p);
      if (vers == null) return false;
      noterAppel(p, f, st);
      const depart = sortie || base || capturer();
      cible = vers; actif = p.id; B = null; kAB = 0;
      if (f > 0 && st !== 'coupe' && depart != null) trans = { de: depart, duree: f, ecoule: 0, style: st };
      else { trans = null; base = vers; }
      sale = true;
      if (o.surAppel) o.surAppel(p, f);
      majInterface();
      return true;
    }
    function suivant() {
      const etatsPads = pads.filter((p) => !estAction(p));
      if (!etatsPads.length) return;
      const i = etatsPads.findIndex((p) => p.id === actif);
      appeler(etatsPads[(i + 1) % etatsPads.length].id);
    }
    function regNoir(on) {
      const v = on == null ? !noir : !!on;
      if (v === noir) return noir;
      noir = v; sale = true;
      noterBascule('noir', 'general', noir);
      if (o.surNoir) o.surNoir(noir);
      majInterface();
      return noir;
    }
    function regGeneral(v, depuisPrise) {
      general = clamp(+v); sale = true;
      if (!depuisPrise) noterCourbe('general', general);
      majCurseurs();
    }
    function regGroupe(id, r, depuisPrise) {
      if (!(id in niveaux)) return;
      if (r.niveau != null) { niveaux[id] = clamp(+r.niveau); if (!depuisPrise) noterCourbe('g:' + id, niveaux[id]); }
      if (r.coupe != null && !!r.coupe !== coupes[id]) { coupes[id] = !!r.coupe; if (!depuisPrise) noterBascule('coupe', 'g:' + id, coupes[id]); }
      sale = true; majCurseurs();
    }
    function choisirB(id) {
      B = id != null && pad(id) && !estAction(pad(id)) ? id : null;
      if (!B) kAB = 0;
      sale = true; majInterface();
    }
    function regAB(k, depuisPrise) {
      if (!B) { kAB = 0; majCurseurs(); return; }
      kAB = clamp(+k); sale = true;
      if (!depuisPrise) noterCourbe('ab', kAB, { b: B });
      majCurseurs();
    }

    // ───── horloge et sortie ─────
    function maj(dt) {
      if (detruit) return;
      dt = Math.max(0, Math.min(0.25, dt || 0));
      horloge += dt;
      lireAutomations();
      if (trans) {
        trans.ecoule += dt;
        const k = Math.min(1, trans.ecoule / trans.duree);
        base = k >= 1 ? cible : melanger(trans.de, cible, k, trans.style);
        if (k >= 1) trans = null;
        sale = true;
        majJauges(k);
      }
      if (!sale && !o.continu) return;
      if (base == null) base = cible;
      const etB = B && kAB > 0 ? etatDe(pad(B)) : null;
      sortie = etB ? melanger(base, etB, kAB, 'lineaire') : base;
      const gr = {};
      for (const g of groupes) gr[g.id] = coupes[g.id] ? 0 : niveaux[g.id];
      sale = false;
      try {
        o.appliquer(sortie, { general, noir, groupes: gr, pad: actif, k: trans ? Math.min(1, trans.ecoule / trans.duree) : 1, b: B, ab: kAB });
      } catch (e) { console.error(e); }
      if (o.surChange) o.surChange();
    }
    function tic() {
      if (detruit) return;
      const t = maintenant(), dt = t - dernierInstant; dernierInstant = t;
      maj(dt);
      boucle = requestAnimationFrame(tic);
    }

    // ───── rejouer un programme (prise) ─────
    function duree(d) {
      if (!d) return 0;
      if (d.type === 'etat') return (d.style === 'coupe' ? 0 : d.fondu || 0) + (d.maintien || 0);
      if (d.type === 'courbe') return d.points && d.points.length ? d.points[d.points.length - 1][0] : 0;
      if (d.type === 'noir' || d.type === 'coupe') return d.duree || 0;
      return 0.2;
    }
    function jouerElement(d, opt) {
      const retard = (opt && opt.retard) || 0, debut = horloge + retard;
      if (!d) return;
      if (d.type === 'etat' || d.type === 'action') {
        if (retard > 0) automations.push({ t: debut, fn: () => jouerElement(d) });
        else appeler(d.pad, { fondu: d.fondu || 0, style: d.style || 'velours' });
      } else if (d.type === 'courbe') {
        automations.push({ t: debut, courbe: d, fin: debut + duree(d) });
        if (d.cible === 'ab' && d.b != null) automations.push({ t: debut, fn: () => { if (B !== d.b) choisirB(d.b); } });
      } else if (d.type === 'noir') {
        automations.push({ t: debut, fn: () => regNoir(true) }, { t: debut + (d.duree || 0), fn: () => regNoir(false) });
      } else if (d.type === 'coupe') {
        automations.push({ t: debut, fn: () => regGroupe(d.groupe, { coupe: true }, true) }, { t: debut + (d.duree || 0), fn: () => regGroupe(d.groupe, { coupe: false }, true) });
      }
      automations.sort((a, b) => a.t - b.t);
    }
    function lireAutomations() {
      for (let i = 0; i < automations.length; i++) {
        const a = automations[i];
        if (a.t > horloge) continue;
        if (a.fn) { automations.splice(i--, 1); a.fn(); continue; }
        const d = a.courbe, v = valeurCourbe(d.points, horloge - a.t);
        if (d.cible === 'general') regGeneral(v, true);
        else if (d.cible === 'ab') regAB(v, true);
        else if (d.cible.startsWith('g:')) regGroupe(d.cible.slice(2), { niveau: v }, true);
        if (horloge >= a.fin) automations.splice(i--, 1);
      }
      if (lecture && horloge >= lecture.fin && !automations.length) { lecture = null; dire('Fin de la prise rejouée.'); majInterface(); }
    }
    function rejouer(programme) {
      if (!programme || !Array.isArray(programme.elements)) return false;
      arreterLecture();
      for (const e of programme.elements) jouerElement(e.d, { retard: Math.max(0, e.t) });
      lecture = { titre: programme.titre, fin: horloge + (programme.duree || 0) };
      dire('Je rejoue « ' + (programme.titre || 'la prise') + ' ».');
      majInterface();
      return true;
    }
    function arreterLecture() { automations.length = 0; lecture = null; majInterface(); }

    // ───── clavier physique ─────
    function clavier(e) {
      if (!actifInterface || e.ctrlKey || e.metaKey || e.altKey) return false;
      const t = e.target;
      if (t && t.closest && t.closest('input:not([type=range]), textarea, select, [contenteditable]')) return false;
      const k = e.key;
      let fait = true;
      if (k === ' ' || k === 'Spacebar') suivant();
      else if (k === 'b' || k === 'B') regNoir();
      else if (k === 'ArrowLeft' || k === 'ArrowRight') {
        const i = FONDUS.indexOf(memo.fondu), j = clamp((i < 0 ? 3 : i) + (k === 'ArrowRight' ? 1 : -1), 0, FONDUS.length - 1);
        regFondu(FONDUS[j]);
      } else if (k === 'ArrowUp' || k === 'ArrowDown') {
        if (B) regAB(kAB + (k === 'ArrowUp' ? 0.1 : -0.1));
        else dire('Choisis d’abord une scène B (appui long sur un pad).');
      } else {
        const r = rangDeTouche(k);
        if (r >= 0 && r < pads.length && !e.repeat) appeler(pads[r].id); else fait = false;
      }
      if (fait) e.preventDefault();
      return fait;
    }
    const surTouche = (e) => { if (o.clavier !== false) clavier(e); };
    window.addEventListener('keydown', surTouche);

    // ───── Web MIDI (facultatif) ─────
    // Par défaut : notes 36 et suivantes = pads dans l'ordre. Apprentissage : toucher une commande de la régie,
    // puis presser une touche ou bouger un potentiomètre du contrôleur.
    function cibleDe(nom) {
      if (nom.startsWith('pad:')) return { appuyer: () => appeler(nom.slice(4)) };
      if (nom === 'noir') return { appuyer: () => regNoir() };
      if (nom === 'suivant') return { appuyer: () => suivant() };
      if (nom === 'general') return { valeur: (v) => regGeneral(v) };
      if (nom === 'ab') return { valeur: (v) => regAB(v) };
      if (nom.startsWith('g:')) return { valeur: (v) => regGroupe(nom.slice(2), { niveau: v }), appuyer: () => regGroupe(nom.slice(2), { coupe: !coupes[nom.slice(2)] }) };
      if (nom.startsWith('coupe:')) return { appuyer: () => regGroupe(nom.slice(6), { coupe: !coupes[nom.slice(6)] }) };
      return null;
    }
    function messageMidi(ev) {
      const [st, a, b] = ev.data || [];
      const type = st & 0xf0, canal = st & 0x0f;
      const note = type === 0x90 && b > 0, cc = type === 0xb0;
      if (!note && !cc) return;
      const id = note ? 'note:' + a : 'cc:' + canal + ':' + a;
      if (apprendre === '?') { dire('Touche d’abord une commande de la régie, puis bouge le contrôleur.'); return; }
      if (apprendre) {
        memo.liaisons[id] = apprendre;
        dire('Lié : ' + (note ? 'note ' + a : 'potentiomètre ' + a) + ' → ' + nomCible(apprendre) + '.');
        apprendre = null; sauver(); majInterface();
        return;
      }
      const lie = memo.liaisons[id];
      if (lie) {
        const c = cibleDe(lie);
        if (!c) return;
        if (cc && c.valeur) c.valeur(b / 127);
        else if (note && c.appuyer) c.appuyer();
        else if (cc && c.appuyer && b > 63) c.appuyer();
        return;
      }
      if (note && a >= 36 && a - 36 < pads.length) appeler(pads[a - 36].id);
    }
    async function midi() {
      if (acces) return true;
      if (!navigator.requestMIDIAccess) { dire('Cet appareil ne propose pas le MIDI.'); return false; }
      try {
        acces = await navigator.requestMIDIAccess();
        const brancher = () => acces.inputs.forEach((entree) => { entree.onmidimessage = messageMidi; });
        brancher(); acces.onstatechange = brancher;
        const n = acces.inputs.size;
        dire(n ? 'MIDI : ' + n + ' contrôleur' + (n > 1 ? 's' : '') + ' branché' + (n > 1 ? 's' : '') + '.' : 'MIDI prêt : branche un contrôleur.');
        majInterface();
        return true;
      } catch (e) { dire('MIDI refusé ou indisponible.'); return false; }
    }
    function nomCible(nom) {
      if (nom.startsWith('pad:')) { const p = pad(nom.slice(4)); return 'pad « ' + (p ? p.nom : nom.slice(4)) + ' »'; }
      if (nom.startsWith('g:')) { const g = groupes.find((x) => x.id === nom.slice(2)); return 'groupe « ' + (g ? g.nom : nom.slice(2)) + ' »'; }
      return { noir: 'Noir général', suivant: 'Suivant', general: 'Niveau général', ab: 'curseur A/B' }[nom] || nom;
    }

    // ───── interface ─────
    const racine = el('div', { class: 'rg' });
    o.hote.appendChild(racine);
    let ui = {};
    let infoMinuteur = 0;
    function dire(txt) {
      if (!ui.info) return;
      ui.info.textContent = txt;
      clearTimeout(infoMinuteur);
      infoMinuteur = setTimeout(() => { if (ui.info) ui.info.textContent = ''; }, 5200);
    }
    // en mode apprentissage, toucher une commande la désigne au lieu de l'actionner
    function viser(nom) {
      if (!apprendre) return false;
      apprendre = nom;
      dire('Maintenant, presse une touche ou bouge un potentiomètre du contrôleur pour ' + nomCible(nom) + '.');
      majInterface();
      return true;
    }
    function regFondu(s) { memo.fondu = s; sauver(); majInterface(); dire('Fondu : ' + nomFondu(s) + '.'); }
    function regStyle(s) { memo.style = s; sauver(); majInterface(); }

    function curseur(nom, valeur, surEntree, cibleMidi) {
      const sortieTxt = el('output');
      const r = el('input', { type: 'range', min: 0, max: 100, step: 1, 'aria-label': nom });
      r.value = Math.round(valeur * 100);
      r.addEventListener('pointerdown', (e) => { if (viser(cibleMidi, e)) e.preventDefault(); });
      r.addEventListener('input', () => surEntree(r.value / 100));
      const bloc = el('label', { class: 'rg-curseur', 'data-cible': cibleMidi }, [el('span', { texte: nom }), r, sortieTxt]);
      bloc._maj = (v) => { if (document.activeElement !== r || !r.matches(':active')) r.value = Math.round(v * 100); sortieTxt.textContent = Math.round(v * 100) + ' %'; };
      bloc._maj(valeur);
      return bloc;
    }

    function construire() {
      racine.textContent = '';
      ui = {};
      // barre du haut : noir, niveau général, prise, mémoriser, MIDI
      ui.noir = el('button', { class: 'rg-btn rg-noir', 'data-cible': 'noir', title: 'Noir général (B)', onclick: (e) => { if (!viser('noir', e)) regNoir(); } }, 'Noir général');
      ui.prise = el('button', { class: 'rg-btn rg-prise', title: 'Enregistrer tout ce que tu joues', onclick: () => regie.prise() }, [el('i'), el('span', { texte: 'Prise' })]);
      ui.general = curseur('Général', general, (v) => regGeneral(v), 'general');
      const barre = el('div', { class: 'rg-ligne' }, [ui.noir, ui.general, ui.prise]);
      if (o.memoriser) barre.append(el('button', { class: 'rg-btn', title: 'Ranger ce que tu vois dans un nouveau pad', onclick: () => { try { const p = o.memoriser(sortie || base); lirePads(); construire(); dire(p ? 'Mémorisé dans « ' + (p.nom || 'un nouveau pad') + ' ».' : 'Mémorisé.'); } catch (e) { console.error(e); } } }, 'Mémoriser'));
      racine.append(barre);

      // fondu direct et style
      ui.fondus = el('div', { class: 'rg-seg', role: 'group', 'aria-label': 'Durée du fondu' }, FONDUS.map((s) => el('button', { 'data-f': s, onclick: () => regFondu(s) }, nomFondu(s))));
      ui.style = el('select', { 'aria-label': 'Style du fondu', onchange: (e) => regStyle(e.target.value) }, STYLES().map((s) => el('option', { value: s.id }, s.nom)));
      racine.append(el('div', { class: 'rg-titre', texte: 'Fondu' }), el('div', { class: 'rg-ligne' }, [ui.fondus, ui.style]));

      // pads
      ui.pads = el('div', { class: 'rg-pads' });
      pads.forEach((p, i) => {
        const touche = toucheDe(i);
        const b = el('button', { class: 'rg-pad' + (estAction(p) ? ' rg-action' : ''), 'data-pad': p.id, 'data-cible': 'pad:' + p.id, style: { '--rg-c': p.couleur || '#8a8f9c' }, title: (estAction(p) ? 'Déclencher' : 'Appeler') + ' « ' + p.nom + ' »' + (touche ? ' (' + touche + ')' : '') + (estAction(p) ? '' : ' · appui long : choisir comme scène B') },
          [el('b', { texte: p.nom }), el('small', null, [el('span', { texte: p.sous != null ? p.sous : estAction(p) ? 'action' : '' }), touche ? el('kbd', { texte: touche }) : null]), el('i', { class: 'rg-jauge' })]);
        let long = 0, longFait = false;
        b.addEventListener('pointerdown', (e) => {
          if (viser('pad:' + p.id, e)) { e.preventDefault(); longFait = true; return; }
          longFait = false;
          clearTimeout(long);
          if (!estAction(p)) long = setTimeout(() => { longFait = true; choisirB(B === p.id ? null : p.id); dire(B ? 'Scène B : « ' + p.nom + ' ». Glisse le curseur A/B.' : 'Scène B retirée.'); }, 520);
        });
        const annuler = () => clearTimeout(long);
        b.addEventListener('pointerup', annuler); b.addEventListener('pointerleave', annuler); b.addEventListener('pointercancel', annuler);
        b.addEventListener('contextmenu', (e) => e.preventDefault());
        b.addEventListener('click', () => { if (longFait) { longFait = false; return; } appeler(p.id); });
        ui.pads.append(b);
      });
      ui.suivant = el('button', { class: 'rg-btn rg-suivant', 'data-cible': 'suivant', title: 'Pad suivant (espace)', onclick: (e) => { if (!viser('suivant', e)) suivant(); } }, 'Suivant');
      racine.append(el('div', { class: 'rg-titre', texte: 'Scènes' }), ui.pads);

      // curseur A/B
      ui.choixB = el('select', { 'aria-label': 'Scène B', onchange: (e) => choisirB(e.target.value || null) },
        [el('option', { value: '' }, 'Scène B…')].concat(pads.filter((p) => !estAction(p)).map((p) => el('option', { value: p.id }, p.nom))));
      ui.ab = curseur('A ↔ B', kAB, (v) => regAB(v), 'ab');
      racine.append(el('div', { class: 'rg-ligne' }, [ui.choixB, ui.ab, ui.suivant]));

      // groupes
      ui.groupes = {};
      if (groupes.length) {
        const bloc = el('div', { class: 'rg-groupes' });
        for (const g of groupes) {
          const c = curseur('', niveaux[g.id], (v) => regGroupe(g.id, { niveau: v }), 'g:' + g.id);
          c.firstChild.remove();
          const bc = el('button', { class: 'rg-coupe', 'data-cible': 'coupe:' + g.id, 'aria-pressed': String(coupes[g.id]), onclick: (e) => { if (!viser('coupe:' + g.id, e)) regGroupe(g.id, { coupe: !coupes[g.id] }); } }, 'Couper');
          ui.groupes[g.id] = { c, bc };
          bloc.append(el('div', { class: 'rg-groupe' }, [el('span', { style: { '--rg-c': g.couleur || '#8a8f9c' } }, [el('i'), g.nom]), c, bc]));
        }
        racine.append(el('div', { class: 'rg-titre', texte: 'Groupes' }), bloc);
      }

      // une régie d'actions seules (des pads qui déclenchent, sans états : les feux d'artifice) n'a ni fondu ni A/B ;
      // general: false retire aussi le noir et le niveau général (l'hôte n'en a pas l'usage)
      if (o.compacte || (pads.length && pads.every(estAction))) {
        ui.fondus.parentNode.style.display = 'none'; ui.fondus.parentNode.previousSibling.style.display = 'none';
        ui.ab.parentNode.style.display = 'none'; ui.pads.previousSibling.textContent = 'Pads';
      }
      if (o.general === false) { ui.noir.style.display = 'none'; ui.general.style.display = 'none'; }

      // pied : MIDI, apprendre, rejouer la dernière prise, aide
      const pied = el('div', { class: 'rg-ligne' });
      if (o.midi !== false) {
        ui.midi = el('button', { class: 'rg-btn', title: 'Utiliser un contrôleur MIDI', onclick: () => midi() }, 'MIDI');
        ui.apprendre = el('button', { class: 'rg-btn rg-apprendre', title: 'Lier une commande à ton contrôleur', onclick: () => regie.apprendre(apprendre ? null : '?') }, 'Apprendre');
        pied.append(ui.midi, ui.apprendre);
      }
      ui.rejouer = el('button', { class: 'rg-btn', title: 'Rejouer la dernière prise', onclick: () => { if (lecture) arreterLecture(); else if (memo.prises && memo.prises[0]) rejouer(memo.prises[0]); } }, 'Rejouer la prise');
      pied.append(ui.rejouer);
      racine.append(pied);
      ui.info = el('div', { class: 'rg-info', role: 'status', 'aria-live': 'polite' });
      racine.append(ui.info);
      if (o.clavier !== false) {
        racine.append(el('div', { class: 'rg-aide' }, [
          'Clavier : ', el('kbd', { texte: '1' }), '–', el('kbd', { texte: '9' }), ' puis ', el('kbd', { texte: 'A' }), '–', el('kbd', { texte: 'Z' }), ' les pads (sans ', el('kbd', { texte: 'B' }), '), ',
          el('kbd', { texte: 'espace' }), ' suivant, ', el('kbd', { texte: 'B' }), ' noir, ', el('kbd', { texte: '←' }), el('kbd', { texte: '→' }), ' durée du fondu, ',
          el('kbd', { texte: '↑' }), el('kbd', { texte: '↓' }), ' curseur A/B. Appui long sur un pad : scène B.',
        ]));
      }
      majInterface();
    }

    function majCurseurs() {
      if (!ui.general) return;
      ui.general._maj(general);
      ui.ab._maj(kAB);
      for (const id in ui.groupes) { ui.groupes[id].c._maj(niveaux[id]); ui.groupes[id].bc.setAttribute('aria-pressed', String(coupes[id])); }
    }
    function majJauges(k) {
      if (!ui.pads) return;
      ui.pads.querySelectorAll('.rg-jauge').forEach((j) => { j.style.width = j.parentNode.classList.contains('rg-actif') && k < 1 ? k * 100 + '%' : '0'; });
    }
    function eclair(id) {
      if (!ui.pads) return;
      const b = ui.pads.querySelector('[data-pad="' + CSS.escape(String(id)) + '"]');
      if (!b) return;
      b.classList.add('rg-eclair');
      setTimeout(() => b.classList.remove('rg-eclair'), 160);
    }
    function majInterface() {
      if (!ui.noir) return;
      ui.noir.setAttribute('aria-pressed', String(noir));
      ui.noir.textContent = noir ? 'Reprendre' : 'Noir général';
      ui.prise.setAttribute('aria-pressed', String(!!prise));
      ui.prise.lastChild.textContent = prise ? 'Arrêter la prise' : 'Prise';
      ui.fondus.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.f === memo.fondu)));
      ui.style.value = memo.style;
      ui.pads.querySelectorAll('.rg-pad').forEach((b) => {
        b.classList.toggle('rg-actif', b.dataset.pad === String(actif));
        b.classList.toggle('rg-b', b.dataset.pad === String(B));
      });
      ui.choixB.value = B == null ? '' : String(B);
      ui.ab.querySelector('input').disabled = !B;
      ui.suivant.disabled = !pads.some((p) => !estAction(p));
      if (ui.apprendre) ui.apprendre.setAttribute('aria-pressed', String(!!apprendre));
      if (ui.midi) ui.midi.setAttribute('aria-pressed', String(!!acces));
      racine.querySelectorAll('.rg-cible').forEach((x) => x.classList.remove('rg-cible'));
      if (apprendre && apprendre !== '?') { const x = racine.querySelector('[data-cible="' + CSS.escape(apprendre) + '"]'); if (x) x.classList.add('rg-cible'); }
      ui.rejouer.textContent = lecture ? 'Arrêter la lecture' : 'Rejouer la prise';
      ui.rejouer.disabled = !lecture && !(memo.prises && memo.prises.length);
      majCurseurs();
      majJauges(trans ? trans.ecoule / trans.duree : 1);
    }
    const etroit = () => racine.classList.toggle('rg-etroit', racine.clientWidth < 480);
    let obs = null;
    if (typeof ResizeObserver !== 'undefined') { obs = new ResizeObserver(etroit); obs.observe(racine); }

    construire();
    etroit();
    if (o.horloge !== 'hote') boucle = requestAnimationFrame(tic);

    const regie = {
      appeler, suivant,
      noir: regNoir,
      general: (v) => (v == null ? general : regGeneral(v)),
      groupe: (id, r) => regGroupe(id, r || {}),
      choisirB, ab: (k) => (k == null ? kAB : regAB(k)),
      fondu: (s) => (s == null ? memo.fondu : regFondu(+s)),
      style: (s) => (s == null ? memo.style : regStyle(s)),
      maj,
      etat: () => ({ actif, B, ab: kAB, fondu: memo.fondu, style: memo.style, general, noir, niveaux: Object.assign({}, niveaux), coupes: Object.assign({}, coupes), prise: !!prise, lecture: !!lecture, transition: trans ? trans.ecoule / trans.duree : null, sortie }),
      actualiser() { lirePads(); construire(); sale = true; },
      prise(on) {
        const v = on == null ? !prise : !!on;
        let res = null;
        if (v && !prise) demarrerPrise(); else if (!v && prise) res = terminerPrise();
        majInterface();
        return res;
      },
      prises: () => (memo.prises || []).slice(),
      rejouer, arreterLecture, jouerElement, duree,
      midi,
      apprendre(nom) {
        apprendre = nom || null;
        if (apprendre === '?') dire('Touche la commande à lier (pad, curseur, Noir, Suivant)…');
        else if (!apprendre) dire('Apprentissage terminé.');
        if (apprendre && !acces) midi();
        majInterface();
      },
      liaisons: (l) => { if (l) { memo.liaisons = Object.assign({}, l); sauver(); } return Object.assign({}, memo.liaisons); },
      clavier,
      activer(on) { actifInterface = !!on; },
      detruire() {
        detruit = true; cancelAnimationFrame(boucle);
        window.removeEventListener('keydown', surTouche);
        if (obs) obs.disconnect();
        if (acces) acces.inputs.forEach((e) => { e.onmidimessage = null; });
        racine.remove();
      },
      element: racine,
      _midi: messageMidi,      // pour les bancs (simuler un contrôleur)
    };
    return regie;
  }

  const REGIE = { creer, FONDUS, pistes, toucheDe, simplifier, valeurCourbe };
  if (typeof window !== 'undefined') window.REGIE = REGIE;
})();
