/* Le Graveur à deux mains · la coquille de l'atelier : la machine et la feuille prennent tout, les outils restent au bord.
   Une seule boucle, un banc actif à la fois ; un banc absent est remplacé par un bouchon (la feuille seule, qui se dessine).
   Global GV.interface. Voir CONTRAT.md. */
(function () {
  'use strict';
  const GV = (globalThis.GV = globalThis.GV || {});
  const N = () => GV.noyau;
  const S = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const ICONES = {
    pendules: S('<path d="M5 3h14M12 3l-1.5 13"/><circle cx="10.2" cy="18.5" r="2.8"/><path d="M5 20c3 2 9 2 14-1" opacity=".55"/>'),
    compas: S('<circle cx="12" cy="12" r="9"/><circle cx="14.5" cy="12" r="4.6"/><circle cx="15.8" cy="10.6" r=".9"/><path d="M12 1.5V3M12 21v1.5M1.5 12H3M21 12h1.5"/>'),
    fils: S('<circle cx="4" cy="5" r="2"/><circle cx="20" cy="5" r="2"/><path d="M5.5 6.4L12 15l6.5-8.6"/><circle cx="12" cy="17" r="2.4"/>'),
    cuivre: S('<circle cx="12" cy="7" r="4.5"/><path d="M12 2.5v9M7.5 7h9M3 16h18M5 20h14"/>'),
    dessins: S('<path d="M12 12c5-9 11 1 0 0s-5-13 0 0-11 9 0 0 3 13 0 0z"/>'),
    carnet: S('<path d="M12 6c-2-2-5-2-9-1v14c4-1 7-1 9 1 2-2 5-2 9-1V5c-4-1-7-1-9 1zM12 6v14"/>'),
    garder: S('<path d="M6 3h12v18l-6-4-6 4z"/>'),
    graver: S('<path d="M4 20l4-1L20 7l-3-3L5 16zM14 7l3 3M4 22h16"/>'),
    pause: S('<path d="M9 5v14M15 5v14"/>'), jouer: S('<path d="M8 5l11 7-11 7z"/>'),
    feuille: S('<path d="M5 4h14v16H5z"/><path d="M8 14c2-6 5 4 8-4"/>'),
    machine: S('<path d="M3 9h18M5 9v11M19 9v11M7 9V4h10v5M12 9v7"/><circle cx="12" cy="17.5" r="1.8"/>'),
    dessous: S('<path d="M3 5h18M8 5l-1 10M16 5l1 10M12 9v11M8.5 17L12 20.5l3.5-3.5"/>'),
    plume: S('<path d="M5 19l3-8 9-7-6 10-4 3zM5 19l4-4"/>'),
    neuf: S('<path d="M5 4h10l4 4v12H5z"/><path d="M12 10v7M8.5 13.5h7"/>'),
    moins: S('<path d="M6 12h12"/>'), plus: S('<path d="M6 12h12M12 6v12"/>'),
    machineP: S('<circle cx="9" cy="9" r="4.2"/><circle cx="16.5" cy="15.5" r="3.4"/><path d="M9 2.8v2M9 13.2v2M2.8 9h2M13.2 9h2M4.6 4.6L6 6M12 12l1.4 1.4M16.5 10.4v1.7M16.5 18.9v1.7M11.4 15.5h1.7M19.9 15.5h1.7"/>'),
    enregistrer: S('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.6" fill="currentColor"/>'),
    arreter: S('<rect x="6" y="6" width="12" height="12" rx="2"/>'),
    poignee: S('<path d="M12 3v7M8 10h8l-1 10H9z"/>'),
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function el(tag, cls, html, attrs) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]); return e; }
  const BANCS = [['pendules', 'Pendules'], ['compas', 'Compas'], ['fils', 'Fils'], ['cuivre', 'Cuivre']];
  const DELAI = 4; // secondes avant que les outils s'effacent
  const SOUS = { pendules: 'L’harmonographe', compas: 'Le compas aux mille dents', fils: 'La table aux deux fils', cuivre: 'Le cuivre et la presse' };
  const AIDE = '<p>Tout ce qui se dessine ici vient d’une machine que tu vois bouger.</p>'
    + '<p><b>Pendules.</b> Attrape un poids, écarte-le, lâche-le. La plume suit les deux balanciers ; le troisième fait osciller la feuille. Deux fréquences en rapport simple (un intervalle de musique) donnent une figure qui se referme presque ; le léger désaccord la fait tourner.</p>'
    + '<p><b>Compas.</b> Une roue dentée roule dans un anneau, ou autour. Le trou choisi dessine. Le nombre de dents décide du nombre de boucles.</p>'
    + '<p><b>Fils.</b> Deux poignées, deux cordes, une plume : à deux mains, ou à deux. « Enregistrer » garde ta main : rejoue-la en boucle, à la vitesse que tu veux, et improvise avec l’autre.</p>'
    + '<p><b>Cuivre.</b> Grave un dessin, encre, essuie, passe sous la presse : le tirage sort à l’envers, comme un miroir.</p>'
    + '<p><b>Machine.</b> Les vues, les encres, les gestes, les dessins de l’atelier, comparer deux feuilles, et le bal des machines.</p>'
    + '<p><b>Carnet.</b> Garde une feuille : tu retrouveras le dessin et le réglage qui l’a fait naître.</p>';
  const CREDITS = '<p>Harmonographe latéral d’après les machines du XIXᵉ siècle (H. Blackburn, vers 1844 ; S. C. Tisley, 1873 ; Goodwin pour la table mobile).</p>'
    + '<p>Courbes des roues : hypotrochoïdes et épitrochoïdes. Toutes les trajectoires sont calculées, aucune n’est dessinée d’avance.</p>'
    + '<p>Polices Gelasio et Atkinson Hyperlegible (SIL OFL 1.1).</p>';

  /* ═════════ le bouchon : un banc absent montre quand même la feuille qui se dessine ═════════ */
  function bouchon(id) {
    const nom = SOUS[id] || id;
    return {
      id, nom, bouchon: true,
      creer(hote, ctx) {
        const cv = el('canvas', 'gv-bouchon'); hote.appendChild(cv); const c = cv.getContext('2d');
        const couche = document.createElement('canvas'), cc = couche.getContext('2d');
        let l = 0, h = 0, k = 1, cadre = null, o = null, i = 0, pause = false, choisi = null, rendu = null, acc = 0;
        const liste = () => (id === 'compas' ? GV.reglages.compas.concat(GV.reglages.train) : GV.reglages[id] || []);
        function feuille() {
          if (!cadre || !o) return;
          couche.width = couche.height = Math.max(2, Math.round(cadre.l * k));
          N().papier2D(cc, 0, 0, couche.width, couche.height, o.support.rendu);
          const fin = i; i = 1; avancer(fin);
        }
        function avancer(jusqua) {
          const n = o.points.length / 4, a = Math.min(n, Math.max(i, jusqua));
          if (a > i) { N().tracer2D(cc, o, { x: 0, y: 0, l: couche.width }, { de: i, a, largeur: Math.max(0.6, (o.outil.largeur * couche.width) / 240) }); i = a; }
        }
        function peindre() {
          if (!cadre || !o) return;
          c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, l, h);
          const { x, y, l: L } = cadre, miroir = id === 'cuivre';
          c.save(); c.shadowColor = 'rgba(10,5,0,.6)'; c.shadowBlur = 30; c.shadowOffsetX = 8; c.shadowOffsetY = 14; c.fillStyle = '#000'; c.fillRect(x, y, L, L); c.restore();
          c.drawImage(couche, x, y, L, L);
          if (miroir) { c.fillStyle = 'rgba(190,104,52,.42)'; c.fillRect(x, y, L, L); }
          const n = o.points.length / 4;
          if (i < n && id !== 'cuivre') {
            const j = (i - 1) * 4, px = x + L / 2 + (o.points[j] * L) / 240, py = y + L / 2 - (o.points[j + 1] * L) / 240;
            c.fillStyle = '#c99b55'; c.beginPath(); c.arc(px, py, 4.5, 0, 7); c.fill(); c.strokeStyle = 'rgba(60,35,10,.7)'; c.lineWidth = 1; c.beginPath(); c.arc(px, py, 8, 0, 7); c.stroke();
          }
        }
        const inst = {
          bouchon: true,
          taille(L, H, dpr) {
            l = L; h = H; k = Math.min(2, dpr); /* la 2D ne coûte pas : pleine définition */ cv.width = Math.round(l * k); cv.height = Math.round(h * k);
            const m = ctx.marges, lw = l - m.gauche - m.droite, lh = h - m.haut - m.bas, c0 = Math.max(80, Math.min(lw, lh) - 8);
            cadre = { x: m.gauche + (lw - c0) / 2, y: m.haut + (lh - c0) / 2, l: c0 };
            feuille(); peindre();
          },
          image(t, dt) {
            if (!o || pause) return;
            const n = o.points.length / 4;
            if (i >= n) return;
            acc += dt * 1500; const pas = Math.floor(acc); if (!pas) return; acc -= pas;
            avancer(i + pas); peindre(); ctx.son && ctx.son.frotter('plume', 0.25);
            if (i >= n) ctx.evenement('oeuvre', inst.oeuvre());
          },
          charger(oe, opt = {}) {
            o = N().oeuvre(Object.assign({}, oe)); if (!o.points.length) N().recalculer(o);
            if (rendu) o.support = Object.assign({}, o.support, { rendu });
            const n = o.points.length / 4; i = opt.fini || id === 'cuivre' ? n : Math.max(1, Math.floor(n * (opt.part || 0))); pause = false; feuille(); peindre(); ctx.evenement('etat');
          },
          oeuvre() {
            if (!o) return null;
            const n = o.points.length / 4, r = Object.assign({}, o, { id: N().id(), date: Date.now(), points: o.points.slice(0, i * 4) });
            if (i < n) r.jusqua = o.points[(i - 1) * 4 + 3];
            return r;
          },
          reglages() {
            if (id !== 'pendules' || !o) return [];
            const a = GV.reglages.lireAccord(o.parametres);
            return [
              { cle: 'intervalle', nom: 'Intervalle', type: 'choix', options: GV.reglages.intervalles, valeur: a.id },
              { cle: 'desaccord', nom: 'Léger désaccord', type: 'curseur', min: -GV.reglages.DESACCORD_MAX, max: GV.reglages.DESACCORD_MAX, pas: 0.01, valeur: +a.desaccord.toFixed(2), unite: '%' },
            ];
          },
          regler(cle, v) {
            if (id !== 'pendules' || !o) return;
            const a = GV.reglages.lireAccord(o.parametres);
            const p = GV.reglages.accorder(o.parametres, cle === 'intervalle' ? v : a.id, cle === 'desaccord' ? +v : a.desaccord);
            inst.charger(Object.assign({}, o, { parametres: p, points: null, jusqua: undefined, couches: null, nom: '' }), { part: 0.04 });
          },
          prereglages: () => liste().map((r) => ({ id: r.id, nom: r.nom, phrase: r.phrase })),
          appliquer(pid) {
            const m = id === 'compas' && GV.reglages.trouver('train', pid) ? 'train' : id;
            const r = GV.reglages.trouver(m, pid); if (!r) return;
            choisi = pid; inst.charger(GV.reglages.oeuvre(m, r), { part: 0.02 });
          },
          rendu(nouveau) {
            rendu = nouveau; if (!o) return;
            o.support = Object.assign({}, o.support, { rendu: nouveau });
            const R = N().RENDUS[nouveau]; o.outil = Object.assign({}, o.outil, { couleur: R.encre }); o.couches = null; feuille(); peindre();
          },
          actions: () => (id === 'cuivre' ? [] : [
            { id: 'pause', nom: pause ? 'Reprendre' : 'Pause', icone: pause ? ICONES.jouer : ICONES.pause, actif: pause },
            { id: 'neuf', nom: 'Nouvelle feuille', icone: ICONES.neuf },
          ]),
          agir(a) { if (a === 'pause') pause = !pause; if (a === 'neuf' && o) { i = 1; feuille(); peindre(); pause = false; } ctx.evenement('etat'); },
          etat: () => ({ preset: choisi, parametres: o ? o.parametres : null, i }),
          restaurer(e) { if (e && e.preset) inst.appliquer(e.preset); },
          actif() {},
          photo(largeur = 2000) { return Promise.resolve(N().vignette(inst.oeuvre(), largeur, { largeur: (o.outil.largeur * largeur) / 240 })); },
          detruire() { cv.remove(); },
        };
        return inst;
      },
    };
  }

  /* ═════════ la coquille ═════════ */
  function demarrer(o = {}) {
    const racine = o.hote || document.body;
    const scene = el('div', 'gv-scene'); racine.appendChild(scene);
    const hotes = {}, insts = {}, parImage = [];
    let courant = null, derniereOeuvre = null, surPlaque = '', renduChoisi = null, E = null, carnet = null, deux = null, comparer = null, bal = null, Q = null, tiroirMachine = null;
    const marges = { haut: 62, bas: 140, gauche: 8, droite: 8 };
    const qualite = { niveau: 'auto', echelle: 1 };
    const son = GV.son ? GV.son.creer() : null;
    const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const inst = () => insts[courant];
    const enSpectacle = () => !!(bal && bal.enCours());

    /* ── l'écrin : au repos, l'image seule ── */
    E = ECRIN.creer({
      hote: racine, cle: 'graveur', titre: 'Le Graveur à deux mains', sous: SOUS.pendules, sceau: 'G', delai: DELAI,
      qualite: { defaut: 'auto', change: (v, ech) => { qualite.niveau = v; qualite.echelle = v === 'auto' && Q ? Q.echelle : ech; if (E) mesurer(); } },
      son: son ? { change: (actif) => son.muet(!actif), aide: 'Les bruits de l’atelier : plume, dents, cordes, presse.' } : null,
      reglages: son ? [{ id: 'accord', nom: 'Entendre l’accord', aide: 'Deux notes douces au rapport des deux pendules.', type: 'bascule', valeur: false, change: (v) => son.ecouterAccord(v) }] : [],
      onglets: BANCS.map(([id, nom]) => ({ id, nom, icone: ICONES[id], action: () => choisir(id) })).concat([
        { id: 'machine', nom: 'Machine', icone: ICONES.machineP, remplir: () => {}, ouvrir: (t) => { tiroirMachine = t; remplirPanneau(t); setTimeout(() => mesurer(), 0); }, fermer: () => { tiroirMachine = null; setTimeout(() => mesurer(), 0); } },
        { id: 'carnet', nom: 'Carnet', icone: ICONES.carnet, action: () => { E.tiroir(null); carnet && carnet.ouvrir(); } },
      ]),
      aide: { html: AIDE + '<h3>Crédits et sources</h3>' + CREDITS },
      cbCache: () => son && son.suspendre(), cbVisible: () => son && son.reprendre(),
    });
    E.racine.classList.add('gv', 'repos');
    /* réveiller doit aussi réarmer le minuteur qui efface les outils (il écoute les gestes sur la fenêtre) */
    const reveiller0 = E.reveiller; E.reveiller = () => { reveiller0(); dispatchEvent(new Event('wheel')); };
    if (son) { son.muet(!E.son()); son.ecouterAccord(!!E.reglage('accord')); }
    const onglets = {}; E.ui.querySelectorAll('.e-dock .e-onglet').forEach((b, i) => { onglets[i < BANCS.length ? BANCS[i][0] : i === BANCS.length ? 'machine' : 'carnet'] = b; });
    const sousTitre = E.ui.querySelector('.e-medaillon small');
    /* le seul bouton visible au repos */
    const reveil = el('button', 'gv-reveil', ICONES.machineP, { type: 'button', 'aria-label': 'Montrer les outils', title: 'Les outils' });
    reveil.addEventListener('click', (ev) => { ev.stopPropagation(); E.reveiller(); });
    E.racine.appendChild(reveil);

    /* ── une seule rangée de gestes : trois au plus, avec leur nom ── */
    const gestes = el('div', 'gv-gestes', '', { role: 'group', 'aria-label': 'Gestes' });
    E.ui.append(gestes);
    const rond = (cls, nom, icone, action, actif) => {
      const b = el('button', cls, (icone || '') + '<span>' + esc(nom) + '</span>', { type: 'button', title: nom });
      if (actif != null) b.setAttribute('aria-pressed', String(!!actif));
      b.addEventListener('click', (ev) => { ev.stopPropagation(); action(b); }); return b;
    };
    /* ce qui va sur la rangée, et ce qui va dans le panneau « Machine » */
    function repartir() {
      const a = inst(), L = a && a.actions ? a.actions() : [];
      const prendre = (x) => ({ id: x.id, nom: x.nom, icone: x.icone || ICONES[x.id], actif: x.actif, principal: x.principal, agir: () => a.agir(x.id) });
      if (courant === 'cuivre') {
        const tri = L.slice().sort((p, q) => (q.principal ? 1 : 0) - (p.principal ? 1 : 0));
        return { rang: tri.slice(0, 3).map(prendre), autres: tri.slice(3).map(prendre) };
      }
      const pause = L.find((x) => x.id === 'pause'), neuf = L.find((x) => x.id === 'nouvelle' || x.id === 'neuf');
      const rang = [], autres = L.filter((x) => x !== pause && x !== neuf).map(prendre);
      const prise = courant === 'fils' && deux ? deux.action() : null;
      if (prise) { rang.push(prise); if (pause) autres.unshift(prendre(pause)); } else if (pause) rang.push(Object.assign(prendre(pause), { nom: pause.actif ? 'Reprendre' : 'Pause' }));
      if (neuf) rang.push(Object.assign(prendre(neuf), { nom: 'Nouvelle feuille' }));
      if (a && a.oeuvre) {
        rang.push({ id: 'garder', nom: 'Garder', icone: ICONES.garder, agir: garder });
        autres.push({ id: 'graver', nom: 'Graver cette feuille', icone: ICONES.graver, agir: () => graver() });
      }
      return { rang, autres };
    }
    function majOutils() {
      gestes.textContent = '';
      if (!inst()) return;
      repartir().rang.forEach((x) => {
        const b = rond('gv-geste' + (x.principal && courant === 'cuivre' ? ' principal' : ''), x.nom, x.icone, () => { x.agir(); majOutils(); }, x.actif);
        b.dataset.id = x.id; gestes.appendChild(b);
      });
      gestes.hidden = !gestes.children.length;
    }
    const aUnRendu = (a) => !!(a && courant !== 'cuivre' && (a.rendu || (a.reglages && a.reglages().some((r) => r.cle === 'rendu'))));
    function renduCourant() {
      const oe = inst() && inst().oeuvre && inst().oeuvre();
      return (oe && oe.support && oe.support.rendu) || renduChoisi || 'ivoire';
    }
    function choisirRendu(id) {
      renduChoisi = id; const a = inst(); if (!a) return;
      if (a.rendu) a.rendu(id); else if (a.regler) a.regler('rendu', id);
      E.toast(N().RENDUS[id].nom); if (tiroirMachine) remplirPanneau(tiroirMachine, true);
    }

    /* ── garder, graver, reprendre ── */
    function oeuvreCourante() {
      const a = inst(); const oe = a && a.oeuvre && courant !== 'cuivre' ? a.oeuvre() : null;
      return oe && oe.points && oe.points.length > 200 * 4 ? oe : null;
    }
    function nommer(oe) {
      if (oe.nom) return oe;
      if (oe.machine === 'pendules' && oe.parametres.f) { const a = GV.reglages.lireAccord(oe.parametres); oe.nom = GV.reglages.intervalles.find((x) => x.id === a.id).nom + ' ' + (a.desaccord >= 0 ? '+' : '−') + N().fr(Math.abs(a.desaccord)) + ' %'; }
      else oe.nom = oe.machine === 'fils' ? 'À deux mains' : SOUS[oe.machine === 'train' ? 'compas' : oe.machine] || 'Feuille';
      return oe;
    }
    async function garder(oe) {
      oe = oe && oe.points ? oe : oeuvreCourante(); if (!oe) { E.toast('Laisse d’abord la plume dessiner un peu.'); return; }
      await carnet.garder(nommer(oe)); E.toast('Rangé dans ton carnet.'); son && son.coup('papier', 0.6);
    }
    function graver(oe) {
      oe = oe || oeuvreCourante(); if (!oe) { E.toast('Laisse d’abord la plume dessiner un peu.'); return; }
      derniereOeuvre = nommer(oe); E.tiroir(null); choisir('cuivre');
    }
    const signature = (oe) => oe.machine + JSON.stringify(oe.parametres) + (oe.jusqua || '');
    /* la planche de cuivre reçoit le dernier dessin, sans recommencer s'il est déjà dessus */
    function preparerPlaque() {
      const a = inst(); if (!a || !a.charger) return;
      const oe = derniereOeuvre || (surPlaque ? null : presetOeuvre('pendules', GV.reglages.ouverture.id));
      if (oe && signature(oe) !== surPlaque) { surPlaque = signature(oe); a.charger(oe); }
    }
    /* depuis le carnet : « reprendre » sur sa machine, « variante » (ouvre le panneau), « graver » */
    function reprendre(oe, mode) {
      if (mode === 'graver') { graver(oe); return; }
      const id = oe.machine === 'train' ? 'compas' : oe.machine;
      aller(id, { charger: oe, fini: true });
      if (mode === 'variante') { E.reveiller(); E.tiroir('machine'); }
    }

    /* ── les bancs ── */
    /* les nuanceurs d'un atelier se compilent avant qu'on le monte : la page reste vivante, l'ancien banc continue */
    const preps = {}; let voulu = null;
    function preparation(id, urgent) {
      if (insts[id] || !GV.bancs[id] || !(window.VGL && VGL.preparer && window.TIRAGE && GV.machines && GV.machines.programmes)) return null;
      let p = preps[id];
      if (p) { if (urgent) p.w.presser(); return p; }
      const toile = document.createElement('canvas');
      const gl = toile.getContext('webgl2', { alpha: false, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
      if (!gl) return null;
      try {
        const liste = [], faux = { gl: {}, programme: (...a) => { liste.push(a); return null; }, texture: () => null, liberer() {} };
        if (id === 'cuivre') { GV.presse.programmes(faux, qualite.niveau === 'eco' ? 5 : 9); GV.cuivre.programmes(faux); GV.papier.programmes(faux); if (GV.trait) GV.trait.programmes(faux); }
        else { GV.machines.programmes(faux); TIRAGE.creer(faux, { niveaux: 4 }); }
        return (preps[id] = { toile, gl, w: VGL.preparer(gl, liste, { urgent }) });
      } catch (e) { console.warn(e); return null; }
    }
    function choisir(id) {
      const p = preparation(id, true); voulu = null;
      for (const k in onglets) onglets[k].removeAttribute('aria-busy');
      if (!p) return aller(id);
      const jeton = (voulu = {});
      if (onglets[id]) onglets[id].setAttribute('aria-busy', 'true');
      if (inst()) E.toast('L’atelier se prépare…', 1800);
      p.w.promesse.then(() => VGL.apres(p.gl, 1500)).then(() => { if (voulu === jeton) aller(id); });
    }
    function creerBanc(id) {
      const B = GV.bancs[id] || bouchon(id);
      const hote = el('div', 'gv-hote actif'); hote.dataset.banc = id; scene.appendChild(hote); hotes[id] = hote;
      const ctx = {
        toile: preps[id] && preps[id].toile, qualite, son, reduit, noyau: N(), marges, ouverture: id === GV.reglages.ouverture.banc,
        evenement(nom, det) {
          if (courant !== id) return;
          if (nom === 'etat') { majOutils(); }
          else if (nom === 'dire') { if (!enSpectacle()) E.toast(det, 3600); }
          else if (nom === 'oeuvre') { derniereOeuvre = det || derniereOeuvre; if (!enSpectacle()) E.toast('La feuille est finie : tu peux la garder.', 3600); }
          else if (nom === 'graver') graver(det);
        },
      };
      delete preps[id];
      try { insts[id] = B.creer(hote, ctx); if (!insts[id]) throw new Error('banc vide'); }
      catch (e) { console.error('GV : banc « ' + id + ' » en échec', e); hote.textContent = ''; insts[id] = bouchon(id).creer(hote, ctx); }
      return insts[id];
    }
    function presetOeuvre(machine, pid) { const r = GV.reglages.trouver(machine, pid) || GV.reglages[machine][0]; return GV.reglages.oeuvre(machine, r); }
    function aller(id, opt = {}) {
      voulu = null; for (const k in onglets) onglets[k].removeAttribute('aria-busy');
      const avant = inst();
      if (avant && courant !== id) {
        const oe = oeuvreCourante(); if (oe) derniereOeuvre = oe;
        deux && deux.quitter();
        avant.actif && avant.actif(false); hotes[courant].classList.remove('actif');
      }
      const neuf = !insts[id]; courant = id;
      if (hotes[id]) hotes[id].classList.add('actif');
      if (neuf) creerBanc(id);
      const a = inst();
      for (const k in onglets) if (k !== 'machine' && k !== 'carnet') onglets[k].setAttribute('aria-selected', String(k === id));
      sousTitre.textContent = SOUS[id];
      E.racine.dataset.banc = id;
      a.actif && a.actif(true);
      mesurer();
      if (id === 'cuivre') preparerPlaque();
      else if (opt.charger) { a.charger && a.charger(opt.charger, { fini: opt.fini }); }
      else if (neuf && !(a.oeuvre && a.oeuvre())) { // un banc peut ouvrir de lui-même sur un dessin en cours
        const ouv = GV.reglages.ouverture, pid = id === ouv.banc ? ouv.id : GV.reglages[id][0].id;
        a.appliquer && a.appliquer(pid);
        if (a.charger && id === ouv.banc) {
          const oe = presetOeuvre(id, pid); oe.jusqua = ouv.part * (oe.parametres.duree || GV.cine.duree(oe.machine, oe.parametres));
          a.charger(oe, { part: ouv.part, anime: true });
        }
      }
      majOutils();
      if (tiroirMachine) E.tiroir(null);
      mesurer();
    }

    /* ── le panneau « Machine » : vues, encres, gestes, accord, dessins, réglages ── */
    const cacheVignettes = new Map(); let file = [], enCours = 0;
    function vignettes() {
      if (enCours || !file.length) return;
      enCours = setTimeout(() => {
        enCours = 0; const f = file.shift(); if (f && f.img.isConnected) f.faire(); vignettes();
      }, 30);
    }
    function vignette(img, cle, fabrique) {
      const c = cacheVignettes.get(cle); if (c) { img.src = c; return; }
      file.push({ img, faire() { try { const u = N().vignette(fabrique(), 200, { largeur: 0.55, grain: false }).toDataURL('image/png'); cacheVignettes.set(cle, u); img.src = u; } catch (e) { console.warn(e); } } });
      vignettes();
    }
    function regler(cle, v, t) { const a = inst(); a.regler(cle, v); majOutils(); if (t) remplirPanneau(t, true); }
    function commande(r, t) {
      const bloc = el('div', 'gv-reglage', '<span>' + esc(r.nom) + '</span>');
      if (r.type === 'bascule') {
        const b = el('button', 'e-bascule', '', { type: 'button', 'aria-label': r.nom, 'aria-pressed': String(!!r.valeur) });
        b.addEventListener('click', () => regler(r.cle, !r.valeur, t)); bloc.appendChild(b); bloc.classList.add('ligne');
      } else if (r.type === 'choix') {
        const s = el('div', 'gv-pastilles');
        (r.options || []).forEach((op) => { const b = el('button', '', esc(op.nom), { type: 'button', 'aria-pressed': String(op.id === r.valeur) }); b.addEventListener('click', () => regler(r.cle, op.id, t)); s.appendChild(b); });
        bloc.appendChild(s);
      } else {
        const fmt = (v) => (r.cle === 'desaccord' && v > 0 ? '+' : '') + N().fr(v, r.pas >= 1 ? 0 : r.pas >= 0.1 ? 1 : r.pas >= 0.01 ? 2 : 4) + (r.unite ? ' ' + r.unite : '');
        const sortie = el('b', '', fmt(r.valeur)); bloc.appendChild(sortie);
        const l = el('div', 'gv-molette'), i = el('input', '', null, { type: 'range', min: r.min, max: r.max, step: r.pas, value: r.valeur, 'aria-label': r.nom });
        i.addEventListener('input', () => { sortie.textContent = fmt(+i.value); });
        i.addEventListener('change', () => regler(r.cle, +i.value, t));
        const cran = (sens) => { const b = el('button', 'gv-cran', sens < 0 ? ICONES.moins : ICONES.plus, { type: 'button', 'aria-label': r.nom + (sens < 0 ? ' : un cran de moins' : ' : un cran de plus') }); b.addEventListener('click', () => regler(r.cle, +Math.max(r.min, Math.min(r.max, +i.value + sens * r.pas)).toFixed(4), t)); return b; };
        l.append(cran(-1), i, cran(1)); bloc.appendChild(l);
      }
      if (r.aide) bloc.appendChild(el('small', '', esc(r.aide)));
      return bloc;
    }
    const pastilles = (liste) => { const s = el('div', 'gv-pastilles'); liste.forEach((x) => s.appendChild(rond(x.cls || '', x.nom, x.icone, x.agir, x.actif))); return s; };
    function remplirPanneau(t, garderPlace) {
      const a = inst(), y = t.scrollTop; file = []; t.textContent = ''; t.classList.add('gv-panneau');
      if (!a) return;
      const relire = () => { majOutils(); if (tiroirMachine) remplirPanneau(t, true); };
      const tete = [];
      if (bal) tete.push({ nom: 'Le bal des machines · ' + bal.duree(), icone: ICONES.jouer, cls: 'large', agir: () => { E.tiroir(null); bal.demarrer(); } });
      if (comparer && a.oeuvre && courant !== 'cuivre') tete.push({ nom: 'Comparer deux feuilles', icone: ICONES.feuille, agir: () => { const oe = a.oeuvre(); E.tiroir(null); comparer.ouvrir(oe); } });
      if (tete.length) t.appendChild(pastilles(tete));
      const V = a.vues ? a.vues() : [];
      if (V.length) { t.appendChild(el('h3', '', 'Regarder')); t.appendChild(pastilles(V.map((v) => ({ nom: v.nom, icone: ICONES[v.id], actif: a.vue() === v.id, agir: () => { a.vue(v.id); E.tiroir(null); } })))); }
      if (aUnRendu(a)) {
        t.appendChild(el('h3', '', 'Encre et papier'));
        const e = el('div', 'gv-encres'), actuel = renduCourant();
        Object.entries(N().RENDUS).forEach(([id, r]) => {
          const b = el('button', 'gv-encre', '<i></i>', { type: 'button', title: r.nom, 'aria-label': r.nom, 'aria-pressed': String(id === actuel) });
          b.style.setProperty('--fond', r.fond); b.style.setProperty('--trait', r.encre); b.addEventListener('click', () => choisirRendu(id)); e.appendChild(b);
        });
        t.appendChild(e);
      }
      const autres = repartir().autres;
      if (autres.length) { t.appendChild(el('h3', '', 'Les gestes')); t.appendChild(pastilles(autres.map((x) => ({ nom: x.nom, icone: x.icone, actif: x.actif, agir: () => { x.agir(); if (x.id !== 'graver') relire(); } })))); }
      if (courant === 'fils' && deux) deux.panneau(t, relire);
      const L = (a.reglages ? a.reglages() : []).filter((r) => r.cle !== 'rendu');
      const inter = L.find((r) => r.cle === 'intervalle'), desac = L.find((r) => r.cle === 'desaccord');
      if (inter) {
        t.appendChild(el('h3', '', 'L’accord'));
        const p = commande(Object.assign({}, inter, { nom: 'Comme deux notes de musique', aide: '' }), t); p.classList.add('gv-accord'); t.appendChild(p);
        if (desac) t.appendChild(commande(Object.assign({}, desac, { nom: 'Léger désaccord' }), t));
      }
      const P = a.prereglages ? a.prereglages() : [];
      if (P.length) {
        t.appendChild(el('h3', '', courant === 'fils' ? 'Les montages' : courant === 'cuivre' ? 'Trois matières' : 'Les dessins de l’atelier'));
        const g = el('div', courant === 'cuivre' ? 'gv-pastilles' : 'gv-grille'); t.appendChild(g);
        P.forEach((p) => {
          const tr = trouverPreset(p.id), image = courant !== 'cuivre';
          const b = el('button', image ? 'gv-carte' : '', image ? '<img alt="" width="200" height="200"><b>' + esc(p.nom) + '</b>' : esc(p.nom), { type: 'button', title: p.phrase || p.nom });
          b.addEventListener('click', () => {
            a.appliquer(p.id); if (renduChoisi && a.rendu && tr && tr.r.rendu === 'ivoire') a.rendu(renduChoisi);
            deux && deux.quitter(); majOutils(); E.tiroir(null); if (p.phrase) E.toast(p.phrase, 4200);
          });
          g.appendChild(b);
          if (!image) return;
          const img = b.querySelector('img');
          if (p.vignette) img.src = p.vignette; else if (tr) vignette(img, tr.m + ':' + p.id, () => GV.reglages.oeuvre(tr.m, tr.r));
        });
      }
      const reste = L.filter((r) => r !== inter && r !== desac);
      if (reste.length) {
        t.appendChild(el('h3', '', courant === 'cuivre' ? 'Le tirage' : 'Réglages fins'));
        let groupe = null;
        reste.forEach((r) => { if (r.groupe && r.groupe !== groupe) { groupe = r.groupe; t.appendChild(el('h4', '', esc(groupe))); } t.appendChild(commande(r, t)); });
      }
      if (garderPlace) t.scrollTop = y;
    }
    function trouverPreset(pid) {
      for (const m of courant === 'compas' ? ['compas', 'train'] : [courant]) { const r = GV.reglages.trouver(m, pid); if (r) return { m, r }; }
      return null;
    }

    /* ── tailles, marges, boucle ── */
    let dernMarges = '';
    /* les marges disent au banc ce que la coquille couvre quand elle est là : la feuille se cadre à côté */
    function calculerMarges(l, h) {
      const paysage = l > h, bas0 = h <= 520 ? 62 : 72, tiroir = !!tiroirMachine;
      E.racine.classList.toggle('gv-paysage', paysage);
      E.racine.classList.toggle('gv-tiroir', tiroir);
      const bas = bas0 + (l > h && h <= 480 ? 0 : 62) + (   // téléphone couché : les gestes sont sur la ligne des onglets
        E.racine.classList.contains('gv-enprise') ? 132 : 0);
      if (enSpectacle()) Object.assign(marges, { haut: 16, bas: 16, gauche: 8, droite: 8 });
      else if (paysage) Object.assign(marges, { haut: 58, bas, gauche: 8, droite: tiroir ? tiroirMachine.offsetWidth + 18 : 8 });
      else Object.assign(marges, { haut: 58, bas: tiroir ? h - tiroirMachine.offsetTop + 6 : bas, gauche: 8, droite: 8 });
    }
    function mesurer(force) {
      const a = inst(); if (!a || !E) return;
      const l = scene.clientWidth, h = scene.clientHeight; if (!l || !h) return;
      calculerMarges(l, h);
      const cle = [courant, l, h, qualite.echelle, marges.haut, marges.bas, marges.gauche, marges.droite].join();
      if (cle === dernMarges && !force) return;
      dernMarges = cle; a.taille(l, h, devicePixelRatio || 1);
    }
    if (globalThis.QUALITE) {
      Q = QUALITE.creer({ niveaux: ['eco', 'moyenne', 'haute'], cle: 'voyages-graveur', depart: 'auto', mode: 'auto', cible: 30, echelleMin: 1 /* le niveau « éco » est le plancher */, seuils: { med: 0.038 / 1.9, lent: 0.062 / 1.6, medHaut: 0.0225 / 1.9, lentHaut: 0.036 / 1.9 }, surChange: () => { if (E.qualite() === 'auto') { qualite.echelle = Q.echelle * (Q.niveau === 'eco' ? 0.8 : Q.niveau === 'moyenne' ? 0.9 : 1); mesurer(); } } });
    }
    carnet = GV.carnet ? GV.carnet.creer({ E, ouvrir: reprendre, son }) : { ouvrir() { E.toast('Le carnet manque.'); }, garder: async () => {} };
    const atelier = {
      E, el, esc, rond, scene, son, reduit, marges, qualite, ICONES, insts, parImage, aller, inst, garder, graver, majOutils, mesurer, carnet, oeuvreCourante, preparerPlaque,
      get courant() { return courant; }, set derniere(oe) { derniereOeuvre = oe; },
    };
    deux = GV.deux ? GV.deux.creer(atelier) : null;
    comparer = GV.comparer ? GV.comparer.creer(atelier) : null;
    bal = GV.bal ? GV.bal.creer(atelier) : null;

    addEventListener('resize', () => mesurer());
    let t0 = 0;
    const boucle = N().boucle((dt) => {
      const a = inst(); if (!a || (carnet.ouvert && carnet.ouvert()) || (comparer && comparer.ouvert())) return;
      if (enSpectacle()) dt *= bal.allure();
      t0 += dt;
      if (!(enSpectacle() && bal.sceneSeule())) a.image(t0, dt);
      for (const f of parImage) f(dt, a);
      if (Q && !(window.VGL && VGL.enTravail && VGL.enTravail())) Q.image();
    });
    document.addEventListener('visibilitychange', () => { const a = inst(); if (document.hidden) { boucle.arreter(); a && a.actif && a.actif(false); } else { a && a.actif && a.actif(true); boucle.demarrer(); } });
    choisir(GV.reglages.ouverture.banc);
    boucle.demarrer();
    return (globalThis.__gv = { E, aller, insts, inst, carnet, garder, graver, boucle, marges, qualite, mesurer, deux, comparer, bal, atelier, get courant() { return courant; }, get enAttente() { return file.length + (enCours ? 1 : 0); } });
  }

  GV.interface = Object.assign(GV.interface || {}, { demarrer, icones: ICONES, bouchon });
})();
