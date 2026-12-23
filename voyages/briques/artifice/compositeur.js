/* Voyages — compositeur générique : écrire un programme dans le temps, sur une frise à plusieurs pistes
   Ce module ne sait rien des feux d'artifice : il place des « éléments » (des données de l'hôte, sérialisables)
   à des instants, sur des pistes, les montre sur une frise (tête de lecture, règle, sections, marqueurs, zone,
   tempo, musique), les édite au doigt et à la souris, et les rejoue en appelant l'hôte au bon moment.
   L'hôte connaît la durée d'un élément, son « repère » (le temps fort : l'éclat d'une bombe), sait le jouer,
   le dessiner en vignette ; il fait avancer l'horloge (comp.maj(dt) AVANT d'avancer son propre monde de dt).
   Interface complète : NOTES.md, « Le compositeur générique ».

   const comp = COMPOSITEUR.creer({
     hote,                                  // élément qui reçoit l'interface (barre, frise, actions)
     pistes: [{ id, nom, court }],          // les pistes (postes, groupes, calques…)
     disposition: 'espace' | 'empiler',     // dans une piste : position latérale de l'hôte, ou rangées automatiques
     espace: { lire(d) → s, ecrire(d, s) → d },   // axe latéral −1..1 (disposition 'espace', motifs), facultatif
     duree(el) → s, repere(el) → s,         // durée connue par l'hôte ; temps fort depuis le début (0 : aucun)
     jouer(el, { retard }),                 // déclencher l'élément dans retard s (0 ≤ retard < dt)
     aller(t, actifs),                      // la tête saute (lecture, arrêt, saut) : l'hôte remet son monde à l'instant t
     nom(el), couleur(el), vignette(el) → canvas|null, accepte(el, piste) → bool,     // facultatifs
     ajouterIci(t, piste, s),               // double toucher dans le vide (facultatif)
     retardSon() → s,                       // retard du bruit des évènements (musique calée sur le bruit)
     actions(sel) → [{ label, fn, titre, classe }], menu() → [{ label, fn }],          // facultatifs
     cote,                                  // un panneau de l'hôte (réglages de l'élément) : colonne ou feuille
     surChange(raison), surSelection(ids), surLecture(etat), surTemps(t),
     cle: 'voyages-…',                      // préfixe de la sauvegarde locale
     libelles: { repere: 'éclat', debut: 'allumage', element: 'pièce', elements: 'pièces' },
   })
   comp.maj(dt)  comp.lire(t?)  .pause()  .arreter()  .aller(t)  .temps()  .enLecture()  .zone(a, b)  .boucle(on)
   comp.ajouter(el|[el])  .modifier(id, patch)  .supprimer(ids?)  .selection(ids?)  .copier()  .coller(t?)  .dupliquer()
   comp.deplacer(ids, dt)  .etirer(ids, k)  .motif(id, p)  .ancre(ids, 'repere'|'debut')  .marqueur(t, nom)  .section(a, b, nom, genre)
   comp.annuler()  .refaire()  .memoriser()  .tempo(p|null)  .exporter()  .importer(json)  .nouveau()
   comp.sauver(nom)  .charger(nom)  .sauvegardes()  .oublier(nom)  .reprendre()  .telecharger()  .ouvrirFichier()
   comp.debut(el)  .fin(el)  .dureeTotale()  .programme  .recalculer()  .redessiner()  .activer(on)  .clavier(e)
   Format d'un programme : { format: 'voyages-compositeur', version: 1, titre, duree, tempo: { bpm, mesure, decalage } | null,
     musique: { nom, calage: 'image'|'bruit', decalage } | null, elements: [{ id, t, piste, ancre: 'debut'|'repere', d }],
     marqueurs: [{ id, t, nom }], sections: [{ id, debut, fin, nom, genre }], hote: {} } — t est l'instant de l'ANCRE :
     le début de l'élément (ancre 'debut') ou son temps fort (ancre 'repere', l'élément part à t − repere(el)). */
(function () {
  'use strict';
  const FORMAT = 'voyages-compositeur', VERSION = 1;
  // la page telle qu'elle était quand ce fichier a été lu (pour « copie HTML avec mon programme ») : les scripts
  // qui suivent sont repris de la page vivante au moment de l'export (leur texte n'a pas changé)
  const SOURCE = (function () { try { return { racine: document.documentElement.cloneNode(true), n: document.scripts.length }; } catch (e) { return null; } })();
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

  // ───── la musique gardée sur l'appareil (IndexedDB, sous try : une base refusée n'empêche rien) ─────
  const BASE = { nom: 'voyages-musiques', table: 'm', db: null };
  function base() {
    if (BASE.db) return BASE.db;
    BASE.db = new Promise((ok, ko) => {
      try {
        const r = indexedDB.open(BASE.nom, 1);
        r.onupgradeneeded = () => { try { r.result.createObjectStore(BASE.table, { keyPath: 'cle' }); } catch (e) { /* déjà là */ } };
        r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); r.onblocked = () => ko(new Error('base bloquée'));
      } catch (e) { ko(e); }
    }).catch((e) => { BASE.db = null; throw e; });
    return BASE.db;
  }
  async function baseLire(cle) {
    try { const db = await base(); return await new Promise((ok) => { const q = db.transaction(BASE.table).objectStore(BASE.table).get(cle); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null); }); } catch (e) { return null; }
  }
  async function baseEcrire(obj) {
    try { const db = await base(); return await new Promise((ok) => { const t = db.transaction(BASE.table, 'readwrite'); t.objectStore(BASE.table).put(obj); t.oncomplete = () => ok(true); t.onerror = () => ok(false); t.onabort = () => ok(false); }); } catch (e) { return false; }
  }
  async function baseCompleter(cle, champs) { const o = await baseLire(cle); if (o) return baseEcrire(Object.assign(o, champs)); return false; }
  async function baseListe() {
    try { const db = await base(); return await new Promise((ok) => { const q = db.transaction(BASE.table).objectStore(BASE.table).getAll(); q.onsuccess = () => ok((q.result || []).map((o) => ({ cle: o.cle, nom: o.nom, titre: o.titre, artiste: o.artiste, taille: o.octets ? o.octets.byteLength : 0, quand: o.quand || 0 }))); q.onerror = () => ok([]); }); } catch (e) { return []; }
  }
  async function baseOublier(cle) {
    try { const db = await base(); return await new Promise((ok) => { const t = db.transaction(BASE.table, 'readwrite'); t.objectStore(BASE.table).delete(cle); t.oncomplete = () => ok(true); t.onerror = () => ok(false); }); } catch (e) { return false; }
  }

  // ───── étiquettes ID3 (v2.2, v2.3, v2.4) : titre, artiste, album, pochette ─────
  function lireID3(ab) {
    try {
      const o = new Uint8Array(ab); if (o.length < 10 || o[0] !== 0x49 || o[1] !== 0x44 || o[2] !== 0x33) return null;
      const v = o[3], drapeaux = o[5], ss = (i) => ((o[i] & 127) << 21) | ((o[i + 1] & 127) << 14) | ((o[i + 2] & 127) << 7) | (o[i + 3] & 127);
      const fin = Math.min(o.length, 10 + ss(6)), r = {};
      let p = 10;
      if (drapeaux & 0x40) p += v === 4 ? ss(10) : 4 + ((o[10] << 24) | (o[11] << 16) | (o[12] << 8) | o[13]);     // en-tête étendu
      const texte = (a, b) => {
        const enc = o[a], d = o.subarray(a + 1, b);
        let s = '';
        if (enc === 1 || enc === 2) { try { s = new TextDecoder(enc === 1 ? 'utf-16' : 'utf-16be').decode(d); } catch (e) { s = ''; } }
        else if (enc === 3) s = new TextDecoder('utf-8').decode(d);
        else s = Array.from(d, (c) => String.fromCharCode(c)).join('');
        return s.replace(/\u0000+$/g, '').split('\u0000')[0].trim();
      };
      while (p + (v === 2 ? 6 : 10) <= fin) {
        const id = v === 2 ? String.fromCharCode(o[p], o[p + 1], o[p + 2]) : String.fromCharCode(o[p], o[p + 1], o[p + 2], o[p + 3]);
        if (!/^[A-Z0-9]{3,4}$/.test(id)) break;
        const t = v === 2 ? (o[p + 3] << 16) | (o[p + 4] << 8) | o[p + 5] : v === 4 ? ss(p + 4) : ((o[p + 4] << 24) | (o[p + 5] << 16) | (o[p + 6] << 8) | o[p + 7]) >>> 0;
        const a = p + (v === 2 ? 6 : 10), b = Math.min(fin, a + t);
        if (t <= 0) break;
        if (id === 'TIT2' || id === 'TT2') r.titre = texte(a, b);
        else if (id === 'TPE1' || id === 'TP1') r.artiste = texte(a, b);
        else if (id === 'TALB' || id === 'TAL') r.album = texte(a, b);
        else if ((id === 'APIC' || id === 'PIC') && !r.pochette) {
          const enc = o[a]; let q = a + 1, type = 'image/jpeg';
          if (v === 2) { type = String.fromCharCode(o[q], o[q + 1], o[q + 2]).toUpperCase() === 'PNG' ? 'image/png' : 'image/jpeg'; q += 3; }
          else { let m = ''; while (q < b && o[q]) m += String.fromCharCode(o[q++]); q++; if (/png/i.test(m)) type = 'image/png'; }
          q++;                                                         // le genre d'image
          if (enc === 1 || enc === 2) { while (q + 1 < b && (o[q] || o[q + 1])) q += 2; q += 2; } else { while (q < b && o[q]) q++; q++; }
          if (q < b) r.pochette = new Blob([o.slice(q, b)], { type });
        }
        p = b;
      }
      return r.titre || r.artiste || r.pochette ? r : null;
    } catch (e) { return null; }
  }
  // l'analyse musicale réduite à ce qui sert au compositeur (gardée avec la musique)
  function compacter(a) {
    const r2 = (x) => Math.round(x * 1000) / 1000;
    return {
      duree: r2(a.duree), bpm: a.tempo && a.tempo.bpm ? Math.round(a.tempo.bpm * 10) / 10 : null, confiance: a.tempo ? r2(a.tempo.confiance || 0) : 0,
      temps: Array.from(a.temps || [], r2),
      sections: (a.sections || []).map((s) => ({ debut: r2(s.debut), fin: r2(s.fin), energie: r2(s.energie || 0), caractere: s.caractere, nom: s.nom, retour: s.retourDe != null })),
      enveloppe: Array.from(a.niveauFenetres || [], (db) => Math.round(clamp((db + 60) / 60, 0, 1) * 100) / 100),      // une valeur par 0,5 s
      forts: (a.evenements || []).filter((e) => (e.genre === 'attaque' || e.genre === 'crete' || e.genre === 'rupture') && e.intensite > 0.6).map((e) => [r2(e.t), r2(e.intensite)]).slice(0, 300),
    };
  }
  const TAU = Math.PI * 2;
  const virg = (s) => String(s).replace('.', ',');
  function fmtT(t, dec) {
    const neg = t < 0; t = Math.abs(t);
    const m = Math.floor(t / 60), s = t - m * 60;
    const ss = dec ? s.toFixed(dec).padStart(dec + 3, '0') : String(Math.floor(s)).padStart(2, '0');
    return (neg ? '−' : '') + m + ':' + virg(ss);
  }
  const GENRES = [
    { id: 'ouverture', nom: 'Ouverture', c: '#7fb2ff' }, { id: 'tableau', nom: 'Tableau', c: '#c9a0ff' },
    { id: 'respiration', nom: 'Respiration', c: '#79d6c0' }, { id: 'final', nom: 'Final', c: '#ffad66' }, { id: 'autre', nom: 'Section', c: '#b9b9b9' },
  ];
  const genre = (g) => GENRES.find((x) => x.id === g) || GENRES[4];
  const I = {      // icônes (traits, 24 × 24)
    lire: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>', pause: '<path d="M8 5.5v13M16 5.5v13" stroke-width="3"/>',
    debut: '<path d="M6.5 5.5v13M18 6l-8.5 6 8.5 6z" fill="currentColor"/>', boucle: '<path d="M5 12a6 6 0 0 1 6-6h6.5M15 3.5L17.5 6 15 8.5M19 12a6 6 0 0 1-6 6H6.5M9 20.5L6.5 18 9 15.5"/>',
    aimant: '<path d="M6 4.5v7a6 6 0 0 0 12 0v-7h-4v7a2 2 0 0 1-4 0v-7z"/><path d="M6 8h4M14 8h4"/>',
    moins: '<circle cx="11" cy="11" r="6"/><path d="M15.5 15.5L20 20M8.5 11h5"/>', plus: '<circle cx="11" cy="11" r="6"/><path d="M15.5 15.5L20 20M8.5 11h5M11 8.5v5"/>',
    ajuster: '<path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/>', annuler: '<path d="M9 7L4.5 11.5 9 16"/><path d="M5 11.5h9.5a5 5 0 0 1 0 10H11"/>',
    refaire: '<path d="M15 7l4.5 4.5L15 16"/><path d="M19 11.5H9.5a5 5 0 0 0 0 10H13"/>', menu: '<circle cx="5.5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="18.5" cy="12" r="1.4" fill="currentColor"/>',
    liste: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="5" cy="6.5" r="1.3" fill="currentColor"/><circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="5" cy="17.5" r="1.3" fill="currentColor"/>',
    tester: '<circle cx="12" cy="12" r="8.5"/><path d="M10 8.5v7l5.5-3.5z" fill="currentColor"/>',
    plusieurs: '<rect x="4" y="4" width="16" height="16" rx="2" stroke-dasharray="3 2.4"/><path d="M9 12.5l2.2 2.2L15.5 10"/>',
  };
  const svg = (k) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + I[k] + '</svg>';

  // ───── la feuille de style (une fois par page ; variables de l'hôte si elles existent) ─────
  function styles() {
    if (document.getElementById('cp-style')) return;
    const s = document.createElement('style'); s.id = 'cp-style';
    s.textContent = `
.cp { --cp-accent: var(--accent, #ffc46b); --cp-encre: var(--encre, #f3eee6); --cp-doux: var(--doux, rgba(243,238,230,.66)); --cp-bord: var(--bord, rgba(243,238,230,.14));
  position: relative; display: flex; flex-direction: column; height: 100%; min-height: 0; color: var(--cp-encre); font: 13px var(--sans, system-ui, sans-serif); user-select: none; -webkit-user-select: none; }
.cp button { font: inherit; color: inherit; background: none; border: 0; cursor: pointer; padding: 0; }
.cp button:disabled { opacity: .35; cursor: default; }
.cp svg { width: 22px; height: 22px; stroke: currentColor; fill: none; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.cp-barre { display: flex; align-items: center; gap: 2px; padding: 4px 6px; flex: none; overflow-x: auto; scrollbar-width: none; }
.cp-barre::-webkit-scrollbar, .cp-actions::-webkit-scrollbar { display: none; }
.cp .cp-b { flex: none; width: 42px; height: 42px; border-radius: 12px; display: grid; place-items: center; color: var(--cp-doux); }
.cp .cp-b[aria-pressed="true"] { background: rgba(255,255,255,.14); color: var(--cp-encre); }
.cp-b[aria-pressed="true"] svg { color: var(--cp-accent); }
.cp.cp-etroit .cp-b { width: 38px; } .cp.cp-etroit .cp-temps { min-width: 70px; padding: 0 4px; } .cp.cp-etroit .cp-b.cp-large { display: none; }
.cp .cp-b.cp-lire { background: var(--cp-accent); color: #1a1208; width: 46px; border-radius: 50%; }
.cp-temps { flex: none; min-width: 88px; padding: 0 8px; font-variant-numeric: tabular-nums; font-size: 14px; color: var(--cp-encre); line-height: 1.1; text-align: left; }
.cp-temps small { display: block; font-size: 12px; color: var(--cp-doux); }
.cp-espace { flex: 1; min-width: 4px; }
.cp-corps { position: relative; flex: 1; min-height: 0; display: flex; }
.cp-frise { flex: 1; min-width: 0; position: relative; }
.cp-frise canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
.cp-cote { flex: none; width: 300px; border-left: 1px solid var(--cp-bord); overflow-y: auto; overscroll-behavior: contain; }
.cp-cote:empty { display: none; }
.cp.cp-etroit .cp-cote { position: absolute; inset: 0; width: auto; border: 0; z-index: 3; background: #070a12; }
.cp.cp-etroit .cp-cote:not(.cp-ouvert) { display: none; }
.cp-actions { display: flex; align-items: center; gap: 6px; padding: 6px 8px 8px; flex: none; overflow-x: auto; scrollbar-width: none; min-height: 52px; }
.cp-actions.cp-dans-barre { flex: 1; min-width: 0; padding: 0 6px; min-height: 0; justify-content: flex-start; gap: 4px; }
.cp .cp-dans-barre .cp-btn { padding: 6px 10px; min-height: 36px; font-size: 12.5px; }
.cp .cp-dans-barre .cp-seg button { padding: 6px 8px; min-height: 34px; font-size: 12.5px; }
.cp .cp-btn { flex: none; padding: 8px 12px; border-radius: 999px; border: 1px solid var(--cp-bord); font-size: 13px; min-height: 40px; display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
.cp .cp-btn svg { width: 18px; height: 18px; }
.cp .cp-btn.cp-plein { background: var(--cp-accent); border-color: var(--cp-accent); color: #1a1208; font-weight: 600; }
.cp .cp-btn.cp-fort { background: rgba(255,110,60,.18); border-color: rgba(255,140,90,.5); }
.cp .cp-btn[aria-pressed="true"] { background: rgba(255,255,255,.14); border-color: transparent; }
.cp-info { flex: none; font-size: 12.5px; color: var(--cp-doux); padding: 0 4px; white-space: nowrap; }
.cp-voile { position: absolute; inset: 0; z-index: 5; display: flex; align-items: flex-end; justify-content: center; background: rgba(0,0,0,.35); }
.cp-dlg { width: min(440px, 100%); max-height: 100%; overflow-y: auto; background: var(--verre2, rgba(8,10,18,.97)); border: 1px solid var(--cp-bord); border-radius: 18px 18px 0 0; padding: 12px 14px 14px; }
.cp-dlg h3 { margin: 0 0 8px; font: 400 19px var(--serif, Georgia, serif); }
.cp-dlg p { margin: 6px 0; color: var(--cp-doux); font-size: 13px; line-height: 1.4; }
.cp-dlg .cp-l { display: flex; align-items: center; gap: 10px; margin: 8px 0; }
.cp-dlg .cp-l > span:first-child { flex: none; min-width: 84px; color: var(--cp-doux); font-size: 13px; }
.cp-dlg .cp-l output { min-width: 58px; text-align: right; font-size: 12.5px; color: var(--cp-doux); font-variant-numeric: tabular-nums; }
.cp-dlg input[type=range] { flex: 1; min-width: 80px; accent-color: var(--cp-accent); height: 28px; }
.cp-dlg input[type=text], .cp-dlg input[type=number] { flex: 1; min-width: 0; font: inherit; font-size: 15px; color: var(--cp-encre); background: rgba(255,255,255,.07); border: 1px solid var(--cp-bord); border-radius: 10px; padding: 9px 10px; }
.cp-dlg textarea { width: 100%; height: 120px; font: 12px ui-monospace, monospace; color: var(--cp-encre); background: rgba(255,255,255,.06); border: 1px solid var(--cp-bord); border-radius: 10px; }
.cp-seg { display: inline-flex; flex-wrap: wrap; border: 1px solid var(--cp-bord); border-radius: 12px; overflow: hidden; }
.cp .cp-seg button { padding: 8px 10px; font-size: 13px; min-height: 38px; color: var(--cp-doux); }
.cp .cp-seg button[aria-pressed="true"] { background: rgba(255,255,255,.15); color: var(--cp-encre); }
.cp-pied { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; margin-top: 12px; }
.cp-liste { display: flex; flex-direction: column; gap: 4px; margin: 6px 0; }
.cp-liste > div { display: flex; align-items: center; gap: 6px; }
.cp .cp-liste > div > button:first-child { flex: 1; text-align: left; padding: 10px 12px; border-radius: 12px; background: rgba(255,255,255,.05); }
.cp-lv { display: none; flex: none; width: 100%; min-width: 0; overflow-y: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }
.cp.cp-mode-liste .cp-lv { display: block; } .cp.cp-mode-liste .cp-frise { display: none; }
.cp.cp-mode-double .cp-lv { display: block; width: min(380px, 42%); border-right: 1px solid var(--cp-bord); }
.cp-lv-tete { position: sticky; top: 0; z-index: 1; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 6px 8px; background: rgba(6,8,15,.97); border-bottom: 1px solid var(--cp-bord); }
.cp-lv-tete select { font: inherit; font-size: 13px; color: var(--cp-encre); background: rgba(255,255,255,.07); border: 1px solid var(--cp-bord); border-radius: 10px; padding: 7px 8px; min-height: 38px; max-width: 150px; }
.cp-lv-l { display: flex; align-items: center; gap: 8px; padding: 5px 8px; min-height: 52px; border-bottom: 1px solid rgba(255,255,255,.06); cursor: pointer; }
.cp-lv-l[aria-selected="true"] { background: rgba(255,196,107,.1); }
.cp-lv-l.cp-encours { box-shadow: inset 3px 0 0 #ff6b4a; background: rgba(255,107,74,.07); }
.cp-lv-n { flex: none; width: 24px; text-align: right; color: var(--cp-doux); font-size: 12px; font-variant-numeric: tabular-nums; }
.cp-lv-t { flex: none; width: 58px; font-variant-numeric: tabular-nums; font-size: 13px; line-height: 1.15; }
.cp-lv-t small { display: block; font-size: 12px; color: var(--cp-doux); }
.cp-lv-c { flex: none; width: 34px; height: 34px; border-radius: 9px; background: #05070d; border: 1px solid rgba(255,255,255,.18); }
.cp-lv-x { flex: 1; min-width: 0; }
.cp-lv-x b { display: block; font-weight: 500; font-size: 13.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cp-lv-x small { display: block; font-size: 12px; color: var(--cp-doux); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cp .cp-lv-l > .cp-b { width: 40px; height: 40px; color: var(--cp-encre); }
.cp-lv-reg { padding: 4px 8px 10px 40px; border-bottom: 1px solid rgba(255,255,255,.06); background: rgba(255,196,107,.05); }
.cp-lv-reg .cp-l { display: flex; align-items: center; gap: 8px; margin: 6px 0; flex-wrap: wrap; }
.cp-lv-reg .cp-l > span:first-child { min-width: 64px; color: var(--cp-doux); font-size: 12px; }
.cp-lv-reg select { font: inherit; font-size: 13px; color: var(--cp-encre); background: rgba(255,255,255,.07); border: 1px solid var(--cp-bord); border-radius: 10px; padding: 6px 8px; min-height: 36px; }
.cp-lv-vide { padding: 18px 14px; color: var(--cp-doux); font-size: 13px; line-height: 1.45; }
.cp-pochette { width: 64px; height: 64px; border-radius: 10px; object-fit: cover; flex: none; }
.cp-pop { position: absolute; z-index: 4; display: flex; flex-wrap: wrap; gap: 6px; padding: 8px; border-radius: 14px; background: var(--verre2, rgba(8,10,18,.96)); border: 1px solid var(--cp-bord); max-width: min(360px, calc(100% - 12px)); }
`;
    document.head.appendChild(s);
  }

  function creer(opt) {
    opt = Object.assign({
      pistes: [{ id: 'a', nom: 'Piste' }], disposition: 'empiler', duree: () => 2, repere: () => 0, jouer() {}, aller() {},
      nom: () => '', couleur: () => '#ffc46b', vignette: null, accepte: () => true, cle: 'voyages-compositeur', retardSon: () => 0,
    }, opt || {});
    opt.libelles = Object.assign({ repere: 'repère', debut: 'début', element: 'élément', elements: 'éléments' }, opt.libelles || {});
    styles();
    const hote = opt.hote;
    const racine = document.createElement('div'); racine.className = 'cp';
    racine.innerHTML = `<div class="cp-barre" role="toolbar"></div><div class="cp-corps"><div class="cp-lv" role="list" aria-label="Conduite"></div><div class="cp-frise"><canvas></canvas></div><div class="cp-cote"></div></div><div class="cp-actions"></div>`;
    hote.appendChild(racine);
    const barre = racine.querySelector('.cp-barre'), frise = racine.querySelector('.cp-frise'), cv = frise.querySelector('canvas'), cx = cv.getContext('2d');
    const cote = racine.querySelector('.cp-cote'), actionsEl = racine.querySelector('.cp-actions'), lv = racine.querySelector('.cp-lv');
    if (opt.cote) cote.appendChild(opt.cote);

    // ───── l'état ─────
    let P = vide();
    // conduite (vue liste), états, copie embarquée
    let mode = 'frise', filtre = '', tListe = 0, lvOuvert = null, lvEnCours = '';
    let pastillesEnAttente = [];
    let enchainerAuto = true;
    let embarque = null, embarqueLu = false;
    try { const x = document.getElementById('cp-programme'); if (x && x.getAttribute('data-cle') === opt.cle) embarque = JSON.parse(x.textContent); } catch (e) { embarque = null; }
    let idSuiv = 1;
    const sel = new Set();
    let tete = 0, lecture = false, boucleOn = false, zoneLue = false, zone = null, aimant = true, modeChoix = false;
    const V = { pps: 10, t0: -1, y: 0 };            // pixels par seconde, instant au bord gauche de la frise, défilement vertical
    let presse = [];                                 // presse-papiers : éléments relatifs { dt, piste, ancre, d }
    let actif = true, sale = true, etroit = false, grand = false;
    function vide() { return { format: FORMAT, version: VERSION, titre: 'Sans titre', duree: 0, tempo: null, musique: null, elements: [], marqueurs: [], sections: [], hote: {} }; }
    const parId = (id) => P.elements.find((e) => e.id === id);
    const notifier = (r) => { sale = true; if (opt.surChange) opt.surChange(r); planifierSauvegarde(); planifierListe(); };

    // ───── géométrie temporelle d'un élément ─────
    let pvFige = null;                                 // pendant un glisser, les pistes visibles ne changent pas
    function pistesV() { if (pvFige) return pvFige; return opt.pistes.filter((p) => !p.facultative || P.elements.some((e) => e.piste === p.id)); }
    // un élément de type « état » (d.type === 'etat') : fondu entrant puis maintien ; son repère est la fin du fondu
    const estEtat = (el) => !!(el && el.d && el.d.type === 'etat');
    const etatPropre = (el) => estEtat(el) && !opt.dureeEtat;
    const rep = (el) => (etatPropre(el) ? Math.max(0, +el.d.fondu || 0) : Math.max(0, +opt.repere(el) || 0));
    const dureeEl = (el) => (etatPropre(el) ? Math.max(0, +el.d.fondu || 0) + Math.max(0, +el.d.maintien || 0) : +opt.duree(el) || 0);
    const nomEl = (el) => (estEtat(el) && el.d.nom) || opt.nom(el) || (el.d && el.d.nom) || '';
    const couleurEl = (el) => (el.d && el.d.couleur) || opt.couleur(el) || '#ffc46b';
    const debut = (el) => (el.ancre === 'repere' ? el.t - rep(el) : el.t);
    const fin = (el) => debut(el) + Math.max(0.05, dureeEl(el));
    const temsFort = (el) => debut(el) + rep(el);
    function dureeTotale() { let m = P.duree || 0; for (const e of P.elements) m = Math.max(m, fin(e)); for (const s of P.sections) m = Math.max(m, s.fin); return m; }

    // ───── annuler, refaire, sauvegarder ─────
    const pile = [], redo = [];
    const cliche = () => JSON.stringify({ P, idSuiv });
    function restaurer(s) { const o = JSON.parse(s); P = o.P; idSuiv = o.idSuiv || 1; for (const id of [...sel]) if (!parId(id)) sel.delete(id); file = null; notifier('restaurer'); majActions(); }
    function memoriser() { pile.push(cliche()); if (pile.length > 150) pile.shift(); redo.length = 0; majBarre(); }
    function annuler() { if (!pile.length) return false; redo.push(cliche()); restaurer(pile.pop()); majBarre(); return true; }
    function refaire() { if (!redo.length) return false; pile.push(cliche()); restaurer(redo.pop()); majBarre(); return true; }
    let tSauve = 0;
    function planifierSauvegarde() { clearTimeout(tSauve); tSauve = setTimeout(autoSauver, 350); }
    function autoSauver() { try { localStorage.setItem(opt.cle + ':auto', JSON.stringify(exporter())); } catch (e) { /* stockage refusé ou plein */ } }
    function sauvegardes() { try { return JSON.parse(localStorage.getItem(opt.cle + ':liste') || '[]') || []; } catch (e) { return []; } }
    function sauver(nom) {
      nom = String(nom || P.titre || 'Programme').slice(0, 60);
      try { P.titre = nom; localStorage.setItem(opt.cle + ':p:' + nom, JSON.stringify(exporter())); const l = sauvegardes().filter((x) => x !== nom); l.push(nom); localStorage.setItem(opt.cle + ':liste', JSON.stringify(l)); notifier('sauver'); return true; } catch (e) { return false; }
    }
    function charger(nom) { try { const s = localStorage.getItem(opt.cle + ':p:' + nom); if (!s) return false; importer(JSON.parse(s)); return true; } catch (e) { return false; } }
    function oublier(nom) { try { localStorage.removeItem(opt.cle + ':p:' + nom); localStorage.setItem(opt.cle + ':liste', JSON.stringify(sauvegardes().filter((x) => x !== nom))); return true; } catch (e) { return false; } }
    function reprendre() {
      // un fichier « copie HTML avec mon programme » : son programme passe avant la sauvegarde locale (une fois)
      if (embarque && !embarqueLu) { embarqueLu = true; try { importer(embarque, { sansMemo: true }); return true; } catch (e) { /* illisible */ } }
      try { const s = localStorage.getItem(opt.cle + ':auto'); if (s) { importer(JSON.parse(s), { sansMemo: true }); return true; } } catch (e) { /* rien */ } return false;
    }

    // ───── import, export (le format est vérifié et nettoyé) ─────
    function exporter() {
      const o = JSON.parse(JSON.stringify(P));
      o.format = FORMAT; o.version = VERSION; o.duree = +dureeTotale().toFixed(2);
      o.elements = o.elements.map((e) => ({ id: e.id, t: +(+e.t).toFixed(3), piste: e.piste, ancre: e.ancre === 'repere' ? 'repere' : 'debut', d: e.d })).sort((a, b) => a.t - b.t);
      return o;
    }
    function nettoyer(j) {
      if (typeof j === 'string') j = JSON.parse(j);
      if (!j || typeof j !== 'object' || !Array.isArray(j.elements)) throw new Error('programme illisible');
      const ids = new Set(opt.pistes.map((p) => p.id)), o = vide();
      o.titre = String(j.titre || 'Sans titre').slice(0, 80);
      o.duree = +j.duree || 0;
      o.hote = j.hote && typeof j.hote === 'object' ? j.hote : {};
      if (j.tempo && +j.tempo.bpm > 0) o.tempo = { bpm: clamp(+j.tempo.bpm, 20, 300), mesure: clamp(Math.round(+j.tempo.mesure || 4), 1, 12), decalage: +j.tempo.decalage || 0 };
      if (j.musique && (j.musique.nom || j.musique.appareil)) {
        const m = j.musique;
        o.musique = { nom: String(m.nom || 'Musique de l’appareil').slice(0, 120), calage: m.calage === 'bruit' ? 'bruit' : 'image', decalage: +m.decalage || 0 };
        if (m.cle) o.musique.cle = String(m.cle).slice(0, 300);                       // la copie gardée sur l'appareil (IndexedDB)
        if (m.titre) o.musique.titre = String(m.titre).slice(0, 120);
        if (m.artiste) o.musique.artiste = String(m.artiste).slice(0, 120);
        if (m.appareil && typeof m.appareil === 'object') {                         // une musique fabriquée par l'appareil (son/musiques.js)
          const a = m.appareil, q = {};
          for (const k of ['style', 'spectacle', 'demo']) if (typeof a[k] === 'string') q[k] = a[k].slice(0, 40);
          if (+a.bpm > 0) q.bpm = clamp(+a.bpm, 40, 220);
          if (+a.duree > 0) q.duree = clamp(+a.duree, 4, 1200);
          o.musique.appareil = q;
        }
      }
      let n = 1;
      const vu = new Set();
      for (const e of j.elements) {
        if (!e || !isFinite(+e.t)) continue;
        let id = Math.round(+e.id) || 0; if (!id || vu.has(id)) id = 0;
        o.elements.push({ id, t: +e.t, piste: ids.has(e.piste) ? e.piste : opt.pistes[0].id, ancre: e.ancre === 'repere' ? 'repere' : 'debut', d: e.d == null ? {} : e.d });
        if (id) vu.add(id);
      }
      for (const e of o.elements) { if (!e.id) { while (vu.has(n)) n++; e.id = n; vu.add(n); } }
      for (const e of o.elements) if (e.ancre === 'repere') { const r = rep(e); if (e.t < r) e.t = +r.toFixed(3); }    // rien ne part avant 0
      o.marqueurs = (Array.isArray(j.marqueurs) ? j.marqueurs : []).filter((m) => m && isFinite(+m.t)).map((m, i) => ({ id: i + 1, t: +m.t, nom: String(m.nom || '').slice(0, 40) }));
      o.sections = (Array.isArray(j.sections) ? j.sections : []).filter((s) => s && isFinite(+s.debut) && isFinite(+s.fin) && +s.fin > +s.debut)
        .map((s, i) => ({ id: i + 1, debut: +s.debut, fin: +s.fin, nom: String(s.nom || genre(s.genre).nom).slice(0, 40), genre: genre(s.genre).id }));
      return o;
    }
    function importer(j, o) {
      const q = nettoyer(j);
      if (!(o && o.sansMemo)) memoriser();
      P = q; idSuiv = 1; for (const e of P.elements) idSuiv = Math.max(idSuiv, e.id + 1);
      if (sigMus(P.musique) !== mus.sig) oublierSon();
      sel.clear(); file = null; tete = 0; zone = null; dispo();
      if (lecture) pause();
      ajusterVue(); notifier('importer'); majActions(); majBarre();
      if (opt.surSelection) opt.surSelection([]);
      if (P.musique && mus.pret !== sigMus(P.musique) && !P.musique.appareil) restaurerMusique();      // une musique fabriquée attend la lecture
      return P;
    }
    function nouveau(titre) { importer({ titre: titre || 'Nouveau programme', elements: [] }); }
    function telecharger(nom) {
      const j = JSON.stringify(exporter(), null, 1), b = new Blob([j], { type: 'application/json' }), u = URL.createObjectURL(b);
      const fichier = (nom || P.titre || 'programme').replace(/[^\p{L}\p{N} _-]+/gu, '').trim().replace(/\s+/g, '-') + '.json';
      if (window.SOCLE && window.SOCLE.exporter) { window.SOCLE.exporter(j, fichier, 'application/json'); URL.revokeObjectURL(u); }
      else { const a = document.createElement('a'); a.href = u; a.download = fichier; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); }
      return j.length;
    }
    function ouvrirFichier() {
      return new Promise((resolve) => {
        const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json,text/plain'; inp.style.display = 'none';
        inp.onchange = async () => {
          const f = inp.files && inp.files[0]; inp.remove(); if (!f) return resolve(false);
          try { importer(JSON.parse(await f.text())); resolve(true); } catch (e) { alerte('Fichier illisible : ' + (e && e.message)); resolve(false); }
        };
        document.body.appendChild(inp); inp.click();
      });
    }

    // ───── édition ─────
    function ajouter(l, o) {
      l = Array.isArray(l) ? l : [l]; if (!l.length) return [];
      if (!(o && o.sansMemo)) memoriser();
      const nv = l.map((e) => ({ id: idSuiv++, t: Math.max(0, +e.t || 0), piste: e.piste || opt.pistes[0].id, ancre: e.ancre === 'repere' ? 'repere' : 'debut', d: e.d == null ? {} : e.d }));
      for (const e of nv) if (e.ancre === 'repere' && e.t < rep(e)) e.t = rep(e);
      P.elements.push(...nv); file = null;
      if (!o || o.choisir !== false) selection(nv.map((e) => e.id));
      notifier('ajouter'); return nv;
    }
    function modifier(id, patch, o) {
      const ids = Array.isArray(id) ? id : [id]; if (!(o && o.sansMemo)) memoriser();
      for (const i of ids) { const e = parId(i); if (!e) continue; const pf = typeof patch === 'function' ? patch(e) : patch; if (pf) Object.assign(e, pf); if (e.ancre === 'repere' && e.t < rep(e)) e.t = rep(e); if (e.t < 0) e.t = 0; }
      file = null; notifier('modifier');
    }
    function supprimer(ids) {
      ids = new Set(ids || sel); if (!ids.size) return;
      memoriser(); P.elements = P.elements.filter((e) => !ids.has(e.id)); for (const i of ids) sel.delete(i);
      file = null; notifier('supprimer'); majActions(); if (opt.surSelection) opt.surSelection([...sel]);
    }
    function selection(ids) {
      if (ids) { sel.clear(); for (const i of ids) if (parId(i)) sel.add(i); sale = true; majActions(); planifierListe(); if (opt.surSelection) opt.surSelection([...sel]); }
      return [...sel];
    }
    const choisis = () => P.elements.filter((e) => sel.has(e.id));
    function copier() {
      const l = choisis(); if (!l.length) return 0;
      const t0 = Math.min(...l.map((e) => e.t));
      presse = l.map((e) => ({ dt: e.t - t0, piste: e.piste, ancre: e.ancre, d: JSON.parse(JSON.stringify(e.d)) }));
      majActions(); return presse.length;
    }
    function coller(t) {
      if (!presse.length) return [];
      const t0 = t != null ? t : aimanter(tete).t;
      return ajouter(presse.map((p) => ({ t: t0 + p.dt, piste: p.piste, ancre: p.ancre, d: JSON.parse(JSON.stringify(p.d)) })));
    }
    function dupliquer() {
      const l = choisis(); if (!l.length) return [];
      const a = Math.min(...l.map((e) => e.t)), b = Math.max(...l.map((e) => e.t));
      const g = pasGrille(), dt = Math.max(g.mineur, Math.ceil((b - a + g.mineur) / g.mineur) * g.mineur);
      return ajouter(l.map((e) => ({ t: e.t + dt, piste: e.piste, ancre: e.ancre, d: JSON.parse(JSON.stringify(e.d)) })));
    }
    function deplacer(ids, dt, o) {
      const l = (ids || [...sel]).map(parId).filter(Boolean); if (!l.length) return;
      if (!(o && o.sansMemo)) memoriser();
      let m = Infinity; for (const e of l) m = Math.min(m, debut(e)); if (m + dt < 0) dt = -m;
      for (const e of l) e.t += dt;
      file = null; notifier('deplacer');
    }
    // étirer un groupe dans le temps autour de son premier instant (k > 1 : plus lent)
    function etirer(ids, k, o) {
      const l = (ids || [...sel]).map(parId).filter(Boolean); if (l.length < 2) return;
      if (!(o && o.sansMemo)) memoriser();
      const t0 = o && o.pivot != null ? o.pivot : Math.min(...l.map((e) => e.t));
      for (const e of l) { const base = o && o.base ? o.base.get(e.id) : e.t; e.t = t0 + (base - t0) * k; if (e.ancre === 'repere' && e.t < rep(e)) e.t = rep(e); }
      file = null; notifier('etirer');
    }
    function ancre(ids, a) {
      memoriser();
      for (const e of (ids || [...sel]).map(parId).filter(Boolean)) {
        if (e.ancre === a) continue;
        const d0 = debut(e); e.ancre = a; e.t = a === 'repere' ? d0 + rep(e) : d0;
      }
      file = null; notifier('ancre'); majActions();
    }
    // motif répété : n tirs espacés de pas, disposés sur l'axe latéral (gd, dg, centre, bords, alea, place)
    function motif(id, p) {
      const e = parId(id); if (!e) return [];
      p = Object.assign({ n: 5, pas: 0.5, disposition: 'gd', etendue: 0.8 }, p || {});
      const n = clamp(Math.round(p.n), 1, 64), E = clamp(p.etendue, 0, 1), sp = opt.espace;
      const places = [], temps = [];
      const s0 = sp ? clamp(+sp.lire(e.d) || 0, -1, 1) : 0;
      for (let i = 0; i < n; i++) {
        const u = n > 1 ? i / (n - 1) : 0.5;
        if (p.disposition === 'gd') { places.push(-E + 2 * E * u); temps.push(i); }
        else if (p.disposition === 'dg') { places.push(E - 2 * E * u); temps.push(i); }
        else if (p.disposition === 'centre' || p.disposition === 'bords') {
          const paires = Math.ceil(n / 2), impair = n % 2;
          const k = impair ? (i === 0 ? 0 : Math.ceil(i / 2)) : Math.floor(i / 2), g = impair && i === 0 ? 0 : (impair ? (i % 2 ? -1 : 1) : (i % 2 ? 1 : -1));
          const r = impair ? (paires > 1 ? k / (paires - 1) : 0) : (paires > 1 ? (k + 0.5) / (paires - 0.5) : 1);
          const rr = p.disposition === 'centre' ? r : 1 - r + (impair ? 0 : 1 / (2 * paires - 1));
          places.push(g * E * clamp(rr, 0, 1)); temps.push(k);
        } else if (p.disposition === 'alea') { places.push((Math.random() * 2 - 1) * E); temps.push(i); }
        else { places.push(s0); temps.push(i); }
      }
      memoriser();
      const base = JSON.stringify(e.d), nv = [];
      for (let i = 0; i < n; i++) {
        let d = JSON.parse(base); if (sp && p.disposition !== 'place') d = sp.ecrire(d, clamp(places[i], -1, 1)) || d;
        nv.push({ t: e.t + temps[i] * p.pas, piste: e.piste, ancre: e.ancre, d });
      }
      P.elements = P.elements.filter((x) => x.id !== e.id);
      return ajouter(nv, { sansMemo: true });
    }
    function marqueur(t, nom) { memoriser(); const m = { id: 1 + P.marqueurs.reduce((a, x) => Math.max(a, x.id), 0), t, nom: nom || 'Temps fort' }; P.marqueurs.push(m); notifier('marqueur'); return m; }
    function section(a, b, nom, g) {
      memoriser(); const s = { id: 1 + P.sections.reduce((x, y) => Math.max(x, y.id), 0), debut: Math.min(a, b), fin: Math.max(a, b), nom: nom || genre(g).nom, genre: genre(g).id };
      P.sections.push(s); P.sections.sort((x, y) => x.debut - y.debut); notifier('section'); return s;
    }
    function tempo(p) { memoriser(); P.tempo = p ? { bpm: clamp(+p.bpm || 100, 20, 300), mesure: clamp(Math.round(+p.mesure || 4), 1, 12), decalage: +p.decalage || 0 } : null; recalerEtats(); notifier('tempo'); }

    // ───── lecture ─────
    let file = null, iFile = 0;
    function preparerFile(depuis) {
      file = P.elements.map((e) => ({ e, d: debut(e) })).sort((a, b) => a.d - b.d);
      iFile = 0; while (iFile < file.length && file[iFile].d < depuis - 1e-6) iFile++;
    }
    const actifsA = (t) => P.elements.filter((e) => debut(e) < t && fin(e) > t);
    function lire(depuis, o) {
      if (depuis != null) tete = Math.max(0, depuis);
      zoneLue = !!(o && o.zone);
      if (zoneLue && zone) tete = zone.a;
      lecture = true; preparerFile(tete);
      opt.aller(tete, actifsA(tete));
      if (P.musique && mus.pret !== sigMus(P.musique)) restaurerMusique();     // elle partira dès qu'elle est prête
      musiqueJouer(tete);
      majBarre(); if (opt.surLecture) opt.surLecture('lecture'); sale = true;
    }
    function pause() { if (!lecture) return; lecture = false; musiqueStop(); majBarre(); if (opt.surLecture) opt.surLecture('pause'); sale = true; }
    function arreter() { pause(); tete = zone && boucleOn ? zone.a : 0; opt.aller(tete, []); suivreTete(true); sale = true; majBarre(); if (opt.surLecture) opt.surLecture('arret'); }
    function aller(t) {
      tete = Math.max(0, t); if (lecture) { preparerFile(tete); musiqueJouer(tete); }
      opt.aller(tete, actifsA(tete)); sale = true; majTemps(); if (opt.surTemps) opt.surTemps(tete);
    }
    function tirerJusque(t0, t1) {
      if (!file) preparerFile(t0);
      while (iFile < file.length && file[iFile].d < t1) {
        const f = file[iFile++];
        if (f.d >= t0 - 1e-6) { try { opt.jouer(f.e, { retard: Math.max(0, f.d - t0) }); } catch (err) { console.warn('compositeur : jouer', err && err.message); } }
      }
    }
    function maj(dt) {
      if (!actif || !lecture || !(dt > 0)) return;
      let t0 = tete, t1 = t0 + dt;
      // la musique mène : sur un appareil lent la frise la rattrape en douceur, sans jamais relancer le son (à-coups)
      if (mus.srcs.length && ac && ac.state === 'running') {
        const h = mus.m0 + (ac.currentTime - mus.c0) - decalMusique();
        if (h > 0 && Math.abs(h - t1) < 2) t1 = Math.max(t0, h);
      }
      if (metro.on && P.tempo) clicsEntre(t0, t1);
      const finZ = zone && (boucleOn || zoneLue) ? zone.b : Infinity;
      if (t1 >= finZ) {
        tirerJusque(t0, finZ);
        if (boucleOn && zone) { tete = zone.a; preparerFile(tete); opt.aller(tete, actifsA(tete)); musiqueJouer(tete); sale = true; return; }
        tete = finZ; pause(); if (opt.surLecture) opt.surLecture('fin'); return;
      }
      tirerJusque(t0, t1);
      tete = t1;
      if (!zoneLue && !boucleOn && tete > dureeTotale() + 2) { pause(); if (opt.surLecture) opt.surLecture('fin'); return; }
      // écart de plus de 2 s (page mise en sommeil) : là seulement, on relance la musique à l'heure de la frise
      if (mus.srcs.length && ac && Math.abs(mus.m0 + (ac.currentTime - mus.c0) - (tete + decalMusique())) > 2 && tete + decalMusique() > 0) musiqueJouer(tete);
      suivreTete(false); sale = true;
      if (opt.surTemps) opt.surTemps(tete);
    }
    function suivreTete(force) {        // la frise suit la tête pendant la lecture
      const w = largeurUtile();
      const x = (tete - V.t0) * V.pps;
      if (force || (lecture && !doigts.size && (x > w * 0.82 || x < 0))) { V.t0 = Math.max(-1, tete - (w * 0.2) / V.pps); }
    }

    // ───── musique : un fichier de l'appareil (copie gardée en IndexedDB, aucun réseau) ou une musique fabriquée
    //       sur place (son/musiques.js) ; analyse (son/analyse-son.js) : tempo, vrais temps, sections ; métronome ─────
    let ac = null, sortieAudio = null;
    // morceaux : [{ a (s, temps de la musique), buf }] — un seul pour un fichier, plusieurs pour une musique fabriquée
    const mus = { buffer: null, morceaux: [], duree: 0, pics: null, brut: null, rate: 40, srcs: [], gain: null, vol: 0.8, sig: null, pret: null, nom: null, octets: null, type: '', pochette: null, image: null, analyse: null, enAnalyse: null, progres: null, prepa: null };
    function oublierSon() { musiqueStop(); mus.buffer = null; mus.morceaux = []; mus.duree = 0; mus.pics = null; mus.brut = null; mus.nom = null; mus.sig = null; mus.pret = null; mus.analyse = null; poserPochette(null); }
    const metro = { on: false };
    const sigMus = (m) => (m ? m.cle || (m.appareil ? 'appareil:' + JSON.stringify(m.appareil) : '') || 'nom:' + m.nom : null);
    // pas de son avant le premier geste (le navigateur le refuse) : la musique partira au premier toucher
    const gesteFait = () => !navigator.userActivation || navigator.userActivation.hasBeenActive;
    let attenteGeste = false;
    function attendreGeste() {
      if (attenteGeste) return; attenteGeste = true;
      const f = () => { if (!gesteFait()) return; attenteGeste = false; for (const t of ['pointerup', 'keydown', 'click']) document.removeEventListener(t, f, true); if (lecture) musiqueJouer(tete); };
      for (const t of ['pointerup', 'keydown', 'click']) document.addEventListener(t, f, true);
    }
    let suitMoteur = false;
    function audio() {
      if (!ac && !gesteFait()) { attendreGeste(); return null; }
      if (ac && ac.state === 'closed') ac = sortieAudio = null;
      if (!ac) {
        let h = null; try { h = opt.audio ? opt.audio() : null; } catch (e) { h = null; }
        if (h && h.contexte) {
          ac = h.contexte; sortieAudio = h.destination || null;
          if (h.moteur && !suitMoteur) { suitMoteur = true; h.moteur.surContexte((c2, d2) => { ac = c2; sortieAudio = d2; if (lecture) musiqueJouer(tete); }); }      // le moteur du son a recréé son contexte
        }
        else { const A = window.AudioContext || window.webkitAudioContext; if (A) ac = new A({ latencyHint: 0.12 }); }
      }
      if (ac && ac.state === 'suspended' && gesteFait()) ac.resume().catch(() => {});
      return ac;
    }
    const versSortie = () => sortieAudio || ac.destination;
    async function decoder(ab) {
      const O = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const c = ac || (O ? new O(2, 1, 44100) : audio());
      return c.decodeAudioData(ab.slice(0));
    }
    function poserPochette(blob) {
      if (mus.image && mus.image.src) { try { URL.revokeObjectURL(mus.image.src); } catch (e) { /* rien */ } }
      mus.pochette = blob || null; mus.image = null;
      if (blob) { const im = new Image(); im.onload = () => { sale = true; planifierListe(); }; im.src = URL.createObjectURL(blob); mus.image = im; }
    }
    // la forme d'onde d'un tampon posé à l'instant a de la musique (efficace par 1/40 s)
    function enveloppe(buf, a) {
      const ch = []; for (let c = 0; c < Math.min(2, buf.numberOfChannels); c++) ch.push(buf.getChannelData(c));
      const pas = Math.max(1, Math.floor(buf.sampleRate / mus.rate)), i0 = Math.round(a * mus.rate), n = Math.ceil(buf.duration * mus.rate);
      for (let i = 0; i < n && i0 + i < mus.brut.length; i++) { let s = 0; const a0 = i * pas, a1 = Math.min(ch[0].length, a0 + pas); for (let k = a0; k < a1; k += 4) { let v = 0; for (const c of ch) v += c[k]; s += v * v; } const r = Math.sqrt(s / Math.max(1, (a1 - a0) / 4)); if (i0 + i >= 0) mus.brut[i0 + i] = Math.max(mus.brut[i0 + i], r); }
      let mx = 1e-6; for (const v of mus.brut) mx = Math.max(mx, v);
      const p = mus.pics && mus.pics.length === mus.brut.length ? mus.pics : new Float32Array(mus.brut.length);
      for (let i = 0; i < p.length; i++) p[i] = mus.brut[i] / mx;
      mus.pics = p;
    }
    function poserBuffer(buf, nom, sig) {
      musiqueStop();
      mus.buffer = buf; mus.morceaux = [{ a: 0, buf }]; mus.duree = buf.duration; mus.nom = nom; mus.sig = sig; mus.pret = sig; mus.analyse = null;
      mus.brut = new Float32Array(Math.ceil(buf.duration * mus.rate)); mus.pics = null; enveloppe(buf, 0);
      dispo(); sale = true;
      if (lecture) musiqueJouer(tete);
    }
    // une musique fabriquée arrive par morceaux : chacun s'ajoute (et se joue tout de suite si la lecture est en cours)
    function poserMorceau(a, buf, total, sig, nom) {
      if (mus.sig !== sig) { musiqueStop(); mus.buffer = null; mus.morceaux = []; mus.duree = total; mus.nom = nom; mus.sig = sig; mus.pret = null; mus.analyse = null; mus.brut = new Float32Array(Math.ceil((total + 1.5) * mus.rate)); mus.pics = null; }
      const m = { a, buf }; mus.morceaux.push(m); mus.morceaux.sort((x, y) => x.a - y.a);
      enveloppe(buf, a); dispo(); sale = true;
      if (lecture && ac && mus.srcs.length) { const mNow = mus.m0 + (ac.currentTime - mus.c0); planifierMorceau(m, mNow); }
      else if (lecture) musiqueJouer(tete);
    }
    async function chargerMusique(fichier, o) {
      o = o || {};
      const ab = await fichier.arrayBuffer();
      const buf = await decoder(ab);
      const tags = lireID3(ab) || {}, nom = fichier.name || 'musique';
      const cle = 'f:' + nom + '|' + ab.byteLength + '|' + (fichier.lastModified || 0);
      if (!o.sansMemo) memoriser();
      P.musique = Object.assign({ calage: 'image', decalage: 0 }, P.musique && !P.musique.appareil ? { calage: P.musique.calage, decalage: P.musique.decalage } : {}, { nom, cle });
      if (tags.titre) P.musique.titre = tags.titre;
      if (tags.artiste) P.musique.artiste = tags.artiste;
      mus.octets = ab; mus.type = fichier.type || ''; poserPochette(tags.pochette || null);
      poserBuffer(buf, nom, sigMus(P.musique));
      // la copie locale : la musique sera là à la prochaine visite (et son analyse, si elle a déjà été faite)
      const garde = await baseLire(cle);
      if (garde && garde.analyse) mus.analyse = garde.analyse;
      baseEcrire(Object.assign(garde || {}, { cle, nom, type: mus.type, octets: ab, titre: tags.titre || '', artiste: tags.artiste || '', pochette: tags.pochette || null, quand: Date.now() }));
      if (!P.duree || P.duree < buf.duration) P.duree = +buf.duration.toFixed(2);
      notifier('musique');
      if (!o.sansAnalyse) { const q = Object.assign({}, o, { appliquer: o.appliquer !== false }); if (mus.analyse) appliquerAnalyse(q); else analyserMusique(q); }
      return buf.duration;
    }
    // une musique fabriquée par l'appareil : { style, bpm, duree } (son/musiques.js), calée sur les mesures du tempo
    function musiqueAppareil(a, nom, o) {
      if (!(o && o.sansMemo)) memoriser();
      a = Object.assign({}, a);
      let dec = 0;
      if (P.tempo && a.bpm && Math.abs(a.bpm - P.tempo.bpm) < 0.01) { const m = 60 / a.bpm * P.tempo.mesure; dec = 0.02 - (((P.tempo.decalage % m) + m) % m); }
      P.musique = { nom: nom || 'Musique de l’appareil', calage: 'image', decalage: +dec.toFixed(3), appareil: a };
      notifier('musique');
      return o && o.attendre ? Promise.resolve(false) : restaurerMusique();
    }
    // les couches de la musique fabriquée suivent les sections du programme (ouverture douce, final plein)
    function couchesDesSections() {
      const S = P.sections.map((s) => ({ a: s.debut + decalVisuel(), b: s.fin + decalVisuel(), g: s.genre }));
      const C = {
        ouverture: { pad: true, arp: true, kick: false, snare: false, hat: false, bass: false, stab: false, energy: 0.35 },
        tableau: { pad: true, kick: true, snare: true, hat: true, bass: true, arp: false, stab: false, energy: 0.65 },
        respiration: { pad: true, arp: true, kick: false, snare: false, hat: false, bass: false, stab: false, energy: 0.3 },
        final: { pad: true, kick: true, snare: true, hat: true, bass: true, arp: true, stab: true, energy: 1 },
        autre: { pad: true, kick: false, snare: false, hat: true, bass: true, arp: true, stab: false, energy: 0.5 },
      };
      return (s) => { const x = S.find((q) => s >= q.a && s < q.b); return x ? C[x.g] || C.autre : (S.length && s >= S[S.length - 1].b ? { pad: true, kick: false, snare: false, hat: false, bass: false, arp: false, stab: false, energy: 0.2 } : C.autre); };
    }
    const fabriques = new Map();
    async function fabriquer(a, sig) {
      if (!window.MUSIQUES) return false;
      const cleCache = sig + '|' + JSON.stringify(P.sections.map((x) => [x.debut, x.fin, x.genre])), nom = P.musique.nom;
      const st = window.MUSIQUES.STYLES.find((x) => x.id === a.style) || {}, bpm = a.bpm || st.bpm || 100;
      const exacte = () => { if (a.demo || a.spectacle) return; const b = 60 / bpm, temps = []; for (let t = 0.02; t < mus.duree; t += b) temps.push(+t.toFixed(4)); mus.analyse = { duree: mus.duree, bpm, confiance: 1, temps, sections: [], forts: [], enveloppe: [], exacte: true }; };
      if (a.demo || a.spectacle) {
        let buf = fabriques.get(cleCache);
        if (!buf) { buf = a.demo ? await window.MUSIQUES.demo(a.demo) : await window.MUSIQUES.rendre(Object.assign({ frequence: 32000 }, a)); fabriques.set(cleCache, buf); }
        if (sigMus(P.musique) !== sig) return false;
        mus.octets = null; mus.type = ''; poserPochette(null); poserBuffer(buf, nom, sig); analyserMusique({});
        return true;
      }
      // par morceaux de ≈ 16 s (des mesures entières), en commençant là où est la tête : la musique part vite
      const total = Math.max(4, a.duree || 60), mesure = 60 / bpm * 4, L = mesure * Math.max(1, Math.round(16 / mesure)), n = Math.ceil(total / L);
      const cfg = Object.assign({ frequence: 32000 }, a); delete cfg.duree;
      if (P.sections.length) { cfg.couches = couchesDesSections(); cfg.boucle = total + 60; }
      const deja = fabriques.get(cleCache);
      mus.octets = null; mus.type = ''; poserPochette(null);
      if (deja) { for (const m of deja) poserMorceau(m.a, m.buf, total, sig, nom); exacte(); mus.pret = sig; return true; }
      const i0 = clamp(Math.floor(Math.max(0, tete + decalMusique()) / L), 0, n - 1), ordre = [];
      for (let i = i0; i < n; i++) ordre.push(i); for (let i = 0; i < i0; i++) ordre.push(i);
      const faits = [];
      for (const i of ordre) {
        // pendant la lecture, on ne fabrique que ce qui sera entendu dans les 40 s : le calcul ne gêne pas l'image
        while (lecture && sigMus(P.musique) === sig && (i * L > tete + decalMusique() + 40 || i * L + L < tete + decalMusique() - 2)) await new Promise((r) => setTimeout(r, 400));
        if (sigMus(P.musique) !== sig) return false;
        const buf = await window.MUSIQUES.rendre(Object.assign({}, cfg, { depart: i * L, duree: Math.min(L, total - i * L) }));
        if (sigMus(P.musique) !== sig) return false;
        faits.push({ a: i * L, buf }); poserMorceau(i * L, buf, total, sig, nom);
        if (faits.length === 1) exacte();
      }
      fabriques.set(cleCache, faits); mus.pret = sig;
      return true;
    }
    function base64VersOctets(b64) { const s = atob(b64), o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); return o.buffer; }
    // retrouver la musique du programme : copie embarquée dans le fichier, copie locale, ou fabrication
    function restaurerMusique() {
      const m = P.musique; if (!m) return Promise.resolve(false);
      const sig = sigMus(m); if (mus.pret === sig) return Promise.resolve(true);
      if (mus.prepa && mus.prepa.sig === sig) return mus.prepa.p;
      const p = (async () => {
        if (m.appareil) return fabriquer(m.appareil, sig);
        if (!m.cle) return false;
        let o = await baseLire(m.cle);
        if (!o || !o.octets) {
          const emb = document.getElementById('cp-musique');
          if (emb && emb.getAttribute('data-cle') === m.cle) {
            o = { cle: m.cle, nom: emb.getAttribute('data-nom') || m.nom, type: emb.getAttribute('data-type') || '', octets: base64VersOctets(emb.textContent.trim()), titre: m.titre || '', artiste: m.artiste || '', quand: Date.now() };
            o.pochette = (lireID3(o.octets) || {}).pochette || null;
            baseEcrire(o);
          }
        }
        if (!o || !o.octets) return false;
        const buf = await decoder(o.octets);
        if (sigMus(P.musique) !== sig) return false;
        mus.octets = o.octets; mus.type = o.type || ''; poserPochette(o.pochette || null);
        poserBuffer(buf, o.nom || m.nom, sig);
        if (o.analyse) mus.analyse = o.analyse; else analyserMusique({});
        return true;
      })().catch((e) => { console.warn('compositeur : musique', e && e.message); return false; })
        .then((r) => { if (mus.prepa && mus.prepa.sig === sig) mus.prepa = null; sale = true; planifierListe(); return r; });
      mus.prepa = { sig, p }; sale = true;
      return p;
    }
    // l'analyse musicale (une fois par musique, gardée avec elle) ; o.appliquer : tempo et sections dans le programme
    function analyserMusique(o) {
      if (!mus.buffer || !window.ANALYSE_SON) return Promise.resolve(null);
      if (mus.analyse) { if (o && o.appliquer) appliquerAnalyse(o); return Promise.resolve(mus.analyse); }
      if (mus.enAnalyse) return mus.enAnalyse.then((a) => { if (a && o && o.appliquer) appliquerAnalyse(o); return a; });
      const sig = mus.sig; mus.progres = 0; sale = true;
      mus.enAnalyse = window.ANALYSE_SON.analyser(mus.buffer, { progression: (p) => { mus.progres = p; sale = true; } })
        .then((a) => {
          const c = compacter(a);
          if (mus.sig === sig) { mus.analyse = c; if (P.musique && P.musique.cle) baseCompleter(P.musique.cle, { analyse: c }); if (o && o.appliquer) appliquerAnalyse(o); }
          return c;
        })
        .catch((e) => { console.warn('compositeur : analyse', e && e.message); return null; })
        .then((c) => { mus.enAnalyse = null; mus.progres = null; sale = true; return c; });
      return mus.enAnalyse;
    }
    const GENRE_ANALYSE = (s, i, l) => {
      const fort = l.slice(Math.floor(l.length * 0.55)).reduce((a, x) => (x.energie > (a ? a.energie : -1) ? x : a), null);
      if (s === fort && s.energie > 0.5) return 'final';
      if (i === 0) return 'ouverture';
      if (s.energie < 0.3 || s.caractere === 'calme' || s.caractere === 'silence') return 'respiration';
      return 'tableau';
    };
    function sectionsAnalyse() {
      const a = mus.analyse; if (!a || !a.sections) return [];
      const l = a.sections.filter((s) => s.fin - s.debut > 1.5), dv = decalVisuel();
      let n = 0;
      return l.map((s, i) => { const g = GENRE_ANALYSE(s, i, l); return { debut: Math.max(0, +(s.debut - dv).toFixed(2)), fin: +(s.fin - dv).toFixed(2), genre: g, nom: g === 'tableau' ? 'Tableau ' + (++n) : genre(g).nom, energie: s.energie, caractere: s.caractere }; }).filter((s) => s.fin > 0);
    }
    function appliquerAnalyse(o) {
      const a = mus.analyse; if (!a || !(o && o.appliquer)) return;
      let fait = [];
      const tempoOk = a.bpm && (a.confiance > 0.15 || a.exacte);
      if ((tempoOk && (!P.tempo || o.forcer)) || (!P.sections.length && a.sections.length > 1)) memoriser();
      if (tempoOk && (!P.tempo || o.forcer)) {
        const b = 60 / a.bpm, m = b * 4, t0 = (a.temps.length ? a.temps[0] : 0) - decalVisuel();
        P.tempo = { bpm: Math.round(a.bpm * 10) / 10, mesure: 4, decalage: +(((t0 % m) + m) % m).toFixed(3) };
        fait.push('tempo ' + virg(Math.round(a.bpm)) + ' bpm');
      }
      if (!P.sections.length && a.sections.length > 1) {
        P.sections = sectionsAnalyse().map((s, i) => ({ id: i + 1, debut: s.debut, fin: s.fin, nom: s.nom, genre: s.genre }));
        fait.push(P.sections.length + ' sections');
      }
      if (fait.length) { notifier('analyse'); if (opt.bulle && !o.silence) opt.bulle('Trouvé dans la musique : ' + fait.join(', ')); }
    }
    // les vrais temps de la musique, à l'heure de la frise (là où on les voit sur la forme d'onde)
    const decalVisuel = () => (P.musique ? P.musique.decalage || 0 : 0);
    function tempsVrais() { return mus.analyse && P.musique && mus.sig === sigMus(P.musique) && mus.analyse.temps && mus.analyse.temps.length > 3 ? mus.analyse.temps : null; }
    function indiceTemps(T, m) { let a = 0, b = T.length - 1; if (m < T[0]) return -1; if (m >= T[b]) return b; while (b - a > 1) { const c = (a + b) >> 1; if (T[c] <= m) a = c; else b = c; } return a; }
    function aimanterTempsVrais(t) {
      const T = tempsVrais(); if (!T) return null;
      const dv = decalVisuel(), m = t + dv, i = indiceTemps(T, m);
      if (i < 0 || i >= T.length - 1) return null;
      const bLoc = T[i + 1] - T[i], g = pasGrille(), bNom = P.tempo ? 60 / P.tempo.bpm : bLoc, f = g.mineur / bNom;
      if (f < 0.99) { const n = Math.max(1, Math.round(1 / f)), k = Math.round((m - T[i]) / (bLoc / n)); return T[i] + k * (bLoc / n) - dv; }
      const pas = Math.max(1, Math.round(f)), j0 = indiceTemps(T, (P.tempo ? P.tempo.decalage : 0) + dv), base = Math.max(0, j0);
      let best = null, bd = Infinity;
      for (let j = Math.max(0, i - pas); j <= Math.min(T.length - 1, i + pas + 1); j++) { if (((j - base) % pas + pas) % pas) continue; const d = Math.abs(T[j] - m); if (d < bd) { bd = d; best = T[j]; } }
      return best == null ? null : best - dv;
    }
    // l'instant de la musique entendu à l'instant t de la frise : calée sur l'image (les éclats sur le temps)
    // ou sur le bruit (la musique retardée du trajet du son : les détonations tombent sur le temps)
    const decalMusique = () => (P.musique ? (P.musique.decalage || 0) + (P.musique.calage === 'bruit' ? -(+opt.retardSon() || 0) : 0) : 0);
    function musiqueJouer(t) {
      musiqueStop(); if (!mus.morceaux.length || !P.musique || mus.sig !== sigMus(P.musique)) return; const a = audio(); if (!a) return;
      const m = t + decalMusique();
      mus.gain = a.createGain(); mus.gain.gain.value = mus.vol; mus.gain.connect(versSortie());
      mus.m0 = m; mus.c0 = a.currentTime;
      for (const q of mus.morceaux) planifierMorceau(q, m);
      if (!mus.srcs.length) mus.srcs.push({ stop() {}, disconnect() {} });       // rien à jouer d'ici : on garde la place (recalage)
    }
    // un morceau, à l'heure : mNow est le temps de la musique entendu en ce moment
    function planifierMorceau(q, mNow) {
      const a = ac; if (!a || !mus.gain) return;
      const fin = q.a + q.buf.duration; if (mNow >= fin) return;
      const src = a.createBufferSource(); src.buffer = q.buf; src.connect(mus.gain);
      if (mNow >= q.a) src.start(0, mNow - q.a); else src.start(a.currentTime + (q.a - mNow), 0);
      mus.srcs.push(src);
    }
    function musiqueStop() { for (const s of mus.srcs) { try { s.stop(); } catch (e) { /* déjà fini */ } try { s.disconnect(); } catch (e) { /* rien */ } } mus.srcs = []; if (mus.gain) { try { mus.gain.disconnect(); } catch (e) { /* rien */ } mus.gain = null; } }
    function clicsEntre(t0, t1) {
      const a = audio(); if (!a) return;
      const b = 60 / P.tempo.bpm, k0 = Math.ceil((t0 - P.tempo.decalage) / b - 1e-9), k1 = Math.floor((t1 - P.tempo.decalage) / b - 1e-9);
      for (let k = k0; k <= k1; k++) {
        const tb = P.tempo.decalage + k * b, quand = a.currentTime + Math.max(0, tb - t0);
        const o = a.createOscillator(), g = a.createGain(); o.frequency.value = k % P.tempo.mesure === 0 ? 1320 : 880;
        g.gain.setValueAtTime(0.0001, quand); g.gain.exponentialRampToValueAtTime(0.25, quand + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, quand + 0.06);
        o.connect(g); g.connect(versSortie()); o.start(quand); o.stop(quand + 0.08);
      }
    }

    // ───── la vue de la frise ─────
    let W = 1, H = 1, dpr = 1;
    const L = { tete: 76, regle: 26, bande: 22, musique: 0, piste: 74, clip: 28, pad: 4 };
    function dispo() {
      etroit = racine.clientWidth < 720;
      racine.classList.toggle('cp-etroit', etroit);
      L.tete = etroit ? 44 : 78; L.regle = 26; L.bande = 22; L.musique = mus.pics || P.musique ? 24 : 0;
      const n = pistesV().length, dispoH = Math.max(40, H - L.regle - L.bande - L.musique);
      const ideal = grand ? (etroit ? 84 : 96) : (etroit ? 62 : 66);
      L.piste = Math.max(46, Math.min(ideal * 1.6, grand ? Math.max(ideal, dispoH / n) : dispoH / n));
      if (opt.disposition !== 'espace') L.piste = grand ? 92 : 70;
      L.clip = clamp(Math.round(L.piste * 0.38), 22, 32);
    }
    const largeurUtile = () => Math.max(40, W - L.tete);
    const haut = () => L.regle + L.bande + L.musique;
    const xDe = (t) => L.tete + (t - V.t0) * V.pps;
    const tDe = (x) => V.t0 + (x - L.tete) / V.pps;
    function redim() {
      const r = frise.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = Math.max(1, r.width); H = Math.max(1, r.height);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      placerActions(); dispo(); limiterVue(); sale = true;
      if (mode !== 'frise') { const avant = racine.classList.contains('cp-mode-double'); appliquerMode(); if (avant !== racine.classList.contains('cp-mode-double')) requestAnimationFrame(redim); }
    }
    const ro = window.ResizeObserver ? new ResizeObserver(() => redim()) : null;
    if (ro) { ro.observe(frise); ro.observe(racine); } else window.addEventListener('resize', redim);
    function zoomer(k, xc) {
      const tc = tDe(xc != null ? xc : L.tete + largeurUtile() / 2);
      V.pps = clamp(V.pps * k, 0.6, 400); V.t0 = tc - ((xc != null ? xc : L.tete + largeurUtile() / 2) - L.tete) / V.pps; limiterVue(); sale = true;
    }
    function ajusterVue() {
      const d = Math.max(20, dureeTotale() + 4);
      V.pps = clamp(largeurUtile() / d, 0.6, 400); V.t0 = -1.5 / V.pps * 6; V.y = 0; limiterVue(); sale = true;
    }
    function voirDuree(d, t0) { V.pps = clamp(largeurUtile() / d, 0.6, 400); V.t0 = t0 != null ? t0 : Math.max(-1, tete - d * 0.15); limiterVue(); sale = true; }
    function limiterVue() {
      const d = dureeTotale() + 30;
      V.t0 = clamp(V.t0, -40 / V.pps, Math.max(0, d - largeurUtile() / V.pps * 0.5));
      const hp = pistesV().length * L.piste, dispoH = H - haut();
      V.y = clamp(V.y, 0, Math.max(0, hp - dispoH));
    }
    // la grille : pas mineur et majeur selon le zoom ; en temps musicaux si un tempo est défini
    function pasGrille() {
      if (P.tempo) {
        const b = 60 / P.tempo.bpm, m = b * P.tempo.mesure;
        let mineur = b; for (const f of [1 / 4, 1 / 2, 1]) { if (b * f * V.pps >= 11) { mineur = b * f; break; } mineur = b; }
        let majeur = m; for (const k of [1, 2, 4, 8, 16, 32]) { majeur = m * k; if (majeur * V.pps >= 70) break; }
        if (b * V.pps < 6) mineur = m;
        return { mineur, majeur, origine: P.tempo.decalage, b, m, musical: true };
      }
      const PAS = [0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120];
      const mineur = PAS.find((p) => p * V.pps >= 11) || 120, majeur = PAS.find((p) => p * V.pps >= 70 && p >= mineur * 2) || 240;
      return { mineur, majeur, origine: 0, musical: false };
    }
    // le magnétisme : grille, tête de lecture, marqueurs, bords de sections et de zone, autres repères
    function aimanter(t, exclure, sansGrille) {
      if (!aimant) return { t, guide: null };
      const seuil = 9 / V.pps;
      let best = null, bd = seuil;
      const essai = (c, prio) => { const d = Math.abs(c - t) - prio * 1e-6; if (d < bd) { bd = d; best = c; } };
      essai(tete, 3);
      for (const m of P.marqueurs) essai(m.t, 3);
      for (const s of P.sections) { essai(s.debut, 2); essai(s.fin, 2); }
      if (zone) { essai(zone.a, 2); essai(zone.b, 2); }
      if (P.elements.length < 900) for (const e of P.elements) if (!exclure || !exclure.has(e.id)) essai(e.t, 1);
      if (mus.analyse && !P.sections.length && tempsVrais()) for (const s of sectionsAnalyse()) essai(s.debut, 2);     // sections détectées
      if (best != null) return { t: best, guide: best };
      if (sansGrille) return { t, guide: null };
      const v = aimanterTempsVrais(t); if (v != null) return { t: v, guide: null };      // les vrais temps de la musique
      const g = pasGrille(), q = g.origine + Math.round((t - g.origine) / g.mineur) * g.mineur;
      return { t: q, guide: null };
    }

    // ───── le dessin ─────
    let boites = [], guide = null, lasso = null, poigneeEtirer = null, dernierDessin = 0;
    const lanesCache = { sig: '', map: new Map(), n: {} };
    function lanes() {        // disposition 'empiler' : rangées gloutonnes par piste
      const sig = P.elements.length + ':' + V.pps.toFixed(2) + ':' + (file ? 1 : 0) + ':' + sale;
      void sig;
      const map = new Map(), nb = {};
      for (const p of pistesV()) {
        const l = P.elements.filter((e) => e.piste === p.id).map((e) => ({ e, a: debut(e), b: Math.max(fin(e), debut(e) + 70 / V.pps) })).sort((x, y) => x.a - y.a);
        const fins = [];
        for (const it of l) { let k = fins.findIndex((f) => f <= it.a); if (k < 0) { k = fins.length; fins.push(0); } fins[k] = it.b; map.set(it.e.id, k); }
        nb[p.id] = Math.max(1, fins.length);
      }
      lanesCache.map = map; lanesCache.n = nb;
    }
    function yClip(e, iPiste) {
      const y0 = haut() + iPiste * L.piste - V.y, ch = L.clip;
      if (opt.disposition === 'espace' && opt.espace) {
        const s = clamp(+opt.espace.lire(e.d) || 0, -1, 1), m = ch / 2 + L.pad;
        return y0 + m + (s + 1) / 2 * (L.piste - 2 * m);
      }
      const n = lanesCache.n[e.piste] || 1, k = lanesCache.map.get(e.id) || 0, h = Math.min(ch + 4, (L.piste - 6) / n);
      return y0 + 3 + h * (k + 0.5);
    }
    function rr(x, y, w, h, r) { cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r); cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath(); }
    function dessiner() {
      sale = false; dernierDessin = performance.now();
      cx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cx.clearRect(0, 0, W, H);
      cx.fillStyle = 'rgba(4,6,12,.55)'; cx.fillRect(0, 0, W, H);
      if (opt.disposition !== 'espace') lanes();
      const g = pasGrille(), yT = haut(), xg = L.tete, xd = W;
      const tg = tDe(xg), td = tDe(xd);
      // pistes : fonds alternés
      const PV = pistesV(); if (PV.length !== dispo.n || (mus.pics || P.musique ? 24 : 0) !== L.musique) { dispo.n = PV.length; dispo(); }
      PV.forEach((p, i) => { const y = yT + i * L.piste - V.y; cx.fillStyle = i % 2 ? 'rgba(255,255,255,.028)' : 'rgba(255,255,255,.012)'; cx.fillRect(xg, y, xd - xg, L.piste); cx.fillStyle = 'rgba(255,255,255,.07)'; cx.fillRect(xg, y + L.piste - 1, xd - xg, 1); });
      // sections (fond léger sur les pistes)
      for (const s of P.sections) { const a = xDe(s.debut), b = xDe(s.fin); if (b < xg || a > xd) continue; cx.fillStyle = genre(s.genre).c + '10'; cx.fillRect(Math.max(xg, a), yT, Math.min(xd, b) - Math.max(xg, a), H - yT); }
      // grille
      cx.save(); cx.beginPath(); cx.rect(xg, yT, xd - xg, H - yT); cx.clip();
      const k0 = Math.floor((tg - g.origine) / g.mineur), k1 = Math.ceil((td - g.origine) / g.mineur);
      for (let k = k0; k <= k1 && k - k0 < 2000; k++) {
        const t = g.origine + k * g.mineur, x = Math.round(xDe(t)) + 0.5;
        const maj = Math.abs(((t - g.origine) / g.majeur) - Math.round((t - g.origine) / g.majeur)) < 1e-6;
        const mes = g.musical && Math.abs(((t - g.origine) / g.m) - Math.round((t - g.origine) / g.m)) < 1e-6;
        cx.fillStyle = maj ? 'rgba(255,255,255,.13)' : mes ? 'rgba(255,255,255,.085)' : 'rgba(255,255,255,.04)';
        cx.fillRect(x - 0.5, yT, 1, H - yT);
      }
      // zone
      if (zone) { const a = xDe(zone.a), b = xDe(zone.b); cx.fillStyle = boucleOn ? 'rgba(255,196,107,.09)' : 'rgba(255,255,255,.05)'; cx.fillRect(a, yT, b - a, H - yT); }
      // marqueurs
      cx.setLineDash([3, 4]); cx.strokeStyle = 'rgba(255,214,150,.45)';
      for (const m of P.marqueurs) { const x = Math.round(xDe(m.t)) + 0.5; if (x < xg || x > xd) continue; cx.beginPath(); cx.moveTo(x, yT); cx.lineTo(x, H); cx.stroke(); }
      cx.setLineDash([]);
      // éléments
      boites = [];
      const noms = [];
      const ordre = P.elements.slice().sort((a, b) => (sel.has(a.id) - sel.has(b.id)) || debut(a) - debut(b));
      const iP = {}; PV.forEach((p, i) => { iP[p.id] = i; });
      cx.font = '500 11px ' + (getComputedStyle(racine).getPropertyValue('--sans') || 'system-ui, sans-serif');
      for (const e of ordre) {
        const a = debut(e), r = rep(e), b = fin(e);
        if (b < tg - 1 || a > td + 1) continue;
        const ip = iP[e.piste]; if (ip == null) continue;
        const yc = yClip(e, ip), ch = L.clip;
        if (yc < yT - ch || yc > H + ch) continue;
        const xa = xDe(a), xr = xDe(a + r), xb = xDe(b), xAncre = xDe(e.t), choisi = sel.has(e.id);
        const coul = couleurEl(e);
        // un état : un trapèze (le fondu qui monte, puis le maintien) ; une courbe (prise d'une régie) : son tracé
        if (estEtat(e) || (e.d && e.d.type === 'courbe' && Array.isArray(e.d.points))) {
          const y0 = yc - ch * 0.5, y1 = yc + ch * 0.5, xf = Math.max(xb, xa + 6);
          cx.beginPath();
          if (estEtat(e)) { cx.moveTo(xa, y1); cx.lineTo(Math.max(xa + 1, xr), y0); cx.lineTo(xf, y0); cx.lineTo(xf, y1); cx.closePath(); }
          else {
            const pts = e.d.points; cx.moveTo(xa, y1);
            for (const [pt, pv] of pts) cx.lineTo(xDe(a + pt), y1 - clamp(+pv || 0, 0, 1) * (y1 - y0));
            if (pts.length) cx.lineTo(xDe(a + pts[pts.length - 1][0]), y1);
            cx.closePath();
          }
          cx.fillStyle = coul; cx.globalAlpha = choisi ? 0.5 : 0.3; cx.fill();
          cx.globalAlpha = choisi ? 1 : 0.8; cx.lineWidth = choisi ? 2 : 1.2; cx.strokeStyle = choisi ? '#ffc46b' : coul; cx.stroke(); cx.globalAlpha = 1;
          if (estEtat(e) && xr - xa > 3) { cx.setLineDash([2, 3]); cx.strokeStyle = 'rgba(255,255,255,.35)'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(xr, y0); cx.lineTo(xr, y1); cx.stroke(); cx.setLineDash([]); }
          cx.fillStyle = choisi ? '#ffc46b' : 'rgba(255,255,255,.75)';
          cx.beginPath(); cx.moveTo(xAncre - 4, y0 - 5); cx.lineTo(xAncre + 4, y0 - 5); cx.lineTo(xAncre, y0 - 0.5); cx.closePath(); cx.fill();
          const xn = Math.max(xa, xr) + 5, place = xf - xn - 4;
          if (place > 30 && V.pps > 2) noms.push({ e, x: xn, y: yc, place, choisi });
          boites.push({ e, x0: xa - 3, x1: xf + 2, y0: y0 - 6, y1: y1 + 2, vx0: xa, vx1: xf, xr: xa, yc });
          continue;
        }
        // la montée (du début au repère), en trait
        if (r > 0.02) { cx.strokeStyle = coul; cx.globalAlpha = choisi ? 0.9 : 0.55; cx.lineWidth = 1.5; cx.setLineDash([2, 3]); cx.beginPath(); cx.moveTo(xa, yc); cx.lineTo(xr, yc); cx.stroke(); cx.setLineDash([]); cx.beginPath(); cx.arc(xa, yc, 2.2, 0, TAU); cx.fillStyle = coul; cx.fill(); }
        // l'effet (du repère à la fin), une barre qui s'efface
        const hb = Math.max(6, ch * 0.42), gr = cx.createLinearGradient(xr, 0, Math.max(xr + 1, xb), 0);
        gr.addColorStop(0, coul); gr.addColorStop(1, 'rgba(0,0,0,0)');
        cx.globalAlpha = choisi ? 0.75 : 0.42; cx.fillStyle = gr; rr(xr, yc - hb / 2, Math.max(2, xb - xr), hb, hb / 2); cx.fill(); cx.globalAlpha = 1;
        // la vignette au repère
        const vs = Math.round(Math.max(12, Math.min(ch, ch * V.pps / 4))), vx = xr - vs / 2, vy = yc - vs / 2;     // de petites pastilles quand on voit tout le programme
        cx.fillStyle = '#05070d'; rr(vx, vy, vs, vs, 6); cx.fill();
        const img = opt.vignette ? opt.vignette(e) : null;
        if (img) { cx.save(); rr(vx, vy, vs, vs, 6); cx.clip(); try { cx.drawImage(img, vx, vy, vs, vs); } catch (err) { /* pas prête */ } cx.restore(); }
        else { cx.beginPath(); cx.arc(xr, yc, vs * 0.22, 0, TAU); cx.fillStyle = coul; cx.fill(); }
        cx.lineWidth = choisi ? 2 : 1; cx.strokeStyle = choisi ? '#ffc46b' : 'rgba(255,255,255,.28)'; rr(vx, vy, vs, vs, 6); cx.stroke();
        // l'ancre : un petit triangle au-dessus de l'instant qui est calé
        cx.fillStyle = choisi ? '#ffc46b' : 'rgba(255,255,255,.75)';
        cx.beginPath(); cx.moveTo(xAncre - 4, vy - 5); cx.lineTo(xAncre + 4, vy - 5); cx.lineTo(xAncre, vy - 0.5); cx.closePath(); cx.fill();
        const place = (xb - xr) - vs / 2 - 6;
        if (place > 34 && V.pps > 4) noms.push({ e, x: xr + vs / 2 + 4, y: yc, place, choisi });
        boites.push({ e, x0: Math.min(xa, vx) - 3, x1: Math.max(xb, vx + vs), y0: vy - 6, y1: vy + vs + 2, vx0: vx - 4, vx1: vx + vs + 4, xr, yc });
      }
      // les noms, s'ils ont la place : ni sur une vignette, ni sur un autre nom
      const pris = [];
      for (const n of noms) {
        const nom = nomEl(n.e); if (!nom) continue;
        let s = nom; const wmax = Math.min(n.place, 150);
        while (s.length > 3 && cx.measureText(s).width > wmax) s = s.slice(0, -2);
        if (s !== nom) s = s.slice(0, -1) + '…';
        const w = cx.measureText(s).width, r = { x0: n.x, x1: n.x + w, y0: n.y - 7, y1: n.y + 7 };
        if (w < 20) continue;
        const gene = (b) => !(b.x1 < r.x0 || b.x0 > r.x1 || b.y1 < r.y0 || b.y0 > r.y1);
        if (pris.some(gene) || boites.some((b) => b.e !== n.e && gene({ x0: b.vx0 + 4, x1: b.vx1 - 4, y0: b.y0 + 6, y1: b.y1 - 2 }))) continue;
        pris.push(r);
        cx.fillStyle = n.choisi ? '#fff' : 'rgba(243,238,230,.82)'; cx.fillText(s, n.x, n.y + 4);
      }
      // la sélection : son étendue et la poignée pour l'étirer
      poigneeEtirer = null;
      if (sel.size > 1) {
        const l = choisis(); let a = Infinity, b = -Infinity; for (const e of l) { a = Math.min(a, e.t); b = Math.max(b, e.t); }
        const xa = xDe(a), xb = xDe(b), y = yT + 3;
        cx.strokeStyle = 'rgba(255,196,107,.65)'; cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(xa, y + 6); cx.lineTo(xa, y); cx.lineTo(xb, y); cx.lineTo(xb, y + 6); cx.stroke();
        if (xb - xa > 8) { cx.fillStyle = '#ffc46b'; rr(xb - 2, y - 2, 16, 14, 5); cx.fill(); cx.strokeStyle = '#1a1208'; cx.lineWidth = 1.4; cx.beginPath(); cx.moveTo(xb + 3, y + 5); cx.lineTo(xb + 11, y + 5); cx.moveTo(xb + 8, y + 2); cx.lineTo(xb + 11, y + 5); cx.lineTo(xb + 8, y + 8); cx.stroke(); poigneeEtirer = { x: xb + 6, y: y + 5, a, b }; }
      }
      if (guide != null) { const x = Math.round(xDe(guide)) + 0.5; cx.strokeStyle = 'rgba(120,220,255,.9)'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(x, yT); cx.lineTo(x, H); cx.stroke(); }
      if (lasso) { cx.fillStyle = 'rgba(255,196,107,.1)'; cx.strokeStyle = 'rgba(255,196,107,.8)'; cx.lineWidth = 1; const x = Math.min(lasso.x0, lasso.x1), y = Math.min(lasso.y0, lasso.y1); cx.fillRect(x, y, Math.abs(lasso.x1 - lasso.x0), Math.abs(lasso.y1 - lasso.y0)); cx.strokeRect(x + 0.5, y + 0.5, Math.abs(lasso.x1 - lasso.x0), Math.abs(lasso.y1 - lasso.y0)); }
      cx.restore();
      // en-têtes des pistes
      cx.fillStyle = 'rgba(6,8,15,.94)'; cx.fillRect(0, yT, L.tete, H - yT);
      cx.fillStyle = 'rgba(255,255,255,.1)'; cx.fillRect(L.tete - 1, yT, 1, H - yT);
      PV.forEach((p, i) => {
        const y = yT + i * L.piste - V.y; if (y > H || y + L.piste < yT) return;
        cx.save(); cx.beginPath(); cx.rect(0, Math.max(y, yT), L.tete, L.piste); cx.clip();
        cx.fillStyle = 'rgba(243,238,230,.88)'; cx.font = (etroit ? '600 10px ' : '600 12px ') + 'system-ui, sans-serif';
        const nom = etroit ? (p.court || p.nom) : p.nom; cx.textAlign = etroit ? 'center' : 'left';
        cx.fillText(nom, etroit ? L.tete / 2 : 10, y + L.piste / 2 + 4);
        const n = P.elements.filter((e) => e.piste === p.id).length;
        cx.fillStyle = 'rgba(243,238,230,.45)'; cx.font = '10px system-ui, sans-serif'; cx.fillText(n ? String(n) : '', etroit ? L.tete / 2 : 10, y + L.piste / 2 + 17);
        if (opt.disposition === 'espace' && L.piste > 52) { cx.fillText(p.haut || 'G', etroit ? L.tete / 2 : L.tete - 12, y + 12); cx.fillText(p.bas || 'D', etroit ? L.tete / 2 : L.tete - 12, y + L.piste - 5); }
        cx.textAlign = 'left'; cx.restore();
      });
      // règle
      cx.fillStyle = 'rgba(6,8,15,.96)'; cx.fillRect(0, 0, W, yT);
      cx.fillStyle = 'rgba(255,255,255,.1)'; cx.fillRect(0, yT - 1, W, 1); cx.fillRect(0, L.regle, W, 1);
      cx.save(); cx.beginPath(); cx.rect(L.tete, 0, W - L.tete, yT); cx.clip();
      if (zone) { const a = xDe(zone.a), b = xDe(zone.b); cx.fillStyle = boucleOn ? 'rgba(255,196,107,.3)' : 'rgba(255,255,255,.16)'; cx.fillRect(a, 0, b - a, L.regle); cx.fillStyle = boucleOn ? '#ffc46b' : 'rgba(255,255,255,.7)'; cx.fillRect(a - 1, 0, 3, L.regle); cx.fillRect(b - 2, 0, 3, L.regle); }
      cx.font = '11px system-ui, sans-serif'; cx.fillStyle = 'rgba(243,238,230,.7)';
      const kk0 = Math.floor((tg - g.origine) / g.mineur), kk1 = Math.ceil((td - g.origine) / g.mineur);
      for (let k = kk0; k <= kk1 && k - kk0 < 2000; k++) {
        const t = g.origine + k * g.mineur, x = Math.round(xDe(t)) + 0.5;
        const maj = Math.abs(((t - g.origine) / g.majeur) - Math.round((t - g.origine) / g.majeur)) < 1e-6;
        cx.fillStyle = maj ? 'rgba(243,238,230,.6)' : 'rgba(243,238,230,.25)';
        cx.fillRect(x - 0.5, maj ? L.regle - 10 : L.regle - 5, 1, maj ? 10 : 5);
        if (maj && t >= -1e-6) {
          cx.fillStyle = 'rgba(243,238,230,.78)'; const lab = g.musical ? String(1 + Math.round((t - g.origine) / g.m)) : (g.majeur < 1 ? fmtT(t, 1) : fmtT(t));
          cx.fillText(lab, x + 3, 12);
          if (g.musical && g.majeur * V.pps > 64) { const w0 = cx.measureText(lab).width; cx.fillStyle = 'rgba(243,238,230,.42)'; cx.fillText(fmtT(t), x + 7 + w0, 12); }     // la mesure, puis le temps
        }
      }
      if (g.musical) { cx.fillStyle = 'rgba(243,238,230,.45)'; cx.font = '9.5px system-ui, sans-serif'; cx.fillText(Math.round(P.tempo.bpm) + ' bpm', W - 52, 22); }
      // bande des sections et des marqueurs
      const yb = L.regle + 1;
      for (const s of P.sections) {
        const a = xDe(s.debut), b = xDe(s.fin); if (b < L.tete || a > W) continue;
        const c = genre(s.genre).c; cx.fillStyle = c + '38'; rr(a + 1, yb + 2, Math.max(2, b - a - 2), L.bande - 5, 5); cx.fill();
        cx.fillStyle = c; cx.fillRect(a + 1, yb + 2, 3, L.bande - 5);
        cx.font = '600 10.5px system-ui, sans-serif'; cx.fillStyle = 'rgba(255,255,255,.9)';
        let nom = s.nom; const wm = b - a - 12; while (nom.length > 1 && cx.measureText(nom).width > wm) nom = nom.slice(0, -1);
        if (wm > 10) cx.fillText(nom, Math.max(a + 7, L.tete + 4), yb + L.bande / 2 + 3);
      }
      for (const m of P.marqueurs) {
        const x = xDe(m.t); if (x < L.tete - 8 || x > W + 8) continue;
        cx.fillStyle = '#ffd696'; cx.beginPath(); cx.moveTo(x, yb + 3); cx.lineTo(x + 5, yb + L.bande / 2); cx.lineTo(x, yb + L.bande - 3); cx.lineTo(x - 5, yb + L.bande / 2); cx.closePath(); cx.fill();
        if (m.nom && V.pps > 12) { cx.font = '10px system-ui, sans-serif'; cx.fillStyle = 'rgba(255,214,150,.9)'; cx.fillText(m.nom.slice(0, 18), x + 7, yb + L.bande / 2 + 3); }
      }
      // musique : la forme d'onde, à l'instant où on l'entend ; les vrais temps ; la pochette et le titre
      if (L.musique) {
        const ym = L.regle + L.bande, hm = L.musique;
        cx.fillStyle = 'rgba(120,170,255,.06)'; cx.fillRect(L.tete, ym, W - L.tete, hm);
        const dm = decalVisuel();
        if (mus.pics) {
          cx.fillStyle = 'rgba(140,190,255,.55)';
          for (let x = L.tete; x < W; x += 2) { const t = tDe(x) + dm, i = Math.floor(t * mus.rate); if (i < 0 || i >= mus.pics.length) continue; const v = mus.pics[i] * (hm - 4) / 2; cx.fillRect(x, ym + hm / 2 - v, 1.5, Math.max(1, 2 * v)); }
          const T = tempsVrais();
          if (T && (T.length > 1 ? (T[1] - T[0]) * V.pps > 5 : false)) {
            const j0 = Math.max(0, indiceTemps(T, (P.tempo ? P.tempo.decalage : 0) + dm)), mes = P.tempo ? P.tempo.mesure : 4;
            for (let j = Math.max(0, indiceTemps(T, tg + dm)); j < T.length; j++) {
              const x = xDe(T[j] - dm); if (x > W) break; if (x < L.tete) continue;
              const fort = ((j - j0) % mes + mes) % mes === 0;
              cx.fillStyle = fort ? 'rgba(160,215,255,.9)' : 'rgba(160,215,255,.4)'; cx.fillRect(Math.round(x), ym + (fort ? 1 : hm - 7), 1, fort ? hm - 2 : 6);
            }
          }
          // le nom (et la pochette), à gauche de la bande
          const titre = P.musique ? (P.musique.titre ? P.musique.titre + (P.musique.artiste ? ' — ' + P.musique.artiste : '') : P.musique.nom) : mus.nom;
          let xl = L.tete + 4;
          if (mus.image && mus.image.complete && mus.image.naturalWidth) { try { cx.drawImage(mus.image, xl, ym + 2, hm - 4, hm - 4); } catch (e) { /* rien */ } xl += hm; }
          if (titre) { cx.font = '10px system-ui, sans-serif'; const tt = '♪ ' + titre.slice(0, 48), w = cx.measureText(tt).width; cx.fillStyle = 'rgba(6,8,15,.6)'; cx.fillRect(xl - 2, ym + hm / 2 - 7, w + 6, 13); cx.fillStyle = 'rgba(190,215,255,.85)'; cx.fillText(tt, xl + 1, ym + hm / 2 + 3.5); }
          if (mus.progres != null) { cx.font = '10px system-ui, sans-serif'; const tt = 'analyse ' + Math.round(mus.progres * 100) + ' %', w = cx.measureText(tt).width; cx.fillStyle = 'rgba(6,8,15,.7)'; cx.fillRect(W - w - 14, ym + hm / 2 - 7, w + 10, 13); cx.fillStyle = 'rgba(255,214,150,.9)'; cx.fillText(tt, W - w - 9, ym + hm / 2 + 3.5); }
        } else if (P.musique) {
          cx.font = '10.5px system-ui, sans-serif'; cx.fillStyle = 'rgba(160,200,255,.7)';
          cx.fillText('♪ ' + P.musique.nom + (mus.prepa ? ' — préparation…' : P.musique.appareil ? ' — musique de l’appareil' : ' — à rouvrir (menu, Tempo et musique)'), L.tete + 8, ym + hm / 2 + 4);
        }
      }
      // tête de lecture
      const xt = Math.round(xDe(tete)) + 0.5;
      if (xt >= L.tete - 1 && xt <= W) {
        cx.fillStyle = '#ff6b4a'; cx.fillRect(xt - 0.75, 0, 1.5, H);
        cx.beginPath(); cx.moveTo(xt - 6, 0); cx.lineTo(xt + 6, 0); cx.lineTo(xt + 6, 8); cx.lineTo(xt, 14); cx.lineTo(xt - 6, 8); cx.closePath(); cx.fill();
      }
      cx.restore();
      // le coin : le temps de la tête
      cx.fillStyle = 'rgba(6,8,15,.98)'; cx.fillRect(0, 0, L.tete, yT);
      cx.fillStyle = 'rgba(243,238,230,.55)'; cx.font = '10px system-ui, sans-serif'; cx.textAlign = 'center';
      cx.fillText(etroit ? 'pistes' : 'pistes', L.tete / 2, L.regle + L.bande / 2 + 3); cx.textAlign = 'left';
      majTemps();
    }
    function boucleDessin() {
      requestAnimationFrame(boucleDessin); boucleDessin.n = boucleDessin.n || 0;
      if (!actif || !racine.isConnected || racine.offsetParent === null) return;
      if (mode !== 'frise' && frise.offsetParent === null) { majListeTemps(false); if (pastillesEnAttente.length && (++boucleDessin.n % 20) === 0) pastillesEnAttente = pastillesEnAttente.filter((q) => q.cv.isConnected && !pastille(q.cv, q.e)); return; }
      if (inertie) { V.t0 -= inertie.v / V.pps; inertie.v *= 0.92; limiterVue(); sale = true; if (Math.abs(inertie.v) < 0.3) inertie = null; }
      if (sale || (lecture && performance.now() - dernierDessin > 33)) dessiner();
      if (mode !== 'frise') { majListeTemps(false); if (pastillesEnAttente.length && (++boucleDessin.n % 20) === 0) pastillesEnAttente = pastillesEnAttente.filter((q) => q.cv.isConnected && !pastille(q.cv, q.e)); }
    }
    requestAnimationFrame(boucleDessin);      // au premier tour, tout l'état est déclaré

    // ───── les gestes (doigt et souris) ─────
    const doigts = new Map();
    let geste = null, inertie = null, appuiLong = 0, dernierToucher = { t: 0, x: 0, y: 0 }, dernierType = 'mouse';
    const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    // tous les points reçus depuis le dernier évènement (évènements groupés du navigateur) ; sans eux, le seul évènement reçu.
    // Les points prédits ne servent pas ici : le geste modifie la frise, il n'est donc jamais fait sur une prévision.
    const echantillons = (e) => { let l = null; try { l = e.getCoalescedEvents ? e.getCoalescedEvents() : null; } catch (x) { l = null; } return l && l.length ? l : [e]; };
    function boiteSous(p) {
      let best = null, bd = 1e9;
      for (let i = boites.length - 1; i >= 0; i--) {
        const b = boites[i]; if (p.x < b.x0 || p.x > b.x1 || p.y < b.y0 || p.y > b.y1) continue;
        const surVignette = p.x >= b.vx0 && p.x <= b.vx1, d = surVignette ? -1000 + Math.abs(p.x - b.xr) : Math.abs(p.x - b.xr);
        if (d < bd) { bd = d; best = b; }
      }
      return best;
    }
    const pisteA = (y) => { const PV = pistesV(), i = Math.floor((y - haut() + V.y) / L.piste); return PV[clamp(i, 0, PV.length - 1)]; };
    const sDe = (y, piste) => {
      const i = pistesV().indexOf(piste), y0 = haut() + i * L.piste - V.y, m = L.clip / 2 + L.pad;
      return clamp(((y - y0 - m) / (L.piste - 2 * m)) * 2 - 1, -1, 1);
    };
    function sectionSous(p) {
      for (const s of P.sections) { const a = xDe(s.debut), b = xDe(s.fin); if (p.x >= a - 8 && p.x <= b + 8) return { s, bord: Math.abs(p.x - a) < 12 ? 'a' : Math.abs(p.x - b) < 12 ? 'b' : null }; }
      return null;
    }
    const marqueurSous = (p) => P.marqueurs.find((m) => Math.abs(xDe(m.t) - p.x) < 12);
    cv.addEventListener('pointerdown', (e) => {
      if (!actif) return;
      fermerPop();
      const p = pos(e); doigts.set(e.pointerId, p); inertie = null; dernierType = e.pointerType;
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* rien */ }
      clearTimeout(appuiLong);
      if (doigts.size === 2) {        // deux doigts : zoom et défilement ; le geste en cours est abandonné
        if (geste && geste.type === 'deplacer' && geste.bouge) { restaurer(geste.avant); pile.pop(); }
        if (geste && geste.type === 'etirer' && geste.bouge) { restaurer(geste.avant); pile.pop(); }
        const [a, b] = [...doigts.values()]; pvFige = null;
        geste = { type: 'pince', d0: Math.abs(a.x - b.x) + 30, m0: (a.x + b.x) / 2, my0: (a.y + b.y) / 2, pps0: V.pps, t0: V.t0, y0: V.y, tc: tDe((a.x + b.x) / 2) };
        lasso = null; guide = null; sale = true; return;
      }
      if (doigts.size > 2) return;
      const souris = e.pointerType === 'mouse';
      const yT = haut();
      if (e.button === 1 || (souris && e.altKey)) { geste = { type: 'pan', p0: p, t0: V.t0, y0: V.y, hist: [] }; return; }
      if (p.y < L.regle || (L.musique && p.y >= L.regle + L.bande && p.y < yT)) {
        // la règle : la zone (ses bords), sinon déplacer la tête ; appui long : tracer une zone
        if (zone && Math.abs(p.x - xDe(zone.a)) < 12) { geste = { type: 'zone', bord: 'a' }; return; }
        if (zone && Math.abs(p.x - xDe(zone.b)) < 12) { geste = { type: 'zone', bord: 'b' }; return; }
        geste = { type: 'regle', p0: p, t0: tDe(p.x), long: false };
        appuiLong = setTimeout(() => { if (geste && geste.type === 'regle' && !geste.bouge) { geste.long = true; zone = { a: geste.t0, b: geste.t0 }; sale = true; vibrer(); } }, 420);
        aller(Math.max(0, aimanter(tDe(p.x), null, true).t)); return;
      }
      if (p.y < yT) {           // la bande des sections et des marqueurs
        const m = marqueurSous(p);
        if (m) { geste = { type: 'marqueur', m, p0: p, t0: m.t, bouge: false }; return; }
        const s = sectionSous(p);
        if (s) { geste = { type: 'section', s: s.s, bord: s.bord, p0: p, a0: s.s.debut, b0: s.s.fin, bouge: false, contenu: P.elements.filter((x) => x.t >= s.s.debut - 1e-6 && x.t <= s.s.fin + 1e-6).map((x) => [x, x.t]) }; return; }
        geste = { type: 'regle', p0: p, t0: tDe(p.x) }; aller(Math.max(0, tDe(p.x))); return;
      }
      if (p.x < L.tete) { geste = { type: 'pan', p0: p, t0: V.t0, y0: V.y, hist: [], vertical: true }; return; }
      if (poigneeEtirer && Math.hypot(p.x - poigneeEtirer.x, p.y - poigneeEtirer.y) < 18) {
        geste = { type: 'etirer', p0: p, a: poigneeEtirer.a, b: poigneeEtirer.b, base: new Map(choisis().map((x) => [x.id, x.t])), avant: cliche(), bouge: false }; return;
      }
      const bx = boiteSous(p);
      if (bx) {
        const el = bx.e, deja = sel.has(el.id);
        if (e.shiftKey || e.ctrlKey || e.metaKey || modeChoix) { if (deja) sel.delete(el.id); else sel.add(el.id); selection([...sel]); geste = { type: 'rien' }; return; }
        if (!deja) selection([el.id]);
        geste = { type: 'deplacer', p0: p, el, avant: cliche(), bouge: false, t0: el.t, piste0: el.piste, depart: choisis().map((x) => ({ x, t: x.t, piste: x.piste, s: opt.espace ? +opt.espace.lire(x.d) || 0 : 0, s0: opt.espace ? +opt.espace.lire(x.d) || 0 : 0, d: JSON.stringify(x.d) })), long: false };
        pvFige = pistesV().slice();
        if (!souris) appuiLong = setTimeout(() => { if (geste && geste.type === 'deplacer' && !geste.bouge) { geste.long = true; vibrer(); if (opt.surAppuiLong) opt.surAppuiLong(el); } }, 520);
        return;
      }
      // dans le vide : souris ou mode « choisir plusieurs » → rectangle ; doigt → défiler (appui long : rectangle)
      if (souris || modeChoix) { geste = { type: 'lasso' }; lasso = { x0: p.x, y0: p.y, x1: p.x, y1: p.y, ajout: e.shiftKey || modeChoix }; sale = true; return; }
      geste = { type: 'pan', p0: p, t0: V.t0, y0: V.y, hist: [{ x: p.x, t: performance.now() }], vide: true };
      appuiLong = setTimeout(() => { if (geste && geste.type === 'pan' && !geste.bouge) { geste = { type: 'lasso' }; lasso = { x0: p.x, y0: p.y, x1: p.x, y1: p.y }; sale = true; vibrer(); } }, 450);
    });
    function vibrer() { try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) { /* rien */ } }
    cv.addEventListener('pointermove', (e) => {
      if (!actif || !doigts.has(e.pointerId)) {
        if (e.pointerType === 'mouse' && !doigts.size) { const p = pos(e); cv.style.cursor = boiteSous(p) ? 'grab' : p.y < L.regle ? 'col-resize' : 'default'; }
        return;
      }
      const p = pos(e); doigts.set(e.pointerId, p);
      if (!geste) return;
      if (geste.type === 'pince' && doigts.size >= 2) {
        const [a, b] = [...doigts.values()], d = Math.abs(a.x - b.x) + 30, m = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        V.pps = clamp(geste.pps0 * d / geste.d0, 0.6, 400);
        V.t0 = geste.tc - (m - L.tete) / V.pps; V.y = geste.y0 - (my - geste.my0); limiterVue(); sale = true; return;
      }
      const dx = p.x - geste.p0?.x, dy = p.y - geste.p0?.y, loin = Math.hypot(dx || 0, dy || 0) > 6;
      if (loin) clearTimeout(appuiLong);
      if (geste.type === 'pan') {
        if (loin) geste.bouge = true;
        if (!geste.vertical) V.t0 = geste.t0 - dx / V.pps;
        V.y = geste.y0 - dy; limiterVue(); sale = true;
        // l'élan du défilement se lit sur tous les points reçus, à leur vraie heure, sur la durée de six images à 60 Hz
        const tn = performance.now();
        for (const q of echantillons(e)) geste.hist.push({ x: q === e ? p.x : pos(q).x, t: tn - Math.max(0, e.timeStamp - q.timeStamp) });
        while (geste.hist.length > 2 && tn - geste.hist[0].t > 84) geste.hist.shift();
      } else if (geste.type === 'regle') {
        if (geste.long) { zone = { a: Math.min(geste.t0, tDe(p.x)), b: Math.max(geste.t0, tDe(p.x)) }; const za = aimanter(zone.a, null), zb = aimanter(zone.b, null); zone.a = Math.max(0, za.t); zone.b = zb.t; sale = true; }
        else { geste.bouge = geste.bouge || loin; aller(Math.max(0, aimanter(tDe(p.x), null, true).t)); }
      } else if (geste.type === 'zone') {
        const t = Math.max(0, aimanter(tDe(p.x)).t); zone[geste.bord] = t; if (zone.a > zone.b) { const x = zone.a; zone.a = zone.b; zone.b = x; geste.bord = geste.bord === 'a' ? 'b' : 'a'; } sale = true;
      } else if (geste.type === 'deplacer') {
        if (!geste.bouge && !loin) return;
        if (!geste.bouge) { geste.bouge = true; memoriser(); }
        const ids = new Set(geste.depart.map((q) => q.x.id));
        const snap = aimanter(geste.t0 + dx / V.pps, ids); guide = snap.guide;
        let dt = snap.t - geste.t0;
        let m = Infinity; for (const q of geste.depart) m = Math.min(m, q.t - (q.x.ancre === 'repere' ? rep(q.x) : 0)); if (m + dt < 0) dt = -m;
        // vertical : changer de piste (si l'hôte l'accepte) et de place sur l'axe latéral
        const PV = pistesV(), iDe = (id) => PV.findIndex((x) => x.id === id);
        const pc = pisteA(p.y), di = PV.indexOf(pc) - iDe(geste.piste0);
        const okPiste = di !== 0 && geste.depart.every((q) => { const j = iDe(q.piste) + di; return j >= 0 && j < PV.length && opt.accepte(q.x, PV[j].id); });
        // l'élément saisi suit le doigt sur l'axe latéral ; les autres choisis se décalent d'autant
        const g0 = geste.depart.find((r) => r.x === geste.el), jG = iDe(geste.piste0) + (okPiste ? di : 0);
        const ds = g0 && jG >= 0 ? sDe(p.y, PV[jG]) - sDe(geste.p0.y, PV[iDe(geste.piste0)]) : 0;
        for (const q of geste.depart) {
          q.x.t = q.t + dt;
          const j = iDe(q.piste) + (okPiste ? di : 0); if (j >= 0 && j < PV.length) q.x.piste = PV[j].id;
          if (opt.disposition === 'espace' && opt.espace && !e.shiftKey && Math.abs(dy) > 4) q.x.d = opt.espace.ecrire(JSON.parse(q.d), clamp(q.s + ds, -1, 1)) || q.x.d;
        }
        file = null; sale = true; if (opt.surChange) opt.surChange('glisser');
      } else if (geste.type === 'lasso') {
        lasso.x1 = p.x; lasso.y1 = p.y; sale = true;
      } else if (geste.type === 'etirer') {
        if (!geste.bouge && !loin) return;
        if (!geste.bouge) { geste.bouge = true; memoriser(); }
        const nb = Math.max(geste.a + 0.05, aimanter(geste.b + dx / V.pps, new Set(geste.base.keys())).t);
        const k = (nb - geste.a) / Math.max(1e-3, geste.b - geste.a);
        etirer([...geste.base.keys()], k, { sansMemo: true, pivot: geste.a, base: geste.base }); geste.k = k; sale = true;
      } else if (geste.type === 'marqueur') {
        if (!geste.bouge && !loin) return; if (!geste.bouge) { geste.bouge = true; memoriser(); }
        geste.m.t = Math.max(0, aimanter(geste.t0 + dx / V.pps, null).t); sale = true;
      } else if (geste.type === 'section') {
        if (!geste.bouge && !loin) return; if (!geste.bouge) { geste.bouge = true; memoriser(); }
        const s = geste.s, d = dx / V.pps;
        if (geste.bord === 'a') s.debut = Math.min(s.fin - 0.5, Math.max(0, aimanter(geste.a0 + d).t));
        else if (geste.bord === 'b') s.fin = Math.max(s.debut + 0.5, aimanter(geste.b0 + d).t);
        else {        // déplacer la section avec son contenu
          const nd = Math.max(0, aimanter(geste.a0 + d).t), dd = nd - geste.a0;
          s.debut = geste.a0 + dd; s.fin = geste.b0 + dd; for (const [x, t] of geste.contenu) x.t = Math.max(0, t + dd); file = null;
        }
        sale = true;
      }
    });
    const lever = (e) => {
      if (!doigts.has(e.pointerId)) return;
      const p = pos(e); doigts.delete(e.pointerId); clearTimeout(appuiLong);
      if (!geste) return;
      const g = geste;
      if (g.type === 'pince') { if (doigts.size === 0) geste = null; else { const [a] = [...doigts.values()]; geste = { type: 'pan', p0: a, t0: V.t0, y0: V.y, hist: [] }; } return; }
      geste = null; guide = null; sale = true; pvFige = null;
      const double = e.timeStamp - dernierToucher.t < 420 && Math.hypot(p.x - dernierToucher.x, p.y - dernierToucher.y) < 28;
      dernierToucher = { t: e.timeStamp, x: p.x, y: p.y };
      if (g.type === 'pan') {
        if (!g.bouge && g.vide !== undefined) {
          if (double && opt.ajouterIci) { const pc = pisteA(p.y); opt.ajouterIci(Math.max(0, aimanter(tDe(p.x)).t), pc.id, sDe(p.y, pc)); }
          else if (sel.size) selection([]);
        } else if (g.bouge && g.hist.length > 2) {
          const h0 = g.hist[0], h1 = g.hist[g.hist.length - 1], dtm = h1.t - h0.t;
          if (dtm > 0 && dtm < 200) inertie = { v: (h1.x - h0.x) / dtm * 16 };
        }
        if (!g.bouge && g.vertical) {     // toucher l'en-tête d'une piste : choisir tout ce qu'elle porte
          const pc = pisteA(p.y); selection(P.elements.filter((x) => x.piste === pc.id).map((x) => x.id));
        }
      } else if (g.type === 'deplacer') {
        if (g.bouge) { file = null; notifier('deplace'); }
        else if (double && opt.surDoubleToucher) opt.surDoubleToucher(g.el);
        else if (!g.long && sel.size > 1 && e.pointerType !== 'mouse') { /* garder la sélection pour la déplacer en bloc */ }
      } else if (g.type === 'lasso') {
        const x0 = Math.min(lasso.x0, lasso.x1), x1 = Math.max(lasso.x0, lasso.x1), y0 = Math.min(lasso.y0, lasso.y1), y1 = Math.max(lasso.y0, lasso.y1);
        const ids = boites.filter((b) => b.xr >= x0 && b.xr <= x1 && b.yc >= y0 && b.yc <= y1).map((b) => b.e.id);
        if (x1 - x0 < 4 && y1 - y0 < 4) {
          if (double && opt.ajouterIci && !lasso.ajout && e.pointerType !== 'mouse') { const pc = pisteA(p.y); opt.ajouterIci(Math.max(0, aimanter(tDe(p.x)).t), pc.id, sDe(p.y, pc)); }
          else selection(lasso.ajout ? [...sel] : []);
        }
        else selection(lasso.ajout ? [...new Set([...sel, ...ids])] : ids);
        lasso = null;
      } else if (g.type === 'etirer') { if (g.bouge) notifier('etire'); }
      else if (g.type === 'marqueur') { if (g.bouge) notifier('marqueur'); else popMarqueur(g.m, p); }
      else if (g.type === 'section') { if (g.bouge) notifier('section'); else popSection(g.s, p); }
      else if (g.type === 'zone' || (g.type === 'regle' && g.long)) { if (zone && zone.b - zone.a < 0.2) zone = null; majBarre(); }
    };
    cv.addEventListener('pointerup', lever); cv.addEventListener('pointercancel', lever);
    // double clic de la souris dans le vide d'une piste : ajouter (le délai est celui du système)
    cv.addEventListener('dblclick', (e) => {
      if (!actif || !opt.ajouterIci || dernierType !== 'mouse') return;     // au doigt, le double toucher est déjà traité
      const p = pos(e); if (p.y < haut() || p.x < L.tete || boiteSous(p)) return;
      const pc = pisteA(p.y); opt.ajouterIci(Math.max(0, aimanter(tDe(p.x)).t), pc.id, sDe(p.y, pc));
    });
    cv.addEventListener('wheel', (e) => {
      if (!actif) return; e.preventDefault();
      const p = pos(e);
      if (e.ctrlKey || e.metaKey) zoomer(Math.exp(-e.deltaY * 0.0022), p.x);
      else if (e.shiftKey) { V.y += e.deltaY; limiterVue(); }
      else { V.t0 += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / V.pps; limiterVue(); }
      sale = true;
    }, { passive: false });

    // ───── petites fenêtres : popovers (section, marqueur), dialogues ─────
    let pop = null;
    function fermerPop() { if (pop) { pop.remove(); pop = null; } }
    function popAt(p, boutons) {
      fermerPop(); pop = document.createElement('div'); pop.className = 'cp-pop';
      for (const b of boutons) { const x = document.createElement('button'); x.className = 'cp-btn' + (b.classe ? ' ' + b.classe : ''); x.textContent = b.label; x.onclick = () => { fermerPop(); b.fn(); }; pop.appendChild(x); }
      racine.appendChild(pop);
      const rf = frise.getBoundingClientRect(), rr2 = racine.getBoundingClientRect(), w = pop.offsetWidth;
      pop.style.left = clamp(p.x + rf.left - rr2.left - w / 2, 6, rr2.width - w - 6) + 'px'; pop.style.top = (p.y + rf.top - rr2.top + 14) + 'px';
    }
    function popSection(s, p) {
      popAt(p, [
        { label: 'Lire', fn: () => { zone = { a: s.debut, b: s.fin }; lire(null, { zone: true }); }, classe: 'cp-plein' },
        { label: 'Choisir son contenu', fn: () => selection(P.elements.filter((x) => x.t >= s.debut && x.t <= s.fin).map((x) => x.id)) },
        { label: 'Renommer…', fn: () => demanderTexte('Nom de la section', s.nom, (v) => { memoriser(); s.nom = v.slice(0, 40) || s.nom; notifier('section'); }) },
        ...GENRES.filter((x) => x.id !== s.genre).map((x) => ({ label: x.nom, fn: () => { memoriser(); s.genre = x.id; if (GENRES.some((y) => y.nom === s.nom)) s.nom = x.nom; notifier('section'); } })),
        { label: 'Supprimer la section', fn: () => { memoriser(); P.sections = P.sections.filter((x) => x !== s); notifier('section'); }, classe: 'cp-fort' },
      ]);
    }
    function popMarqueur(m, p) {
      popAt(p, [
        { label: 'Aller', fn: () => aller(m.t), classe: 'cp-plein' },
        { label: 'Renommer…', fn: () => demanderTexte('Nom du marqueur', m.nom, (v) => { memoriser(); m.nom = v.slice(0, 40); notifier('marqueur'); }) },
        { label: 'Supprimer', fn: () => { memoriser(); P.marqueurs = P.marqueurs.filter((x) => x !== m); notifier('marqueur'); }, classe: 'cp-fort' },
      ]);
    }
    function dialogue(titre, construire, ok, libOk) {
      fermerDialogue();
      const v = document.createElement('div'); v.className = 'cp-voile';
      const d = document.createElement('div'); d.className = 'cp-dlg'; d.setAttribute('role', 'dialog'); d.innerHTML = '<h3></h3>'; d.querySelector('h3').textContent = titre;
      const corps = document.createElement('div'); d.appendChild(corps); construire(corps);
      const pied = document.createElement('div'); pied.className = 'cp-pied';
      const an = document.createElement('button'); an.className = 'cp-btn'; an.textContent = ok ? 'Annuler' : 'Fermer'; an.onclick = fermerDialogue; pied.appendChild(an);
      if (ok) { const b = document.createElement('button'); b.className = 'cp-btn cp-plein'; b.textContent = libOk || 'Valider'; b.dataset.ok = '1'; b.onclick = () => { if (ok(corps) !== false) fermerDialogue(); }; pied.appendChild(b); }
      d.appendChild(pied); v.appendChild(d); racine.appendChild(v);
      v.addEventListener('pointerdown', (e) => { if (e.target === v) fermerDialogue(); });
      return d;
    }
    function fermerDialogue() { for (const x of racine.querySelectorAll('.cp-voile')) x.remove(); }
    function demanderTexte(titre, val, fn) {
      dialogue(titre, (c) => { c.innerHTML = '<div class="cp-l"><input type="text" maxlength="60"></div>'; const i = c.querySelector('input'); i.value = val || ''; setTimeout(() => { try { i.focus(); i.select(); } catch (e) { /* rien */ } }, 30);
        i.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); fn(i.value.trim()); fermerDialogue(); } }; }, (c) => fn(c.querySelector('input').value.trim()));
    }
    function alerte(t) { dialogue('Compositeur', (c) => { const p = document.createElement('p'); p.textContent = t; c.appendChild(p); }); }
    const ligne = (c, lab, html) => { const l = document.createElement('div'); l.className = 'cp-l'; l.innerHTML = '<span></span>' + html; l.firstChild.textContent = lab; c.appendChild(l); return l; };
    function seg(c, lab, choix, val, fn) {
      const l = ligne(c, lab, '<div class="cp-seg"></div>'), s = l.querySelector('.cp-seg');
      for (const [k, nom] of choix) { const b = document.createElement('button'); b.textContent = nom; b.dataset.v = k; b.setAttribute('aria-pressed', k === val); b.onclick = () => { for (const x of s.children) x.setAttribute('aria-pressed', x === b); fn(k); }; s.appendChild(b); }
      return s;
    }
    function curseur(c, lab, min, max, pas, val, fmt, fn) {
      const l = ligne(c, lab, `<input type="range" min="${min}" max="${max}" step="${pas}"><output></output>`), i = l.querySelector('input'), o = l.querySelector('output');
      i.value = val; o.textContent = fmt(+i.value); i.oninput = () => { o.textContent = fmt(+i.value); if (fn) fn(+i.value); };
      return i;
    }
    function dlgMotif() {
      const e = choisis()[0]; if (!e) return;
      const p = { n: 6, pas: P.tempo ? 60 / P.tempo.bpm / 2 : 0.4, disposition: 'gd', etendue: 0.8 };
      const L2 = opt.libelles;
      dialogue('Motif répété', (c) => {
        const pp = document.createElement('p'); pp.textContent = 'À partir de « ' + (nomEl(e) || L2.element) + ' » : une salve de ' + L2.elements + ' identiques, espacés dans le temps et rangés sur la largeur.'; c.appendChild(pp);
        curseur(c, 'Nombre', 2, 32, 1, p.n, (v) => v + ' tirs', (v) => { p.n = v; });
        const b = P.tempo ? 60 / P.tempo.bpm : 0;
        curseur(c, 'Écart', P.tempo ? 1 : 0.05, P.tempo ? 8 : 3, P.tempo ? 1 : 0.05, P.tempo ? 2 : p.pas, (v) => (P.tempo ? (v / 4 === Math.floor(v / 4) ? v / 4 + ' t' : v + '/4 t') : virg(v.toFixed(2)) + ' s'), (v) => { p.pas = P.tempo ? v * b / 4 : v; });
        if (opt.espace) {
          seg(c, 'Ordre', [['gd', 'gauche → droite'], ['dg', 'droite → gauche'], ['centre', 'du centre'], ['bords', 'des bords'], ['alea', 'au hasard'], ['place', 'même place']], p.disposition, (v) => { p.disposition = v; });
          curseur(c, 'Largeur', 0.1, 1, 0.05, p.etendue, (v) => Math.round(v * 100) + ' %', (v) => { p.etendue = v; });
        }
      }, () => { motif(e.id, p); }, 'Créer la salve');
    }
    function dlgEtirer() {
      if (sel.size < 2) return;
      const l = choisis(), a = Math.min(...l.map((e) => e.t)), b = Math.max(...l.map((e) => e.t));
      let k = 1;
      dialogue('Étirer dans le temps', (c) => {
        const pp = document.createElement('p'); pp.textContent = l.length + ' ' + opt.libelles.elements + ' sur ' + virg((b - a).toFixed(2)) + ' s. Plus de 100 % : plus lent ; moins : plus serré. (On peut aussi tirer la poignée orange au bout de la sélection.)'; c.appendChild(pp);
        curseur(c, 'Durée', -2, 2, 0.05, 0, (v) => Math.round(Math.pow(2, v) * 100) + ' % · ' + virg(((b - a) * Math.pow(2, v)).toFixed(1)) + ' s', (v) => { k = Math.pow(2, v); });
      }, () => etirer(null, k), 'Étirer');
    }
    function dlgTempo() {
      const t = Object.assign({ bpm: 100, mesure: 4, decalage: 0 }, P.tempo || {});
      const taps = [];
      dialogue('Tempo et musique', (c) => {
        const pp = document.createElement('p'); pp.textContent = 'Avec un tempo, la grille et l’aimant suivent les temps et les mesures. La musique est un fichier de l’appareil, lu sur place (rien n’est envoyé).'; c.appendChild(pp);
        const ib = curseur(c, 'Tempo', 40, 200, 1, t.bpm, (v) => v + ' bpm', (v) => { t.bpm = v; });
        seg(c, 'Mesure', [[2, '2/4'], [3, '3/4'], [4, '4/4'], [6, '6/8']], t.mesure, (v) => { t.mesure = v; });
        curseur(c, 'Départ', 0, 4, 0.01, t.decalage, (v) => virg(v.toFixed(2)) + ' s', (v) => { t.decalage = v; });
        const lt = ligne(c, 'Taper', '<button class="cp-btn">Taper le tempo</button>'); const bt = lt.querySelector('button');
        bt.onpointerdown = (e) => { const n = e.timeStamp / 1000; if (taps.length && n - taps[taps.length - 1] > 2) taps.length = 0; taps.push(n); if (taps.length > 8) taps.shift();
          if (taps.length >= 3) { const bpm = Math.round(60 * (taps.length - 1) / (taps[taps.length - 1] - taps[0])); t.bpm = clamp(bpm, 40, 200); ib.value = t.bpm; ib.dispatchEvent(new Event('input')); } };
        const lm = ligne(c, 'Métronome', '<input type="checkbox">'); const cm = lm.querySelector('input'); cm.checked = metro.on; cm.onchange = () => { metro.on = cm.checked; if (metro.on) audio(); };
        const lf = ligne(c, 'Musique', '<button class="cp-btn">Choisir un fichier…</button>'); const bf = lf.querySelector('button');
        if (P.musique) {
          const s = document.createElement('span'); s.className = 'cp-info'; s.textContent = (P.musique.titre ? P.musique.titre + (P.musique.artiste ? ' — ' + P.musique.artiste : '') : P.musique.nom) + (mus.pics ? '' : mus.prepa ? ' (préparation…)' : ' (à rouvrir)'); lf.appendChild(s);
          if (mus.image) { const im = document.createElement('img'); im.className = 'cp-pochette'; im.alt = ''; im.src = mus.image.src; lf.insertBefore(im, lf.children[1]); }
        }
        const lg = ligne(c, '', '<button class="cp-btn">Musiques gardées…</button>'); lg.querySelector('button').onclick = dlgGardees;
        if (window.MUSIQUES) {
          const la = ligne(c, 'De l’appareil', '<select><option value="">Une musique fabriquée ici…</option></select>'), so = la.querySelector('select');
          for (const st of window.MUSIQUES.STYLES) { const op = document.createElement('option'); op.value = st.id; op.textContent = st.nom || st.id; so.appendChild(op); }
          so.onchange = () => { const st = window.MUSIQUES.STYLES.find((x) => x.id === so.value); if (!st) return; const bpm = P.tempo ? P.tempo.bpm : st.bpm; fermerDialogue(); musiqueAppareil({ style: st.id, bpm, duree: Math.ceil(Math.max(30, dureeTotale() + 6)) }, (st.nom || st.id) + ', ' + Math.round(bpm) + ' bpm (musique de l’appareil)'); if (opt.bulle) opt.bulle('Musique en préparation…'); };
        }
        if (mus.buffer && window.ANALYSE_SON) {
          const lt2 = ligne(c, '', '<button class="cp-btn">Trouver le tempo et les sections</button><span class="cp-info"></span>');
          const inf = lt2.querySelector('span'); if (mus.analyse && mus.analyse.bpm) inf.textContent = virg(Math.round(mus.analyse.bpm)) + ' bpm' + (mus.analyse.exacte ? '' : ', confiance ' + Math.round(mus.analyse.confiance * 100) + ' %');
          lt2.querySelector('button').onclick = () => { inf.textContent = 'analyse…'; analyserMusique({ appliquer: true, forcer: true }).then((a) => { inf.textContent = a && a.bpm ? virg(Math.round(a.bpm)) + ' bpm' : 'aucun tempo net'; fermerDialogue(); }); };
        }
        bf.onclick = () => {
          const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'audio/*'; inp.style.display = 'none';
          inp.onchange = async () => { const f = inp.files && inp.files[0]; inp.remove(); if (!f) return; try { const d = await chargerMusique(f); fermerDialogue(); alerte('Musique chargée : ' + f.name + ' (' + fmtT(d) + ').'); dispo(); sale = true; } catch (err) { alerte('Ce fichier ne se lit pas : ' + (err && err.message)); } };
          document.body.appendChild(inp); inp.click();
        };
        if (P.musique) {
          seg(c, 'Caler sur', [['image', 'l’éclat (image)'], ['bruit', 'la détonation (son)']], P.musique.calage, (v) => { memoriser(); P.musique.calage = v; notifier('musique'); });
          const n2 = document.createElement('p'); n2.textContent = 'Le bruit d’un éclat lointain arrive ≈ ' + virg((+opt.retardSon() || 0).toFixed(1)) + ' s après la lumière : calée sur la détonation, la musique est retardée d’autant.'; c.appendChild(n2);
          curseur(c, 'Décalage', -10, 10, 0.05, P.musique.decalage || 0, (v) => virg(v.toFixed(2)) + ' s', (v) => { P.musique.decalage = v; sale = true; });
          curseur(c, 'Volume', 0, 1, 0.05, mus.vol, (v) => Math.round(v * 100) + ' %', (v) => { mus.vol = v; if (mus.gain) mus.gain.gain.value = v; });
          const lr = ligne(c, '', '<button class="cp-btn cp-fort">Retirer la musique</button>'); lr.querySelector('button').onclick = () => { memoriser(); P.musique = null; oublierSon(); notifier('musique'); dispo(); fermerDialogue(); };
        }
        const lsans = ligne(c, '', '<button class="cp-btn">Sans tempo</button>'); lsans.querySelector('button').onclick = () => { tempo(null); fermerDialogue(); };
      }, () => { tempo(t); }, 'Appliquer le tempo');
    }
    function dlgGardees() {
      baseListe().then((l) => dialogue('Musiques gardées sur l’appareil', (c) => {
        const p = document.createElement('p'); p.textContent = l.length ? 'Les musiques que tu as choisies restent ici (sur cet appareil seulement) : touche-en une pour la reprendre.' : 'Aucune musique gardée pour l’instant.'; c.appendChild(p);
        const box = document.createElement('div'); box.className = 'cp-liste';
        for (const m of l.sort((a, b) => b.quand - a.quand)) {
          const r = document.createElement('div'), o = document.createElement('button');
          o.textContent = (m.titre ? m.titre + (m.artiste ? ' — ' + m.artiste : '') : m.nom) + ' · ' + virg((m.taille / 1048576).toFixed(1)) + ' Mo';
          o.onclick = async () => { fermerDialogue(); memoriser(); P.musique = Object.assign({ calage: 'image', decalage: 0 }, { nom: m.nom, cle: m.cle }, m.titre ? { titre: m.titre } : {}, m.artiste ? { artiste: m.artiste } : {}); notifier('musique'); const ok = await restaurerMusique(); if (ok) analyserMusique({ appliquer: true }); };
          const s2 = document.createElement('button'); s2.className = 'cp-btn'; s2.textContent = 'Oublier'; s2.onclick = () => { baseOublier(m.cle); r.remove(); };
          r.append(o, s2); box.appendChild(r);
        }
        c.appendChild(box);
      }));
    }
    function dlgOuvrir() {
      dialogue('Programmes', (c) => {
        const l = sauvegardes(), box = document.createElement('div'); box.className = 'cp-liste';
        if (!l.length) { const p = document.createElement('p'); p.textContent = 'Aucun programme enregistré sur cet appareil.'; c.appendChild(p); }
        for (const nom of l.slice().reverse()) {
          const r = document.createElement('div'); const o = document.createElement('button'); o.textContent = nom; o.onclick = () => { charger(nom); fermerDialogue(); };
          const s = document.createElement('button'); s.className = 'cp-btn'; s.textContent = 'Oublier'; s.onclick = () => { oublier(nom); r.remove(); };
          r.append(o, s); box.appendChild(r);
        }
        c.appendChild(box);
        const ex = opt.exemples ? opt.exemples() : [];
        if (ex.length) {
          const h = document.createElement('p'); h.textContent = 'Exemples :'; c.appendChild(h);
          const b2 = document.createElement('div'); b2.className = 'cp-liste';
          for (const x of ex) { const r = document.createElement('div'); const o = document.createElement('button'); o.textContent = x.titre + (x.sous ? ' — ' + x.sous : ''); o.onclick = () => { fermerDialogue(); x.ouvrir(); }; r.appendChild(o); b2.appendChild(r); }
          c.appendChild(b2);
        }
      });
    }
    function dlgEnregistrer() { demanderTexte('Enregistrer sous', P.titre, (v) => { if (v) { sauver(v); if (opt.bulle) opt.bulle('Enregistré : « ' + v + ' »'); } }); }
    function dlgTexte() {
      dialogue('Le programme en texte (JSON)', (c) => {
        const p = document.createElement('p'); p.textContent = 'Copie ce texte pour le garder ou le partager ; colles-en un autre puis « Ouvrir ce texte ».'; c.appendChild(p);
        const ta = document.createElement('textarea'); ta.value = JSON.stringify(exporter()); c.appendChild(ta);
      }, (c) => { try { importer(JSON.parse(c.querySelector('textarea').value)); } catch (e) { alerte('Texte illisible : ' + (e && e.message)); } }, 'Ouvrir ce texte');
    }
    function menuPrincipal(ancre) {
      const r = ancre.getBoundingClientRect(), rf = frise.getBoundingClientRect();
      const items = [
        ...(etroit ? [{ label: 'Revenir au début', fn: () => arreter() }, { label: 'Tout le programme', fn: () => ajusterVue() }, { label: 'Une minute', fn: () => voirDuree(60) }] : []),
        { label: 'Tout jouer', fn: toutJouer, classe: 'cp-plein' },
        { label: 'Nouveau', fn: () => nouveau() }, { label: 'Ouvrir…', fn: dlgOuvrir }, { label: 'Enregistrer sous…', fn: dlgEnregistrer },
        { label: 'Dupliquer ce programme…', fn: () => demanderTexte('Nom de la copie', (P.titre || 'Programme') + ' (copie)', (v) => { const n = dupliquerProgramme(v); if (n && opt.bulle) opt.bulle('Copie enregistrée : « ' + n + ' »'); }) },
        { label: 'Copie HTML avec mon programme…', fn: dlgCopieHTML },
        { label: 'Exporter (fichier)', fn: () => telecharger() }, { label: 'Importer (fichier)…', fn: () => ouvrirFichier() }, { label: 'Texte JSON…', fn: dlgTexte },
        { label: mode === 'liste' ? 'Revenir à la frise' : 'Conduite (liste)', fn: () => affichage(mode === 'liste' ? 'frise' : 'liste') },
        { label: 'Tempo et musique…', fn: dlgTempo },
        { label: 'Marqueur ici', fn: () => marqueur(tete, 'Temps fort') },
        { label: 'Section ici', fn: () => { const l = choisis(); if (l.length) section(Math.min(...l.map(debut)), Math.max(...l.map(fin)), null, 'tableau'); else section(tete, tete + 20, null, 'tableau'); } },
        { label: zone ? 'Effacer la zone' : 'Zone = sélection', fn: () => { if (zone) zone = null; else zoneSelection(); sale = true; majBarre(); } },
        { label: grand ? 'Pistes compactes' : 'Pistes hautes', fn: () => { grand = !grand; dispo(); limiterVue(); sale = true; } },
        ...(opt.menu ? opt.menu() : []),
      ];
      popAt({ x: clamp(r.left - rf.left + r.width / 2, 0, W), y: 0 }, items);
      if (pop) {      // sous la barre, dans le panneau (qui coupe ce qui dépasse) ; on fait défiler si c'est long
        const rr2 = racine.getBoundingClientRect(), top = r.bottom - rr2.top + 4;
        pop.style.top = top + 'px'; pop.style.maxHeight = Math.max(120, rr2.height - top - 6) + 'px'; pop.style.overflowY = 'auto'; pop.style.overscrollBehavior = 'contain';
        pop.style.left = clamp(r.right - rr2.left - pop.offsetWidth, 6, rr2.width - pop.offsetWidth - 6) + 'px';
      }
    }
    function zoneSelection() { const l = choisis(); if (l.length) { zone = { a: Math.min(...l.map(debut)), b: Math.max(...l.map(fin)) }; } else zone = { a: tete, b: tete + 10 }; }

    // ───── les états (d.type === 'etat') : une conduite de tableaux à fondu entrant et maintien ─────
    function etatsDe(piste) { return P.elements.filter((e) => estEtat(e) && (piste == null || e.piste === piste)).sort((a, b) => debut(a) - debut(b) || a.id - b.id); }
    // ce que montre la conduite à l'instant t : l'état en cours, le précédent, l'avancement du fondu (0..1)
    function lireEtats(t, piste) {
      const l = etatsDe(piste); let i = -1;
      for (let k = 0; k < l.length; k++) { if (debut(l[k]) <= t + 1e-9) i = k; else break; }
      if (i < 0) return { el: null, precedent: null, k: 0, style: 'coupe', local: 0, index: -1 };
      const el = l[i], f = Math.max(0, rep(el)), local = t - debut(el);
      const k = f > 0 && el.d.style !== 'coupe' ? clamp(local / f, 0, 1) : 1;
      return { el, precedent: i > 0 ? l[i - 1] : null, k, style: el.d.style || 'velours', local, index: i };
    }
    // l'état mélangé à l'instant t (etatDe(el) → dictionnaire, el.d.etat par défaut ; ETATS.transition s'il est là)
    function etatA(t, piste, o) {
      o = o || {}; const r = lireEtats(t, piste); if (!r.el) return null;
      const de = (el) => (el ? (o.etatDe ? o.etatDe(el) : opt.etatDe ? opt.etatDe(el) : el.d.etat) : null);
      const b = de(r.el), E = window.ETATS, regles = o.regles || opt.regles;
      if (r.k >= 1 || b == null) return b;
      if (!E) return r.k >= 0.5 || !r.precedent ? b : de(r.precedent);
      const a = r.precedent ? de(r.precedent) : null;
      return a == null ? E.assombrir(b, r.k, regles) : E.transition(a, b, r.k, r.style, regles);
    }
    // chaque état part quand le précédent (de la même piste) a fini son maintien
    function enchainer(piste, o) {
      const l = etatsDe(piste); if (l.length < 2) return;
      if (!(o && o.sansMemo)) memoriser();
      for (let i = 1; i < l.length; i++) { const p = l[i - 1], e = l[i], d0 = debut(p) + dureeEl(p); e.t = +(e.ancre === 'repere' ? d0 + rep(e) : d0).toFixed(3); }
      file = null; notifier('enchainer');
    }
    // régler un état ; maintienTemps : le maintien en temps musicaux (4, 8, 16), recalculé si le tempo change
    function reglerEtat(ids, patch, o) {
      const l = (Array.isArray(ids) ? ids : [ids]).map(parId).filter(estEtat); if (!l.length) return;
      if (!(o && o.sansMemo)) memoriser();
      const pistesTouchees = new Set();
      for (const e of l) {
        const d = Object.assign({}, e.d, patch);
        if (patch.maintien != null && patch.maintienTemps == null) delete d.maintienTemps;
        if (d.maintienTemps != null) { if (P.tempo) d.maintien = +(d.maintienTemps * 60 / P.tempo.bpm).toFixed(3); else delete d.maintienTemps; }
        if (d.fondu != null) d.fondu = Math.max(0, +d.fondu); if (d.maintien != null) d.maintien = Math.max(0, +d.maintien);
        e.d = d; pistesTouchees.add(e.piste);
      }
      const ench = o && o.enchainer != null ? o.enchainer : enchainerAuto;
      if (ench) for (const p of pistesTouchees) enchainer(p, { sansMemo: true });
      file = null; notifier('etat');
    }
    const caler = (ids, n) => reglerEtat(ids || [...sel], { maintienTemps: n });
    function recalerEtats() {
      if (!P.tempo) return; const pistesT = new Set();
      for (const e of P.elements) if (estEtat(e) && e.d.maintienTemps) { e.d = Object.assign({}, e.d, { maintien: +(e.d.maintienTemps * 60 / P.tempo.bpm).toFixed(3) }); pistesT.add(e.piste); }
      for (const p of pistesT) enchainer(p, { sansMemo: true });
    }

    // ───── tester une entrée, tout jouer, dupliquer le programme ─────
    function tester(id) {
      const e = parId(id); if (!e) return false;
      if (opt.tester) { try { opt.tester(e); } catch (err) { console.warn('compositeur : tester', err && err.message); } return true; }
      zone = { a: debut(e), b: fin(e) }; lire(null, { zone: true }); return true;
    }
    function toutJouer() {
      if (opt.toutJouer) { try { opt.toutJouer(); return; } catch (err) { console.warn(err); } }
      boucleOn = false; zone = null; lire(0);
    }
    function dupliquerProgramme(nom) {
      const base = P.titre || 'Programme';
      try { if (!sauvegardes().includes(base)) sauver(base); } catch (e) { /* rien */ }
      nom = String(nom || base + ' (copie)').slice(0, 60);
      memoriser(); P.titre = nom; const ok = sauver(nom); majTemps(); planifierListe();
      return ok ? nom : null;
    }

    // ───── copie HTML avec mon programme : le fichier autonome s'enregistre avec ses données et se rejoue ─────
    function enBase64(ab) { const o = new Uint8Array(ab); let s = ''; for (let i = 0; i < o.length; i += 0x8000) s += String.fromCharCode.apply(null, o.subarray(i, i + 0x8000)); return btoa(s); }
    function copieHTML(o) {
      o = o || {};
      if (!SOURCE) throw new Error('page illisible');
      const r = SOURCE.racine.cloneNode(true), corps = r.querySelector('body') || r, tete = r.querySelector('head') || r;
      // les scripts lus après ce fichier : repris de la page vivante, dans l'ordre (leur texte n'a pas changé)
      for (const sc of Array.from(document.scripts).slice(SOURCE.n)) {
        if (sc.id === 'cp-programme' || sc.id === 'cp-musique') continue;
        const c = document.createElement('script'); for (const at of Array.from(sc.attributes)) c.setAttribute(at.name, at.value);
        c.textContent = sc.textContent; corps.appendChild(c);
      }
      for (const x of Array.from(r.querySelectorAll('#cp-programme, #cp-musique'))) x.remove();
      const data = document.createElement('script'); data.type = 'application/json'; data.id = 'cp-programme'; data.setAttribute('data-cle', opt.cle);
      const prog = exporter(); prog.embarque = { quand: new Date().toISOString(), lecture: o.lecture !== false };
      data.textContent = JSON.stringify(prog).replace(/</g, '\\u003c');
      tete.insertBefore(data, tete.firstChild);
      let avecMusique = false;
      if (o.musique !== false && mus.octets && P.musique && P.musique.cle && mus.octets.byteLength < 24e6) {
        const m = document.createElement('script'); m.type = 'application/octet-stream'; m.id = 'cp-musique';
        m.setAttribute('data-cle', P.musique.cle); m.setAttribute('data-nom', P.musique.nom); m.setAttribute('data-type', mus.type || '');
        m.textContent = enBase64(mus.octets); tete.insertBefore(m, data.nextSibling); avecMusique = true;
      }
      return { html: '<!DOCTYPE html>\n' + r.outerHTML, avecMusique, autonome: !r.querySelector('script[src]') };
    }
    function telechargerHTML(o) {
      const c = copieHTML(o), b = new Blob([c.html], { type: 'text/html;charset=utf-8' }), u = URL.createObjectURL(b);
      const fichier = ((o && o.nom) || P.titre || 'programme').replace(/[^\p{L}\p{N} _-]+/gu, '').trim().replace(/\s+/g, '-') + '.html';
      if (window.SOCLE && window.SOCLE.exporter) { window.SOCLE.exporter(c.html, fichier, 'text/html'); URL.revokeObjectURL(u); }
      else { const a = document.createElement('a'); a.href = u; a.download = fichier; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
      return { taille: c.html.length, avecMusique: c.avecMusique, autonome: c.autonome };
    }
    function dlgCopieHTML() {
      const c0 = SOURCE && !SOURCE.racine.querySelector('script[src]');
      let avec = true;
      dialogue('Copie HTML avec mon programme', (c) => {
        const p = document.createElement('p'); p.textContent = 'Un seul fichier, à ouvrir sur n’importe quel appareil, sans réseau : « ' + P.titre + ' » s’y ouvre et se rejoue. Tu peux l’envoyer comme une photo.'; c.appendChild(p);
        if (!c0) { const p2 = document.createElement('p'); p2.textContent = 'Attention : cette page charge ses scripts à part ; la copie ne sera complète que depuis le fichier autonome.'; c.appendChild(p2); }
        if (mus.octets && P.musique && P.musique.cle) {
          const l = ligne(c, 'Musique', '<input type="checkbox" checked><span class="cp-info"></span>'); const i = l.querySelector('input');
          l.querySelector('.cp-info').textContent = 'inclure « ' + P.musique.nom + ' » (' + virg((mus.octets.byteLength / 1048576).toFixed(1)) + ' Mo)';
          i.onchange = () => { avec = i.checked; };
        } else if (P.musique && P.musique.appareil) { const p3 = document.createElement('p'); p3.textContent = 'La musique de l’appareil sera refabriquée à l’ouverture.'; c.appendChild(p3); }
      }, () => { try { const r = telechargerHTML({ musique: avec }); if (opt.bulle) opt.bulle('Copie enregistrée (' + virg((r.taille / 1048576).toFixed(1)) + ' Mo)'); } catch (e) { alerte('La copie n’a pas pu être faite : ' + (e && e.message)); } }, 'Enregistrer la copie');
    }

    // ───── la vue liste (« conduite ») : à la place de la frise (étroit) ou à côté (large) ─────
    const modeEffectif = () => (mode === 'liste' ? (racine.clientWidth >= 900 ? 'double' : 'liste') : 'frise');
    function appliquerMode() { const m = modeEffectif(); racine.classList.toggle('cp-mode-liste', m === 'liste'); racine.classList.toggle('cp-mode-double', m === 'double'); }
    function affichage(m) {
      if (m != null) { mode = m === 'liste' ? 'liste' : 'frise'; appliquerMode(); if (mode !== 'frise') majListe(); requestAnimationFrame(redim); if (bt.liste) majBarre(); if (opt.surAffichage) opt.surAffichage(modeEffectif()); }
      return modeEffectif();
    }
    function planifierListe() { if (mode === 'frise') return; clearTimeout(tListe); tListe = setTimeout(majListe, 80); }
    const fmtS = (x) => virg((Math.round(x * 100) / 100).toString()) + ' s';
    const nomPiste = (id) => { const p = opt.pistes.find((q) => q.id === id); return p ? p.nom : id; };
    function pastille(cv, e) {
      const c = cv.getContext('2d'), w = cv.width, h = cv.height, coul = couleurEl(e);
      c.clearRect(0, 0, w, h); c.fillStyle = '#05070d'; c.fillRect(0, 0, w, h);
      if (estEtat(e)) {
        const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, coul); g.addColorStop(1, '#05070d');
        c.fillStyle = g; c.globalAlpha = 0.9; c.beginPath(); c.moveTo(w * 0.12, h * 0.8); c.lineTo(w * 0.42, h * 0.22); c.lineTo(w * 0.88, h * 0.22); c.lineTo(w * 0.88, h * 0.8); c.closePath(); c.fill(); c.globalAlpha = 1;
        return true;
      }
      const img = opt.vignette ? opt.vignette(e) : null;
      if (img) { try { c.drawImage(img, 0, 0, w, h); return true; } catch (err) { /* pas prête */ } }
      c.fillStyle = coul; c.beginPath(); c.arc(w / 2, h / 2, w * 0.2, 0, TAU); c.fill();
      return !opt.vignette;
    }
    function reglagesEtat(e) {
      const box = document.createElement('div'); box.className = 'cp-lv-reg';
      const d = e.d, f = +d.fondu || 0;
      const sf = seg(box, 'Fondu', [[0, 'Coupe'], [0.75, '0,75 s'], [1.5, '1,5 s'], [3, '3 s'], [6, '6 s'], [12, '12 s']], [0, 0.75, 1.5, 3, 6, 12].reduce((a, x) => (Math.abs(x - f) < Math.abs(a - f) ? x : a), 0), (v) => reglerEtat(e.id, { fondu: v, style: v === 0 ? 'coupe' : (d.style === 'coupe' ? 'velours' : d.style || 'velours') }));
      void sf;
      const styles = window.ETATS ? window.ETATS.STYLES : [{ id: 'velours', nom: 'Velours' }, { id: 'lineaire', nom: 'Linéaire' }, { id: 'accelere', nom: 'Accéléré' }, { id: 'decelere', nom: 'Décéléré' }, { id: 'noir', nom: 'Passage au noir' }, { id: 'coupe', nom: 'Coupe franche' }];
      const ls = ligne(box, 'Style', '<select></select>'), so = ls.querySelector('select');
      for (const st of styles) { const op = document.createElement('option'); op.value = st.id; op.textContent = st.nom; so.appendChild(op); }
      so.value = d.style || 'velours'; so.onchange = () => reglerEtat(e.id, { style: so.value });
      if (P.tempo) {
        const n = d.maintienTemps || Math.round((+d.maintien || 0) / (60 / P.tempo.bpm));
        seg(box, 'Maintien', [[4, '4 t'], [8, '8 t'], [16, '16 t'], [32, '32 t']], d.maintienTemps || -1, (v) => caler([e.id], v));
        const lp = ligne(box, '', '<button class="cp-btn">− 1 t</button><button class="cp-btn">+ 1 t</button><span class="cp-info"></span>');
        lp.querySelectorAll('button')[0].onclick = () => caler([e.id], Math.max(1, n - 1)); lp.querySelectorAll('button')[1].onclick = () => caler([e.id], n + 1);
        lp.querySelector('span').textContent = (d.maintienTemps ? d.maintienTemps + ' temps · ' : '') + fmtS(+d.maintien || 0);
      } else {
        seg(box, 'Maintien', [[2, '2 s'], [4, '4 s'], [8, '8 s'], [16, '16 s']], [2, 4, 8, 16].find((x) => Math.abs(x - (+d.maintien || 0)) < 0.01) || -1, (v) => reglerEtat(e.id, { maintien: v }));
        const p = document.createElement('p'); p.textContent = 'Avec un tempo (menu, Tempo et musique), le maintien se cale en temps : 4, 8, 16.'; box.appendChild(p);
      }
      const le = ligne(box, 'Enchaîner', '<input type="checkbox"><span class="cp-info">la suite part à la fin de ce maintien</span>'), ce = le.querySelector('input');
      ce.checked = enchainerAuto; ce.onchange = () => { enchainerAuto = ce.checked; if (enchainerAuto) enchainer(e.piste); };
      const la = ligne(box, '', '');
      const mk = (lab, fn, cls) => { const b = document.createElement('button'); b.className = 'cp-btn' + (cls ? ' ' + cls : ''); b.textContent = lab; b.onclick = fn; la.appendChild(b); };
      mk('Tester', () => tester(e.id), 'cp-plein');
      mk('Renommer…', () => demanderTexte('Nom de l’entrée', d.nom || '', (v) => { if (v) reglerEtat(e.id, { nom: v.slice(0, 60) }, { enchainer: false }); }));
      mk('Dupliquer', () => { selection([e.id]); dupliquer(); if (enchainerAuto) enchainer(e.piste); });
      mk('Supprimer', () => { supprimer([e.id]); if (enchainerAuto) enchainer(e.piste); }, 'cp-fort');
      return box;
    }
    function majListe() {
      if (mode === 'frise') return;
      appliquerMode();
      const garde = lv.scrollTop; lv.innerHTML = ''; pastillesEnAttente = []; lvEnCours = '';
      const L2 = opt.libelles, entete = document.createElement('div'); entete.className = 'cp-lv-tete';
      const bj = document.createElement('button'); bj.className = 'cp-btn cp-plein'; bj.innerHTML = svg('lire') + 'Tout jouer'; bj.onclick = toutJouer; entete.appendChild(bj);
      const pv = pistesV();
      if (pv.length > 1) {
        const so = document.createElement('select'); so.setAttribute('aria-label', 'Piste');
        for (const [v, t] of [['', 'Toutes les pistes']].concat(pv.map((p) => [p.id, p.nom]))) { const op = document.createElement('option'); op.value = v; op.textContent = t; so.appendChild(op); }
        if (filtre && !pv.some((p) => p.id === filtre)) filtre = '';
        so.value = filtre; so.onchange = () => { filtre = so.value; majListe(); }; entete.appendChild(so);
      }
      const l = P.elements.filter((e) => !filtre || e.piste === filtre).sort((a, b) => debut(a) - debut(b) || a.id - b.id);
      const inf = document.createElement('span'); inf.className = 'cp-info'; inf.textContent = l.length + ' ' + (l.length > 1 ? L2.elements : L2.element); entete.appendChild(inf);
      lv.appendChild(entete);
      if (!l.length) { const v = document.createElement('div'); v.className = 'cp-lv-vide'; v.textContent = 'Rien encore. Reviens à la frise et double-touche une piste pour ajouter ' + (L2.element === 'pièce' ? 'une pièce' : 'un ' + L2.element) + '.'; lv.appendChild(v); }
      const frag = document.createDocumentFragment();
      l.forEach((e, i) => {
        const r = document.createElement('div'); r.className = 'cp-lv-l'; r.dataset.id = e.id; r.setAttribute('role', 'listitem'); r.setAttribute('aria-selected', sel.has(e.id));
        const n = document.createElement('span'); n.className = 'cp-lv-n'; n.textContent = i + 1;
        const t = document.createElement('span'); t.className = 'cp-lv-t'; t.innerHTML = '<span></span><small></small>'; t.firstChild.textContent = fmtT(debut(e), 1);
        t.lastChild.textContent = e.ancre === 'repere' && rep(e) > 0.05 ? L2.repere + ' ' + fmtT(e.t, 1) : (pv.length > 1 && !filtre ? (opt.pistes.find((p) => p.id === e.piste) || {}).court || '' : '');
        const cv = document.createElement('canvas'); cv.className = 'cp-lv-c'; cv.width = 68; cv.height = 68;
        if (!pastille(cv, e)) pastillesEnAttente.push({ cv, e });
        const x = document.createElement('div'); x.className = 'cp-lv-x'; x.innerHTML = '<b></b><small></small>';
        x.firstChild.textContent = nomEl(e) || L2.element;
        let det;
        if (estEtat(e)) det = (rep(e) > 0 ? 'fondu ' + fmtS(rep(e)) : 'coupe') + ' · maintien ' + (e.d.maintienTemps ? e.d.maintienTemps + ' t (' + fmtS(+e.d.maintien || 0) + ')' : fmtS(+e.d.maintien || 0));
        else det = (pv.length > 1 && filtre ? '' : nomPiste(e.piste) + ' · ') + '≈ ' + fmtS(Math.round(dureeEl(e) * 10) / 10);
        x.lastChild.textContent = det;
        const bt2 = document.createElement('button'); bt2.className = 'cp-b'; bt2.innerHTML = svg('tester'); bt2.title = 'Tester cette entrée'; bt2.setAttribute('aria-label', 'Tester « ' + (nomEl(e) || L2.element) + ' »');
        bt2.onclick = () => { selection([e.id]); tester(e.id); };
        r.append(n, t, cv, x, bt2);
        r.onclick = (ev) => {
          if (ev.target.closest('button')) return;
          if (modeChoix || ev.shiftKey || ev.ctrlKey || ev.metaKey) { if (sel.has(e.id)) sel.delete(e.id); else sel.add(e.id); selection([...sel]); return; }
          if (estEtat(e)) lvOuvert = lvOuvert === e.id && sel.has(e.id) ? null : e.id;
          selection([e.id]); if (!lecture) aller(debut(e));
          if (estEtat(e)) majListe();
        };
        frag.appendChild(r);
        if (estEtat(e) && lvOuvert === e.id && sel.has(e.id)) frag.appendChild(reglagesEtat(e));
      });
      lv.appendChild(frag);
      lv.scrollTop = garde;
      majListeTemps(true);
    }
    // la ligne en cours de lecture (une par piste : la dernière entrée commencée qui n'est pas finie)
    function majListeTemps(force) {
      if (mode === 'frise') return;
      const enCours = new Set();
      const parPiste = {};
      for (const e of P.elements) { const a = debut(e); if (a <= tete + 1e-6 && (fin(e) > tete || estEtat(e))) { const q = parPiste[e.piste]; if (!q || debut(q) <= a) parPiste[e.piste] = e; } }
      for (const k in parPiste) { const e = parPiste[k]; if (estEtat(e) ? true : fin(e) > tete) enCours.add(e.id); }
      const sig = [...enCours].sort().join(',');
      if (!force && sig === lvEnCours) return;
      lvEnCours = sig;
      let premier = null;
      for (const r of lv.querySelectorAll('.cp-lv-l')) { const on = enCours.has(+r.dataset.id); r.classList.toggle('cp-encours', on); if (on && !premier) premier = r; }
      if (lecture && premier && !force) { const rb = premier.getBoundingClientRect(), rl = lv.getBoundingClientRect(); if (rb.top < rl.top + 50 || rb.bottom > rl.bottom) lv.scrollTop += rb.top - rl.top - 60; }
    }

    // ───── la barre d'outils et les actions ─────
    const bt = {};
    function bouton(k, icone, titre, fn) { const b = document.createElement('button'); b.className = 'cp-b'; b.innerHTML = svg(icone); b.title = titre; b.setAttribute('aria-label', titre); b.onclick = fn; barre.appendChild(b); bt[k] = b; return b; }
    bouton('lire', 'lire', 'Lire (espace)', () => (lecture ? pause() : lire())).classList.add('cp-lire');
    bouton('debut', 'debut', 'Revenir au début', () => arreter()).classList.add('cp-large');
    const tps = document.createElement('div'); tps.className = 'cp-temps'; barre.appendChild(tps);
    bouton('boucle', 'boucle', 'Boucler la zone', () => { boucleOn = !boucleOn; if (boucleOn && !zone) zoneSelection(); majBarre(); sale = true; });
    bouton('aimant', 'aimant', 'Aimant (grille, repères)', () => { aimant = !aimant; majBarre(); });
    bouton('choix', 'plusieurs', 'Choisir plusieurs (tracer un rectangle)', () => { modeChoix = !modeChoix; majBarre(); });
    bouton('moins', 'moins', 'Voir plus de temps', () => zoomer(1 / 1.5)).classList.add('cp-large');
    bouton('plus', 'plus', 'Voir plus de détail', () => zoomer(1.5)).classList.add('cp-large');
    bouton('ajuster', 'ajuster', 'Tout le programme', () => ajusterVue()).classList.add('cp-large');
    bouton('annuler', 'annuler', 'Annuler', () => annuler());
    bouton('refaire', 'refaire', 'Refaire', () => refaire());
    bouton('liste', 'liste', 'Conduite : la liste des entrées', () => affichage(mode === 'liste' ? 'frise' : 'liste'));
    const esp = document.createElement('div'); esp.className = 'cp-espace'; barre.appendChild(esp);
    if (opt.barre) for (const b of opt.barre) barre.appendChild(b);
    bouton('menu', 'menu', 'Programme : ouvrir, enregistrer, exporter, tempo…', (e) => menuPrincipal(e.currentTarget));
    function majTemps() {
      const tot = dureeTotale();
      tps.innerHTML = '<span></span><small></small>'; tps.firstChild.textContent = fmtT(tete, 1);
      const sec = P.sections.find((s) => tete >= s.debut && tete < s.fin);
      tps.lastChild.textContent = (sec ? sec.nom + ' · ' : '') + fmtT(tot);
    }
    function majBarre() {
      bt.lire.innerHTML = svg(lecture ? 'pause' : 'lire'); bt.lire.title = lecture ? 'Pause (espace)' : 'Lire (espace)';
      bt.boucle.setAttribute('aria-pressed', boucleOn); bt.aimant.setAttribute('aria-pressed', aimant); bt.choix.setAttribute('aria-pressed', modeChoix);
      bt.annuler.disabled = !pile.length; bt.refaire.disabled = !redo.length; bt.liste.setAttribute('aria-pressed', mode === 'liste');
      majTemps();
    }
    function placerActions() {       // large : les actions dans la barre (la frise gagne une rangée) ; étroit : sous la frise
      const large = racine.clientWidth >= 1000;
      if (large && actionsEl.parentNode !== barre) { barre.replaceChild(actionsEl, esp); actionsEl.classList.add('cp-dans-barre'); }
      else if (!large && actionsEl.parentNode === barre) { barre.replaceChild(esp, actionsEl); racine.appendChild(actionsEl); actionsEl.classList.remove('cp-dans-barre'); }
    }
    function majActions() {
      const a = actionsEl; a.innerHTML = '';
      const n = sel.size, L2 = opt.libelles;
      const btn = (lab, fn, cls, dis, titre) => { const b = document.createElement('button'); b.className = 'cp-btn' + (cls ? ' ' + cls : ''); b.innerHTML = lab; b.disabled = !!dis; b.onclick = fn; if (titre) b.title = titre; a.appendChild(b); return b; };
      const info = (t) => { const s = document.createElement('span'); s.className = 'cp-info'; s.textContent = t; a.appendChild(s); };
      const hoteA = opt.actions ? opt.actions([...sel]) : [];
      if (n) {
        info(n + ' ' + (n > 1 ? L2.elements : L2.element));
        for (const h of hoteA.filter((x) => x.avant)) btn(h.label, h.fn, h.classe, h.dis, h.titre);
        const l = choisis(), tousRep = l.every((e) => e.ancre === 'repere'), tousDeb = l.every((e) => e.ancre !== 'repere');
        const s = document.createElement('div'); s.className = 'cp-seg'; s.title = 'Ce qui est calé sur l’instant';
        for (const [k, nom] of [['debut', L2.debut], ['repere', L2.repere]]) { const b = document.createElement('button'); b.textContent = 'à l’' + nom; b.dataset.ancre = k; b.setAttribute('aria-pressed', k === 'repere' ? tousRep : tousDeb); b.onclick = () => ancre(null, k); s.appendChild(b); }
        s.style.flex = 'none'; a.appendChild(s);
        btn('Copier', () => { copier(); if (opt.bulle) opt.bulle(presse.length + ' copié' + (presse.length > 1 ? 's' : '')); });
        btn('Dupliquer', () => dupliquer());
        if (n === 1 && !opt.sansBoutonTester) btn('Tester', () => tester([...sel][0]), '', false, 'Tester cette entrée');
        if (l.every(estEtat) && P.tempo) {
          const sm = document.createElement('div'); sm.className = 'cp-seg'; sm.title = 'Maintien, en temps'; sm.style.flex = 'none';
          for (const k of [4, 8, 16]) { const b = document.createElement('button'); b.textContent = k + ' t'; b.setAttribute('aria-pressed', l.every((e) => e.d.maintienTemps === k)); b.onclick = () => caler(null, k); sm.appendChild(b); }
          a.appendChild(sm);
        }
        if (n === 1 && !estEtat(l[0])) btn('Motif…', dlgMotif, '', false, 'Une salve : plusieurs tirs espacés');
        if (n > 1) btn('Étirer…', dlgEtirer);
        btn('Lire', () => { zoneSelection(); lire(null, { zone: true }); }, '', false, 'Lire la sélection');
        for (const h of hoteA.filter((x) => !x.avant)) btn(h.label, h.fn, h.classe, h.dis, h.titre);
        btn('Supprimer', () => supprimer(), 'cp-fort');
      } else {
        for (const h of hoteA.filter((x) => x.avant)) btn(h.label, h.fn, h.classe, h.dis, h.titre);
        if (presse.length) btn('Coller ici', () => coller(), '', false, 'Coller à la tête de lecture');
        for (const h of hoteA.filter((x) => !x.avant)) btn(h.label, h.fn, h.classe, h.dis, h.titre);
        if (P.elements.length) btn('Tout choisir', () => selection(P.elements.map((e) => e.id)));
        info(P.elements.length ? P.elements.length + ' ' + L2.elements + ' · ' + fmtT(dureeTotale()) : 'Double-touche une piste pour ajouter');
      }
    }
    function clavier(e) {
      if (!actif) return false;
      const k = e.key, c = e.ctrlKey || e.metaKey;
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return false;
      if (k === ' ') { lecture ? pause() : lire(); return true; }
      if (c && k.toLowerCase() === 'z') { e.shiftKey ? refaire() : annuler(); return true; }
      if (c && k.toLowerCase() === 'y') { refaire(); return true; }
      if (c && k.toLowerCase() === 'c') { copier(); return true; }
      if (c && k.toLowerCase() === 'v') { coller(); return true; }
      if (c && k.toLowerCase() === 'd') { dupliquer(); return true; }
      if (c && k.toLowerCase() === 'a') { selection(P.elements.map((x) => x.id)); return true; }
      if (k === 'Delete' || k === 'Backspace') { supprimer(); return true; }
      if (k === 'Home') { aller(0); return true; }
      if (k === 'ArrowLeft' || k === 'ArrowRight') { const s = (k === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? pasGrille().majeur : pasGrille().mineur); if (sel.size) deplacer(null, s); else aller(tete + s); return true; }
      if (k === 'Escape') { if (sel.size) { selection([]); return true; } }
      if (k === 'Enter' && sel.size === 1) { tester([...sel][0]); return true; }
      return false;
    }

    redim(); ajusterVue(); majBarre(); majActions();
    const api = {
      racine, maj, lire, pause, arreter, aller, temps: () => tete, enLecture: () => lecture,
      zone(a, b) { zone = a == null ? null : { a: Math.min(a, b), b: Math.max(a, b) }; sale = true; majBarre(); return zone; },
      boucle(on) { boucleOn = !!on; majBarre(); sale = true; },
      ajouter, modifier, supprimer, selection, copier, coller, dupliquer, deplacer, etirer, motif, ancre, marqueur, section, tempo,
      annuler, refaire, memoriser, exporter, importer, nouveau, sauver, charger, sauvegardes, oublier, reprendre, telecharger, ouvrirFichier, chargerMusique,
      debut, fin, repere: rep, tempsFort: temsFort, dureeTotale, parId, aimanter, pasGrille,
      get programme() { return P; },
      recalculer() { file = null; if (lecture) preparerFile(tete); sale = true; },
      redessiner() { sale = true; },
      activer(on) { actif = !!on; if (!on) { pause(); fermerPop(); fermerDialogue(); } else { redim(); sale = true; } },
      clavier, dialogue, alerte, fermerDialogue, ouvrirCote(on) { cote.classList.toggle('cp-ouvert', !!on); }, coteOuvert: () => cote.classList.contains('cp-ouvert'),
      etroit: () => etroit, majActions, ajusterVue, zoomer, voirDuree,
      vue: () => ({ pps: V.pps, t0: V.t0, y: V.y, W, H, L: Object.assign({}, L) }),
      xDe, tDe, boites: () => boites, _dessiner() { const t = performance.now(); dessiner(); return performance.now() - t; }, _etat: () => ({ pile: pile.length, redo: redo.length, presse: presse.length, zone, boucle: boucleOn, aimant, modeChoix }),
      FORMAT, GENRES, fmtT,
      // conduite et états (A3)
      affichage, majListe, lireEtats, etatA, etatsDe, enchainer, reglerEtat, caler, tester, toutJouer, dupliquerProgramme,
      estEtat, nom: nomEl, duree: dureeEl,
      copieHTML, telechargerHTML, embarque: () => embarque,
      // musique (A8, A4)
      musique: () => ({ nom: mus.nom, buffer: mus.buffer, duree: mus.duree, morceaux: mus.morceaux.length, pret: mus.pret === sigMus(P.musique), analyse: mus.analyse, pochette: mus.pochette, enPreparation: !!mus.prepa, enAnalyse: !!mus.enAnalyse }),
      restaurerMusique, analyserMusique, appliquerAnalyse, musiqueAppareil, sectionsAnalyse, tempsVrais: () => { const T = tempsVrais(); return T ? T.map((x) => x - decalVisuel()) : null; },
      ecouter(t) { if (t == null) musiqueStop(); else musiqueJouer(t); },
      audio, musiquesGardees: baseListe, oublierMusique: baseOublier,
    };
    return api;
  }
  window.COMPOSITEUR = { creer, FORMAT, VERSION, GENRES, fmtT, lireID3, compacter };
})();
