/* Voyages · profils — la page d'un visiteur : portrait, part découverte, modules, médailles, journal de voyage, records.
   PF.ui.profil(id) : le sien si id est absent ; celui d'un autre se regarde sans rien changer. */
(function () {
  'use strict';
  const PF = (window.PF = window.PF || {});
  const BT = window.BT, UI = PF.ui;
  if (!BT || !UI) return;
  const { el, bouton, son, date, duree, pourcent, portrait } = UI;

  const moduleInfo = (m) => {
    const def = PF.definitions[m] || {};
    const l = BT.modules ? Array.from(BT.modules.catalogue.values()).filter((x) => x.chemin === m) : [];
    const f = l.find((x) => x.vignette && !x.hash) || l.find((x) => x.vignette) || l[0];
    return { id: m, def, nom: def.nom || (f && f.nom) || m, vignette: f && f.vignette };
  };
  const SVG = 'http://www.w3.org/2000/svg';
  /* un anneau de laiton qui se remplit */
  function anneau(parent, part, classe) {
    const s = document.createElementNS(SVG, 'svg'); s.setAttribute('viewBox', '0 0 100 100'); s.setAttribute('class', 'pf-anneau ' + (classe || ''));
    s.innerHTML = '<circle cx="50" cy="50" r="45" class="fond"/><circle cx="50" cy="50" r="45" class="arc" pathLength="100" transform="rotate(-90 50 50)" style="stroke-dasharray:' + pourcent(part) + ' 100' + (part > 0 ? '' : ';opacity:0') + '"/>';
    parent.appendChild(s); return s;
  }
  /* la vignette d'un module : son objet dans la boutique ; sinon, une fois visité, son image d'attente ; sinon son initiale */
  function vignetteRonde(parent, info, part, visite) {
    const r = el('span', 'pf-ronde', parent);
    const initiale = () => el('b', '', r, info.nom.replace(/^(Le |La |Les |L’)/i, '').charAt(0));
    const src = info.vignette || (visite || part > 0 ? PF.avatar.base + '../attente/images/petit/at-' + info.id + '.webp' : null);
    if (src) { const i = el('img', info.vignette ? '' : 'plein', r); i.alt = ''; i.draggable = false; i.loading = 'lazy'; i.src = src; i.addEventListener('error', () => { i.remove(); initiale(); }); }
    else initiale();
    anneau(r, part);
    return r;
  }
  /* une médaille peinte ; son motif tient à son identifiant (toujours le même) */
  const MOTIFS = ['m-etoile', 'm-escargot', 'm-tartine', 'm-champignon', 'm-cle', 'm-lune', 'm-pieuvre', 'm-theiere'];
  const graine = (s) => Array.from(s).reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 7);
  function medaille(parent, etat, cle) {
    const d = el('span', 'pf-medaille ' + etat, parent);
    const i = el('img', '', d); i.alt = ''; i.draggable = false; i.loading = 'lazy';
    i.src = PF.avatar.base + 'images/' + 'medailles/' + (etat === 'secret' ? 'm-secrete' : MOTIFS[(graine(cle) >>> 3) % MOTIFS.length]) + '.webp';
    return d;
  }

  let ouvert = null;
  async function profil(id, onglet) {
    if (ouvert) return;
    const moi = PF.courant(); if (!moi) return;
    id = id || moi.id;
    const p = PF.liste().find((x) => x.id === id); if (!p) return;
    const visite = id !== moi.id;
    let detail = null, volet = onglet || 'modules', B = null, defile = 0;
    const q = UI.ecran({ nom: 'profil', opaque: true, retour: () => { if (detail) { detail = null; dessiner(); return true; } return false; }, fini: () => { ouvert = null; if (off) off(); } });
    ouvert = q;
    let off = null;
    const colonne = el('div', 'pf-colonne', q.el), cahier = el('div', 'pf-cahier', q.el);
    bouton('pf-rond pf-fermer', q.el, '', () => q.fermer(), 'Refermer');
    son('froisse', 0.35);

    function peindreColonne() {
      const pp = PF.liste().find((x) => x.id === id) || p;
      colonne.textContent = '';
      const petit = innerHeight < 500;
      const tete = el('div', 'pf-col-tete', colonne);
      portrait(tete, pp.avatar, petit ? innerHeight * 0.4 : Math.min(innerHeight * 0.36, 300));
      el('div', 'pf-plume pf-col-nom', colonne, pp.nom);
      el('div', 'pf-col-depuis', colonne, (visite ? 'En visite : on regarde sans toucher' : 'Visiteur depuis le ' + date(pp.cree)));
      const tot = el('div', 'pf-total', colonne);
      const cad = el('span', 'pf-cadran', tot); anneau(cad, B ? B.total : pp.resume && pp.resume.part, 'gros');
      el('b', '', cad, (pourcent(B ? B.total : pp.resume && pp.resume.part)) + ' %');
      el('span', 'pf-total-mot', tot, 'de la boutique découverte');
      const actes = el('div', 'pf-col-actes', colonne);
      const porte = bouton('pf-porte', actes, '', async () => { son('grincement', 0.4); UI.cabinet(id); }, visite ? 'Entrer dans son cabinet' : 'Entrer dans mon cabinet');
      el('i', '', porte); el('span', '', porte, visite ? 'Son cabinet' : 'Mon cabinet');
      const r = el('div', 'pf-col-liens', actes);
      bouton('pf-lien', r, 'Le registre', () => { q.fermer(); UI.registre(); });
      if (visite) bouton('pf-lien', r, 'Mon portrait', () => { q.fermer(); profil(); });
      else bouton('pf-lien', r, pp.signe ? 'Retoucher' : 'Signer', () => UI.signer(pp, () => { peindreColonne(); }));
    }

    const VOLETS = [['modules', 'Découvertes'], ['medailles', 'Médailles'], ['journal', 'Journal'], ['records', 'Records']];
    const onglets = el('div', 'pf-onglets', cahier), page = el('div', 'pf-feuillet', cahier);
    for (const [k, nom] of VOLETS) { const b = bouton('pf-onglet', onglets, nom, () => { volet = k; detail = null; defile = 0; son('froisse', 0.2); dessiner(); }); b.dataset.k = k; }

    const ids = () => Object.keys(PF.definitions);
    const fiche = (m) => (B && B.modules[m]) || { part: 0, vus: {}, temps: 0, visites: 0, records: {} };

    function dessiner() {
      for (const b of onglets.children) { b.classList.toggle('choisi', b.dataset.k === volet); b.setAttribute('aria-selected', b.dataset.k === volet); }
      page.textContent = ''; page.scrollTop = 0; page.className = 'pf-feuillet v-' + volet;
      if (!B) { el('p', 'pf-vide', page, 'On feuillette les souvenirs…'); return; }
      ({ modules: detail ? unModule : modules, medailles, journal, records })[volet]();
    }

    function modules() {
      const l = ids().map((m) => Object.assign(moduleInfo(m), { f: fiche(m) }));
      l.sort((a, b) => (b.f.part - a.f.part) || (b.f.visites - a.f.visites) || a.nom.localeCompare(b.nom, 'fr'));
      const commences = l.filter((x) => x.f.part > 0 || x.f.visites > 0), reste = l.filter((x) => !(x.f.part > 0 || x.f.visites > 0));
      const bloc = (titre, liste) => {
        if (!liste.length) return;
        el('div', 'pf-inter', page, titre);
        const g = el('div', 'pf-modules', page);
        for (const x of liste) {
          const b = bouton('pf-module' + (x.f.part >= 1 ? ' complet' : '') + (x.f.part > 0 || x.f.visites ? '' : ' neuf'), g, '', () => { defile = page.scrollTop; detail = x.id; son('froisse', 0.25); dessiner(); });
          vignetteRonde(b, x, x.f.part, x.f.visites > 0);
          el('span', 'pf-module-nom', b, x.nom);
          el('span', 'pf-module-part', b, x.f.part >= 1 ? 'Tout vu !' : pourcent(x.f.part) + ' %');
        }
      };
      bloc(visite ? 'Où ' + p.nom + ' est passé' : 'Là où tu es passé', commences);
      bloc('Ce qu’il reste à voir', reste);
      page.scrollTop = defile;
    }

    function unModule() {
      const x = moduleInfo(detail), f = fiche(detail), D = x.def.decouvertes || [];
      const t = el('div', 'pf-mod-tete', page);
      bouton('pf-rond pf-arriere', t, '‹', () => { detail = null; dessiner(); }, 'Tous les modules');
      vignetteRonde(t, x, f.part, f.visites > 0);
      const tt = el('div', '', t);
      el('div', 'pf-mod-nom', tt, x.nom);
      const vus = D.filter((d) => f.vus[d.id]).length;
      el('div', 'pf-menu-note', tt, pourcent(f.part) + ' % · ' + vus + ' sur ' + D.length + ' découvertes' + (f.visites ? ' · ' + f.visites + (f.visites > 1 ? ' visites' : ' visite') + ' · ' + duree(f.temps) : ' · pas encore visité'));
      const groupes = new Map();
      for (const d of D) { const g = d.groupe || 'Découvertes'; if (!groupes.has(g)) groupes.set(g, []); groupes.get(g).push(d); }
      for (const [nom, l] of groupes) {
        el('div', 'pf-inter', page, nom + '  (' + l.filter((d) => f.vus[d.id]).length + '/' + l.length + ')');
        const g = el('div', 'pf-decouvertes', page);
        for (const d of l) {
          const vu = f.vus[d.id], c = el('div', 'pf-decouverte' + (vu ? ' vue' : ''), g);
          el('i', '', c, vu ? '✦' : '?');
          const txt = el('div', '', c);
          if (vu) { el('b', '', txt, d.nom); el('span', '', txt, date(vu)); }
          else { el('b', 'ombre', txt); el('span', '', txt, d.indice || 'À découvrir'); } // jamais le nom avant de l'avoir vu
        }
      }
      const med = x.def.medailles || [];
      if (med.length) { el('div', 'pf-inter', page, 'Médailles d’ici'); const g = el('div', 'pf-medailles', page); for (const m of med) uneMedaille(g, detail, m, x); }
    }

    function uneMedaille(g, m, md, info) {
      const quand = B.medailles[m + '/' + md.id], etat = quand ? 'gagnee' : md.secret ? 'secret' : 'attente';
      const c = el('div', 'pf-med-case ' + etat, g);
      medaille(c, etat, m + '/' + md.id);
      if (etat === 'secret') { c.setAttribute('aria-label', 'Une surprise'); return; } // « ? », sans un mot
      el('b', '', c, md.nom);
      el('span', 'pf-med-texte', c, md.texte);
      el('span', 'pf-med-ou', c, info.nom + (quand ? ' · ' + date(quand) : ''));
    }

    function medailles() {
      const toutes = [];
      for (const m of ids()) { const x = moduleInfo(m); for (const md of x.def.medailles || []) toutes.push({ m, md, x, quand: B.medailles[m + '/' + md.id] || 0 }); }
      const gagnees = toutes.filter((t) => t.quand).sort((a, b) => b.quand - a.quand), autres = toutes.filter((t) => !t.quand).sort((a, b) => (a.md.secret ? 1 : 0) - (b.md.secret ? 1 : 0));
      el('div', 'pf-inter', page, gagnees.length ? gagnees.length + (gagnees.length > 1 ? ' médailles décrochées' : ' médaille décrochée') : 'La vitrine attend sa première médaille');
      const g = el('div', 'pf-medailles', page);
      for (const t of gagnees) uneMedaille(g, t.m, t.md, t.x);
      if (autres.length) { el('div', 'pf-inter', page, 'Encore dans le tiroir : ' + autres.length); const h = el('div', 'pf-medailles', page); for (const t of autres) uneMedaille(h, t.m, t.md, t.x); }
    }

    function phrase(j) {
      const x = j.module ? moduleInfo(j.module) : null, d = x && x.def;
      if (j.quoi === 'arrivee') return ['✒', 'Arrivée à la boutique.'];
      if (!x) return null;
      if (j.quoi === 'module') return ['➤', 'Premier passage chez « ' + x.nom + ' ».'];
      if (j.quoi === 'complet') return ['★', 'A tout vu chez « ' + x.nom + ' » !'];
      if (j.quoi === 'medaille') { const m = (d.medailles || []).find((q2) => q2.id === j.id); return ['◉', 'Médaille « ' + (m ? m.nom : j.id) + ' » (' + x.nom + ').']; }
      if (j.quoi === 'record') { const r = (d.records || []).find((q2) => q2.id === j.id); return ['▲', 'Nouveau record : ' + (r ? r.nom.charAt(0).toLowerCase() + r.nom.slice(1) : j.id) + ' (' + x.nom + ').']; }
      return null;
    }
    function journal() {
      const temps = ids().map((m) => ({ x: moduleInfo(m), t: fiche(m).temps })).filter((t) => t.t > 0).sort((a, b) => b.t - a.t);
      const total = Object.values(B.modules).reduce((n, m) => n + (m.temps || 0), 0);
      el('div', 'pf-inter', page, 'Temps passé : ' + duree(total));
      if (temps.length) {
        const g = el('div', 'pf-temps', page), max = temps[0].t;
        for (const t of temps.slice(0, 5)) { const l = el('div', 'pf-temps-l', g); el('span', 'n', l, t.x.nom); const bar = el('span', 'barre', l); el('i', '', bar).style.width = Math.max(4, t.t / max * 100) + '%'; el('span', 'v', l, duree(t.t)); }
      }
      const lignes = B.journal.slice().sort((a, b) => b.quand - a.quand).map((j) => ({ j, f: phrase(j) })).filter((l) => l.f).slice(0, 150);
      el('div', 'pf-inter', page, 'Le journal de voyage');
      if (!lignes.length) el('p', 'pf-vide', page, 'Les premières pages sont encore blanches.');
      let jour = '';
      for (const { j, f } of lignes) {
        const dj = date(j.quand);
        if (dj !== jour) { jour = dj; el('div', 'pf-jour', page, 'Le ' + dj); }
        const l = el('div', 'pf-entree q-' + j.quoi, page); el('i', '', l, f[0]); el('span', '', l, f[1]);
      }
    }

    function records() {
      const faits = [], attente = [];
      for (const m of ids()) { const x = moduleInfo(m); for (const r of x.def.records || []) { const v = fiche(m).records[r.id]; (v === undefined ? attente : faits).push({ x, r, v }); } }
      el('div', 'pf-inter', page, faits.length ? 'Les records de ' + p.nom : 'Aucun record inscrit pour l’instant');
      const g = el('div', 'pf-records', page);
      for (const t of faits) { const c = el('div', 'pf-record', g); vignetteRonde(c, t.x, fiche(t.x.id).part, true); const tx = el('div', 't', c); el('b', '', tx, t.r.nom); el('span', '', tx, t.x.nom); const v = el('div', 'v', c); el('b', '', v, Number(t.v).toLocaleString('fr-FR')); el('span', '', v, t.r.unite || ''); }
      if (attente.length) {
        el('div', 'pf-inter', page, 'Des lignes restent libres');
        const h = el('div', 'pf-records libres', page);
        for (const t of attente) { const c = el('div', 'pf-record libre', h); const tx = el('div', 't', c); el('b', '', tx, t.r.nom); el('span', '', tx, t.x.nom); el('div', 'v', c, '—'); }
      }
      el('p', 'pf-menu-note pf-centre', page, 'Aucun classement : chacun sa page.');
    }

    async function charger() {
      try { B = await PF.bilan(id); } catch (e) { UI.erreur(e); B = { total: 0, modules: {}, medailles: {}, journal: [] }; }
      if (q.ferme) return;
      peindreColonne(); const s = page.scrollTop; dessiner(); page.scrollTop = s;
    }
    peindreColonne(); dessiner();
    await charger();
    const relancer = () => { if (!q.ferme) { peindreColonne(); } };
    window.addEventListener('resize', relancer);
    off = () => window.removeEventListener('resize', relancer);
  }
  UI.profil = profil;
})();
