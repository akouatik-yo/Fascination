/* La Note qu'on peut ramasser — la console des résonances (une petite suite d'étapes, ou un enregistrement en direct)
   et le spectacle de douze minutes. Rien n'est filmé : les notes, les réglages et les préréglages sont rejoués sur
   les instruments, qui calculent en direct. Barre de voyage commune (brique voyage). */
(function () {
  'use strict';
  const CY = (window.CY = window.CY || {});
  const el = (b, c, t) => CY.el(b, c, t);
  const NOMS = { plaque: 'Plaque', cuve: 'Cuve', verre: 'Verres', flammes: 'Flammes', concert: 'Concert' };
  const hz = (f) => (f < 100 ? f.toFixed(1).replace('.', ',') : String(Math.round(f)));
  const gamme = (f) => 440 * Math.pow(2, Math.round(12 * Math.log2(f / 440)) / 12);

  // ───── les gestes au doigt : [t, instrument, type, x, y, doigt] ; x, y en fractions de la scène de l'instrument ─────
  const TYPES = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'];
  function lecteur(scene, liste) {
    let i = 0; const appuis = new Map();
    function envoyer(banc, type, x, y, doigt) {
      const hote = scene.querySelector('.cy-hote[data-banc="' + banc + '"]');
      if (!hote) return;
      const b = hote.getBoundingClientRect(), cx = b.left + x * b.width, cy = b.top + y * b.height;
      let cible = appuis.get(doigt);
      if (!cible) { const v = document.elementFromPoint(cx, cy); cible = v && hote.contains(v) ? v : hote.querySelector('canvas') || hote; }
      if (type === 'pointerdown') appuis.set(doigt, cible);
      cible.dispatchEvent(new PointerEvent(type, { pointerId: 9000 + doigt, clientX: cx, clientY: cy, bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerdown' || type === 'pointermove' ? 1 : 0, pressure: 0.5 }));
      if (type === 'pointerup' || type === 'pointercancel') appuis.delete(doigt);
      else appuis.set(doigt + '@', [banc, x, y]);
    }
    return {
      jusqu(t) { while (i < liste.length && liste[i][0] <= t) { const g = liste[i++]; envoyer(g[1], g[2], g[3], g[4], g[5]); } },
      // on ne laisse aucun doigt posé derrière soi
      lever() { for (const k of Array.from(appuis.keys())) if (typeof k === 'number') { const a = appuis.get(k + '@'); if (a) envoyer(a[0], 'pointercancel', a[1], a[2], k); appuis.delete(k); } },
    };
  }

  // un cœur tracé d'un trait, autour de la plaque : ce que dessinerait un doigt
  function coeur(app, debut, duree) {
    const inst = app.instance, c = inst.cadre ? inst.cadre() : null, hote = app.scene.querySelector('.cy-hote[data-banc="plaque"]');
    if (!c || !hote) return [];
    const L = hote.clientWidth, H = hote.clientHeight, cx = c.x + c.l / 2, cy = c.y + c.h * 0.48, R = Math.min(c.l, c.h) * 0.37, l = [];
    for (let k = 0; k <= 100; k++) {
      const a = (k / 100) * Math.PI * 2, x = 16 * Math.sin(a) ** 3, y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
      l.push([debut + (duree * k) / 100, 'plaque', k === 0 ? 'pointerdown' : 'pointermove', (cx + (x / 16.5) * R) / L, (cy + ((y - 2.5) / 16.5) * R) / H, 1]);
    }
    const f = l[l.length - 1];
    l.push([debut + duree + 0.05, 'plaque', 'pointerup', f[3], f[4], 1]);
    return l;
  }

  // ───── le spectacle : quatre actes et un final ─────
  // note : une fréquence, { cran: 0..1 } (parmi les résonances de l'instrument), { vers: f } (la plus proche),
  //        { de, a } (balayage sur la durée), ou rien (le préréglage choisit). chez : réglages d'instruments.
  function spectacle() {
    const P = (note, duree, plus) => Object.assign({ banc: 'plaque', note, duree }, plus);
    const E = (prereglage, duree, plus) => Object.assign({ banc: 'cuve', prereglage, duree }, plus);
    const V = (duree, plus) => Object.assign({ banc: 'verre', duree, chez: { verre: { auto: true } } }, plus);
    const F = (prereglage, duree, plus) => Object.assign({ banc: 'flammes', prereglage, duree }, plus);
    const S = (note, duree, plus) => Object.assign({ banc: 'concert', note, duree }, plus);
    return [
      // I. graves et grains
      P({ cran: 0.08 }, 24, { prereglage: 0, titre: 'I. Graves et grains', sous: 'La terre écoute la première' }),
      P({ cran: 0.2 }, 16), P({ cran: 0.32 }, 16), P({ cran: 0.45 }, 18, { prereglage: 1 }), P({ cran: 0.6 }, 18),
      // la plaque qu'on dessine : un cœur se trace, l'outil la découpe, et elle trouve sa propre note
      P(null, 26, { dessin: true, titre: 'Dessine ta plaque', sous: 'Elle se découpe, puis elle chante' }),
      P({ cran: 0.28 }, 22, { prereglage: 2, regles: { vue: 'perspective' } }),
      P({ cran: 0.42 }, 16, { regles: { vue: 'dessus', loupe: true } }),
      P({ cran: 0.7 }, 18, { prereglage: 3, regles: { loupe: false } }),
      P({ de: 180, a: 900 }, 16),
      // II. rythmes et eau
      E(0, 24, { titre: 'II. Rythmes et eau', sous: 'La même secousse, des mandalas' }),
      E(1, 22, { rythme: { periode: 8, creux: 0.15 } }), E(2, 20), E(3, 20, { regles: { vue: 'oblique' } }),
      E(4, 20, { regles: { vue: 'dessus' }, rythme: { periode: 6, creux: 0 } }), E(5, 20), E(6, 18, { regles: { vue: 'rasante' } }), E(7, 20, { regles: { vue: 'oblique' } }),
      // III. verres et ondes lumineuses
      V(26, { prereglage: 0, titre: 'III. Verres et ondes lumineuses', sous: 'Un doigt invisible sur le cristal' }),
      V(24, { prereglage: 1 }), S(null, 26, { pres: 'verre', chez: { verre: { auto: true } } }), S(null, 22, { pres: 'flammes', chez: { verre: { auto: true } }, accorde: true }),   // le tube s'allonge jusqu'à répondre au cristal
      F('collines', 18, { chez: { verre: { auto: false } } }), F('grande', 14), F('dentelle', 14), F('nu', 20), F('ouvert', 16),
      // IV. le dialogue signé : le sable pose une note, le feu répond, puis l'inverse
      P({ vers: 358 }, 14, { titre: 'IV. Le sable et le feu', sous: 'Un dialogue : chacun répond avec sa matière' }),
      F('collines', 9, { note: { vers: 358 } }), P({ vers: 440 }, 13), F('collines', 9, { note: { vers: 430 } }),
      P({ vers: 560 }, 13), F('collines', 9, { note: { vers: 502 } }), F('collines', 7, { note: { vers: 287 } }), P({ vers: 290 }, 14),
      S({ vers: 358 }, 18, { pres: null }),
      // final
      S(220, 18, { pres: null, titre: 'Final', sous: 'La même note, quatre réponses' }), S(440, 18, { pres: 'plaque' }), S({ de: 880, a: 110 }, 20, { pres: null }),
      S(null, 14, { amplitude: 0, titre: 'Silence', sous: 'Le sable garde la figure' }),
    ];
  }

  CY.console = function (app) {
    const noyau = CY.noyau;
    const coffre = window.COFFRE ? window.COFFRE.creer({ cle: 'cymatique-suites', version: 1 }) : null;
    let suite = [], enGamme = false, voyage = null, joue = [], etape = -1, depart = 440, dernierGeste = 0, pris = null, avantVoyage = null, gestes = null, dessin = null;
    let rec = null;                                     // enregistrement en direct

    const vue = el('section', 'cy-carnet cy-console'); vue.hidden = true; vue.setAttribute('role', 'dialog'); vue.setAttribute('aria-label', 'Console des résonances');
    const puce = el('div', 'cy-puce cy-rec'); puce.hidden = true;
    const pt = el('i'), pl = el('div'), pb = el('button', null, 'Arrêter'); pb.type = 'button';
    pl.append(el('span', null, 'Enregistrement'), el('small', null, 'notes, instruments et réglages'));
    pb.onclick = () => finirEnregistrement();
    puce.append(pt, pl, pb);
    app.racine.append(vue, puce);

    const valeurs = (inst) => {
      const o = {};
      try { for (const r of inst.reglages()) if (r.type !== 'action') o[r.cle] = r.valeur; } catch (e) { console.error(e); }
      return o;
    };
    function regler(inst, regles) {
      if (!regles) return;
      let maintenant = valeurs(inst);
      for (const cle in regles) {
        if (maintenant[cle] === regles[cle] || !(cle in maintenant)) continue;
        try { inst.regler(cle, regles[cle]); } catch (e) { console.error(e); }
        maintenant = valeurs(inst);
      }
    }
    // les résonances d'un instrument, ramenées sur la molette
    function crans(inst) {
      let l = [];
      try { l = (inst.resonances && inst.resonances()) || []; } catch (e) { console.error(e); }
      const out = [];
      for (const r of l) {
        const f = r.freq * Math.pow(2, -CY.octaves(r.freq, { min: 90, max: 1400 }));
        if (CY.octaves(f, inst.plage) === Math.round(Math.log2(r.freq / f))) out.push({ freq: f, force: r.force == null ? 0.6 : r.force });
      }
      return out.filter((r) => r.force > 0.15 && r.freq <= 1600).sort((a, b) => a.freq - b.freq);
    }
    function frequence(note, inst) {
      if (note == null) return null;
      if (typeof note === 'number') return note;
      const l = crans(inst);
      if (note.cran != null) return l.length ? l[Math.round(note.cran * (l.length - 1))].freq : 150 * Math.pow(2, note.cran * 3);
      if (note.vers != null) { let m = note.vers, d = 0.25; for (const r of l) { const x = Math.abs(Math.log2(r.freq / note.vers)); if (x < d) { d = x; m = r.freq; } } return m; }
      return note.de;
    }

    // entrer dans une étape : l'instrument, ses réglages, son préréglage, la note visée
    function entrer(s) {
      if (gestes) gestes.lever();
      gestes = s.gestes && s.gestes.length ? lecteur(app.scene, s.gestes) : null;
      app.ouvrir(s.banc);
      const inst = app.instance;
      let tracer = null;
      depart = noyau.molette.freq;
      for (const id in s.chez || {}) { const r = app.instanceDe(id); if (r && !r.def.bouchon) regler(r.inst, s.chez[id]); }
      if (s.prereglage != null) {
        try {
          const l = inst.prereglages(), p = typeof s.prereglage === 'number' ? l[s.prereglage % l.length] : l.find((x) => x.id === s.prereglage);
          if (p) inst.appliquer(p.id);
        } catch (e) { console.error(e); }
      }
      if (s.banc === 'concert' && inst.rapprocher) inst.rapprocher(s.pres || null);
      regler(inst, s.regles);
      if (s.dessin) { try { inst.regler('dessiner', true); tracer = 1.4; } catch (e) { console.error(e); } }
      dessin = tracer;
      const f = frequence(s.note, inst);
      pris = f == null ? null : { f, f1: s.note && s.note.a != null ? s.note.a : null, joue: 0 };
      noyau.regler({ active: true, amplitude: s.amplitude != null ? s.amplitude : 0.75 });
      app.noteChoisie();
    }
    function appliquer(etat, info) {
      const s = joue[info.index];
      if (!s || !app.instance) return;
      if (info.index !== etape) { etape = info.index; entrer(s); }
      const local = info.local;
      // le trait se prépare quand la plaque s'est mise à plat, puis se rejoue comme un doigt
      if (dessin != null && local >= dessin) { gestes = lecteur(app.scene, coeur(app, local, 4)); dessin = null; }
      if (gestes) gestes.jusqu(local);
      if (s.piste) {                                    // une prise en direct : on rejoue la courbe et les gestes
        let p = s.piste[0];
        for (const q of s.piste) { if (q[0] > local) break; p = q; }
        if (p) noyau.regler({ freq: p[1], amplitude: p[2], active: p[2] > 0 });
        for (let i = pris ? pris.joue : 0; i < (s.commandes || []).length && s.commandes[i][0] <= local; i++) {
          regler(app.instance, { [s.commandes[i][1]]: s.commandes[i][2] });
          if (!pris) pris = { joue: 0 };
          pris.joue = i + 1;
        }
      } else if (pris && pris.f != null) {
        if (pris.f1 != null) noyau.regler({ freq: pris.f * Math.pow(pris.f1 / pris.f, Math.min(1, local / s.duree)) });
        else {
          const g = s.transition === 'franc' ? 1 : Math.min(1, local / 2.2), k = g * g * (3 - 2 * g);
          if (!pris.fini) { noyau.regler({ freq: depart * Math.pow(pris.f / depart, k) }); pris.fini = g >= 1; }   // jusqu'au bout, même si les images sont lentes
        }
      }
      if (s.accorde && local > 3 && (!pris || !pris.accorde)) {
        const r = app.instanceDe('flammes'), M = CY.bancs.flammes && CY.bancs.flammes.modele;
        if (r && M) {
          const c = M.GAZ[r.inst.etat().gaz].c, f = noyau.note.freq * Math.pow(2, CY.octaves(noyau.note.freq, r.inst.plage));
          const n = Math.max(1, Math.round((2 * 1.8 * f) / c));
          r.inst.regler('L', (n * c) / (2 * f));
        }
        pris = Object.assign(pris || { joue: 0 }, { accorde: true });
      }
      if (s.rythme) {
        const ph = (local % s.rythme.periode) / s.rythme.periode, base = s.amplitude != null ? s.amplitude : 0.8;
        noyau.regler({ amplitude: ph < 0.66 ? base : base * s.rythme.creux });
      }
      if (info.t - dernierGeste > 2.5 || info.t < dernierGeste) { dernierGeste = info.t; if (!CY.son.muet) noyau.geste(); }
    }

    function lancer(liste, nom, vitesse) {
      if (!window.VOYAGE || !window.ETATS) { app.dire('Le spectacle n’est pas disponible ici.'); return false; }
      if (!liste.length) { app.dire('La suite est vide : ajoute d’abord un moment.'); return false; }
      arreter(); fermer();
      joue = liste.filter((s) => s.banc === 'concert' || CY.bancs[s.banc]);
      etape = -1; dernierGeste = 0;
      avantVoyage = { freq: noyau.molette.freq, amplitude: noyau.molette.amplitude, active: noyau.molette.active };
      const tableaux = joue.map((s, i) => ({ id: 'e' + i, titre: s.titre || '', sous: s.sous || '', etat: {}, fondu: Math.min(2, s.duree / 3), maintien: s.duree - Math.min(2, s.duree / 3) }));
      voyage = window.VOYAGE.creer({
        hote: app.racine, nom: 'La Note qu’on peut ramasser', album: nom, tableaux: () => tableaux, appliquer, boucle: false, vitesse: vitesse || 1,
        surDebut: () => { app.racine.classList.add('cy-spectacle'); app.retailler(); },
        surFin: () => {
          if (gestes) gestes.lever();
          gestes = null; dessin = null;
          app.racine.classList.remove('cy-spectacle');
          app.retailler();
          const r = app.instanceDe('verre'); if (r && !r.def.bouchon) regler(r.inst, { auto: false });
          if (avantVoyage) noyau.regler({ amplitude: avantVoyage.amplitude, active: true });
          app.noteChoisie();
          const v = voyage; voyage = null; if (v) setTimeout(() => v.detruire(), 0);
        },
      });
      app.tiroir(false);
      noyau.geste();
      return voyage.demarrer();
    }
    function arreter() { if (voyage) voyage.arreter(); }

    // ───── la suite composée à la main ─────
    function moment() {
      const banc = app.courant, inst = app.instance;
      if (!inst || inst.bouchon) return;
      const f = enGamme ? gamme(noyau.note.freq) : noyau.note.freq;
      const s = { banc, duree: 12, note: +f.toFixed(2), amplitude: +noyau.molette.amplitude.toFixed(2), transition: 'glisse' };
      if (banc === 'concert') s.pres = inst.proche || null; else s.regles = valeurs(inst);
      suite.push(s);
      dessiner();
    }
    function noter(e) {
      if (!rec || !e.isTrusted) return;
      const s = rec.courante, hote = e.target.closest && e.target.closest('.cy-hote');
      if (!s || !hote) return;
      if (e.type === 'pointerdown') rec.doigts.set(e.pointerId, { banc: hote.dataset.banc, n: ++rec.n, hote, t: -1 });
      const d = rec.doigts.get(e.pointerId);
      if (!d) return;
      const t = +(rec.t - s.t0).toFixed(3);
      if (e.type === 'pointermove' && t - d.t < 0.016 && d.t >= 0) return;      // soixante points par seconde suffisent
      d.t = t;
      const b = d.hote.getBoundingClientRect();
      s.gestes.push([t, d.banc, e.type, +((e.clientX - b.left) / b.width).toFixed(4), +((e.clientY - b.top) / b.height).toFixed(4), d.n]);
      if (e.type === 'pointerup' || e.type === 'pointercancel') rec.doigts.delete(e.pointerId);
    }
    function commencerEnregistrement() {
      fermer();
      rec = { t: 0, pas: 0, etapes: [], courante: null, vus: null, doigts: new Map(), n: 0 };
      for (const type of TYPES) app.scene.addEventListener(type, noter, true);
      puce.hidden = false;
    }
    function finirEnregistrement() {
      if (!rec) return;
      for (const type of TYPES) app.scene.removeEventListener(type, noter, true);
      for (const s of rec.etapes) s.duree = Math.max(2, Math.round(s.duree * 10) / 10);
      suite = suite.concat(rec.etapes.filter((s) => s.piste && s.piste.length));
      rec = null; puce.hidden = true;
      ouvrir();
    }
    function image(dt) {
      if (!rec || !app.instance || app.instance.bouchon) return;
      rec.t += dt; rec.pas += dt;
      let s = rec.courante;
      if (!s || s.banc !== app.courant) {
        s = rec.courante = { banc: app.courant, duree: 0, t0: rec.t, piste: [], commandes: [], gestes: [], transition: 'glisse' };
        if (s.banc === 'concert') s.pres = app.instance.proche || null; else s.regles = valeurs(app.instance);
        rec.etapes.push(s); rec.vus = valeurs(app.instance); rec.pas = 1;
      }
      const t = +(rec.t - s.t0).toFixed(2), m = noyau.molette, f = +noyau.note.freq.toFixed(2), a = m.active ? +m.amplitude.toFixed(2) : 0;
      const dernier = s.piste[s.piste.length - 1];
      if (!dernier || (t - dernier[0] > 0.08 && (Math.abs(f - dernier[1]) > 0.05 || a !== dernier[2]))) s.piste.push([t, f, a]);
      s.duree = t;
      if (rec.pas > 0.3) {
        rec.pas = 0;
        const v = valeurs(app.instance);
        for (const cle in v) if (v[cle] !== rec.vus[cle]) s.commandes.push([t, cle, v[cle]]);
        rec.vus = v;
      }
      if (rec.t > 600) finirEnregistrement();
    }

    function fermer() { vue.hidden = true; app.racine.classList.remove('cy-avec-carnet'); }
    function ouvrir() { app.tiroir(false); vue.hidden = false; app.racine.classList.add('cy-avec-carnet'); dessiner(); }
    const action = (nom, fn) => { const b = el('button', 'cy-bouton', nom); b.type = 'button'; b.onclick = fn; return b; };
    const petit = (signe, nom, fn) => { const b = el('button', 'cy-rond', signe); b.type = 'button'; b.setAttribute('aria-label', nom); b.onclick = fn; return b; };
    const minutes = (s) => Math.floor(s / 60) + ' min ' + String(Math.round(s % 60)).padStart(2, '0');

    async function dessiner() {
      const gardees = coffre ? await coffre.liste() : [];
      vue.textContent = '';
      const tete = el('header');
      tete.append(petit('✕', 'Fermer la console', fermer), el('h2', null, 'Console des résonances'));
      const corps = el('div', 'cy-corps');
      const grand = action('Lancer le spectacle · ' + minutes(spectacle().reduce((n, s) => n + s.duree, 0)), () => lancer(spectacle(), 'Le spectacle'));
      grand.classList.add('cy-grand');
      corps.appendChild(grand);
      corps.appendChild(el('h3', null, 'Ta suite' + (suite.length ? ' · ' + minutes(suite.reduce((n, s) => n + s.duree, 0)) : '')));
      if (!suite.length) corps.appendChild(el('p', 'cy-vide', 'Règle un instrument comme il te plaît, puis ajoute le moment. Ou enregistre en direct ce que tu joues à la molette et dans les réglages.'));
      const liste = el('ol', 'cy-etapes');
      suite.forEach((s, i) => {
        const li = el('li');
        const nom = el('button', 'cy-etape-nom'); nom.type = 'button';
        nom.append(el('strong', null, NOMS[s.banc] + (s.piste ? ' · en direct' : ' · ' + hz(s.note) + ' Hz')), el('small', null, s.piste ? s.commandes.length + ' réglage(s), ' + (s.gestes || []).filter((g) => g[2] === 'pointerdown').length + ' geste(s)' : s.transition === 'franc' ? 'arrivée franche' : 'arrivée glissée'));
        nom.onclick = () => { if (!s.piste) { s.transition = s.transition === 'franc' ? 'glisse' : 'franc'; dessiner(); } };
        const duree = el('span', 'cy-duree', Math.round(s.duree) + ' s');
        li.append(nom,
          petit('−', 'Plus court', () => { s.duree = Math.max(4, s.duree - 4); dessiner(); }), duree,
          petit('+', 'Plus long', () => { s.duree = Math.min(180, s.duree + 4); dessiner(); }),
          petit('↑', 'Monter', () => { if (i) { suite.splice(i - 1, 0, suite.splice(i, 1)[0]); dessiner(); } }),
          petit('✕', 'Retirer', () => { suite.splice(i, 1); dessiner(); }));
        liste.appendChild(li);
      });
      corps.appendChild(liste);
      const a = el('div', 'cy-actions');
      const g = action('Notes de la gamme', () => { enGamme = !enGamme; dessiner(); }); g.setAttribute('aria-pressed', String(enGamme));
      a.append(action('Ajouter ce moment', moment), action('Enregistrer en direct', commencerEnregistrement), g);
      corps.appendChild(a);
      const b = el('div', 'cy-actions');
      const fichier = el('input'); fichier.type = 'file'; fichier.accept = '.json,application/json'; fichier.hidden = true;
      fichier.onchange = async () => {
        if (!fichier.files[0] || !coffre) return;
        try { await coffre.importer(fichier.files[0]); app.dire('Suite reprise.'); dessiner(); }
        catch (e) { console.error(e); app.dire('Ce fichier n’est pas une suite de cette application.'); }
      };
      if (suite.length) {
        b.append(action('Jouer ma suite', () => lancer(suite, 'Ma suite')));
        if (coffre) b.append(action('Garder', async () => { await coffre.sauver(null, { suite }, { nom: 'Suite de ' + minutes(suite.reduce((n, s) => n + s.duree, 0)) }); app.dire('Suite gardée.'); dessiner(); }));
      }
      if (coffre) {
        if (gardees.length) b.append(action('Emporter mes suites', () => coffre.exporter()));
        b.append(action('Reprendre un fichier', () => fichier.click()), fichier);
      }
      corps.appendChild(b);
      if (gardees.length) {
        corps.appendChild(el('h3', null, 'Suites gardées'));
        const l = el('div', 'cy-actions');
        for (const c of gardees) l.appendChild(action(c.nom, async () => { const x = await coffre.lire(c.id); if (x) { suite = x.donnees.suite || []; dessiner(); } }));
        corps.appendChild(l);
      }
      vue.append(tete, corps);
    }
    if (window.SOCLE && SOCLE.retour) SOCLE.retour.ajouter(() => { if (vue.hidden) return false; fermer(); return true; });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && !vue.hidden) fermer(); });

    return {
      ouvrir, fermer, image, lancer, arreter, spectacle: (vitesse) => lancer(spectacle(), 'Le spectacle', vitesse), etapes: spectacle, moment,
      get suite() { return suite; }, get voyage() { return voyage; }, get ouvert() { return !vue.hidden; },
    };
  };
})();
