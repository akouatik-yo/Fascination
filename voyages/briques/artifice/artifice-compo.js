/* Voyages — briques/artifice · le compositeur des feux (liaison entre compositeur.js et le moteur)
   ARTIFICE_COMPO.creer({ M, V, AB, scene, panneau, page }) → { comp, activer(on), plein(on), mesures(), exemple(i), depuisBac(), depuisSpectacle(), … }
   - un élément du programme : { t, piste: 'ciel'|'barge'|'barque'|'libre', ancre: 'debut'|'repere', d: { piece, placement } }
     où piece est un identifiant du magasin (ou une description complète) et placement { u, z, hauteur, couleurs, calibre, densite } ;
     c'est un « cue » du spectacle : [t d'allumage, piece, Object.assign({ poste: piste }, placement)] ;
   - le repère d'un élément est son premier éclat (ARTIFICE_PIECES.premierEffet du placement FINAL, M.placement) : caler
     « à l'éclat » fait partir la pièce d'autant plus tôt ; la durée vient de ARTIFICE_PIECES.duree ;
   - l'espace : la vue de face (toucher le ciel ou l'eau de la scène pour placer la pièce choisie), une vue de plan
     (largeur × profondeur), les postes (ciel derrière la forêt, barges à 76 m, barques de la photo, position libre) ;
   - la lecture : comp.maj(dt) à chaque pas du moteur, AVANT la simulation ; un élément part avec un retard < dt
     (la simulation le place au 1/50 s près) ; un saut de la tête rejoue sans bruit les 8 dernières secondes ;
   - la lecture en plein écran : la scène reprend tout l'écran, l'interface s'efface. */
(function () {
  'use strict';
  const POSTES = [
    { id: 'ciel', nom: 'Ciel', court: 'Ciel', haut: 'G', bas: 'D' },
    { id: 'barge', nom: 'Barges', court: 'Barges', haut: 'G', bas: 'D' },
    { id: 'barque', nom: 'Barques', court: 'Barq.', haut: 'G', bas: 'D' },
    { id: 'libre', nom: 'Libre', court: 'Libre', haut: 'G', bas: 'D', facultative: true },
  ];
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const virg = (s) => String(s).replace('.', ',');
  const AERIENS = { bombe: 1, salve: 1, fusee: 1 };
  const GRANDES = { mine: 1, comete: 1, chandelle: 1, batterie: 1, rampe: 1, cascade: 1, lance: 1, roue: 1, tourbillon: 1, girandole: 1 };

  function creer(cx) {
    const { M, V, AB, scene, panneau, page } = cx;
    const PZ = window.ARTIFICE_PIECES, MAG = window.ARTIFICE_MAGASIN, C = window.ARTIFICE_COULEURS;
    const desc = (d) => (d && typeof d.piece === 'object' && d.piece ? d.piece : MAG.PAR_ID[d && d.piece] || MAG.PAR_ID.pivoine);
    const normCache = new Map();
    function norm(d) {
      const k = (typeof d.piece === 'string' ? d.piece : JSON.stringify(d.piece)) + '|' + ((d.placement && d.placement.calibre) || '');
      let n = normCache.get(k);
      if (!n) { const p = desc(d); n = PZ.normaliser(Object.assign({}, p, d.placement && d.placement.calibre ? { calibre: d.placement.calibre } : {})); n.__norm = true; normCache.set(k, n); if (normCache.size > 600) normCache.clear(); }
      return n;
    }
    const typeDe = (d) => norm(d).type;
    const aerien = (d) => !!AERIENS[typeDe(d)];
    const posteParDefaut = (id) => { const t = PZ.normaliser(MAG.PAR_ID[id] || MAG.PAR_ID.pivoine).type; return AERIENS[t] ? 'ciel' : GRANDES[t] ? 'barge' : 'barque'; };
    const nomPiece = (d) => (desc(d).nom || 'pièce');
    // le placement complet d'un élément pour la vue actuelle (celui que l'interprète recevra)
    const placementDe = (el, extra) => Object.assign({}, el.d.placement || {}, { poste: el.piste }, extra || {});
    // géométrie (repère et durée) mise en cache par élément ; recalculée si l'élément ou la vue changent
    const geo = new Map();
    let vueId = -1;
    function g(el) {
      const v = M.vue(); if (v && v.id !== vueId) { vueId = v.id; geo.clear(); if (comp) comp.recalculer(); }
      const sig = el.piste + JSON.stringify(el.d);
      let r = geo.get(el.id);
      if (!r || r.sig !== sig) {
        const n = norm(el.d), q = M.placement(n, placementDe(el));
        r = { sig, rep: PZ.premierEffet(n, q), dur: PZ.duree(n, q) };
        geo.set(el.id, r);
      }
      return r;
    }
    function couleurCss(d) {
      const c = (d.placement && d.placement.couleurs) || desc(d).couleurs || ['or'];
      const k = c[0]; if (k === 'arcenciel' || k === 'hasard') return '#e7a6ff';
      return C.SELS[k] ? C.SELS[k].css : '#ffd27a';
    }

    // ───── la mesure des calages : chaque élément joué note l'instant attendu de son premier effet (temps de la simulation) ─────
    const mesures = [];
    let mesurer = false;

    // ───── le compositeur générique ─────
    const cote = document.createElement('div'); cote.className = 'compo-cote';
    const bPlein = document.createElement('button'); bPlein.className = 'cp-b cp-large'; bPlein.title = 'Lecture en plein écran'; bPlein.setAttribute('aria-label', 'Lecture en plein écran');
    bPlein.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/><path d="M10 9.5v5l4-2.5z" fill="currentColor"/></svg>';
    let pieceCour = 'pivoine';
    let comp = null;
    comp = window.COMPOSITEUR.creer({
      hote: panneau, pistes: POSTES, disposition: 'espace', cle: 'voyages-artifice-compo', cote, barre: [bPlein],
      libelles: { repere: 'éclat', debut: 'allumage', element: 'pièce', elements: 'pièces' },
      espace: { lire: (d) => (d.placement && d.placement.u) || 0, ecrire: (d, s) => { d.placement = Object.assign({}, d.placement, { u: +s.toFixed(3) }); return d; } },
      duree: (el) => g(el).dur, repere: (el) => g(el).rep,
      nom: (el) => nomPiece(el.d), couleur: (el) => couleurCss(el.d),
      vignette: (el) => { const p = el.d.placement || {}; return V.obtenir(el.d.piece, { couleurs: p.couleurs, calibre: p.calibre }, () => comp && comp.redessiner()); },
      accepte: (el, piste) => !(aerien(el.d) && (piste === 'barge' || piste === 'barque')),
      retardSon: () => 580 / 343,
      jouer(el, o) {
        const r = (o && o.retard) || 0;
        const q = placementDe(el, { retard: r > 1e-4 ? r : undefined });
        if (mesurer && el.ancre === 'repere') {
          const m = { id: el.id, nom: nomPiece(el.d), attendu: M.sim.t + r + g(el).rep, reel: null, voulu: el.t };
          q.surEclat = (t) => { m.reel = t; }; mesures.push(m);
        }
        M.tirerPiece(desc(el.d), q);
      },
      aller(t, actifs) { reconstruire(t, actifs); },
      ajouterIci(t, piste, s) { ajouterPiece(pieceCour, { t, piste, u: s }); },
      surChange(r) { if (r !== 'glisser') planifierCote(); else majCoteLeger(); },
      surSelection() { majCote(); },
      surLecture(e) { V.suspendre(e === 'lecture'); if (e === 'fin' && plein) finPlein(); majMini(); },
      surTemps() { if (plein) majMini(); },
      surDoubleToucher(el) { comp.ouvrirCote(true); void el; },
      surAppuiLong() { comp.ouvrirCote(true); },
      actions(sel) {
        const l = [];
        if (sel.length) {
          if (comp && comp.etroit()) l.push({ label: 'Réglages', fn: () => comp.ouvrirCote(true), classe: 'cp-plein', avant: true });
          l.push({ label: 'Aperçu', fn: () => apercu(sel), titre: 'Tirer maintenant, sans toucher au programme', avant: true });
        } else {
          l.push({ label: '+ ' + (MAG.PAR_ID[pieceCour] || {}).nom, fn: () => ajouterPiece(pieceCour, {}), classe: 'cp-plein', titre: 'Ajouter la pièce à la tête de lecture', avant: true });
          l.push({ label: 'Choisir la pièce…', fn: () => choisirPiece((id) => { pieceCour = id; comp.majActions(); }), avant: true });
          l.push({ label: 'Plein écran', fn: () => lancerPlein() });
        }
        return l;
      },
      menu: () => [
        { label: 'Exemples…', fn: dlgExemples },
        { label: 'Importer le bac à sable', fn: depuisBac },
        { label: 'Partir du spectacle automatique', fn: depuisSpectacle },
      ],
      exemples: () => (window.ARTIFICE_COMPO_EXEMPLES || []).map((x, i) => ({ titre: x.titre, sous: x.sous, ouvrir: () => exemple(i) })),
      bulle: page.bulle,
    });
    bPlein.onclick = () => lancerPlein();

    // ───── reconstruire la scène à l'instant t (saut de la tête) : la simulation est vidée, puis les pièces
    //       allumées dans les 8 dernières secondes sont rejouées sans bruit et la simulation avancée jusqu'à t ─────
    const DURENT = { fontaine: 1, rampe: 1, cascade: 1, roue: 1, tourbillon: 1, girandole: 1, bengale: 1, cierge: 1, fumigene: 1, lance: 1 };
    function reconstruire(t, actifs) {
      M.sim.vider(); M.effacerTraces();
      const t8 = t - 8;
      // celles qui durent et sont allumées depuis plus de 8 s : rallumées au début de la reprise, pour le temps qui leur reste
      const l = (actifs || []).filter((e) => comp.debut(e) > t8 || (DURENT[typeDe(e.d)] && comp.fin(e) - t > 1.5)).sort((a, b) => comp.debut(a) - comp.debut(b));
      if (!l.length) return;
      const debutDe = (e) => Math.max(comp.debut(e), t8);
      const t0 = debutDe(l[0]), dt = 1 / 20, sil = M.sim.silence; M.sim.silence = true;
      let k = 0;
      for (let tau = t0; tau < t; tau += dt) {
        while (k < l.length && debutDe(l[k]) < tau + dt) {
          const e = l[k++], d = desc(e.d), vieux = comp.debut(e) < t8;
          const p = vieux ? Object.assign({}, d, { duree: Math.max(1.5, comp.fin(e) - t8 - 2) }) : d;
          M.tirerPiece(p, placementDe(e, { retard: Math.max(0, debutDe(e) - tau) || undefined }));
        }
        M.avancer(Math.min(dt, t - tau));
      }
      M.sim.silence = sil;
    }

    // ───── ajouter, choisir une pièce, aperçu ─────
    function ajouterPiece(id, o) {
      const c = page.cfg(id), piste = o.piste && !(AERIENS[PZ.normaliser(MAG.PAR_ID[id]).type] && (o.piste === 'barge' || o.piste === 'barque')) ? o.piste : posteParDefaut(id);
      const placement = { u: +(o.u != null ? o.u : 0).toFixed(3), couleurs: c.couleurs.slice(), calibre: c.calibre };
      if (o.hauteur) placement.hauteur = Math.round(o.hauteur);
      if (piste === 'ciel') placement.z = Math.round(o.z || 560 + Math.random() * 60);
      if (o.z && piste === 'libre') placement.z = o.z;
      const ae = !!AERIENS[PZ.normaliser(MAG.PAR_ID[id]).type];
      const t = o.t != null ? o.t : comp.aimanter(comp.temps()).t;
      const nv = comp.ajouter({ t, piste, ancre: ae ? 'repere' : 'debut', d: { piece: id, placement } });
      if (nv[0]) { M.tirerPiece(id, placementDe(nv[0])); page.bulle('« ' + MAG.PAR_ID[id].nom + ' » ' + (ae ? 'éclate' : 'part') + ' à ' + window.COMPOSITEUR.fmtT(t, 2)); }
      return nv;
    }
    function choisirPiece(fn) { page.ouvrirMagasin(fn); }
    function apercu(ids) {
      const l = ids.map((i) => comp.parId(i)).filter(Boolean); if (!l.length) return;
      const a = Math.min(...l.map((e) => comp.debut(e)));
      for (const e of l) { const r = comp.debut(e) - a; if (r > 20) continue; M.tirerPiece(desc(e.d), placementDe(e, { retard: r > 1e-3 ? r : undefined })); }
    }

    // ───── le panneau de réglages de l'élément (colonne en paysage, feuille en portrait) ─────
    let tCote = 0;
    function planifierCote() { clearTimeout(tCote); tCote = setTimeout(majCote, 60); }
    function majCoteLeger() { const o = cote.querySelector('[data-instant]'); const el = un(); if (o && el) o.textContent = window.COMPOSITEUR.fmtT(el.t, 2); dessinerPlan(); }
    const un = () => { const s = comp.selection(); return s.length === 1 ? comp.parId(s[0]) : null; };
    function majCote() {
      const ids = comp.selection(), el = un();
      cote.innerHTML = '';
      const tete = document.createElement('div'); tete.className = 'ci-tete';
      const h = document.createElement('h3'); tete.appendChild(h);
      const bf = document.createElement('button'); bf.className = 'cp-btn ci-fermer'; bf.textContent = 'Fermer'; bf.onclick = () => comp.ouvrirCote(false); tete.appendChild(bf);
      cote.appendChild(tete);
      const bloc = (titre) => { const d = document.createElement('div'); d.className = 'ci-bloc'; if (titre) { const t = document.createElement('h4'); t.textContent = titre; d.appendChild(t); } cote.appendChild(d); return d; };
      if (!ids.length) {
        h.textContent = 'Composer';
        const b = bloc();
        b.innerHTML = '<p class="note">Touchez une pièce de la frise pour la régler. <b>Double-touchez</b> une piste pour y ajouter la pièce choisie, ou <b>touchez le ciel</b> de la scène : elle y éclatera, à l’instant de la tête de lecture.</p><p class="note">Glissez une pièce : vers la droite, plus tard ; en hauteur dans sa piste, de gauche à droite sur l’étang ; vers une autre piste, un autre poste. Deux doigts : zoom. Appui long sur la règle : une zone à boucler.</p>';
        return;
      }
      if (!el) {
        const l = ids.map((i) => comp.parId(i)).filter(Boolean);
        h.textContent = l.length + ' pièces';
        const b = bloc('Poste de tir');
        b.appendChild(segPostes(null, (p) => { comp.modifier(l.map((e) => e.id), (e) => (aerien(e.d) && (p === 'barge' || p === 'barque') ? null : { piste: p })); }));
        const bc = bloc('Couleur (pour toutes)');
        bc.appendChild(teintes(null, (nom) => comp.modifier(l.map((e) => e.id), (e) => ({ d: Object.assign({}, e.d, { placement: Object.assign({}, e.d.placement, { couleurs: [nom].concat(((e.d.placement || {}).couleurs || []).slice(1)) }) }) }))));
        const ba = bloc(); ba.className += ' ci-actions';
        const ap = document.createElement('button'); ap.className = 'cp-btn cp-plein'; ap.textContent = 'Aperçu'; ap.onclick = () => apercu(ids); ba.appendChild(ap);
        return;
      }
      const d = el.d, n = norm(d), pl = d.placement || {}, ae = aerien(d), G = g(el);
      h.textContent = nomPiece(d);
      // la pièce : vignette, nature, durées ; changer de pièce
      const bp = bloc(); bp.className += ' ci-piece';
      const cv = document.createElement('canvas'); cv.width = 96; cv.height = 96; bp.appendChild(cv);
      const vg = V.obtenir(d.piece, { couleurs: pl.couleurs, calibre: pl.calibre }, () => { const im = V.obtenir(d.piece, { couleurs: pl.couleurs, calibre: pl.calibre }); if (im && cv.isConnected) cv.getContext('2d').drawImage(im, 0, 0, 96, 96); });
      if (vg) cv.getContext('2d').drawImage(vg, 0, 0, 96, 96);
      const tx = document.createElement('div');
      const cal = pl.calibre || n.calibre;
      tx.innerHTML = '<b></b><span></span>'; tx.firstChild.textContent = (MAG.FAMILLES.find((f) => f.id === desc(d).famille) || {}).nom || n.type;
      tx.lastChild.textContent = cal + ' mm · ' + (ae ? 'éclat ' + virg(G.rep.toFixed(1)) + ' s après l’allumage · ' : '') + '≈ ' + Math.round(G.dur) + ' s';
      bp.appendChild(tx);
      const bc2 = document.createElement('button'); bc2.className = 'cp-btn'; bc2.textContent = 'Changer…'; bc2.onclick = () => choisirPiece((id) => { const c = page.cfg(id); comp.modifier(el.id, (e) => ({ d: { piece: id, placement: Object.assign({}, e.d.placement, { couleurs: c.couleurs.slice(), calibre: c.calibre, hauteur: undefined }) }, piste: AERIENS[PZ.normaliser(MAG.PAR_ID[id]).type] && (e.piste === 'barge' || e.piste === 'barque') ? 'ciel' : e.piste })); });
      bp.appendChild(bc2);
      // l'instant
      const bi = bloc(el.ancre === 'repere' ? 'Éclat à' : 'Allumage à');
      bi.className += ' ci-instant';
      const pas = () => comp.pasGrille().mineur;
      const moins = document.createElement('button'); moins.className = 'cp-btn'; moins.textContent = '−'; moins.title = 'Plus tôt (un pas de la grille)';
      const out = document.createElement('output'); out.dataset.instant = '1'; out.textContent = window.COMPOSITEUR.fmtT(el.t, 2);
      const plus = document.createElement('button'); plus.className = 'cp-btn'; plus.textContent = '+'; plus.title = 'Plus tard';
      moins.onclick = () => comp.deplacer([el.id], -pas()); plus.onclick = () => comp.deplacer([el.id], pas());
      const ex = document.createElement('span'); ex.className = 'cp-info'; ex.textContent = el.ancre === 'repere' ? 'allumée à ' + window.COMPOSITEUR.fmtT(comp.debut(el), 2) : (G.rep > 0.5 ? 'éclat à ' + window.COMPOSITEUR.fmtT(comp.debut(el) + G.rep, 2) : '');
      bi.append(moins, out, plus, ex);
      // le poste et la place
      const bpo = bloc('Poste de tir');
      bpo.appendChild(segPostes(el, (p) => comp.modifier(el.id, (e) => { const pl2 = Object.assign({}, e.d.placement); if (p === 'ciel' && !pl2.z) pl2.z = 580; if (p === 'libre' && !pl2.z) pl2.z = ae ? 450 : 50; return { piste: p, d: Object.assign({}, e.d, { placement: pl2 }) }; })));
      const plan = document.createElement('canvas'); plan.className = 'ci-plan'; plan.width = 560; plan.height = 230; bpo.appendChild(plan); planCv = plan; brancherPlan(plan);
      const leg = document.createElement('p'); leg.className = 'note'; leg.textContent = 'Vue de plan : l’œil en bas, l’étang, la forêt, le ciel des bombes. Glissez le point, ou touchez la scène au-dessus.'; bpo.appendChild(leg);
      bpo.appendChild(curseur('Gauche · droite', -1, 1, 0.01, pl.u || 0, (v) => (v < -0.05 ? 'gauche ' : v > 0.05 ? 'droite ' : 'centre ') + Math.round(Math.abs(v) * 100) + ' %', (v) => regler(el, { u: v }, false, true)));
      if (ae) {
        const h0 = PZ.hauteur(cal), hv = pl.hauteur || h0;
        bpo.appendChild(curseur('Hauteur', Math.round(h0 * 0.6), Math.round(h0 * 1.4), 1, hv, (v) => Math.round(v) + ' m', (v) => regler(el, { hauteur: Math.abs(v - h0) < 2 ? undefined : v }, false, true)));
      }
      if (el.piste === 'ciel' || el.piste === 'libre') {
        const lo = el.piste === 'ciel' ? 420 : 15, hi = el.piste === 'ciel' ? 760 : 700;
        bpo.appendChild(curseur('Distance', lo, hi, 1, clamp(pl.z || (el.piste === 'ciel' ? 580 : 150), lo, hi), (v) => Math.round(v) + ' m', (v) => regler(el, { z: v }, false, true)));
      }
      // les couleurs
      const P0 = desc(d);
      if (P0.choix > 0) {
        for (let k = 0; k < Math.min(3, P0.choix); k++) {
          const bc = bloc(P0.choix > 1 ? ['Première couleur', 'Deuxième couleur', 'Troisième couleur'][k] : 'Couleur');
          const cs = (pl.couleurs || P0.couleurs).slice();
          bc.appendChild(teintes(cs[k] || cs[0], (nom) => { const c2 = ((el.d.placement || {}).couleurs || P0.couleurs).slice(); while (c2.length <= k) c2.push(c2[0]); c2[k] = nom; regler(el, { couleurs: c2 }, true); }));
        }
      }
      // le calibre
      const cals = MAG.PALETTE.calibres[n.type] || [cal];
      if (cals.length > 1) {
        const bk = bloc('Calibre'); const s = document.createElement('div'); s.className = 'cp-seg';
        for (const v of cals) { const b = document.createElement('button'); b.textContent = v + ' mm'; b.setAttribute('aria-pressed', v === cal); b.onclick = () => regler(el, { calibre: v, hauteur: undefined }, true); s.appendChild(b); }
        bk.appendChild(s);
      }
      const ba = bloc(); ba.className += ' ci-actions';
      const ap = document.createElement('button'); ap.className = 'cp-btn cp-plein'; ap.textContent = 'Aperçu'; ap.onclick = () => apercu([el.id]); ba.appendChild(ap);
      const al = document.createElement('button'); al.className = 'cp-btn'; al.textContent = 'Aller à l’instant'; al.onclick = () => comp.aller(comp.debut(el) - 0.5); ba.appendChild(al);
      dessinerPlan();
    }
    function regler(el, patch, apercuApres, sansMemo) {
      comp.modifier(el.id, (e) => { const p = Object.assign({}, e.d.placement, patch); for (const k of Object.keys(p)) if (p[k] === undefined) delete p[k]; return { d: Object.assign({}, e.d, { placement: p }) }; }, { sansMemo: !!sansMemo });
      if (apercuApres) apercu([el.id]);
    }
    function segPostes(el, fn) {
      const s = document.createElement('div'); s.className = 'cp-seg';
      for (const p of POSTES) {
        const b = document.createElement('button'); b.textContent = p.nom; b.dataset.poste = p.id;
        if (el) { b.setAttribute('aria-pressed', el.piste === p.id); b.disabled = aerien(el.d) && (p.id === 'barge' || p.id === 'barque'); }
        b.onclick = () => fn(p.id); s.appendChild(b);
      }
      return s;
    }
    function teintes(val, fn) {
      const l = document.createElement('div'); l.className = 'teintes';
      for (const nom of MAG.PALETTE.sels.concat(MAG.PALETTE.metaux)) {
        const b = document.createElement('button'); b.title = nom; b.style.background = C.SELS[nom].css; b.setAttribute('aria-pressed', nom === val);
        b.onclick = () => { for (const x of l.children) x.setAttribute('aria-pressed', x === b); fn(nom); }; l.appendChild(b);
      }
      return l;
    }
    function curseur(lab, min, max, pas, val, fmt, fn) {
      const r = document.createElement('div'); r.className = 'ligne';
      r.innerHTML = `<label></label><input type="range" min="${min}" max="${max}" step="${pas}"><output></output>`;
      r.firstChild.textContent = lab; const i = r.querySelector('input'), o = r.querySelector('output');
      i.value = val; o.textContent = fmt(+i.value);
      let memo = false;
      // une seule étape d'annulation par geste sur le curseur ; l'aperçu quand on le lâche
      i.oninput = () => { o.textContent = fmt(+i.value); if (!memo) { comp.memoriser(); memo = true; } fn(+i.value); };
      i.onchange = () => { memo = false; const el = un(); if (el) apercu([el.id]); };
      return r;
    }

    // ───── la vue de plan : largeur (u) × profondeur (racine carrée), l'œil en bas ─────
    let planCv = null, planGeste = null;
    const PROF = 760;
    const planY = (z, h) => h - 14 - Math.sqrt(clamp(z, 0, PROF) / PROF) * (h - 26);
    const planZ = (y, h) => Math.pow(clamp((h - 14 - y) / (h - 26), 0, 1), 2) * PROF;
    function zDe(el) { const p = el.d.placement || {}; return el.piste === 'barge' ? 76 : el.piste === 'barque' ? 25 : el.piste === 'ciel' ? (p.z || 580) : (p.z || 150); }
    function dessinerPlan() {
      const cv = planCv; if (!cv || !cv.isConnected) return;
      const c = cv.getContext('2d'), w = cv.width, h = cv.height, ux = (u) => w / 2 + u * (w / 2 - 22);
      c.clearRect(0, 0, w, h); c.fillStyle = '#060a14'; c.fillRect(0, 0, w, h);
      // l'eau, la forêt, la zone des bombes
      c.fillStyle = 'rgba(70,110,170,.16)'; c.fillRect(0, planY(95, h), w, planY(0, h) - planY(95, h));
      c.fillStyle = 'rgba(40,90,55,.5)'; c.fillRect(0, planY(280, h), w, planY(95, h) - planY(280, h));
      c.fillStyle = 'rgba(255,196,107,.09)'; c.fillRect(0, planY(640, h), w, planY(520, h) - planY(640, h));
      c.font = '20px system-ui, sans-serif'; c.fillStyle = 'rgba(243,238,230,.55)';
      c.fillText('ciel des bombes (520–640 m)', 10, planY(640, h) + 22); c.fillText('forêt', 10, planY(190, h) + 7); c.fillText('étang', 10, planY(45, h) + 7);
      c.setLineDash([6, 6]); c.strokeStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(0, planY(76, h)); c.lineTo(w, planY(76, h)); c.stroke(); c.setLineDash([]);
      c.fillText('barges 76 m', w - 130, planY(76, h) - 6);
      // les barques visibles
      for (const b of M.barques()) { const u = clamp((b.sx - M.vue().W / 2) / (M.vue().W * 0.4), -1, 1); c.fillStyle = 'rgba(200,170,120,.8)'; c.fillRect(ux(u) - 12, planY(b.z, h) - 4, 24, 8); }
      // l'œil
      c.fillStyle = '#fff'; c.beginPath(); c.arc(w / 2, h - 7, 5, 0, 7); c.fill();
      // les autres éléments proches dans le temps, puis l'élément choisi
      const el = un(), t = el ? el.t : comp.temps();
      for (const e of comp.programme.elements) { if (e === el || Math.abs(e.t - t) > 6) continue; c.fillStyle = couleurCss(e.d) + '66'; c.beginPath(); c.arc(ux((e.d.placement || {}).u || 0), planY(zDe(e), h), 6, 0, 7); c.fill(); }
      if (el) { const x = ux((el.d.placement || {}).u || 0), y = planY(zDe(el), h); c.fillStyle = couleurCss(el.d); c.beginPath(); c.arc(x, y, 13, 0, 7); c.fill(); c.lineWidth = 3; c.strokeStyle = '#ffc46b'; c.stroke(); }
    }
    function brancherPlan(cv) {
      const versPlan = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height }; };
      const appliquer = (p) => {
        const el = un(); if (!el) return;
        const w = cv.width, h = cv.height, u = clamp((p.x - w / 2) / (w / 2 - 22), -1, 1), z = planZ(p.y, h);
        comp.modifier(el.id, (e) => {
          const pl = Object.assign({}, e.d.placement, { u: +u.toFixed(3) });
          if (e.piste === 'ciel') pl.z = Math.round(clamp(z, 420, 760));
          else if (e.piste === 'libre') pl.z = Math.round(clamp(z, 15, 760));
          else if (e.piste === 'barque') { const bs = M.barques(); if (bs.length) { let best = bs[0]; for (const b of bs) if (Math.abs((b.sx - M.vue().W / 2) / (M.vue().W * 0.4) - u) < Math.abs((best.sx - M.vue().W / 2) / (M.vue().W * 0.4) - u)) best = b; pl.u = +clamp((best.sx - M.vue().W / 2) / (M.vue().W * 0.4), -1, 1).toFixed(3); } }
          return { d: Object.assign({}, e.d, { placement: pl }) };
        }, { sansMemo: true });
        dessinerPlan();
      };
      cv.addEventListener('pointerdown', (e) => { try { cv.setPointerCapture(e.pointerId); } catch (err) { /* rien */ } comp.memoriser(); planGeste = true; appliquer(versPlan(e)); });
      cv.addEventListener('pointermove', (e) => { if (planGeste) appliquer(versPlan(e)); });
      const fin = () => { if (planGeste) { planGeste = false; const el = un(); if (el) apercu([el.id]); majCote(); } };
      cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin);
      cv.style.touchAction = 'none';
    }

    // ───── la vue de face : un calque sur la scène ; toucher le ciel ou l'eau place la pièce choisie ─────
    const calque = document.createElement('canvas');
    calque.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2';
    calque.hidden = true; scene.appendChild(calque);
    let actif = false, gesteScene = null;
    function marqueurs() {
      const l = [];
      for (const id of comp.selection().slice(0, 40)) {
        const el = comp.parId(id); if (!el) continue;
        const p = M.positionEcran(desc(el.d), placementDe(el)); if (!p) continue;
        l.push({ el, p, x: p.eclat ? p.eclat.x : p.base.x, y: p.eclat ? p.eclat.y : p.base.y });
      }
      return l;
    }
    function dessinerCalque() {
      if (!actif || calque.hidden) return;
      const r = scene.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      if (calque.width !== Math.round(r.width * dpr) || calque.height !== Math.round(r.height * dpr)) { calque.width = Math.round(r.width * dpr); calque.height = Math.round(r.height * dpr); }
      const c = calque.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, r.width, r.height);
      if (plein || comp.enLecture()) return;
      // ce qui éclate près de la tête de lecture : de petits points
      const t = comp.temps();
      for (const e of comp.programme.elements) {
        if (comp.selection().includes(e.id)) continue;
        const tf = comp.debut(e) + g(e).rep; if (Math.abs(tf - t) > 1.5) continue;
        const p = M.positionEcran(desc(e.d), placementDe(e)); if (!p) continue; const q = p.eclat || p.base;
        c.fillStyle = couleurCss(e.d); c.globalAlpha = 0.55 * (1 - Math.abs(tf - t) / 1.5); c.beginPath(); c.arc(q.x, q.y, 4, 0, 7); c.fill(); c.globalAlpha = 1;
      }
      const ms = marqueurs();
      for (const m of ms) {
        const { p } = m, col = couleurCss(m.el.d);
        c.strokeStyle = col; c.lineWidth = 1.5; c.setLineDash([4, 4]);
        if (p.eclat) { c.beginPath(); c.moveTo(p.base.x, p.base.y); c.lineTo(p.eclat.x, p.eclat.y); c.stroke(); c.beginPath(); c.arc(p.eclat.x, p.eclat.y, Math.max(10, p.rayon), 0, 7); c.stroke(); }
        c.setLineDash([]);
        c.fillStyle = col; c.beginPath(); c.arc(m.x, m.y, 9, 0, 7); c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#ffc46b'; c.stroke();
        if (ms.length <= 2) { c.fillStyle = '#fff'; c.font = '600 12px system-ui, sans-serif'; c.shadowColor = '#000'; c.shadowBlur = 6; c.fillText(nomPiece(m.el.d), m.x + 13, m.y - 9); c.shadowBlur = 0; }
      }
    }
    function placerDepuisEcran(el, sx, sy, sansMemo) {
      const ae = aerien(el.d);
      let piste = el.piste;
      // pièce au sol touchée près d'une barque : sur la barque ; sur l'eau ailleurs : barge (ou libre si elle l'était)
      if (!ae) {
        const v = M.vue(), r = scene.getBoundingClientRect(), k = v.W / r.width, bs = M.barques();
        const proche = bs.find((b) => Math.abs(b.sx / k - sx) < 60 && Math.abs(sy - M.projeter(b.x, b.y, b.z).y) < 70);
        if (proche) piste = 'barque'; else if (piste === 'barque') piste = 'barge';
      } else if (piste !== 'libre') piste = 'ciel';
      const pz = M.versPlacement(sx, sy, { aerien: ae, poste: piste, z: (el.d.placement || {}).z }); if (!pz) return;
      if (piste === 'barque') { const bs = M.barques(), v = M.vue(), r = scene.getBoundingClientRect(), k = v.W / r.width; let best = bs[0]; for (const b of bs) if (Math.abs(b.sx / k - sx) < Math.abs(best.sx / k - sx)) best = b; if (best) pz.u = +clamp((best.sx - v.W / 2) / (v.W * 0.4), -1, 1).toFixed(3); }
      comp.modifier(el.id, (e) => { const pl = Object.assign({}, e.d.placement, { u: +clamp(pz.u, -1.1, 1.1).toFixed(3) }); if (pz.hauteur) pl.hauteur = Math.round(pz.hauteur); if (pz.z) pl.z = pz.z; return { piste, d: Object.assign({}, e.d, { placement: pl }) }; }, { sansMemo: !!sansMemo });
    }
    scene.addEventListener('pointerdown', (e) => {
      if (!actif) return;
      if (plein) { montrerMini(); return; }
      const r = scene.getBoundingClientRect(), p = { x: e.clientX - r.left, y: e.clientY - r.top };
      const m = marqueurs().find((q) => Math.hypot(q.x - p.x, q.y - p.y) < 26);
      try { scene.setPointerCapture(e.pointerId); } catch (err) { /* rien */ }
      gesteScene = { id: e.pointerId, p0: p, m, bouge: false };
    });
    scene.addEventListener('pointermove', (e) => {
      if (!actif || !gesteScene || e.pointerId !== gesteScene.id) return;
      const r = scene.getBoundingClientRect(), p = { x: e.clientX - r.left, y: e.clientY - r.top };
      if (!gesteScene.bouge && Math.hypot(p.x - gesteScene.p0.x, p.y - gesteScene.p0.y) < 8) return;
      if (!gesteScene.bouge) { gesteScene.bouge = true; if (gesteScene.m) comp.memoriser(); }
      if (gesteScene.m) placerDepuisEcran(gesteScene.m.el, p.x, p.y, true);
    });
    const leverScene = (e) => {
      if (!actif || !gesteScene || e.pointerId !== gesteScene.id) return;
      const gs = gesteScene; gesteScene = null;
      const r = scene.getBoundingClientRect(), p = { x: e.clientX - r.left, y: e.clientY - r.top };
      if (gs.m) { if (gs.bouge) { apercu([gs.m.el.id]); majCote(); } return; }
      if (gs.bouge) return;
      const sel = comp.selection();
      if (sel.length === 1) { placerDepuisEcran(comp.parId(sel[0]), p.x, p.y); apercu(sel); return; }
      if (sel.length > 1) { page.bulle('Choisissez une seule pièce pour la placer, ou touchez le vide de la frise'); return; }
      // rien de choisi : la pièce courante éclate là, à l'instant de la tête
      const ae = !!AERIENS[PZ.normaliser(MAG.PAR_ID[pieceCour]).type];
      const nv = ajouterPiece(pieceCour, { u: 0 });
      if (nv[0]) { placerDepuisEcran(nv[0], p.x, p.y, true); M.sim.vider(); M.effacerTraces(); apercu([nv[0].id]); void ae; }
    };
    scene.addEventListener('pointerup', leverScene); scene.addEventListener('pointercancel', leverScene);

    // ───── l'horloge : le moteur appelle à chaque pas, avant la simulation ─────
    M.abonner((dt) => { if (actif) comp.maj(Math.min(dt, 0.1)); });
    (function image() { requestAnimationFrame(image); if (actif) dessinerCalque(); })();

    // ───── importer le bac à sable comme une scène ─────
    function depuisBac() {
      let j = null;
      try { j = AB && AB.bac ? AB.bac.exporter() : null; if ((!j || !j.o.length)) { const s = localStorage.getItem('voyages-artifice-bac:auto'); if (s) j = JSON.parse(s); } } catch (e) { j = null; }
      if (!j || !j.o || !j.o.length) { page.bulle('Le bac à sable est vide : posez-y des pièces d’abord'); return; }
      const objs = j.o, temps = new Map();
      const longueur = (pts) => { let L = 0; for (let i = 1; i < (pts || []).length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; };
      if (j.ordre && j.ordre.length) j.ordre.forEach((id, i) => temps.set(id, i * 1.2));
      else if (j.m && j.m.length) {
        // les mèches : un objet part quand la mèche qui y mène a brûlé (0,8 m/s) ; les premiers sont ceux où rien n'arrive
        const entrants = new Map(); for (const m of j.m) { if (!entrants.has(m.vers)) entrants.set(m.vers, []); entrants.get(m.vers).push(m); }
        for (const o of objs) if (!entrants.has(o.id)) temps.set(o.id, 0);
        for (let it = 0; it < objs.length + 2; it++) for (const m of j.m) {
          const t0 = m.de ? temps.get(m.de) : 0; if (t0 == null) continue;
          const t1 = t0 + longueur(m.points) / (m.vitesse || 0.8) + 0.3;
          if (!temps.has(m.vers) || temps.get(m.vers) > t1) temps.set(m.vers, t1);
        }
      }
      let k = 0; for (const o of objs) if (!temps.has(o.id)) temps.set(o.id, (k++) * 0.6);
      const xs = objs.map((o) => o.x), xm = (Math.min(...xs) + Math.max(...xs)) / 2, ex = Math.max(6, (Math.max(...xs) - Math.min(...xs)) / 2);
      const t0 = comp.aimanter(comp.temps()).t;
      const els = objs.map((o) => {
        const id = (o.donnees && o.donnees.id) || 'fontaine', ae = !!AERIENS[PZ.normaliser(MAG.PAR_ID[id] || MAG.PAR_ID.fontaine).type];
        const piste = ae ? 'ciel' : 'barge';
        const placement = { u: +clamp((o.x - xm) / ex * 0.75, -0.9, 0.9).toFixed(3), couleurs: (o.donnees && o.donnees.couleurs) || undefined, calibre: (o.donnees && o.donnees.calibre) || undefined };
        if (ae) placement.z = 580;
        return { t: t0 + temps.get(o.id), piste, ancre: 'debut', d: { piece: MAG.PAR_ID[id] ? id : 'fontaine', placement } };
      });
      const nv = comp.ajouter(els);
      const fin = Math.max(...nv.map((e) => comp.fin(e)));
      comp.section(t0, fin, 'Scène du bac', 'tableau');
      comp.selection(nv.map((e) => e.id));
      page.bulle(nv.length + ' pièces du bac à sable, posées sur les barges à ' + window.COMPOSITEUR.fmtT(t0, 1));
      return nv;
    }
    // ───── partir du spectacle automatique : un cycle mis à plat, tableaux en sections ─────
    function depuisSpectacle() {
      const pr = window.ARTIFICE_SPECTACLE.programme();
      const genre = (cle) => (cle === 'ouverture' ? 'ouverture' : cle === 'respiration' ? 'respiration' : cle === 'final' ? 'final' : 'tableau');
      const elements = pr.cues.map(([t, id, o]) => {
        const p = Object.assign({}, o); const piste = p.poste || posteParDefaut(id); delete p.poste;
        return { t, piste, ancre: 'debut', d: { piece: id, placement: p } };
      });
      comp.importer({ titre: 'Spectacle automatique', elements, sections: pr.sections.map((s) => ({ debut: s.debut, fin: s.fin, nom: s.nom, genre: genre(s.cle) })) });
      page.bulle('Un cycle du spectacle automatique : ' + elements.length + ' pièces, ' + pr.sections.length + ' tableaux');
    }
    function exemple(i) {
      const x = (window.ARTIFICE_COMPO_EXEMPLES || [])[i]; if (!x) return false;
      comp.importer(x); comp.voirDuree(comp.etroit() ? 50 : 90, -1); page.bulle('« ' + x.titre + ' » : ' + x.elements.length + ' pièces, ' + window.COMPOSITEUR.fmtT(comp.dureeTotale()));
      return true;
    }
    function dlgExemples() {
      comp.dialogue('Exemples', (c) => {
        const l = document.createElement('div'); l.className = 'cp-liste';
        (window.ARTIFICE_COMPO_EXEMPLES || []).forEach((x, i) => { const r = document.createElement('div'); const b = document.createElement('button'); b.innerHTML = '<b></b><br><span class="cp-info"></span>'; b.firstChild.textContent = x.titre; b.lastChild.textContent = (x.sous || '') + ' · ' + x.elements.length + ' pièces'; b.onclick = () => { comp.fermerDialogue(); exemple(i); }; r.appendChild(b); l.appendChild(r); });
        c.appendChild(l);
        const p = document.createElement('p'); p.textContent = 'Un exemple remplace le programme en cours (« Annuler » le rend).'; c.appendChild(p);
      });
    }

    // ───── la lecture en plein écran : la scène reprend l'écran, l'interface s'efface ─────
    let plein = false, tMini = 0;
    const mini = document.createElement('div'); mini.className = 'compo-mini verre'; mini.hidden = true;
    mini.innerHTML = '<div class="cm-txt"><b></b><span></span></div><button class="rond" data-a="lire" aria-label="Pause"></button><button class="rond" data-a="quitter" aria-label="Revenir au compositeur"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
    document.body.appendChild(mini);
    mini.onclick = (e) => { const a = e.target.closest('[data-a]'); if (!a) return; if (a.dataset.a === 'quitter') quitterPlein(); else { if (comp.enLecture()) comp.pause(); else comp.lire(); majMini(); montrerMini(); } };
    function majMini() {
      if (!plein) return;
      const t = comp.temps(), s = comp.programme.sections.find((x) => t >= x.debut && t < x.fin);
      mini.querySelector('b').textContent = comp.programme.titre; mini.querySelector('span').textContent = (s ? s.nom + ' · ' : '') + window.COMPOSITEUR.fmtT(t) + ' / ' + window.COMPOSITEUR.fmtT(comp.dureeTotale());
      mini.querySelector('[data-a="lire"]').innerHTML = comp.enLecture() ? '<svg viewBox="0 0 24 24"><path d="M8 5.5v13M16 5.5v13" stroke-width="3"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>';
    }
    function montrerMini() { if (!plein) return; mini.classList.remove('efface'); clearTimeout(tMini); tMini = setTimeout(() => { if (comp.enLecture()) mini.classList.add('efface'); }, 2600); majMini(); }
    function lancerPlein(depuis) {
      plein = true; document.body.classList.add('compo-plein'); panneau.hidden = true; mini.hidden = false;
      try { if (!document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); } catch (e) { /* refusé */ }
      cadrer();
      comp.lire(depuis != null ? depuis : (comp.temps() > comp.dureeTotale() - 1 ? 0 : comp.temps()));
      montrerMini();
    }
    function finPlein() { mini.classList.remove('efface'); majMini(); clearTimeout(tMini); }
    function quitterPlein() {
      if (!plein) return; plein = false; comp.pause(); document.body.classList.remove('compo-plein'); mini.hidden = true; panneau.hidden = !actif;
      try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) { /* rien */ }
      cadrer();
    }

    // ───── la scène au-dessus du panneau (l'aperçu), toute la page en plein écran ─────
    function cadrer() {
      if (actif && !plein) {
        const r = panneau.getBoundingClientRect();
        if (r.top < innerHeight * 0.25) { scene.style.right = Math.max(0, innerWidth - r.left) + 'px'; scene.style.bottom = ''; }   // la frise à droite
        else { scene.style.bottom = Math.max(0, innerHeight - r.top) + 'px'; scene.style.right = ''; }
        M.regler({ reference: { w: innerWidth, h: innerHeight } });
      } else { scene.style.bottom = ''; scene.style.right = ''; M.regler({ reference: null }); }
      M.redimensionner(); geo.clear(); comp.recalculer();
    }
    window.addEventListener('resize', () => { if (actif) requestAnimationFrame(cadrer); });
    function activer(on) {
      actif = !!on; panneau.hidden = !on; calque.hidden = !on; document.body.classList.toggle('compo-ouvert', actif);
      comp.activer(on);
      if (on) {
        if (!comp.programme.elements.length && !comp.reprendre()) exemple(0);
        requestAnimationFrame(() => { cadrer(); comp.voirDuree(comp.etroit() ? 50 : 90, -1); });
        majCote();
      } else { if (plein) quitterPlein(); cadrer(); V.suspendre(false); }
    }
    majCote();
    return {
      comp, activer, plein: (on) => (on ? lancerPlein() : quitterPlein()), enPlein: () => plein, actif: () => actif,
      exemple, depuisBac, depuisSpectacle, ajouterPiece, apercu, placerDepuisEcran,
      mesures: () => mesures.slice(), mesurer(on) { mesurer = !!on; if (on) mesures.length = 0; },
      clavier(e) { if (plein && e.key === 'Escape') { quitterPlein(); return true; } return comp.clavier(e); },
      piece: (id) => { if (id) { pieceCour = id; comp.majActions(); } return pieceCour; },
      geo: (el) => g(el), POSTES,
      versCues: () => comp.exporter().elements.map((e) => [+(comp.debut(comp.parId(e.id))).toFixed(3), e.d.piece, Object.assign({ poste: e.piste }, e.d.placement)]),
    };
  }
  window.ARTIFICE_COMPO = { creer, POSTES };
})();
