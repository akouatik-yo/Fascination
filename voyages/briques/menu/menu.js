/* Menus communs (global MENU) : deux boutons ronds, et ce qu'ils déploient. Contrat : CONTRAT.md, mode d'emploi : NOTES.md.
   Script classique, sans dépendance, Chrome 90, file://. N'agit sur aucun rendu. À charger APRÈS qualite.js (s'il y en a un)
   et AVANT les scripts qui créent du son ou qui écoutent les touchers en capture. */
(function (g) {
  'use strict';
  const M = (g.MENU = g.MENU || {});
  const d = g.document;
  const CLE = 'voyages:general';
  const DEFAUT = { vibrations: true, volume: 1, qualite: 'auto', taille: 'normale', main: 'droite', calme: false, veille: true, texte: 0 };

  const lit = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const garde = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* stockage refusé */ } };
  const general = () => Object.assign({}, DEFAUT, lit(CLE) || {});

  /* ───────── écoute ───────── */
  const ecoutes = {};
  M.sur = (nom, f) => { (ecoutes[nom] = ecoutes[nom] || []).push(f); return () => { ecoutes[nom] = ecoutes[nom].filter((x) => x !== f); }; };
  const dire = (nom, quoi) => { for (const f of (ecoutes[nom] || []).slice()) { try { f(quoi); } catch (e) { console.error(e); } } };

  /* ───────── volume de toute l'application : tout ce qui va à la sortie passe par un gain maître ───────── */
  const maitres = [];
  function brancherSon(w) {
    const NP = w.AudioNode && w.AudioNode.prototype;
    if (!NP || NP.__mn) return;
    NP.__mn = true;
    const relier = NP.connect, delier = NP.disconnect;
    const maitreDe = (noeud, dest) => {
      const c = noeud.context;
      if (!dest || !c || dest !== c.destination || (w.OfflineAudioContext && c instanceof w.OfflineAudioContext)) return null;
      if (!c.__mnMaitre) { const m = c.createGain(); m.gain.value = general().volume; relier.call(m, dest); c.__mnMaitre = m; maitres.push(m); }
      return c.__mnMaitre === noeud ? null : c.__mnMaitre;
    };
    NP.connect = function (dest) {
      const m = maitreDe(this, dest);
      if (!m) return relier.apply(this, arguments);
      relier.call(this, m); return dest;
    };
    NP.disconnect = function (dest) {
      if (dest && this.context && dest === this.context.destination && this.context.__mnMaitre && this.context.__mnMaitre !== this) return delier.call(this, this.context.__mnMaitre);
      return delier.apply(this, arguments);
    };
  }
  brancherSon(g);
  /* les cadres d'un module (salles d'archive…) : même volume, et un toucher dedans réveille aussi les ronds. Un cadre d'une autre origine est laissé tel quel. */
  const cadres = new WeakSet();
  function brancherCadre(f) {
    const faire = () => {
      try {
        const w = f.contentWindow; if (!w || !w.document || cadres.has(w.document)) return; cadres.add(w.document);
        brancherSon(w); w.addEventListener('pointerdown', () => { if (M.courant && M.courant._reveiller) M.courant._reveiller(); }, true);
      } catch (e) { /* autre origine */ }
    };
    faire(); f.addEventListener('load', faire);
  }
  if (g.MutationObserver && d) new g.MutationObserver((L) => { for (const m of L) for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.tagName === 'IFRAME') brancherCadre(n); else if (n.firstElementChild) for (const f of n.getElementsByTagName('iframe')) brancherCadre(f); } }).observe(d.documentElement, { childList: true, subtree: true });
  /* ───────── beauté / économie : le juge commun obéit au réglage général ───────── */
  const juges = [];
  const imposer = (q) => { const m = general().qualite, n = q.niveaux; q.mode(m === 'eco' ? n[0] : m === 'beau' ? n[n.length - 1] : 'auto'); };
  if (g.QUALITE && !g.QUALITE.__mn) {
    g.QUALITE.__mn = true;
    const creer = g.QUALITE.creer;
    g.QUALITE.creer = function () { const q = creer.apply(this, arguments); juges.push(q); if (general().qualite !== 'auto') imposer(q); return q; };
  }
  /* ───────── écran toujours allumé ───────── */
  let verrou = null;
  function veiller() {
    const veut = general().veille;
    if (!veut) { if (verrou) { verrou.release().catch(() => {}); verrou = null; } return; }
    if (verrou || d.hidden || !navigator.wakeLock) return;
    navigator.wakeLock.request('screen').then((v) => { verrou = v; v.addEventListener('release', () => { verrou = null; }); }).catch(() => {});
  }

  M.general = {
    lire: general,
    ecrire(patch) {
      const avant = general(), v = Object.assign({}, avant, patch);
      garde(CLE, v);
      appliquer(avant.qualite !== v.qualite);
      return v;
    }
  };
  let racines = [];
  function appliquer(qualiteChangee) {
    const v = general();
    for (const m of maitres) m.gain.value = v.volume;
    if (qualiteChangee) juges.forEach(imposer);
    for (const N of racines) N._habiller();
    veiller();
    dire('general', v);
  }
  g.addEventListener('storage', (e) => { if (e.key === CLE) appliquer(true); });
  d.addEventListener('visibilitychange', () => { if (!d.hidden && racines.length) veiller(); });

  /* ───────── petites aides ───────── */
  const el = (tag, cls, parent, texte) => { const e = d.createElement(tag); if (cls) e.className = cls; if (texte != null) e.textContent = texte; if (parent) parent.appendChild(e); return e; };
  const val = (x) => (typeof x === 'function' ? x() : x);
  const svg = (nom) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + ((M.ICONES || {})[nom] || (M.ICONES || {}).aide || '') + '</svg>';
  const mmss = (s) => { if (typeof s !== 'number') return s == null ? '' : String(s); s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600); return (h ? h + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') : String(Math.floor(s / 60))) + ':' + String(s % 60).padStart(2, '0'); };
  const clair = (c) => { const m = /^#([0-9a-f]{6})/i.exec(c || ''); if (!m) return true; const n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 140; };
  const pose = (e, a, v) => { if (e.getAttribute(a) !== v) e.setAttribute(a, v); };
  /* pour les écouteurs en capture des modules : ce toucher est-il pour un menu ? */
  M.dansMenu = (cible) => !!(cible && cible.closest && cible.closest('.mn'));

  function exporter(donnee, nom, toast) {
    if (g.SOCLE && g.SOCLE.exporter) return g.SOCLE.exporter(donnee, nom, 'image/png', { telecharger: true });
    const faire = (blob) => { if (!blob) return false; const u = URL.createObjectURL(blob), a = el('a', '', d.body); a.href = u; a.download = nom; a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(u); }, 4000); toast('Photo gardée'); return true; };
    if (donnee && donnee.toBlob) return new Promise((ok) => donnee.toBlob((b) => ok(faire(b)), 'image/png'));
    return Promise.resolve(faire(donnee));
  }

  /* ═════════ un menu ═════════ */
  M.creer = function (cfg) {
    const arrivee = Date.now();
    const hote = cfg.hote || d.body;
    const dansApp = g.parent && g.parent !== g;
    const racine = el('div', 'mn', hote);
    racine.setAttribute('data-module', cfg.module || '');
    for (const ev of ['pointerdown', 'pointerup', 'pointermove', 'pointercancel', 'touchstart', 'touchend', 'touchmove', 'mousedown', 'mouseup', 'wheel', 'dblclick'])
      racine.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
    racine.addEventListener('contextmenu', (e) => e.preventDefault());

    const zone = (cls, label) => { const z = el('div', 'mn-zone ' + cls, racine); z.setAttribute('role', 'toolbar'); z.setAttribute('aria-label', label); z.hidden = true; const r = el('div', 'mn-defile', z); r.addEventListener('scroll', () => bords(r), { passive: true }); return { z, r, sig: null, items: [] }; };
    const Z = { haut: zone('mn-haut', 'Vue, son et temps'), droite: zone('mn-droite', 'Plan, profil et réglages'), gauche: zone('mn-gauche', 'Grandes fonctions'), bas: zone('mn-bas', 'Outils') };
    const ouvert = { haut: false, bas: false };
    const rond = (cote, nom, icone) => { const b = el('button', 'mn-rond mn-rond-' + cote, racine); b.type = 'button'; b.setAttribute('aria-label', nom); b.setAttribute('aria-expanded', 'false'); b.setAttribute('data-mn', 'rond-' + cote); b.innerHTML = '<span class="mn-i mn-a">' + svg(icone) + '</span><span class="mn-i mn-f">' + svg('fermer') + '</span>'; b.addEventListener('click', () => { if (!avale()) basculer(cote); }); return b; };
    const ronds = { haut: rond('haut', 'Menu', 'menu'), bas: rond('bas', 'Outils', cfg.icone || 'outils') };
    let feuille = null, bulle = null, nomBulle = null, avaleJusqua = 0, sceneVue;
    const avale = () => Date.now() < avaleJusqua;

    const N = { module: cfg.module, nom: cfg.nom, cfg, racine };

    /* ── quelque chose passe par-dessus (le profil, dans la boutique) : pause et silence, puis l'état d'avant ── */
    let avantDessus = null;
    function dessus(oui) {
      const p = cfg.temps && cfg.temps.pause, m = cfg.son && cfg.son.muet;
      if (oui) {
        if (avantDessus) return;
        avantDessus = { pause: !!(p && (!p.visible || p.visible()) && !p.lire()), son: !!(m && !m.lire()) };
        if (avantDessus.pause) p.ecrire(true);
        if (avantDessus.son) m.ecrire(true);
      } else {
        if (!avantDessus) return;
        const a = avantDessus; avantDessus = null;
        if (a.pause && p.lire()) p.ecrire(false);
        if (a.son && m.lire()) m.ecrire(false);
      }
      if (ouvert.haut || ouvert.bas) N.rafraichir();
    }
    if (dansApp) g.addEventListener('message', (e) => { if (e.source === g.parent && e.data && e.data.voyages === 'dessus') dessus(!!e.data.oui); });
    const profil = () => { dessus(true); g.parent.postMessage({ voyages: 'profil' }, '*'); };

    /* ── les éléments ── */
    /* néon : le module dessine lui-même sa version de nuit (`vue.neon.natif(oui)`), la brique ../songe y ajoute halo, traînées et couleurs qui coulent ;
       ou le module fait tout (`vue.neon.lire / ecrire`) */
    let songe = null;
    function neonDe() { const n = cfg.vue && cfg.vue.neon; if (!n || n.lire) return n; if (!g.SONGE || !n.natif) return null; if (!songe) { songe = N.songe = g.SONGE.creer({ module: cfg.module, natif: n.natif, regles: n.regles, toiles: n.toiles, immobile: () => d.documentElement.classList.contains('mn-calme') }); songe.visible = n.visible; } return songe; }
    function itemsHaut() {
      const l = [], v = cfg.vue || {}, s = cfg.son, t = cfg.temps;
      const a = (id, nom, icone, faire, plus) => Object.assign({ id, nom, icone, type: 'action', faire, famille: 'vue' }, plus);
      const plein = d.fullscreenEnabled || d.webkitFullscreenEnabled;
      if (plein && v.plein !== false) { const actif = () => !!(d.fullscreenElement || d.webkitFullscreenElement); l.push(a('plein', () => (actif() ? 'Réduire' : 'Plein écran'), () => (actif() ? 'reduire' : 'plein'), () => { const e = d.documentElement; const p = actif() ? (d.exitFullscreen || d.webkitExitFullscreen).call(d) : (e.requestFullscreen || e.webkitRequestFullscreen).call(e, { navigationUI: 'hide' }); if (p && p.catch) p.catch(() => N.toast('Le plein écran n’est pas possible ici')); })); }
      if (v.oeil !== false) l.push(a('oeil', 'Cacher les boutons', 'oeil', () => cacher(true)));
      /* zoom, recentrer, photo : une fonction, ou { faire, visible } si elle n'a de sens que par moments */
      const de = (x) => (typeof x === 'function' ? { faire: x } : x);
      const z = de(v.zoom), r = de(v.recentrer), ph = de(v.photo);
      if (z) l.push(a('zoomplus', 'Grossir', 'zoomplus', () => z.faire(1.25), { visible: z.visible }), a('zoommoins', 'Rapetisser', 'zoommoins', () => z.faire(0.8), { visible: z.visible }));
      if (r) l.push(a('recentrer', 'Recentrer', 'recentrer', () => r.faire(), { visible: r.visible }));
      if (ph) l.push(a('photo', 'Photo', 'photo', () => { Promise.resolve(songe && songe.lire() ? songe.photo() : ph.faire()).then((r) => r && exporter(r, (cfg.module || 'voyages') + '-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.png', N.toast)).catch((e) => { console.error(e); N.toast('La photo n’a pas marché'); }); }, { visible: ph.visible }));
      const ne = neonDe(); if (ne) l.push({ id: 'neon', nom: 'Néon', icone: 'neon', type: 'bascule', famille: 'vue', lire: ne.lire, ecrire: ne.ecrire, visible: ne.visible });
      if (s && s.muet) l.push({ id: 'son', nom: () => (s.muet.lire() ? 'Remettre le son' : 'Couper le son'), icone: () => (s.muet.lire() ? 'muet' : 'son'), type: 'action', famille: 'son', faire: () => s.muet.ecrire(!s.muet.lire()), long: s.volume ? (b) => ouvrirBulle(b, { id: 'son', nom: 'Volume', type: 'curseur', min: 0, max: 1, pas: 0.05, lire: s.volume.lire, ecrire: s.volume.ecrire, texte: (x) => Math.round(x * 100) + ' %' }) : null });
      /* un module sans horloge à lui montre quand même le temps passé depuis l'ouverture */
      const depuis = { id: 'chrono', nom: 'Temps', type: 'chrono', famille: 'temps', lire: () => [mmss((Date.now() - arrivee) / 1000), ''] };
      if (!t) l.push(depuis);
      if (t) {
        const tps = (id, nom, icone, faire, plus) => Object.assign({ id, nom, icone, type: 'action', faire, famille: 'temps' }, plus);
        /* de la droite vers la gauche : suivant, avancer, pause, reculer, précédent */
        const f = (o) => (typeof o === 'function' ? { faire: o } : o);
        const si = (cle, nom, icone) => { const o = f(t[cle]); if (o) l.push(tps(cle, o.nom || nom, icone, o.faire, { visible: o.visible })); };
        si('suivant', 'Chapitre suivant', 'suivant'); si('avancer', 'Avancer', 'avancer');
        if (t.pause) l.push(tps('pause', () => (t.pause.lire() ? 'Lecture' : 'Pause'), () => (t.pause.lire() ? 'lecture' : 'pause'), () => t.pause.ecrire(!t.pause.lire()), { actif: () => !!t.pause.lire(), visible: t.pause.visible }));
        si('reculer', 'Reculer', 'reculer'); si('precedent', 'Chapitre précédent', 'precedent');
        if (t.vitesse) { const V = t.vitesse; l.push({ id: 'vitesse', nom: 'Vitesse', icone: 'vitesse', type: 'choix', famille: 'temps', visible: V.visible, lire: V.lire, ecrire: V.ecrire, choix: () => val(V.choix).map((x) => (typeof x === 'object' ? x : { id: x, nom: '× ' + String(x).replace('.', ',') })), marque: () => { const x = V.lire(); return x === 1 ? '' : '×' + String(x).replace('.', ','); } }); }
        if (t.chrono === undefined && !t.heure) l.push(depuis); else if (t.chrono || t.heure) l.push({ id: 'chrono', nom: 'Temps', type: 'chrono', famille: 'temps', lire: () => { const c = t.chrono ? mmss(t.chrono()) : '', h = t.heure ? t.heure() || '' : ''; return [c || h ? c : mmss((Date.now() - arrivee) / 1000), h]; } });
      }
      return l;
    }
    function itemsDroite() {
      const l = [];
      if (M.ouvrirPlan) l.push({ id: 'plan', nom: 'Plan', icone: 'plan', type: 'action', faire: () => M.ouvrirPlan && M.ouvrirPlan(N) });
      l.push({ id: 'sauver', nom: 'Garder', icone: 'sauver', type: 'action', faire: feuilleSauver, elements: cfg.sauver && cfg.sauver.elements });
      if (dansApp || cfg.coquille) l.push({ id: 'profil', nom: 'Profil', icone: 'profil', type: 'action', faire: cfg.coquille ? cfg.coquille.profil : profil });
      if (cfg.reglages) l.push({ id: 'reglages', nom: 'Réglages', icone: 'reglages', type: 'feuille', cote: 'droite', titre: 'Réglages · ' + (cfg.nom || ''), elements: cfg.reglages });
      l.push({ id: 'general', nom: 'Général', icone: 'general', type: 'action', faire: feuilleGenerale });
      if (dansApp) l.push({ id: 'boutique', nom: 'Le manoir', icone: 'boutique', type: 'action', faire: () => g.parent.postMessage({ voyages: 'retour' }, '*') });
      return l;
    }
    const enListe = (z) => (val(z === 'haut' ? itemsHaut : z === 'droite' ? itemsDroite : z === 'gauche' ? cfg.gauche : cfg.bas) || []).filter((it) => it && (!it.visible || it.visible())).map((it) => (z === 'gauche' && it.id === 'fiches' && it.nom !== 'Fiches' ? Object.assign(Object.create(it), { nom: 'Fiches', icone: 'fiches' }) : it)); // les fiches ont partout le même nom et le même dessin

    /* ── dessiner ── */
    const actifDe = (it) => (it.actif ? !!it.actif() : it.type === 'bascule' || it.type === 'outil' ? !!it.lire() : false);
    function maj(b, it) {
      if (it.type === 'chrono') { const [a, h] = it.lire(), t = b.firstChild, u = b.lastChild; if (t.textContent !== a) t.textContent = a; if (u.textContent !== h) u.textContent = h; u.hidden = !h; return; }
      const nom = String(val(it.nom)), ic = val(it.icone) || 'aide';
      if (b._ic !== ic) { b._ic = ic; b.querySelector('.mn-i').innerHTML = svg(ic); }
      const t = b.querySelector('.mn-n'); if (t.textContent !== nom) t.textContent = nom;
      const m = it.marque ? it.marque() : '', mq = b.querySelector('.mn-marque'); if (mq.textContent !== m) mq.textContent = m;
      pose(b, 'aria-label', nom);
      const act = actifDe(it); b.classList.toggle('mn-actif', act);
      if (it.type === 'bascule' || it.type === 'outil' || it.actif) pose(b, 'aria-pressed', act ? 'true' : 'false');
      b.disabled = !!(it.inactif && it.inactif());
    }
    function bouton(it, parent) {
      if (it.type === 'chrono') { const c = el('div', 'mn-chrono', parent); c.setAttribute('data-mn', 'chrono'); c.setAttribute('role', 'timer'); el('b', '', c); el('i', '', c); maj(c, it); return c; }
      const b = el('button', 'mn-b', parent); b.type = 'button'; b.setAttribute('data-mn', it.id); b.setAttribute('data-type', it.type || 'action');
      el('span', 'mn-i', b); el('span', 'mn-n', b); el('span', 'mn-marque', b);
      if (it.long) el('span', 'mn-fleche', b);
      /* maintenir : le nom (ou, pour le son, le volume) */
      let t = 0, long = false;
      const fin = () => { clearTimeout(t); if (nomBulle) { const n = nomBulle; nomBulle = null; setTimeout(() => n.remove(), 700); } };
      b.addEventListener('pointerdown', () => { long = false; clearTimeout(t); t = setTimeout(() => { long = true; if (b._it.long) b._it.long(b); else montrerNom(b, String(val(b._it.nom))); }, 480); });
      for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, fin);
      b.addEventListener('click', () => { if (long) { long = false; return; } if (avale()) return; agir(b._it, b); });
      b._it = it; maj(b, it);
      return b;
    }
    function bords(r) {
      const x = r.scrollWidth - r.clientWidth, y = r.scrollHeight - r.clientHeight, p = Math.abs(r.scrollLeft);
      const cl = r.parentNode.classList;
      if (cl.contains('mn-anime')) { cl.remove('mn-fondu-g', 'mn-fondu-d', 'mn-fondu-h', 'mn-fondu-b'); return; }
      const inverse = getComputedStyle(r).flexDirection === 'row-reverse';
      cl.toggle('mn-fondu-g', x > 2 && (inverse ? p < x - 2 : p > 2));
      cl.toggle('mn-fondu-d', x > 2 && (inverse ? p > 2 : p < x - 2));
      cl.toggle('mn-fondu-h', y > 2 && r.scrollTop > 2);
      cl.toggle('mn-fondu-b', y > 2 && r.scrollTop < y - 2);
    }
    const visibleZone = (z) => (z === 'haut' || z === 'droite' ? ouvert.haut : ouvert.bas);
    function dessiner(z) {
      const zz = Z[z], vu = visibleZone(z), items = vu ? enListe(z) : [];
      zz.z.hidden = !vu || !items.length;
      if (!vu) return;
      zz.items = items;
      const sig = items.map((it) => it.id + ':' + it.type).join('|');
      if (sig !== zz.sig) {
        zz.sig = sig; zz.r.textContent = '';
        let famille = null;
        items.forEach((it, k) => {
          if (famille && it.famille !== famille) el('span', 'mn-sep', zz.r);
          famille = it.famille;
          bouton(it, zz.r).style.setProperty('--mn-k', k);
        });
      } else {
        const bs = zz.r.querySelectorAll(':scope > [data-mn]');
        items.forEach((it, k) => { bs[k]._it = it; maj(bs[k], it); });
      }
      bords(zz.r);
    }
    function mesurer() {
      const R = d.documentElement.style, H = g.innerHeight;
      const r = (z) => (Z[z].z.hidden || racine.classList.contains('mn-cache') ? null : Z[z].z.getBoundingClientRect());
      const h = r('haut'), dr = r('droite'), b = r('bas'), ga = r('gauche'), miroir = racine.classList.contains('mn-gaucher');
      /* les places sont celles du layout : l'animation d'arrivée ne les déplace pas */
      const px = (x) => Math.max(0, Math.round(x)) + 'px';
      R.setProperty('--mn-haut', h ? px(Z.haut.z.offsetTop + Z.haut.z.offsetHeight) : '0px');
      R.setProperty('--mn-bas', b ? px(H - Z.bas.z.offsetTop) : '0px');
      const cote = (z) => (z ? Z[z].z.offsetWidth + 12 : 0);
      R.setProperty('--mn-droite', px(miroir ? cote(ga && 'gauche') : cote(dr && 'droite')));
      R.setProperty('--mn-gauche', px(miroir ? cote(dr && 'droite') : cote(ga && 'gauche')));
    }
    N.rafraichir = function () {
      const s = cfg.scene ? cfg.scene() : undefined;
      if (typeof s === 'string' && d.body) d.body.dataset.scene = s;   // la scène lisible dans la page (essais)
      if (s !== sceneVue) { sceneVue = s; if (bulle && bulle.zone === 'bas') fermerBulle(); dire('scene', { module: cfg.module, scene: s }); }
      for (const z in Z) dessiner(z);
      if (feuille && feuille.maj) feuille.maj();
      if (bulle && bulle.maj) bulle.maj();
      if (feuille || bulle) parts();
      mesurer();
      cadence();
    };
    /* rien ne tourne quand rien n'est ouvert */
    let horloge = 0;
    function cadence() {
      const veut = (ouvert.haut || ouvert.bas) && !d.hidden;
      if (veut && !horloge) horloge = g.setInterval(() => N.rafraichir(), 500);
      if (!veut && horloge) { g.clearInterval(horloge); horloge = 0; }
    }
    function basculer(cote, force) {
      const veut = force == null ? !ouvert[cote] : !!force;
      if (veut === ouvert[cote]) return;
      ouvert[cote] = veut;
      ronds[cote].setAttribute('aria-expanded', veut ? 'true' : 'false');
      racine.classList.toggle('mn-' + cote + '-ouvert', veut);
      const zs = cote === 'haut' ? ['haut', 'droite'] : ['gauche', 'bas'];
      if (bulle && zs.indexOf(bulle.zone) >= 0) fermerBulle();
      for (const z of zs) Z[z].sig = null;
      N.rafraichir();
      for (const z of zs) { const c = Z[z].z; c.classList.remove('mn-anime'); if (veut) { void c.offsetWidth; c.classList.add('mn-anime'); setTimeout(() => { c.classList.remove('mn-anime'); bords(Z[z].r); }, 450); } }
      dire(veut ? 'ouvrir' : 'fermer', { module: cfg.module, menu: cote });
    }
    N.ouvrir = (cote) => basculer(cote, true);
    N.fermer = (cote) => basculer(cote, false);
    Object.defineProperty(N, 'ouvert', { get: () => Object.assign({}, ouvert) });

    /* ── agir ── */
    function agir(it, ancre) {
      const t = it.type || 'action';
      if (t === 'chrono') return;
      if (t === 'choix' || t === 'curseur' || t === 'groupe') { if (bulle && bulle.id === it.id) fermerBulle(); else ouvrirBulle(ancre, it); }
      else {
        if (bulle && !(ancre && ancre.closest('.mn-bulle'))) fermerBulle();
        if (t === 'bascule') it.ecrire(!it.lire());
        else if (t === 'outil') it.ecrire(true);
        else if (t === 'feuille') { if (feuille && feuille.id === it.id) N.fermerFeuille(); else feuilleDe(it, ancre); }
        else if (it.faire) it.faire();
      }
      dire('action', { module: cfg.module, id: it.id });
      N.rafraichir();
    }
    const tous = (l) => l.reduce((a, it) => a.concat(it, it.type === 'groupe' || it.type === 'feuille' || it.id === 'sauver' ? tous((val(it.elements) || []).filter((x) => x && (!x.visible || x.visible()))) : []), []);
    N.actionner = function (id, valeur) {
      if (id === 'rond-haut' || id === 'rond-bas') { basculer(id.slice(5)); return true; }
      let it = null;
      for (const z of ['haut', 'droite', 'gauche', 'bas']) { it = tous(enListe(z)).find((x) => x.id === id); if (it) break; }
      if (!it) return false;
      if (valeur !== undefined && it.ecrire) { it.ecrire(valeur); dire('action', { module: cfg.module, id }); N.rafraichir(); return true; }
      const b = racine.querySelector('[data-mn="' + id + '"]');
      agir(it, b || ronds[itemsHaut().some((x) => x.id === id) ? 'haut' : 'bas']);
      return true;
    };
    N.elements = (z) => enListe(z);

    /* la part remplie des curseurs (les nôtres et ceux qu'un module pose dans une feuille) : relue au toucher et quand une feuille s'ouvre */
    const part = (i) => { const a = +i.min || 0, z = i.max === '' ? 100 : +i.max; const v = Math.round(((+i.value - a) / (z - a || 1)) * 100) + '%'; if (i.style.getPropertyValue('--mn-part') !== v) i.style.setProperty('--mn-part', v); };
    const parts = () => { for (const i of racine.querySelectorAll('input[type=range]')) part(i); };
    racine.addEventListener('input', (e) => { if (e.target.type === 'range') part(e.target); }, true);

    /* ── bulle ── */
    function montrerNom(b, texte) {
      if (nomBulle) nomBulle.remove();
      nomBulle = el('div', 'mn-nom', racine, texte); placer(nomBulle, b, 6);
    }
    function placer(boite, ancre, ecart) {
      const a = ancre.getBoundingClientRect(), W = g.innerWidth, H = g.innerHeight, w = boite.offsetWidth, h = boite.offsetHeight;
      const z = ancre.closest('.mn-zone');
      const cote = !z ? (ancre.classList.contains('mn-rond-haut') ? 'haut' : 'bas') : z.classList.contains('mn-haut') ? 'haut' : z.classList.contains('mn-droite') ? 'droite' : z.classList.contains('mn-gauche') ? 'gauche' : 'bas';
      const miroir = racine.classList.contains('mn-gaucher');
      let x = a.left + a.width / 2 - w / 2, y = a.top + a.height / 2 - h / 2;
      if (cote === 'haut') y = a.bottom + ecart;
      else if (cote === 'bas') y = a.top - h - ecart;
      else if ((cote === 'droite') !== miroir) x = a.left - w - ecart;
      else x = a.right + ecart;
      boite.style.left = Math.round(Math.max(8, Math.min(W - w - 8, x))) + 'px';
      boite.style.top = Math.round(Math.max(8, Math.min(H - h - 8, y))) + 'px';
      return cote;
    }
    function fermerBulle() { if (!bulle) return false; bulle.el.remove(); bulle = null; return true; }
    const croix = (parent, f) => { const b = el('button', 'mn-croix', parent); b.type = 'button'; b.setAttribute('aria-label', 'Fermer'); b.setAttribute('data-mn', 'croix'); b.innerHTML = svg('fermer'); b.addEventListener('click', f); return b; };
    function curseur(it, parent) {
      const l = el('div', 'mn-curseur', parent), r = el('input', '', l), o = el('output', '', l);
      r.type = 'range'; r.min = val(it.min) || 0; r.max = it.max == null ? 1 : val(it.max); r.step = it.pas || 'any'; r.value = it.lire(); r.setAttribute('aria-label', val(it.nom));
      const texte = () => { o.textContent = it.texte ? it.texte(+r.value) : Math.round(+r.value * 100) / 100; };
      r.addEventListener('input', () => { it.ecrire(+r.value); texte(); dire('action', { module: cfg.module, id: it.id }); });
      texte(); part(r);
      return () => { if (d.activeElement !== r) { if (+r.max !== +val(it.max) && it.max != null) r.max = val(it.max); r.value = it.lire(); texte(); } };
    }
    function ouvrirBulle(ancre, it) {
      /* une bulle ouverte depuis une bulle reprend sa place */
      if (bulle && ancre.closest('.mn-bulle')) ancre = bulle.ancre;
      fermerBulle();
      const b = el('div', 'mn-bulle', racine); b.setAttribute('role', 'dialog'); b.setAttribute('aria-label', val(it.nom));
      const tete = el('div', 'mn-tete', b); el('span', '', tete, val(it.nom)); croix(tete, fermerBulle);
      const corps = el('div', 'mn-corps', b);
      let majB = null;
      if (it.type === 'curseur') majB = curseur(it, corps);
      else if (it.type === 'choix') {
        const liste = el('div', 'mn-choix', corps);
        const bs = val(it.choix).map((c) => {
          const x = el('button', 'mn-option', liste); x.type = 'button'; x.setAttribute('data-mn', it.id + ':' + c.id);
          if (c.icone) el('span', 'mn-i', x).innerHTML = svg(c.icone);
          el('span', '', x, c.nom);
          x.addEventListener('click', () => { it.ecrire(c.id); dire('action', { module: cfg.module, id: it.id }); fermerBulle(); N.rafraichir(); });
          return [x, c.id];
        });
        majB = () => { const v = it.lire(); for (const [x, id] of bs) { x.classList.toggle('mn-actif', id === v); pose(x, 'aria-pressed', String(id === v)); } };
      } else {
        const liste = el('div', 'mn-choix mn-groupe', corps);
        const items = (val(it.elements) || []).filter((x) => x && (!x.visible || x.visible()));
        const bs = items.map((x) => { if (x.type === 'curseur') { el('span', 'mn-titre-curseur', corps, val(x.nom)); return [null, x, curseur(x, corps)]; } const k = bouton(x, liste); k.classList.add('mn-option'); if (x.type === 'action') k.addEventListener('click', () => setTimeout(fermerBulle, 0)); return [k, x]; });
        majB = () => { for (const [k, x, m] of bs) if (k) maj(k, x); else m(); };
      }
      const z = ancre.closest('.mn-zone');
      bulle = { el: b, ancre, id: it.id, maj: majB, zone: z ? (z.classList.contains('mn-bas') ? 'bas' : z.classList.contains('mn-haut') ? 'haut' : z.classList.contains('mn-gauche') ? 'gauche' : 'droite') : '' };
      majB();
      placer(b, ancre, 10);
    }

    /* ── feuille ── */
    N.fermerFeuille = function () {
      if (!feuille) return false;
      const f = feuille; feuille = null; f.el.remove();
      if (f.alafin) { try { f.alafin(); } catch (e) { console.error(e); } }
      return true;
    };
    N.feuille = function (o) {
      N.fermerFeuille(); fermerBulle();
      const f = el('div', 'mn-feuille mn-cote-' + (o.cote || 'droite') + (o.large ? ' mn-large' : ''), racine);
      f.setAttribute('role', 'dialog'); f.setAttribute('aria-label', o.titre || '');
      const tete = el('div', 'mn-tete', f); el('h2', '', tete, o.titre || ''); croix(tete, () => N.fermerFeuille());
      const corps = el('div', 'mn-corps', f);
      feuille = { el: f, corps, id: o.id, maj: null, alafin: o.fermer };
      const moi = feuille;
      if (typeof o.contenu === 'function') o.contenu(corps); else if (o.contenu) corps.appendChild(o.contenu);
      g.requestAnimationFrame(parts);
      return { el: f, corps, fermer: () => { if (feuille === moi) N.fermerFeuille(); }, set maj(x) { moi.maj = x; } };
    };
    /* une liste d'éléments dans une feuille */
    function lister(elements, corps) {
      const majs = [];
      for (const it of (val(elements) || []).filter((x) => x && (!x.visible || x.visible()))) {
        const l = el('div', 'mn-ligne', corps); l.setAttribute('data-ligne', it.id);
        if (it.type === 'curseur') { el('span', 'mn-libelle', l, val(it.nom)); majs.push(curseur(it, l)); }
        else if (it.type === 'choix') {
          el('span', 'mn-libelle', l, val(it.nom));
          const s = el('div', 'mn-segments', l);
          const bs = val(it.choix).map((c) => { const x = el('button', 'mn-option', s, c.nom); x.type = 'button'; x.setAttribute('data-mn', it.id + ':' + c.id); x.addEventListener('click', () => { it.ecrire(c.id); dire('action', { module: cfg.module, id: it.id }); N.rafraichir(); }); return [x, c.id]; });
          majs.push(() => { const v = it.lire(); for (const [x, id] of bs) { x.classList.toggle('mn-actif', id === v); pose(x, 'aria-pressed', String(id === v)); } });
        } else {
          const k = bouton(it, l); k.classList.add('mn-rangee-item');
          if (it.note) el('p', 'mn-note', l, it.note);
          majs.push(() => maj(k, it));
        }
      }
      const tout = () => majs.forEach((f) => f());
      tout();
      return tout;
    }
    N.lister = lister;
    function feuilleDe(it, ancre) {
      const z = ancre && ancre.closest && ancre.closest('.mn-zone');
      const f = N.feuille({ id: it.id, titre: val(it.titre) || val(it.nom), cote: it.cote || (z && z.classList.contains('mn-droite') ? 'droite' : 'gauche'), large: it.large, contenu: it.contenu, fermer: it.fermer });
      if (it.elements) f.maj = lister(it.elements, f.corps);
    }
    function feuilleSauver() {
      if (feuille && feuille.id === 'sauver') return N.fermerFeuille();
      const S = cfg.sauver;
      let actions = null;
      const f = N.feuille({ id: 'sauver', titre: 'Garder', cote: 'droite', contenu: (c) => {
        if (S && S.liste) {
          const b = el('button', 'mn-gros', c, 'Garder ce moment'); b.type = 'button'; b.setAttribute('data-mn', 'enregistrer');
          const liste = el('div', 'mn-sauvegardes', c);
          const relire = () => Promise.resolve(S.liste()).then((l) => {
            liste.textContent = '';
            if (!l || !l.length) el('p', 'mn-note', liste, 'Rien de gardé pour l’instant.');
            for (const s of l || []) {
              const ligne = el('div', 'mn-sauvegarde', liste);
              const o = el('button', '', ligne); o.type = 'button';
              if (s.vignette) { const i = el('img', '', o); i.alt = ''; i.src = s.vignette; }
              const t = el('span', '', o); el('b', '', t, s.nom || ''); el('small', '', t, s.date ? new Date(s.date).toLocaleDateString('fr-FR') : '');
              o.addEventListener('click', () => { S.ouvrir(s.id); N.fermerFeuille(); });
              const x = el('button', 'mn-jeter', ligne); x.type = 'button'; x.setAttribute('aria-label', 'Jeter'); x.innerHTML = svg('corbeille');
              x.addEventListener('click', () => { if (!x.classList.contains('mn-actif')) { x.classList.add('mn-actif'); N.toast('Touche encore pour jeter'); setTimeout(() => x.classList.remove('mn-actif'), 3000); return; } Promise.resolve(S.supprimer(s.id)).then(relire); });
            }
          });
          b.addEventListener('click', () => Promise.resolve(S.enregistrer()).then(relire));
          relire();
        } else if (!S || !S.elements) el('p', '', c, 'Ici, rien à enregistrer à la main : ce que tu découvres est gardé tout seul.');
        if (S && S.elements) actions = lister(S.elements, el('div', 'mn-actions', c));
        if (dansApp || cfg.coquille) { const p = el('button', 'mn-gros mn-discret', c, 'Emporter mon profil'); p.type = 'button'; p.addEventListener('click', cfg.coquille ? cfg.coquille.emporter : profil); }
      } });
      if (actions && f) f.maj = actions;
    }
    function feuilleGenerale() {
      if (feuille && feuille.id === 'general') return N.fermerFeuille();
      const champ = (cle) => ({ lire: () => general()[cle], ecrire: (v) => M.general.ecrire({ [cle]: v }) });
      const deux = (id, nom, choix) => Object.assign({ id: 'general-' + id, nom, type: 'choix', choix }, champ(id));
      const liste = [
        Object.assign({ id: 'general-volume', nom: 'Volume de toute l’application', type: 'curseur', min: 0, max: 1, pas: 0.05, texte: (x) => Math.round(x * 100) + ' %' }, champ('volume')),
        deux('qualite', 'Images', [{ id: 'auto', nom: 'Auto' }, { id: 'beau', nom: 'Beauté' }, { id: 'eco', nom: 'Économie' }]),
        deux('taille', 'Boutons', [{ id: 'normale', nom: 'Normaux' }, { id: 'grande', nom: 'Grands' }]),
        Object.assign(deux('texte', 'Texte des fiches', [{ id: 0, nom: 'Normal' }, { id: 1, nom: 'Grand' }, { id: 2, nom: 'Très grand' }]), { visible: () => !!cfg.texte }),
        deux('main', 'Main', [{ id: 'droite', nom: 'Droitier' }, { id: 'gauche', nom: 'Gaucher' }]),
        deux('vibrations', 'Vibrations (manette, appareil)', [{ id: true, nom: 'Oui' }, { id: false, nom: 'Non' }]),
        deux('calme', 'Mouvements réduits', [{ id: false, nom: 'Non' }, { id: true, nom: 'Oui' }]),
        deux('veille', 'Écran toujours allumé', [{ id: true, nom: 'Oui' }, { id: false, nom: 'Non' }])
      ];
      const f = N.feuille({ id: 'general', titre: 'Réglages généraux', cote: 'droite' });
      f.maj = lister(liste, f.corps);
    }

    /* ── petit message ── */
    let tMsg = 0, msg = null;
    N.toast = (texte) => { if (!msg) msg = el('div', 'mn-message', hote); msg.textContent = texte; msg.classList.add('mn-vu'); clearTimeout(tMsg); tMsg = setTimeout(() => msg.classList.remove('mn-vu'), 3800); };

    /* ── cacher tout ── */
    function cacher(oui) {
      racine.classList.toggle('mn-cache', oui);
      if (oui) { fermerBulle(); N.fermerFeuille(); if (!lit('voyages:menu:oeil')) { N.toast('Pour retrouver les boutons, touche le coin en haut ou en bas.'); garde('voyages:menu:oeil', 1); } }
      else if (msg) msg.classList.remove('mn-vu');
      if (cfg.vue && typeof cfg.vue.oeil === 'function') cfg.vue.oeil(oui);
      mesurer();
    }
    g.addEventListener('pointerdown', (e) => {
      reveiller();
      if (!racine.classList.contains('mn-cache')) return;
      const W = g.innerWidth, H = g.innerHeight, c = 90, m = racine.classList.contains('mn-gaucher'), x = m ? W - e.clientX : e.clientX;
      if ((x > W - c && e.clientY < c) || (x < c && e.clientY > H - c)) { e.stopImmediatePropagation(); e.preventDefault(); avaleJusqua = Date.now() + 500; cacher(false); }
    }, true);

    /* ── les ronds s'effacent après 6 s ── */
    let tRepos = 0;
    function reveiller() { racine.classList.remove('mn-repos'); clearTimeout(tRepos); tRepos = setTimeout(() => racine.classList.add('mn-repos'), 6000); }

    /* ── retour d'Android et Échap : la bulle, puis la feuille ── */
    const reculerUnCran = () => (racine.classList.contains('mn-cache') ? (cacher(false), true) : fermerBulle() || N.fermerFeuille());
    /* les menus répondent au retour avant le module, même si celui-ci s'est inscrit après eux */
    if (g.SOCLE && g.SOCLE.retour) {
      const R = g.SOCLE.retour, ajouter = R.ajouter; let oter = ajouter(reculerUnCran);
      R.ajouter = (fn) => { const o = ajouter(fn); oter(); oter = ajouter(reculerUnCran); return o; };
    }
    const avantRetour = g.voyagesBack;
    if (!(g.SOCLE && g.SOCLE.retour)) g.voyagesBack = () => reculerUnCran() || (typeof avantRetour === 'function' ? avantRetour() === true : false);
    g.addEventListener('keydown', (e) => { if (e.key === 'Escape' && reculerUnCran()) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);

    /* ── peau et préférences ── */
    N._habiller = function () {
      const p = cfg.peau || {}, v = general(), s = racine.style;
      racine.setAttribute('data-matiere', p.matiere || 'verre');
      for (const k of ['accent', 'fond', 'trait']) if (p[k]) s.setProperty('--mn-' + k, p[k]);
      if (p.accent) s.setProperty('--mn-sur', clair(p.accent) ? '#1d1512' : '#fff8ee');
      racine.classList.toggle('mn-grand', v.taille === 'grande');
      racine.classList.toggle('mn-gaucher', v.main === 'gauche');
      racine.classList.toggle('mn-calme', !!v.calme);
      d.documentElement.classList.toggle('mn-calme', !!v.calme);
      if (msg) msg.classList.toggle('mn-calme', !!v.calme);
      for (const z in Z) if (Z[z].z && ouvert.haut + ouvert.bas) Z[z].sig = null;
      if (ouvert.haut || ouvert.bas) N.rafraichir();
    };
    N.montrer = () => cacher(false); N._reveiller = reveiller;
    racines.push(N);
    N._habiller();
    reveiller(); veiller();
    g.addEventListener('resize', () => { fermerBulle(); if (ouvert.haut || ouvert.bas) N.rafraichir(); });
    d.addEventListener('visibilitychange', cadence);
    d.addEventListener('fullscreenchange', () => N.rafraichir());

    if (dansApp) g.parent.postMessage({ voyages: 'menu' }, '*');
    M.courant = N;
    return N;
  };
})(typeof window !== 'undefined' ? window : globalThis);
