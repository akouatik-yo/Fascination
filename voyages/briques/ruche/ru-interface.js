/* Ruche — l'écran unique : compteurs, ligne d'état, panneau (améliorations, fleurs, héritages) en pages, cartes de choix, journal horodaté en jours de ruche,
   feuilles (journal, carnet des fins, héritages, réglages), ouverture et fin en écho (pliage et dépliage). Tutoiement. La page ne défile jamais :
   tout ce qui est long est paginé. Les vues ne lisent que RU.etat et les événements de RU. */
(function (g) {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const IF = () => (g.RU_RECIT && g.RU_RECIT.interface) || {};
  const T = (chemin, def) => { let o = IF(); for (const k of chemin.split('.')) { o = o && o[k]; } return o != null && typeof o !== 'object' ? o : def; };
  const E = () => RU.etat;
  let onglet = 'ruche', page = 0, pages = 1, feuilleOuverte = null, sigListe = '', cartesSig = '', dernierJournal = '', vueCompteurs = { nectar: 0, miel: 0, cire: 0 };
  const icones = []; let ecran = null;

  /* ───────── icônes tirées des planches ───────── */
  function icone(pl, idx, px) {
    const cv = el('canvas'); cv.width = cv.height = (px || 28) * 2; const it = { cv, pl, idx }; icones.push(it); tracer(it); return cv;
  }
  function tracer(it) { const c = it.cv.getContext('2d'); c.clearRect(0, 0, it.cv.width, it.cv.height); if (RUSP.img(it.pl)) RUSP.dessiner(c, it.pl, it.idx, it.cv.width / 2, it.cv.height / 2, it.cv.height * 0.92); }
  const IC = { goutte: ['interface', 0], miel: ['interface', 1], cire: ['interface', 2], tete: ['interface', 3], reine: ['interface', 4], bourdon: ['interface', 5], menu: ['interface', 9], son: ['interface', 10], sonoff: ['interface', 11], carnet: ['interface', 12], grue: ['interface', 13], journal: ['interface', 14], croix: ['interface', 17], gauche: ['interface', 18], droite: ['interface', 19], bateau: ['interface', 20], boussole: ['interface', 28], flocon: ['structures', 16], hexa: ['structures', 0], etoile: ['interface', 25] };
  const ic = (k, px) => icone(IC[k][0], IC[k][1], px);

  /* ───────── toast, annonce ───────── */
  let tt = 0; function toast(txt, ms) { const t = $('#ru-toast'); t.textContent = txt; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), ms || 3200); }
  let ta = 0; function annonce(txt, ms) { const a = $('#ru-annonce'); a.textContent = txt; a.classList.add('on'); clearTimeout(ta); ta = setTimeout(() => a.classList.remove('on'), ms || 5200); }

  /* ───────── compteurs et état ───────── */
  function construireCompteurs() {
    const m = $('#ru-monnaies'); m.innerHTML = '';
    const r = el('div', 'ru-rangee'); m.appendChild(r);
    const defs = [['nectar', 'goutte'], ['miel', 'miel'], ['tiers', 'cire']];
    for (const [id, k] of defs) { const c = el('div', 'ru-compteur'); c.id = 'ru-c-' + id; c.appendChild(ic(k, 28)); c.appendChild(el('div', '', '<b>0</b><small></small>')); r.appendChild(c); }
    m.appendChild(el('div', 'ru-etat', '<span id="ru-e-pop"></span><i id="ru-e-reine"></i><i id="ru-e-fb"></i>'));
    $('#ru-e-reine').appendChild(ic('reine', 16)); $('#ru-e-reine').appendChild(el('span', 'reine', '<s></s><s></s><s></s><s></s>'));
    $('#ru-e-fb').appendChild(ic('bourdon', 16)); $('#ru-e-fb').appendChild(el('span', '', '0'));
  }
  function majCompteurs(dt) {
    const e = E(); if (!e) return; const D = e.debit || {};
    const tiers = e.acte === 3 ? (e.drapeaux.voie === 'rester' ? { nom: T('compteurs.froid', 'Froid'), v: e.froid, ic: 'flocon' } : { nom: T('compteurs.distance', 'Distance'), v: e.distance, ic: 'boussole' }) : { nom: T('compteurs.cire', 'Cire'), v: e.cire, ic: 'cire' };
    const tiersEl = $('#ru-c-tiers'); if (tiersEl.dataset.k !== tiers.ic) { tiersEl.dataset.k = tiers.ic; tiersEl.querySelector('canvas').replaceWith(ic(tiers.ic, 28)); }
    const set = (id, nom, v, taux) => {
      const k = vueCompteurs[id] == null ? v : vueCompteurs[id]; const n = Math.abs(v - k) < 1 ? v : k + (v - k) * Math.min(1, dt * 10); vueCompteurs[id] = n;
      const c = $('#ru-c-' + id); c.querySelector('b').textContent = RU.fmt(n); c.querySelector('small').textContent = nom + (taux ? ' · ' + (taux > 0 ? '+' : '') + RU.fmt(taux) + '/s' : '');
    };
    set('nectar', T('compteurs.nectar', 'Nectar'), e.nectar, 0); set('miel', T('compteurs.miel', 'Miel'), e.miel, (D.miel || 0) - (D.conso || 0));
    set('tiers', tiers.nom, tiers.v, e.acte === 3 ? 0 : D.cire || 0);
    $('#ru-e-pop').textContent = RU.fmt(e.pop) + ' ' + T('etat.ouvrieres', 'ouvrières');
    const bars = $('#ru-e-reine .reine').children, q = Math.round(e.reine * 4); for (let i = 0; i < 4; i++) bars[i].classList.toggle('on', i < q);
    $('#ru-e-fb span').textContent = RU.fmt(e.fb); $('#ru-e-fb').style.display = e.fb > 0 || (e.achats && e.achats['faux-bourdon']) ? '' : 'none';
    $('#ru-jour').textContent = T('jour', 'Jour') + ' ' + Math.floor(e.jour); $('#ru-bug').textContent = String(Math.max(0, Math.round(e.froid))).padStart(4, '0');
  }

  /* ───────── panneau ───────── */
  function construirePanneau() {
    const p = $('#ru-panneau'); p.innerHTML = '';
    const on = el('div', 'ru-onglets'); const noms = { ruche: T('onglets.ruche', 'Ruche'), fleurs: T('onglets.fleurs', 'Fleurs'), heritages: T('onglets.heritages', 'Héritages') };
    for (const k of ['ruche', 'fleurs', 'heritages']) { const b = el('button', 'ru-onglet', noms[k]); b.dataset.k = k; b.onclick = () => { onglet = k; page = 0; sigListe = ''; RUSON.jouer('carte'); majPanneau(true); }; on.appendChild(b); }
    const pg = el('div', 'ru-pages', '<button id="ru-pg-g" aria-label="Page précédente">‹</button><span id="ru-pg-n"></span><button id="ru-pg-d" aria-label="Page suivante">›</button>'); on.appendChild(pg);
    p.appendChild(on); p.appendChild(el('div', 'ru-liste')); $('#ru-pg-g').onclick = () => { page = Math.max(0, page - 1); sigListe = ''; majPanneau(true); }; $('#ru-pg-d').onclick = () => { page = Math.min(pages - 1, page + 1); sigListe = ''; majPanneau(true); };
  }
  const nomMois = (d) => ['mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'sept.', 'oct.', 'nov.', 'déc.', 'janv.', 'févr.'][Math.floor((((d % 360) + 360) % 360) / 30)];
  function elementsOnglet() {
    const e = E();
    if (onglet === 'ruche') return RU.liste().map((a) => ({ id: a.id, a, cout: RU.cout(a.id) })).sort((x, y) => cout1(x.cout) - cout1(y.cout));
    if (onglet === 'fleurs') return RU.fleursListe().map((f) => ({ id: f.id, f }));
    return (RU.meta.heritages || []).map((h) => ({ id: h, h: RU.heritageDe(h) })).filter((x) => x.h);
  }
  const cout1 = (c) => (c.miel || 0) + (c.cire || 0) * 8;
  function coutTexte(c) { const m = c.miel ? RU.fmt(c.miel) + ' ' + T('petit.miel', 'miel') : ''; const ci = c.cire ? RU.fmt(c.cire) + ' ' + T('petit.cire', 'cire') : ''; return [m, ci].filter(Boolean).join(' + '); }
  function majPanneau(force) {
    const e = E(); if (!e) return; const ce = e.choixEnCours; let liste = $('#ru-panneau .ru-liste');
    if (ce) { if (!liste) liste = $('#ru-panneau .ru-cartes'); return majCartes(ce, liste); }
    if (!liste) { const c = $('#ru-panneau .ru-cartes'); if (!c) return; c.replaceWith(el('div', 'ru-liste')); cartesSig = ''; sigListe = ''; liste = $('#ru-panneau .ru-liste'); }
    $('#ru-panneau .ru-onglets').style.display = ''; document.querySelectorAll('.ru-onglet').forEach((b) => b.classList.toggle('on', b.dataset.k === onglet));
    if (cartesSig) { cartesSig = ''; const c = $('#ru-panneau .ru-cartes'); if (c) c.replaceWith(el('div', 'ru-liste')); sigListe = ''; return majPanneau(true); }
    const items = elementsOnglet(); const H = liste.clientHeight - 6, par = Math.max(1, Math.floor((H + 3) / 45)); pages = Math.max(1, Math.ceil(items.length / par)); page = Math.min(page, pages - 1);
    $('#ru-pg-n').textContent = pages > 1 ? page + 1 + '/' + pages : ''; $('#ru-pg-g').disabled = page === 0; $('#ru-pg-d').disabled = page >= pages - 1;
    const vue = items.slice(page * par, page * par + par); const sig = onglet + '|' + vue.map((i) => i.id + ':' + ((e.achats[i.id]) || 0) + ((e.fleursSignees || {})[i.id] ? 's' : '')).join(',') + '|' + par;
    if (sig !== sigListe || force) { sigListe = sig; liste.innerHTML = ''; if (!vue.length) liste.appendChild(el('div', 'ru-vide', onglet === 'heritages' ? T('vide.heritages', 'Rien à léguer. Pour l’instant.') : onglet === 'fleurs' ? T('vide.fleurs', 'Le catalogue est fermé. Il faut bien commencer par une réunion.') : T('vide.ruche', 'Rien à acheter. Tu peux cliquer.'))); for (const it of vue) liste.appendChild(ligne(it)); }
    // états (achetable, prix) mis à jour sans reconstruire
    liste.querySelectorAll('.ru-ligne[data-a]').forEach((b) => { const ok = RU.peutAcheter(b.dataset.a); b.classList.toggle('peut', ok); b.classList.toggle('non', !ok); const a = RU.amelioration(b.dataset.a); if (a) { b.querySelector('.p').textContent = coutTexte(RU.cout(a.id)); const n = e.achats[a.id] || 0; b.querySelector('.n').textContent = n > 1 || (a.raison && n) ? '×' + n : ''; } });
    liste.querySelectorAll('.ru-ligne[data-f]').forEach((b) => { const f = (RU.donnees.fleurs || []).find((x) => x.id === b.dataset.f); const ok = f && !e.fleursSignees[f.id] && f.cout && e.miel >= f.cout; b.classList.toggle('peut', !!ok); });
  }
  function ligne(it) {
    const e = E();
    if (it.a) {
      const a = it.a, b = el('button', 'ru-ligne'); b.dataset.a = a.id; b.appendChild(icone('structures', /cire|alv/.test(a.id) ? 0 : /hausse|miel/.test(a.id) ? 4 : 11, 26));
      const d = typeof a.desc === 'string' ? a.desc : (RU.resoudre(a.desc) || {}).t || ''; b.appendChild(el('div', 't', '<b>' + esc(a.nom) + '</b><small>' + esc(d) + '</small>')); b.appendChild(el('div', 'p', '')); b.appendChild(el('span', 'n', ''));
      b.onclick = () => { if (RU.acheter(a.id)) { sigListe = ''; majPanneau(true); } else toast(d, 4200); }; b.oncontextmenu = (ev) => { ev.preventDefault(); toast(d, 5000); }; return b;
    }
    if (it.f) {
      const f = it.f, signee = e.fleursSignees[f.id] || !f.cout; const b = el('button', 'ru-ligne'); b.dataset.f = f.id; b.appendChild(icone('fleurs', RUSCENE.S.indexFleur(f), 28));
      const jr = (((e.jour - 1) % 360) + 360) % 360, ouvert = jr >= f.fenetre[0] - e.sigma && jr <= f.fenetre[1] - e.sigma;
      const fen = nomMois(f.fenetre[0] - e.sigma) + ' – ' + nomMois(f.fenetre[1] - e.sigma); const d = typeof f.desc === 'string' ? f.desc : (RU.resoudre(f.desc) || {}).t || '';
      b.appendChild(el('div', 't', '<b>' + esc(f.nom) + '</b><small>' + (ouvert ? '✿ ' : '') + fen + ' · ' + esc(d) + '</small>')); b.appendChild(el('div', 'p', signee ? '' : RU.fmt(f.cout) + ' ' + T('petit.miel', 'miel')));
      b.onclick = () => { if (!signee && RU.signerFleur(f.id)) { sigListe = ''; majPanneau(true); } else toast(d, 4200); }; return b;
    }
    const h = it.h, actif = RU.meta.heritageActif === h.id; const b = el('button', 'ru-heritage' + (actif ? ' on' : '')); b.appendChild(icone('interface', 13, 30)); b.appendChild(el('div', '', '<b>' + esc(h.nom) + '</b><small>' + esc(typeof h.desc === 'string' ? h.desc : (RU.resoudre(h.desc) || {}).t || '') + '</small>'));
    b.onclick = () => { RU.meta.heritageActif = actif ? null : h.id; RU.sauver(); sigListe = ''; majPanneau(true); toast(actif ? T('heritage.aucun', 'Aucun héritage au prochain printemps.') : T('heritage.pris', 'Ce sera l’héritage du prochain printemps.')); }; return b;
  }
  function majCartes(ce, liste) {
    $('#ru-panneau .ru-onglets').style.display = 'none'; const c = (RU.donnees.choix || []).find((x) => x.id === ce.id); if (!c) return; const sig = ce.id + ce.mode; if (sig === cartesSig && liste.classList.contains('ru-cartes')) return; cartesSig = sig; sigListe = '';
    const bloc = el('div', 'ru-cartes q'); const q = RU.resoudre(c.texte); bloc.appendChild(el('div', 'ru-question', esc(q ? q.t : '')));
    if (ce.mode === 'cartes') for (const o of c.options) { const b = el('button', 'ru-carte', '<b>' + esc(o.libelle) + '</b>' + (o.sousTitre ? '<small>' + esc(o.sousTitre) + '</small>' : '')); b.onclick = () => { RUSON.jouer('carte'); RU.choisir(o.id); majPanneau(true); }; bloc.appendChild(b); }
    liste.replaceWith(bloc);
  }

  /* ───────── journal ───────── */
  function ligneMsg(m, recolore) { const s = el('span', 'ru-msg ' + (m.v || 'recit') + (recolore ? ' recolore' : '')); s.innerHTML = '<b>J' + m.j + '</b>' + esc(m.t); if (m.id) s.dataset.id = m.id; return s; }
  // ordre chronologique garanti : tri stable par jour de ruche (un saut du god mode ne mélange rien)
  const chrono = (j) => j.map((m, i) => [m, i]).sort((a, b) => a[0].j - b[0].j || a[1] - b[1]).map((x) => x[0]);
  function majJournal() {
    const e = E(); const j = e.journal, n = j.length; const zone = $('#ru-journal'), sig = n + ':' + (n ? j[n - 1].t.length : 0) + ':' + e.partie + ':' + zone.clientHeight; if (sig === dernierJournal) return; dernierJournal = sig; zone.innerHTML = '';
    const vues = chrono(j).slice(-6); for (const m of vues) zone.appendChild(ligneMsg(m));
    // on retire les lignes du haut jusqu'à ce que tout tienne : ligne entière, jamais tranchée ; la plus ancienne gardée s'estompe
    // on mesure le contenu réel (sans la marge intérieure) : tout ce qui dépasse sort par le haut, lignes entières
    const cs = getComputedStyle(zone), place = zone.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 1;
    const haut = () => { let t = 0; for (const c of zone.children) t += c.offsetHeight + 1; return t; };
    while (haut() > place && zone.children.length > 1) zone.removeChild(zone.firstChild);
    // un message seul plus haut que la bande : on le coupe à un nombre entier de lignes
    const un = zone.firstChild; if (un && haut() > place) { const lh = parseFloat(cs.lineHeight) || 18; un.style.cssText = 'display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:' + Math.max(1, Math.floor(place / lh)) + ';overflow:hidden'; }
    if (zone.children.length > 2) zone.firstChild.style.opacity = 0.5;
  }

  /* ───────── feuilles ───────── */
  function ouvrirFeuille(titre, corps, pied) {
    const f = $('#ru-feuille'); $('#ru-feuille-titre').textContent = titre; const c = $('#ru-feuille-corps'); c.innerHTML = ''; typeof corps === 'function' ? corps(c) : c.appendChild(corps);
    $('#ru-feuille-pied').innerHTML = ''; if (pied) pied($('#ru-feuille-pied')); f.classList.remove('ru-cache'); feuilleOuverte = titre; RUSON.jouer('ouvre'); RU.pause(true);
  }
  function fermerFeuille() { if (feuilleOuverte == null) return false; $('#ru-feuille').classList.add('ru-cache'); feuilleOuverte = null; if (!ecran) RU.pause(false); return true; }
  // remplit un conteneur page par page sans le faire défiler
  function paginer(conteneur, pied, items, rendre, vide) {
    let pgs = [], i = 0; const mesurer = () => {
      pgs = []; i = 0; while (i < items.length) { conteneur.innerHTML = ''; let n = 0; while (i + n < items.length) { conteneur.appendChild(rendre(items[i + n])); if (conteneur.scrollHeight > conteneur.clientHeight + 1 && n > 0) { conteneur.removeChild(conteneur.lastChild); break; } n++; } pgs.push([i, n]); i += Math.max(1, n); }
    };
    let p = 0; const montrer = () => { conteneur.innerHTML = ''; if (!items.length) { conteneur.appendChild(el('div', 'ru-vide', vide || '')); } else { const [a, n] = pgs[p]; for (let k = 0; k < n; k++) conteneur.appendChild(rendre(items[a + k])); } nav.querySelector('span').textContent = pgs.length > 1 ? p + 1 + ' / ' + pgs.length : ''; nav.children[0].disabled = p === 0; nav.children[2].disabled = p >= pgs.length - 1; };
    const nav = el('div', '', '<button class="ru-btn" aria-label="Précédent">‹</button><span style="min-width:60px;text-align:center"></span><button class="ru-btn" aria-label="Suivant">›</button>'); nav.style.cssText = 'display:flex;gap:10px;align-items:center';
    nav.children[0].onclick = () => { p = Math.max(0, p - 1); montrer(); }; nav.children[2].onclick = () => { p = Math.min(pgs.length - 1, p + 1); montrer(); };
    pied.appendChild(nav); requestAnimationFrame(() => { mesurer(); p = pgs.length ? pgs.length - 1 : 0; montrer(); });
  }
  function feuilleJournal() {
    const e = E(); const rec = new Set(); for (const r of (RU.donnees.revelations || [])) if (e.revelations.includes(r.id) && r.recolore) rec.add(r.recolore);
    ouvrirFeuille(T('boutons.journal', 'Journal'), (c) => { c.dataset.p = 1; }, (pied) => { paginer($('#ru-feuille-corps'), pied, chrono(e.journal), (m) => { const d = el('p', 'ru-j-ligne ru-msg ' + (m.v || 'recit') + (rec.has(m.id) ? ' recolore' : ''), '<b>J' + m.j + '</b>' + esc(m.t)); d.style.maxHeight = 'none'; return d; }, T('vide.journal', 'Rien d’écrit. Rare.')); });
  }
  function feuilleCarnet() {
    const fins = RU.donnees.fins || [], vues = RU.meta.finsVues || [];
    ouvrirFeuille(T('boutons.carnet', 'Carnet des fins'), (c) => { const gr = el('div', 'ru-grille-fins'); fins.forEach((f, i) => { const v = vues.includes(f.id); const secret = f.id === 'zone' || /zone/.test(f.id); const d = el('div', 'ru-fin-case' + (v ? ' vue' : '')); d.appendChild(icone('interface', v ? 25 : 13, 34)); const sil = f.carnet && f.carnet.silhouette ? (RU.resoudre(f.carnet.silhouette) || {}).t : ''; d.appendChild(el('b', '', esc(v ? f.nom : (secret ? '? ? ?' : sil ? sil : '…')))); d.appendChild(el('small', '', v ? esc(f.heritage ? (T('carnet.heritage', 'Héritage : ') + f.heritage.nom) : '') : esc(T('carnet.pliee', 'Une fin encore pliée.')))); gr.appendChild(d); }); c.appendChild(gr); const nf = el('p', '', ''); nf.style.cssText = 'font-size:13px;color:var(--doux);margin:8px 2px'; nf.textContent = vues.length + ' / ' + fins.length; c.appendChild(nf); });
  }
  function feuilleHeritages() { onglet = 'heritages'; page = 0; sigListe = ''; majPanneau(true); }
  function feuilleReglages() {
    ouvrirFeuille(T('boutons.reglages', 'Réglages'), (c) => {
      const r = el('div', 'ru-reg'); const son = RU.reglage('son') !== false;
      const bs = el('button', 'ru-btn', son ? T('reglages.sonOn', 'Son : oui') : T('reglages.sonOff', 'Son : non')); bs.onclick = () => { const v = RU.reglage('son') === false; RU.reglage('son', v); RUSON.activer(v); bs.textContent = v ? T('reglages.sonOn', 'Son : oui') : T('reglages.sonOff', 'Son : non'); majBarre(); };
      const ta = el('textarea'); ta.placeholder = T('reglages.coller', 'Colle ici une sauvegarde pour l’importer.'); ta.spellcheck = false;
      const rg = el('div', 'r'); const be = el('button', 'ru-btn', T('reglages.exporter', 'Exporter')), bi = el('button', 'ru-btn', T('reglages.importer', 'Importer'));
      be.onclick = () => { const t = RU.exporter(); ta.value = t; ta.select(); try { g.SOCLE && SOCLE.exporter(t, 'ruche-sauvegarde.json', 'application/json'); } catch (x) { /* texte à copier à la main */ } };
      bi.onclick = () => { try { RU.importer(ta.value); fermerFeuille(); toast(T('reglages.importe', 'Sauvegarde reprise.')); sigListe = ''; dernierJournal = ''; } catch (x) { toast(x.message, 4200); } };
      rg.append(be, bi); const bn = el('button', 'ru-btn danger', T('reglages.nouvelle', 'Nouvelle partie')); let sur = 0;
      bn.onclick = () => { if (!sur) { sur = 1; bn.textContent = T('reglages.sur', 'Sûr ? Le carnet des fins reste.'); setTimeout(() => { sur = 0; bn.textContent = T('reglages.nouvelle', 'Nouvelle partie'); }, 3500); return; } fermerFeuille(); recommencer(); };
      r.append(bs, el('p', '', T('reglages.texteSauve', 'La partie se garde seule. Tu peux aussi l’emporter ailleurs, en texte.')), rg, ta, bn); c.appendChild(r);
    });
  }

  /* ───────── barre ───────── */
  function construireBarre() {
    const b = $('#ru-barre'); b.innerHTML = '';
    const bt = (id, k, nom, fn) => { const x = el('button', '', ''); x.id = id; x.setAttribute('aria-label', nom); x.appendChild(ic(k, 24)); x.appendChild(el('span', 'l', esc(nom))); x.onclick = fn; b.appendChild(x); return x; };
    bt('ru-b-j', 'journal', T('boutons.journal', 'Journal'), feuilleJournal); bt('ru-b-c', 'carnet', T('boutons.carnet', 'Carnet'), feuilleCarnet); bt('ru-b-h', 'grue', T('boutons.heritages', 'Héritages'), feuilleHeritages);
    bt('ru-b-s', 'son', T('boutons.son', 'Son'), () => { const v = RU.reglage('son') === false; RU.reglage('son', v); RUSON.activer(v); majBarre(); }); bt('ru-b-r', 'menu', T('boutons.reglages', 'Réglages'), feuilleReglages);
  }
  function majBarre() { const s = $('#ru-b-s'); if (!s) return; const on = RU.reglage('son') !== false; s.setAttribute('aria-pressed', on); const cv = s.querySelector('canvas'); const n = ic(on ? 'son' : 'sonoff', 24); cv.replaceWith(n); }

  /* ───────── ouverture et fin : pliage et dépliage ───────── */
  function planchePliage(cv, i) { const c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height); RUSP.dessiner(c, 'pliage', i, cv.width / 2, cv.height / 2, cv.height * 0.9); }
  function ecranOuverture(cle, apres) {
    const R = (RU.donnees.ecrans || {})[cle] || {}; ecran = $('#ru-ecran'); ecran.classList.remove('ru-cache', 'sort'); ecran.innerHTML = '';
    const plis = el('div', 'ru-plis'); const a = el('canvas'), b = el('canvas'); a.width = a.height = b.width = b.height = 300; plis.append(a, b);
    ecran.append(plis, el('h1', '', esc(R.titre || 'RUCHE')), el('p', '', esc(R.accroche || '')));
    const bt = el('button', 'ru-btn p', esc(R.bouton || 'Éclore')); bt.style.cssText = 'height:48px;padding:0 28px;font-size:16px;opacity:0;transition:opacity 1s'; ecran.appendChild(bt);
    let k = 0; const dessiner = () => { planchePliage(a, Math.min(11, k)); planchePliage(b, 12 + Math.min(11, Math.max(0, k - 2))); };
    const id = setInterval(() => { k++; dessiner(); RUSON.jouer('pliage'); if (k >= 14) { clearInterval(id); bt.style.opacity = 1; } }, 520); dessiner();
    bt.onclick = () => { RUSON.activer(RU.reglage('son') !== false); ecran.classList.add('sort'); setTimeout(() => { ecran.classList.add('ru-cache'); ecran = null; RU.pause(false); apres && apres(); }, 1200); };
    RUSP.ecouter(() => dessiner());
  }
  function ecranFin(f) {
    const e = E(); ecran = $('#ru-ecran'); ecran.classList.remove('ru-cache', 'sort'); ecran.innerHTML = ''; RU.pause(true);
    const plis = el('div', 'ru-plis'); const a = el('canvas'), b = el('canvas'); a.width = a.height = b.width = b.height = 300; plis.append(a, b); ecran.appendChild(plis);
    const ep = el('div', 'ru-epilogue'); ecran.appendChild(ep);
    const lignes = []; const dr = Object.values(e.drapeaux || {}).map(String); const add = (t) => { const r = RU.resoudre(t); if (r && r.t) lignes.push(r.t); };
    (f.scenes || []).forEach(add); (f.epilogue || []).forEach(add); for (const k of Object.keys(f.variantes || {})) if (dr.includes(k) || (k === 'garde' && dr.includes('gardes')) || (k === 'expulse' && dr.includes('expulses')) || (k === 'porteOuverte' && dr.includes('suivie')) || (k === 'porteFermee' && dr.includes('ignoree'))) add(f.variantes[k]);
    const R = (RU.donnees.ecrans || {}).fin || {}; const acc = el('p', '', esc(R.accroche || '')); acc.style.opacity = 0; acc.style.transition = 'opacity 1.5s'; const bt = el('button', 'ru-btn p', esc(R.bouton || 'Le printemps suivant')); bt.style.cssText = 'height:48px;padding:0 28px;font-size:16px;opacity:0;transition:opacity 1s'; ecran.append(acc, bt);
    const titre = el('div', 'ru-fin-nom', esc(f.nom || '')); titre.style.cssText = 'font:700 22px var(--serif);letter-spacing:.06em'; ecran.insertBefore(titre, ep);
    // l'écho de l'ouverture : l'abeille replie ses ailes et la fleur se referme, jusqu'au cocon et au bouton (jamais jusqu'à la feuille plate, qui
    // laissait un carré de papier à l'écran) ; elles dorment le temps de l'épilogue, puis se rouvrent ensemble quand le printemps est prêt
    const DORT = 6; plis.classList.add('dort'); let k = 11, i = 0; const dessiner = (n) => { const q = Math.max(DORT, Math.min(11, n)); planchePliage(a, q); planchePliage(b, 12 + q); };
    dessiner(11); const dep = setInterval(() => { k--; dessiner(k); RUSON.jouer('pliage'); if (k <= DORT) clearInterval(dep); }, 760);
    // chaque ligne reste le temps d'être lue ; celles du haut s'en vont entières
    const ecrire = () => { if (i < lignes.length) { const txt = lignes[i++]; ep.appendChild(el('span', '', esc(txt))); while (ep.scrollHeight > ep.clientHeight + 1 && ep.children.length > 1) ep.removeChild(ep.firstChild); setTimeout(ecrire, 1300 + txt.length * 34); } else setTimeout(() => { let q = DORT; const rep = setInterval(() => { q++; dessiner(q); RUSON.jouer('pliage'); if (q >= 11) { clearInterval(rep); acc.style.opacity = 1; bt.style.opacity = 1; } }, 520); }, 1600); };
    setTimeout(ecrire, 3000);
    bt.onclick = () => { ecran.classList.add('sort'); setTimeout(() => { ecran.classList.add('ru-cache'); ecran = null; recommencer(true); }, 900); };
  }
  function recommencer(apresFin) {
    RU.nouvellePartie(); sigListe = ''; dernierJournal = ''; vueCompteurs = { nectar: 0, miel: 0, cire: 0 }; onglet = 'ruche'; page = 0; cartesSig = '';
    const c = $('#ru-panneau .ru-cartes'); if (c) { c.replaceWith(el('div', 'ru-liste')); }
    RU.pause(true); ecranOuverture('printemps');
  }

  /* ───────── démarrage ───────── */
  function boucle(t) {
    requestAnimationFrame(boucle); const e = E(); if (!e) return; const dt = Math.min(0.1, (t - (boucle.d || t)) / 1000); boucle.d = t;
    if (!boucle.k || t - boucle.k > 66) { boucle.k = t; majCompteurs(0.066); }
    if (!boucle.p || t - boucle.p > 250) { boucle.p = t; majPanneau(); majJournal(); }
  }
  async function demarrer() {
    construireCompteurs(); construirePanneau(); construireBarre();
    if (g.SOCLE && SOCLE.retour) SOCLE.retour.ajouter(() => fermerFeuille());
    $('#ru-feuille-fermer').onclick = fermerFeuille; $('#ru-feuille').addEventListener('pointerdown', (ev) => { if (ev.target.id === 'ru-feuille') fermerFeuille(); });
    $('#ru-menu').onclick = feuilleReglages; $('#ru-bug').onclick = () => { RU.toucher('bug'); }; $('#ru-jour').onclick = () => RU.toucher('reclamations'); $('#ru-journal').onclick = feuilleJournal;
    const rb = el('button', 'ru-rosette'); rb.id = 'ru-rosette'; rb.setAttribute('aria-label', 'Rosette des fleurs'); rb.style.cssText = 'position:absolute;z-index:6;right:6px;bottom:8px;width:68px;height:68px;border-radius:50%'; rb.onclick = () => { onglet = 'fleurs'; page = 0; sigListe = ''; majPanneau(true); };
    $('#ru-scene').appendChild(rb);
    $('#ru-fleur').addEventListener('pointerdown', (ev) => { ev.preventDefault(); RU.cliquer(); const r = $('#ru-sp').getBoundingClientRect(); if (g.RUSCENE) { RUSCENE.V.clic(ev.clientX - r.left, ev.clientY - r.top); RUSCENE.viser(ev.clientX - r.left, ev.clientY - r.top); } });
    RUSP.ecouter(() => icones.forEach(tracer));
    RU.pause(true); await RU.demarrer(); RUSP.charger(); RUSCENE_INIT(); RUSON.brancher(); RUSCENE.geometrie();
    RU.on('message', () => { dernierJournal = ''; }); RU.on('choix', () => { cartesSig = ''; majPanneau(true); });
    RU.on('revelation', (r) => { const t = RU.resoudre((r.textes || [])[0]); if (t) annonce(t.t, 7000); });
    RU.on('fin', (f) => setTimeout(() => ecranFin(f), 3500)); RU.on('effondrement', () => toast(T('effondrement', 'On reprend. Les faux-bourdons ont gardé une copie.'), 4500));
    RU.on('acte', (n) => { sigListe = ''; });
    RU.on('achat', () => { sigListe = ''; });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { dernierJournal = ''; });   // la bande est remesurée avec les vraies polices
    majBarre();
    const e = E();
    if (e.temps < 1 && !e.journal.length) ecranOuverture(RU.meta.finsVues.length ? 'printemps' : 'ouverture');
    else { RU.pause(false); const h = RU.accueilHorsLigne; if (h) { const m = RU.pool('horsLigne', { duree: h.duree, n: h.n }); toast(m ? m.t : 'Tu t’es absenté ' + h.duree + '.', 6000); RU.accueilHorsLigne = null; } }
    requestAnimationFrame(boucle);
  }
  g.RUI = { toast, annonce, ouvrirFeuille, fermerFeuille };
  window.addEventListener('DOMContentLoaded', () => { demarrer().catch((x) => { console.error(x); }); });
})(window);
