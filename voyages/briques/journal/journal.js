/* Voyages · journal d'essai. Ajouté seulement à l'assemblage (VOYAGES_JOURNAL=1), en tête de page, avant tout autre script.
   Il relève ce qui se passe (fluidité, affichage, toucher, erreurs, captures) et le garde sur l'appareil. Rien ne part ailleurs :
   aucune requête réseau ; l'export est un fichier HTML que la personne enregistre elle-même. Détails : NOTES.md.
   Règle d'or : ne jamais casser un module. Tout est protégé ; au deuxième échec du journal, il se tait. */
(function () {
  'use strict';
  if (window.__VJ) return;
  const SCRIPT = document.currentScript;
  const VJ = (window.__VJ = {});
  let mort = false, echecs = 0, arrete = false;
  const nettoyages = [];
  const erreurInterne = (e) => {
    try {
      if (mort) return;
      VJ.dernierEchec = String((e && e.stack) || e);
      if (++echecs >= 2) { mort = true; for (const f of nettoyages) try { f(); } catch (x) { /* */ } }
    } catch (x) { /* */ }
  };
  const garde = (f) => function () { if (mort) return; try { return f.apply(this, arguments); } catch (e) { erreurInterne(e); } };
  try { demarrer(); } catch (e) { mort = true; VJ.dernierEchec = String((e && e.stack) || e); for (const f of nettoyages) try { f(); } catch (x) { /* */ } }

  /* ------------------------------------------------------------------ magasin : tourne dans un travailleur (ou ici en repli) */
  function coeurMagasin(poste) {
    'use strict';
    const MAX_OCTETS = 30 * 1048576, MAX_PAR_MODULE = 60, MAX_EV = 6000;
    let base = null, attente = [], minuteur = 0, pret = null, mode = 'indexedDB';
    const memoire = { visites: new Map(), ev: [], img: new Map() };
    function ouvrir() {
      if (pret) return pret;
      pret = new Promise((ok) => {
        let fini = false; const rendre = (b) => { if (fini) return; fini = true; base = b; if (!b) mode = 'mémoire'; ok(b); };
        try {
          const r = indexedDB.open('voyages-journal', 1);
          r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('visites', { keyPath: 'vid' }); d.createObjectStore('ev', { keyPath: 'id' }); d.createObjectStore('img', { keyPath: 'id' }); };
          r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); rendre(r.result); };
          r.onerror = () => rendre(null);
          setTimeout(() => rendre(null), 4000);
        } catch (e) { rendre(null); }
      });
      return pret;
    }
    const prog = () => { if (!minuteur) minuteur = setTimeout(ecrire, 500); };
    function ecrire() {
      minuteur = 0;
      return ouvrir().then((b) => new Promise((ok) => {
        const lot = attente; attente = [];
        if (!lot.length) return ok();
        if (!b) { for (const [s, o] of lot) { if (s === 'ev') { memoire.ev.push(o); if (memoire.ev.length > MAX_EV) memoire.ev.shift(); } else memoire[s].set(o.vid && s === 'visites' ? o.vid : o.id, o); } return ok(); }
        try {
          const tx = b.transaction(['visites', 'ev', 'img'], 'readwrite');
          for (const [s, o] of lot) tx.objectStore(s).put(o);
          tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => { mode = 'écriture refusée'; ok(); };
        } catch (e) { mode = 'écriture refusée'; ok(); }
      }));
    }
    const tout = (b, nom) => new Promise((ok) => { try { const r = b.transaction(nom).objectStore(nom).getAll(); r.onsuccess = () => ok(r.result || []); r.onerror = () => ok([]); } catch (e) { ok([]); } });
    let octetsDepuis = 0;
    async function elaguer() {
      octetsDepuis = 0;
      const b = await ouvrir(); if (!b) return;
      const meta = await new Promise((ok) => {
        const l = []; const r = b.transaction('img').objectStore('img').openCursor();
        r.onsuccess = () => { const c = r.result; if (!c) return ok(l); const v = c.value; l.push({ id: v.id, t: v.t, module: v.module, genre: v.genre, n: v.octets ? v.octets.byteLength : 0 }); c.continue(); };
        r.onerror = () => ok(l);
      });
      meta.sort((x, y) => x.t - y.t);
      const virer = new Set(), parModule = {};
      for (const m of meta) if (m.genre === 'anomalie') (parModule[m.module] = parModule[m.module] || []).push(m);
      for (const l of Object.values(parModule)) for (const m of l.slice(0, Math.max(0, l.length - MAX_PAR_MODULE))) virer.add(m.id);
      let total = meta.reduce((s, m) => s + (virer.has(m.id) ? 0 : m.n), 0);
      for (const g of [['anomalie'], ['debut', 'fin']]) for (const m of meta) { if (total <= MAX_OCTETS) break; if (!virer.has(m.id) && g.includes(m.genre)) { virer.add(m.id); total -= m.n; } }
      const evs = await new Promise((ok) => { const r = b.transaction('ev').objectStore('ev').getAllKeys(); r.onsuccess = () => ok(r.result || []); r.onerror = () => ok([]); });
      const trop = Math.max(0, evs.length - MAX_EV);
      const vieux = trop ? (await tout(b, 'ev')).filter((e) => e.type !== 'signalement').sort((x, y) => x.at - y.at).slice(0, trop) : [];
      if (virer.size || vieux.length) { const tx = b.transaction(['img', 'ev'], 'readwrite'); for (const id of virer) tx.objectStore('img').delete(id); for (const e of vieux) tx.objectStore('ev').delete(e.id); }
    }
    let dernierPing = 0, visible = true, gel = null, vidCourant = null, moduleCourant = '';
    let toile = null, ctx = null;
    function pixels(bm, l, h) {
      if (!toile) { toile = new OffscreenCanvas(l, h); ctx = toile.getContext('2d', { willReadFrequently: true }); }
      if (toile.width !== l || toile.height !== h) { toile.width = l; toile.height = h; }
      ctx.clearRect(0, 0, l, h); ctx.drawImage(bm, 0, 0, l, h);
      return ctx.getImageData(0, 0, l, h).data;
    }
    async function recevoir(m) {
      try {
        if (m.t === 'ping') { dernierPing = Date.now(); gel = null; }
        else if (m.t === 'visible') { visible = m.v; dernierPing = Date.now(); gel = null; }
        else if (m.t === 'mettre') { if (m.magasin === 'visites') { vidCourant = m.o.vid; moduleCourant = m.o.module; } attente.push([m.magasin, m.o]); prog(); }
        else if (m.t === 'analyse') { const d = pixels(m.bm, m.l, m.h); m.bm.close(); poste.repondre({ t: 'analyse', n: m.n, d: new Uint8Array(d.buffer) }, [d.buffer]); }
        else if (m.t === 'image') {
          const c = new OffscreenCanvas(m.bm.width, m.bm.height); c.getContext('2d').drawImage(m.bm, 0, 0); m.bm.close();
          const blob = await c.convertToBlob({ type: 'image/jpeg', quality: 0.62 });
          m.o.octets = await blob.arrayBuffer(); octetsDepuis += m.o.octets.byteLength;
          attente.push(['img', m.o]); prog(); if (octetsDepuis > 3 * 1048576) await elaguer();
        }
        else if (m.t === 'octets') { attente.push(['img', m.o]); prog(); }
        else if (m.t === 'vider') {
          attente = []; memoire.visites.clear(); memoire.ev = []; memoire.img.clear(); const b = await ouvrir();
          if (b) await new Promise((ok) => { const tx = b.transaction(['visites', 'ev', 'img'], 'readwrite'); tx.objectStore('visites').clear(); tx.objectStore('ev').clear(); tx.objectStore('img').clear(); tx.oncomplete = tx.onerror = ok; });
          poste.repondre({ t: 'fait', n: m.n });
        }
        else if (m.t === 'lire') {
          await ecrire(); await elaguer(); const b = await ouvrir();
          const r = b ? { visites: await tout(b, 'visites'), ev: await tout(b, 'ev'), img: await tout(b, 'img') } : { visites: [...memoire.visites.values()], ev: memoire.ev.slice(), img: [...memoire.img.values()] };
          r.stockage = mode; poste.repondre({ t: 'lu', n: m.n, r });
        }
        else if (m.t === 'flush') { await ecrire(); poste.repondre({ t: 'fait', n: m.n }); }
        else if (m.t === 'ouvrir') { await ouvrir(); setTimeout(() => { elaguer().catch(() => {}); }, 8000); }
      } catch (e) { poste.repondre({ t: 'panne', n: m.n, e: String(e && e.message || e) }); }
    }
    /* veilleur de gel : la page n'envoie plus rien alors qu'elle est visible → on l'écrit tout de suite (utile si l'application est fermée) */
    const veilleur = poste.distinct ? setInterval(() => {
      if (!visible || !dernierPing || !vidCourant) return;
      const d = Date.now() - dernierPing; if (d < 3000) return;
      if (!gel) gel = { id: vidCourant + '-gel' + dernierPing, vid: vidCourant, module: moduleCourant, at: dernierPing, type: 'gel-en-cours', d: {} };
      gel.d.duree = d; attente.push(['ev', Object.assign({}, gel, { d: { duree: d } })]); ecrire();
    }, 1000) : 0;
    return { recevoir, arreter() { clearInterval(veilleur); } };
  }

  function demarrer() {
    const BASE = (SCRIPT && SCRIPT.src) || location.href;
    const MODULE = (SCRIPT && SCRIPT.dataset.module) || (location.pathname.split('/').slice(-2)[0] || 'page');
    const VERSION = (SCRIPT && SCRIPT.dataset.version) || 'non assemblé';
    const HAUT = window.parent === window;
    const perf = () => performance.now();
    const lireArret = () => { try { return localStorage.getItem('voyages-journal:arret') === '1'; } catch (e) { return false; } };
    arrete = lireArret();
    const vraiRAF = window.requestAnimationFrame.bind(window);
    const CONSOLE = { error: console.error, warn: console.warn };
    let suspendu = false; // la boutique sous un module ouvert ne mesure plus rien
    const actif = () => !mort && !arrete && !suspendu;

    /* ---------- le magasin ---------- */
    const reponses = new Map(); let numero = 0, magasin = null, travailleur = null, modeTravail = 'travailleur';
    const surReponse = (m) => { const r = reponses.get(m.n); if (m.t === 'panne') { VJ.pannesMagasin = (VJ.pannesMagasin || []).concat(m.e).slice(-5); } if (r) { reponses.delete(m.n); r(m); } };
    function magasinLocal() {
      modeTravail = 'fil principal';
      const c = coeurMagasin({ distinct: false, repondre: (m) => setTimeout(() => surReponse(m), 0) });
      return (m) => setTimeout(() => c.recevoir(m), 0);
    }
    try {
      const src = 'const c=(' + coeurMagasin.toString() + ')({distinct:true,repondre:(m,t)=>self.postMessage(m,t||[])});self.onmessage=(e)=>c.recevoir(e.data);';
      travailleur = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      travailleur.onmessage = (e) => surReponse(e.data);
      travailleur.onerror = () => { try { travailleur.terminate(); } catch (e) { /* */ } travailleur = null; magasin = magasinLocal(); };
      magasin = (m, t) => travailleur.postMessage(m, t || []);
    } catch (e) { magasin = magasinLocal(); }
    const envoyer = (m, t) => { try { magasin(m, t); } catch (e) { erreurInterne(e); } };
    const demander = (m, t, delai) => new Promise((ok) => { m.n = ++numero; reponses.set(m.n, ok); setTimeout(() => { if (reponses.delete(m.n)) ok(null); }, delai || 8000); envoyer(m, t); });
    envoyer({ t: 'ouvrir' });
    nettoyages.push(() => { if (travailleur) travailleur.terminate(); });

    /* ---------- la visite ---------- */
    let vid, t0, visite, nEv = 0, nImg = 0, compte = {}, etape = null, sticky = { titre: '', cle: '' };
    function nouvelleVisite() {
      vid = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6); t0 = perf(); nEv = 0; nImg = 0; compte = {};
      visite = { vid, module: MODULE, version: VERSION, debut: Date.now(), fin: Date.now(), contexte: {}, mesures: {}, erreurs: {}, webgl: {}, qualite: [], memoire: [], parcours: [] }; etape = null; sticky = { titre: '', cle: '' };
    }
    nouvelleVisite();
    const maintenant = () => Math.round(perf() - t0);

    /* ce que la personne voyait et faisait : titre, onglet choisi, dernier toucher */
    let dernierToucher = null;
    function visibleEl(e) {
      const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1 || r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth) return null;
      let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const s = getComputedStyle(n); if (s.display === 'none' || (n === e && s.visibility === 'hidden')) return null; o *= +s.opacity; }
      return o > 0.05 ? { r, o, s: getComputedStyle(e) } : null;
    }
    const court = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n || 40);
    function situation() {
      const s = {};
      try {
        s.titre = court(document.title, 60);
        const o = [...document.querySelectorAll('[aria-selected="true"],[aria-current="true"]')].filter(visibleEl).slice(0, 2).map((e) => court(e.textContent)); if (o.length) s.onglet = o.join(' / ');
        const h = [...document.querySelectorAll('h1,h2,h3')].filter(visibleEl).slice(0, 2).map((e) => court(e.textContent)); if (h.length) s.entete = h.join(' / ');
        if (location.hash) s.ancre = court(location.hash);
        if (dernierToucher) s.toucher = dernierToucher.quoi + ' (il y a ' + ((perf() - dernierToucher.t) / 1000).toFixed(1) + ' s)';
      } catch (e) { /* */ }
      return s;
    }
    /* ---------- la navigation : une « étape » = ce qui est à l'écran (lieu, onglet, scène ou titre, spectacle), avec sa durée ----------
       Lu dans la page, sans rien demander aux modules. Le titre affiché s'efface souvent : on garde le dernier vu tant que l'onglet ne change pas. */
    let navA = 0, navCout = 0;
    const texteCourt = (e, n) => court(e.getAttribute('aria-label') || e.textContent, n || 44);
    function ouEstOn() {
      const o = {};
      const V = window.BT && window.BT.vue; if (V && V.lieuId) { o.lieu = court((V.lieu && (V.lieu.nom || V.lieu.titre)) || V.lieuId, 40); if (V.recoin) o.lieu += ' › ' + court(V.recoin.nom || V.recoin.titre || V.recoin.id || V.recoin, 40); }
      const onglets = [...document.querySelectorAll('[aria-selected="true"],[aria-current="true"],[aria-current="page"]')].slice(0, 12).filter((e) => !e.closest('[role=dialog]') && e.getClientRects().length).slice(0, 3).map((e) => texteCourt(e)); if (onglets.length) o.onglet = onglets.join(' / ');
      for (const b of document.querySelectorAll('button')) { const t = b.textContent; if (t && t.length < 40 && /▾\s*$/.test(t) && b.getClientRects().length) { o.banc = court(t.replace('▾', '')); break; } }
      if (location.hash.length > 1) o.ancre = court(decodeURIComponent(location.hash), 40);
      const fiche = [...document.querySelectorAll('[role=dialog],dialog[open]')].find((e) => visibleEl(e)); if (fiche) { const h = fiche.querySelector('h1,h2,h3,[class*=titre]'); o.fiche = h ? court(h.textContent) : 'fiche'; }
      let mieux = null, taille = 14.5, vus = 0;
      for (const e of document.querySelectorAll('h1,h2,h3,[class*=titre],[class*=title],[class*=legende] b,[id*=titre],[id*=nom]')) {
        if (vus > 40) break; const t = e.textContent; if (!t || t.length > 90 || !e.getClientRects().length || (fiche && fiche.contains(e))) continue; vus++;
        const v = visibleEl(e); if (!v || v.o < 0.45) continue; const f = parseFloat(v.s.fontSize) || 0; if (f > taille && t.trim()) { taille = f; mieux = e; }
      }
      const cle = (o.lieu || '') + '|' + (o.onglet || '') + '|' + (o.banc || '') + '|' + (o.ancre || '');
      if (cle !== sticky.cle) sticky = { titre: '', cle };
      if (mieux) sticky.titre = court(mieux.textContent, 60);
      if (sticky.titre) o.scene = sticky.titre;
      const voy = [...document.querySelectorAll('[class*=voy]')].slice(0, 12).find((e) => /\d+\s*\/\s*\d+/.test(e.textContent) && e.getClientRects().length); if (voy) { const m = voy.textContent.match(/(\d+)\s*\/\s*(\d+)/); o.spectacle = m[1] + ' sur ' + m[2]; }
      return o;
    }
    const nomEtape = (o) => [o.lieu, o.onglet, o.banc, o.scene, o.ancre && !o.scene ? o.ancre : '', o.spectacle ? 'spectacle ' + o.spectacle : '', o.fiche ? 'fiche : ' + o.fiche : ''].filter((x, i, l) => x && l.indexOf(x) === i).join(' › ') || 'ouverture';
    function finEtape() { if (etape) { etape.d = +((maintenant() - etape.ms) / 1000).toFixed(1); etape = null; } }
    function naviguer() {
      const t = perf(); if (t < navA) return; const a = perf();
      const nom = nomEtape(ouEstOn());
      navCout = perf() - a; navA = t + Math.max(700, navCout * 150);
      if (!etape || etape.nom !== nom) {
        finEtape(); if (visite.parcours.length >= 600) return;
        etape = { ms: maintenant(), at: Date.now(), nom, d: 0, touchers: 0, actions: [] };
        if (dernierToucher && t - dernierToucher.t < 4000) etape.par = dernierToucher.quoi;
        visite.parcours.push(etape);
      } else etape.d = +((maintenant() - etape.ms) / 1000).toFixed(1);
    }
    function agir(quoi, bouton) { if (!etape) return; etape.touchers++; if (bouton && etape.actions.length < 60) etape.actions.push([Math.round((maintenant() - etape.ms) / 1000), quoi.replace(/^bouton /, '')]); }
    function noter(type, d, extra) {
      if (mort || arrete) return null;
      if (type !== 'signalement') { compte[type] = (compte[type] || 0) + 1; if (compte[type] > (type === 'toucher' ? 500 : 80)) return null; }
      const o = Object.assign({ id: vid + '-' + String(++nEv).padStart(5, '0'), vid, module: MODULE, at: Date.now(), ms: maintenant(), type, d: d || {} }, extra || {});
      envoyer({ t: 'mettre', magasin: 'ev', o });
      return o;
    }

    /* ---------- WebGL : savoir quand un canevas est dessiné, et le lire dans la même tâche (sinon il est noir) ---------- */
    /* une « fenêtre » de deux images : chaque canevas WebGL y est relu une seule fois (la relecture a un coût) */
    let fenetre = 1, fenetreFin = 2, echantillonA = 0;
    const gls = new Map(); // canevas → { calque, image, dessins, ctx }
    const enFile = new Set(), programmes = [];
    let dessinsTotal = 0, cadres = 0, coutRelecture = 0, coutMax = 0, nRelectures = 0;
    const ouvrirFenetre = () => { if (cadres > fenetreFin) fenetre++; fenetreFin = cadres + 2; };
    const LARG = 480;
    const echelle = () => Math.min(1, LARG / Math.max(1, innerWidth));
    function suivre(gl) {
      const c = gl.canvas; if (!c || !c.addEventListener) return null;
      let e = gls.get(c);
      if (!e) {
        e = { calque: null, image: 0, fenetre: 0, cadre: -1, gl }; gls.set(c, e);
        if (gls.size > 24) for (const k of gls.keys()) { if (!k.isConnected) { gls.delete(k); break; } }
        c.addEventListener('webglcontextlost', garde(() => { if (e.calque) { const g = e.calque.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, e.calque.width, e.calque.height); } if (actif()) joindre(noter('contexte-perdu', situation()), 'contexte'); }));
        c.addEventListener('webglcontextrestored', garde(() => { if (actif()) noter('contexte-rendu', {}); e.calque = null; }));
      }
      return e;
    }
    function photographier(c, e) {
      enFile.delete(c);
      if (!c.isConnected || !c.width || !c.height || e.gl.isContextLost()) return;
      const r = c.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return;
      const k = echelle(), l = Math.max(1, Math.round(r.width * k)), h = Math.max(1, Math.round(r.height * k));
      if (!e.calque) e.calque = document.createElement('canvas');
      if (e.calque.width !== l || e.calque.height !== h) { e.calque.width = l; e.calque.height = h; }
      const g = e.calque.getContext('2d'), a = perf(); g.clearRect(0, 0, l, h); g.drawImage(c, 0, 0, l, h); e.image = perf();
      // ce que la relecture coûte sur cet appareil : on espace les échantillons quand elle est chère
      coutRelecture = nRelectures++ > 1 ? coutRelecture * 0.8 + (e.image - a) * 0.2 : 0; coutMax = Math.max(coutMax, nRelectures > 3 ? e.image - a : 0);
    }
    function apresDessin(gl) {
      const c = gl.canvas; if (!c || !c.isConnected) return;
      const e = gls.get(c) || suivre(gl); if (!e) return;
      if (e.gl !== gl) e.gl = gl;
      if (enFile.has(c) || (e.image && !(cadres <= fenetreFin && (e.fenetre !== fenetre || e.cadre === cadres)))) return;
      e.fenetre = fenetre; e.cadre = cadres; enFile.add(c); queueMicrotask(garde(() => photographier(c, e)));
    }
    for (const P of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
      if (!P) continue;
      const p = P.prototype;
      for (const nom of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'clear', 'clearBufferfv', 'blitFramebuffer']) {
        const f = p[nom]; if (typeof f !== 'function') continue;
        const g = function () {
          const r = f.apply(this, arguments);
          if (!this.__vjF && !mort) { dessinsTotal++; if (!arrete && !suspendu) try { apresDessin(this); } catch (e) { erreurInterne(e); } }
          return r;
        };
        p[nom] = g; nettoyages.push(() => { if (p[nom] === g) p[nom] = f; });
      }
      const lier = p.bindFramebuffer;
      p.bindFramebuffer = function (cible, tampon) { if (cible !== 36008) this.__vjF = tampon || null; return lier.apply(this, arguments); }; // 36008 : READ_FRAMEBUFFER
      const link = p.linkProgram;
      p.linkProgram = function (prog) { const r = link.apply(this, arguments); if (!mort && programmes.length < 200) programmes.push([this, prog, perf()]); return r; };
      for (const [nom, statut, journal] of [['getProgramParameter', 35714, 'getProgramInfoLog'], ['getShaderParameter', 35713, 'getShaderInfoLog']]) {
        const f = p[nom];
        p[nom] = function (o, quoi) { const r = f.apply(this, arguments); if (quoi === statut && r === false && !mort) try { if (!this.isContextLost()) erreurGL(nom === 'getShaderParameter' ? 'compilation' : 'liaison', this[journal](o)); } catch (e) { erreurInterne(e); } return r; };
      }
    }
    function erreurGL(genre, texte) {
      if (!actif()) return;
      const cle = genre + ' : ' + court(texte, 300);
      const x = visite.webgl[cle] || (Object.keys(visite.webgl).length < 30 ? (visite.webgl[cle] = { n: 0, ms: maintenant() }) : null);
      if (!x) return; x.n++;
      if (x.n === 1) joindre(noter('webgl', { genre, texte: court(texte, 300) }), 'webgl');
    }
    function verifierProgrammes() {
      while (programmes.length && perf() - programmes[0][2] > 5000) {
        const [gl, prog] = programmes.shift();
        if (gl.isContextLost() || !gl.isProgram(prog)) continue;
        if (gl.getProgramParameter(prog, 35714) === false) { /* noté par l'enveloppe */ }
        return; // un seul par tour
      }
    }

    /* ---------- composer « ce que l'on voit » : canevas, images, vidéos (les menus sont redessinés schématiquement) ---------- */
    const teintes = new WeakMap(); // éléments illisibles (origine refusée) : on ne les redessine pas
    let essai = null;
    function lisible(el, cle) {
      let v = teintes.get(el);
      if (v && v.cle === cle && (v.ok || perf() - v.t < 30000)) return v.ok;
      if (!essai) essai = document.createElement('canvas');
      essai.width = essai.height = 1; const g = essai.getContext('2d', { willReadFrequently: true });
      let ok = true; try { g.drawImage(el, 0, 0, 1, 1); g.getImageData(0, 0, 1, 1); } catch (e) { ok = false; essai = null; }
      teintes.set(el, { cle, ok, t: perf() }); return ok;
    }
    let calques = [], calquesA = -1e9;
    function relever() {
      const vus = [], els = document.querySelectorAll('canvas,img,video');
      let n = 0;
      for (const el of els) {
        if (++n > 250) break;
        if (el.tagName === 'IMG' && (!el.complete || !el.naturalWidth)) continue;
        const v = visibleEl(el); if (!v) continue;
        const part = (Math.min(v.r.right, innerWidth) - Math.max(v.r.left, 0)) * (Math.min(v.r.bottom, innerHeight) - Math.max(v.r.top, 0)) / (innerWidth * innerHeight);
        if (part < 0.004) continue;
        let z = 0; for (let p = el; p && p.nodeType === 1; p = p.parentElement) { const i = parseInt(getComputedStyle(p).zIndex, 10); if (i) z = i; }
        vus.push({ el, z, o: v.o, part, fondu: v.s.mixBlendMode, i: vus.length });
      }
      vus.sort((a, b) => a.z - b.z || a.i - b.i);
      calques = vus.slice(-60); calquesA = perf();
    }
    function composer(largeur, fond) {
      if (perf() - calquesA > 900) relever();
      const k = largeur / innerWidth, c = document.createElement('canvas'); c.width = largeur; c.height = Math.max(1, Math.round(innerHeight * k));
      const g = c.getContext('2d');
      if (fond) { g.fillStyle = fond; g.fillRect(0, 0, c.width, c.height); }
      let grand = 0, toile = false;
      for (const x of calques) {
        const el = x.el; if (!el.isConnected) continue;
        let source = el; const e = gls.get(el);
        if (e) { if (!e.calque) continue; source = e.calque; }
        else if (el.tagName === 'CANVAS') { if (!el.width || !el.height || !lisible(el, el.width)) continue; }
        else if (!lisible(el, el.currentSrc || el.src)) continue;
        const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
        g.globalAlpha = x.o; g.globalCompositeOperation = x.fondu === 'screen' ? 'screen' : x.fondu === 'plus-lighter' ? 'lighter' : 'source-over';
        g.drawImage(source, r.left * k, r.top * k, r.width * k, r.height * k);
        if (el.tagName === 'CANVAS') { grand = Math.max(grand, x.part); toile = true; }
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      return { c, g, k, grand, toile };
    }
    const fondPage = () => { for (const e of [document.body, document.documentElement]) if (e) { const f = getComputedStyle(e).backgroundColor; if (f && f !== 'transparent' && !/, 0\)$/.test(f)) return f; } return '#000'; };
    function schema(g, k) { // les menus, fiches et boutons : un cadre et leur texte
      let n = 0;
      g.textBaseline = 'middle'; g.font = '8px sans-serif'; g.lineWidth = 1;
      for (const el of document.querySelectorAll('button,[role=button],[role=tab],[role=dialog],h1,h2,h3,input[type=range],select')) {
        if (n >= 60) break; if (el.closest('#vj-hote')) continue;
        const v = visibleEl(el); if (!v || v.o < 0.3) continue; n++;
        const r = v.r; const dessus = document.elementFromPoint(Math.max(0, Math.min(innerWidth - 1, r.left + r.width / 2)), Math.max(0, Math.min(innerHeight - 1, r.top + r.height / 2)));
        if (dessus && dessus !== el && !el.contains(dessus) && !dessus.contains(el) && dessus.id !== 'vj-hote') continue; // recouvert : on ne le dessine pas g.strokeStyle = 'rgba(255,255,255,.7)'; g.strokeRect(r.left * k, r.top * k, r.width * k, r.height * k);
        const t = /INPUT|SELECT/.test(el.tagName) ? '' : court(el.textContent || el.getAttribute('aria-label'), 28);
        if (t && el.getAttribute('role') !== 'dialog') { const w = Math.min(r.width * k, g.measureText(t).width + 4); g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(r.left * k + 1, (r.top + r.height / 2) * k - 5, w, 10); g.fillStyle = '#fff'; g.fillText(t, r.left * k + 3, (r.top + r.height / 2) * k, Math.max(8, r.width * k - 4)); }
      }
    }
    /* captures : demandées ici, faites au tour suivant (quand les canevas viennent d'être relus) */
    const aFaire = []; const derniere = {};
    function joindre(ev, motif) { if (!ev) return; const id = capturer('anomalie', motif); if (id) { ev.img = id; envoyer({ t: 'mettre', magasin: 'ev', o: ev }); } }
    function capturer(genre, motif, garder) {
      if (mort || arrete) return null;
      let id;
      if (genre === 'debut' || genre === 'fin') id = vid + '-' + genre;
      else if (genre === 'signalement') id = vid + '-s' + (++nImg);
      else { if (perf() - (derniere[motif] || -1e9) < 25000 || nImg >= 20) return null; derniere[motif] = perf(); id = vid + '-a' + (++nImg); }
      ouvrirFenetre(); aFaire.push({ genre, motif, id, n: cadres, garder });
      return id;
    }
    function faireCaptures() {
      if (!aFaire.length) return;
      const pret = aFaire.filter((a) => cadres - a.n >= 2); if (!pret.length) return;
      for (const a of pret) aFaire.splice(aFaire.indexOf(a), 1);
      const x = composer(Math.min(LARG, innerWidth), fondPage()); schema(x.g, x.k);
      for (const a of pret) {
        const o = { id: a.id, vid, module: MODULE, genre: a.genre, motif: a.motif, t: Date.now(), ms: maintenant(), l: x.c.width, h: x.c.height };
        if (a.garder) { a.garder.o = o; a.garder.c = x.c; } else envoyerImage(o, x.c); // un signalement n'est gardé que s'il est envoyé
      }
    }
    function envoyerImage(o, c) {
      const parFil = () => c.toBlob(garde((b) => { if (b) b.arrayBuffer().then((o2) => { o.octets = o2; envoyer({ t: 'octets', o }); }); }), 'image/jpeg', 0.62);
      if (travailleur && window.createImageBitmap && window.OffscreenCanvas) createImageBitmap(c).then(garde((bm) => envoyer({ t: 'image', bm, o }, [bm]))).catch(parFil);
      else parFil();
    }

    /* ---------- analyse d'une petite image : figée ? noire ? ---------- */
    const L = 48; let analyseEnCours = false, ref = null, figeDepuis = 0, figeEv = null, figeDessins = 0, utile = 0;
    const etatNoir = { depuis: 0, ev: null, genre: '', max: 0, base: [], sain: 0 };
    async function analyser() {
      if (analyseEnCours) return; analyseEnCours = true;
      try {
        const x = composer(160, null); const h = Math.max(8, Math.round(L * innerHeight / innerWidth));
        let d = null;
        if (travailleur && window.createImageBitmap && window.OffscreenCanvas) {
          const bm = await createImageBitmap(x.c);
          const r = await demander({ t: 'analyse', bm, l: L, h }, [bm], 4000); d = r && r.d;
        } else {
          const p = document.createElement('canvas'); p.width = L; p.height = h; const g = p.getContext('2d', { willReadFrequently: true }); g.drawImage(x.c, 0, 0, L, h); d = g.getImageData(0, 0, L, h).data;
        }
        if (d && actif() && !document.hidden) juger(d, L * h, x);
      } catch (e) { erreurInterne(e); }
      analyseEnCours = false;
    }
    function enPause() {
      for (const b of document.querySelectorAll('button,[role=button]')) {
        const t = court(b.getAttribute('aria-label') || b.textContent, 30);
        if ((/^[▶►]?\s*(reprendre|lecture|relancer|continuer)\b/i.test(t) || (/pause/i.test(t) && b.getAttribute('aria-pressed') === 'true')) && visibleEl(b)) return true;
      }
      return false;
    }
    function couvert() { // une fiche ou un panneau opaque recouvre le plus grand canevas
      let c = null, a = 0; for (const x of calques) if (x.el.tagName === 'CANVAS' && x.part > a) { a = x.part; c = x.el; }
      if (!c) return false;
      const r = c.getBoundingClientRect(); let n = 0;
      for (const [u, v] of [[0.5, 0.5], [0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7]]) {
        const e = document.elementFromPoint(Math.max(0, Math.min(innerWidth - 1, r.left + r.width * u)), Math.max(0, Math.min(innerHeight - 1, r.top + r.height * v)));
        if (e && e.tagName !== 'CANVAS' && !e.contains(c) && /rgba?\([^)]*\)/.test(getComputedStyle(e).backgroundColor) && !/, 0(\.[0-4]\d*)?\)$/.test(getComputedStyle(e).backgroundColor)) n++;
      }
      return n >= 3;
    }
    function juger(d, n, x) {
      const t = perf(), lum = new Uint8Array(n);
      let peints = 0, noirs = 0, s = 0, s2 = 0;
      for (let i = 0; i < n; i++) {
        const j = i * 4, a = d[j + 3], v = (d[j] * 2 + d[j + 1] * 5 + d[j + 2]) >> 3;
        lum[i] = a > 128 ? v : 0;
        if (a > 200) { peints++; s += v; s2 += v * v; if (d[j] < 4 && d[j + 1] < 4 && d[j + 2] < 4) noirs++; }
      }
      const partNoire = noirs / n, moy = peints ? s / peints : 0, ecart = peints ? Math.sqrt(Math.max(0, s2 / peints - moy * moy)) : 0;
      const depuisDebut = t - t0;
      if (!utile && peints > n * 0.2 && ecart > 4 && partNoire < 0.9) {
        utile = Math.round(depuisDebut); visite.mesures.premiereImage = utile; setTimeout(garde(() => capturer('debut', 'entrée')), 1500); setTimeout(garde(() => capturer('fin', 'dernière vue')), 2500);
      }
      if (!utile && depuisDebut > 10000 && !visite.mesures.sansImage && x.toile) { visite.mesures.sansImage = true; joindre(noter('sans-image', Object.assign({ apres: Math.round(depuisDebut / 1000) }, situation())), 'sans-image'); }
      /* noir ou image unie */
      const base = etatNoir.base.length ? etatNoir.base.slice().sort((a, b) => a - b)[etatNoir.base.length >> 1] : 0;
      let genre = '';
      if (partNoire >= 0.97) genre = 'noir-total';
      else if (etatNoir.base.length >= 3 && partNoire >= 0.25 && partNoire >= base + 0.25) genre = 'noir-partiel';
      else if (peints > n * 0.9 && ecart < 1.5) genre = 'image-unie';
      visite.mesures.noirMax = Math.max(visite.mesures.noirMax || 0, depuisDebut > 4000 ? Math.round(partNoire * 100) : 0);
      if (genre && depuisDebut > 4000 && x.toile) {
        if (!etatNoir.depuis || etatNoir.genre !== genre) { finNoir(); etatNoir.depuis = t; etatNoir.genre = genre; etatNoir.max = 0; }
        etatNoir.max = Math.max(etatNoir.max, partNoire); etatNoir.sain = 0;
        const seuil = genre === 'image-unie' ? 5000 : 2000;
        if (!etatNoir.ev && t - etatNoir.depuis >= seuil) {
          etatNoir.ev = noter(genre, Object.assign({ partNoire: Math.round(partNoire * 100), duree: Math.round(t - etatNoir.depuis), enCours: true }, situation()));
          if (etatNoir.ev) etatNoir.ev.img = capturer('anomalie', genre);
          if (etatNoir.ev && etatNoir.ev.img) envoyer({ t: 'mettre', magasin: 'ev', o: etatNoir.ev });
        }
        majEpisode(etatNoir.ev, t - etatNoir.depuis, Math.round(etatNoir.max * 100));
      } else { finNoir(); if (depuisDebut > 4000) { etatNoir.base.push(partNoire); if (etatNoir.base.length > 15) etatNoir.base.shift(); } }
      /* image figée : seulement avec un grand canevas, page visible, sans pause connue */
      let pareil = false;
      if (ref && ref.length === n) {
        let max = 0, tot = 0; for (let i = 0; i < n; i++) { const e = Math.abs(ref[i] - lum[i]); tot += e; if (e > max) max = e; }
        pareil = max <= 3 && tot / n < 0.4;
      }
      visite.mesures.imageBouge = !pareil;
      if (!pareil) { ref = lum; finFige(); figeDepuis = t; figeDessins = dessinsTotal; return; }
      if (x.grand < 0.25 || !utile || genre === 'noir-total' || enPause() || couvert()) { finFige(); figeDepuis = t; figeDessins = dessinsTotal; return; }
      if (!figeEv && t - figeDepuis >= 8000) {
        figeEv = noter('image-figee', Object.assign({ duree: Math.round(t - figeDepuis), dessins: dessinsTotal - figeDessins, enCours: true, indice: true }, situation()));
        if (figeEv) { figeEv.img = capturer('anomalie', 'figee'); envoyer({ t: 'mettre', magasin: 'ev', o: figeEv }); }
      }
      majEpisode(figeEv, t - figeDepuis);
    }
    function majEpisode(ev, duree, part) {
      if (!ev) return; ev.d.duree = Math.round(duree); if (part != null) ev.d.partNoire = part;
      if (ev.type === 'image-figee') ev.d.dessins = dessinsTotal - figeDessins;
      envoyer({ t: 'mettre', magasin: 'ev', o: ev });
    }
    function finNoir() { if (etatNoir.ev) { etatNoir.ev.d.enCours = false; envoyer({ t: 'mettre', magasin: 'ev', o: etatNoir.ev }); } etatNoir.ev = null; etatNoir.depuis = 0; etatNoir.genre = ''; }
    function finFige() { if (figeEv) { figeEv.d.enCours = false; envoyer({ t: 'mettre', magasin: 'ev', o: figeEv }); } figeEv = null; }

    /* ---------- fluidité ---------- */
    const histo = new Uint32Array(2001), calme = new Uint32Array(101);
    let dernierEcart = 0, vueA = 0, images = 0, pire = 0, prec = 0, saccades = 0, gels = 0, sommeD = 0;
    const centile = (h, q, n) => { let s = 0; for (let i = 0; i < h.length; i++) { s += h[i]; if (s >= n * q) return i; } return h.length - 1; };
    function image(t) {
      if (mort) return; vraiRAF(image); cadres++;
      try {
        const d = prec ? t - prec : 0; prec = t;
        if (!actif() || document.hidden) return;
        if (d > 0) {
          dernierEcart = dernierEcart * 0.8 + Math.min(d, 1500) * 0.2; images++; sommeD += d; histo[Math.min(2000, Math.round(d))]++; if (d > pire) pire = d;
          if (t - t0 > 3000 && d < 100 && (!dernierToucher || perf() - dernierToucher.t > 2000)) calme[Math.round(d)]++;
          if (d > 1000) { gels++; const e = noter('gel', Object.assign({ duree: Math.round(d), auDemarrage: t - t0 < 4000 }, situation())); if (e && t - t0 > 4000) { e.img = capturer('anomalie', 'gel'); envoyer({ t: 'mettre', magasin: 'ev', o: e }); } ref = null; figeDepuis = perf(); if (etatNoir.depuis) etatNoir.depuis = perf(); }
          else if (d > 100) { saccades++; if (t - t0 > 2000) noter('saccade', Object.assign({ duree: Math.round(d) }, situation())); }
        }
        if (echantillonA && cadres - echantillonA >= 2) {
          echantillonA = 0;
          // la « dernière vue » du module, toutes les 5 s, profite de la même relecture
          if (utile && perf() - vueA > 5000) { vueA = perf(); aFaire.push({ genre: 'fin', motif: 'dernière vue', id: vid + '-fin', n: cadres - 2 }); }
          analyser();
        }
        faireCaptures();
      } catch (e) { erreurInterne(e); }
    }
    vraiRAF(image);

    /* horloge du journal : échantillons, mémoire, qualité, fiche de visite */
    let prochain = 0, tour = 0, visiteA = 0;
    const horloge = setInterval(garde(() => {
      const a = lireArret(); if (a !== arrete) { arrete = a; ui.peindre(); }
      suivreEnfant();
      if (arrete || suspendu) return;
      envoyer({ t: 'ping' });
      if (document.hidden) return;
      const t = perf(); tour++; naviguer();
      if (t >= prochain) {
        prochain = t + (utile || t - t0 > 12000 ? Math.max(1100, Math.min(4000, coutRelecture * 80), Math.min(8000, dernierEcart * 8)) + Math.random() * 400 : 300);
        ouvrirFenetre(); echantillonA = cadres || 1; // analysé deux images plus tard : les canevas auront été relus juste après leur dessin
      }
      if (t - visiteA > 2000) { visiteA = t; ficher(); }
      if (tour % 10 === 0) verifierProgrammes();
      ui.placer();
    }), 300);
    nettoyages.push(() => clearInterval(horloge));
    function ficher() {
      if (arrete) return;
      const m = visite.mesures; visite.fin = Date.now();
      Object.assign(m, { images, mediane: images ? centile(histo, 0.5, images) : null, p95: images ? centile(histo, 0.95, images) : null, p99: images ? centile(histo, 0.99, images) : null, pire: Math.round(pire), saccades, gels, secondesMesurees: Math.round(sommeD / 1000), relectureMs: +coutRelecture.toFixed(1), relectureMaxMs: Math.round(coutMax) });
      const nc = calme.reduce((s, v) => s + v, 0); if (nc > 30) m.cadenceEcran = Math.round(1000 / Math.max(1, centile(calme, 0.5, nc)));
      try { if (performance.memory) { const o = Math.round(performance.memory.usedJSHeapSize / 1048576); visite.memoire.push([Math.round(maintenant() / 1000), o]); if (visite.memoire.length > 60) visite.memoire.splice(1, 1); } } catch (e) { /* */ }
      for (const q of qualites) { try { const s = q.stats(); const v = s.niveau + ' ×' + (+s.echelle).toFixed(2) + ' (' + s.mode + ')'; const d = visite.qualite[visite.qualite.length - 1]; if (!d || d[1] !== v) { if (visite.qualite.length < 60) visite.qualite.push([Math.round(maintenant() / 1000), v]); } } catch (e) { /* */ } }
      contexte();
      envoyer({ t: 'mettre', magasin: 'visites', o: visite });
    }
    /* la brique `qualite` : on observe ses juges sans rien changer */
    const qualites = [];
    try {
      let Q = window.QUALITE;
      const observer = (q) => { try { if (q && q.creer && !q.__vj) { const c = q.creer; q.creer = function () { const r = c.apply(this, arguments); if (r && qualites.length < 6) qualites.push(r); return r; }; q.__vj = true; } } catch (e) { erreurInterne(e); } return q; };
      Object.defineProperty(window, 'QUALITE', { configurable: true, enumerable: true, get: () => Q, set: (v) => { Q = observer(v); } });
    } catch (e) { /* */ }

    /* ---------- contexte de l'appareil ---------- */
    let ctxFait = false, gpuFait = false;
    function contexte() {
      const c = visite.contexte;
      if (!ctxFait) {
        ctxFait = true;
        Object.assign(c, { ecran: screen.width + '×' + screen.height, dpr: devicePixelRatio, memoireGo: navigator.deviceMemory || null, coeurs: navigator.hardwareConcurrency || null, agent: navigator.userAgent, doigts: navigator.maxTouchPoints, application: !!window.VoyagesAndroid, magasin: modeTravail, page: HAUT ? 'principale' : 'dans la boutique' });
      }
      c.fenetre = innerWidth + '×' + innerHeight; c.orientation = innerWidth >= innerHeight ? 'paysage' : 'portrait';
      if (gpuFait || perf() - t0 < 2500) return;
      let gl = null, jetable = null;
      for (const e of gls.values()) if (e.gl && !e.gl.isContextLost()) { gl = e.gl; break; }
      if (!gl) { if (perf() - t0 < 8000 || MODULE !== 'boutique') return; jetable = document.createElement('canvas'); jetable.width = jetable.height = 1; gl = jetable.getContext('webgl2') || jetable.getContext('webgl'); }
      gpuFait = true; if (!gl) { c.gpu = 'pas de WebGL'; return; }
      const d = gl.getExtension('WEBGL_debug_renderer_info');
      c.gpu = String(gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      const x = gl.getSupportedExtensions() || [];
      c.webgl = { version: gl.getParameter(gl.VERSION), textureMax: gl.getParameter(gl.MAX_TEXTURE_SIZE), tamponMax: gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), unitesTexture: gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS), varyings: gl.getParameter(gl.MAX_VARYING_VECTORS), uniformesFragment: gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS),
        extensions: x.filter((n) => /float|parallel|anisotropic|timer|lose|draw_buffers|multisample|compressed/i.test(n)) };
      if (jetable) { const p = gl.getExtension('WEBGL_lose_context'); if (p) p.loseContext(); }
    }
    try {
      if (window.PerformanceObserver && PerformanceObserver.supportedEntryTypes && PerformanceObserver.supportedEntryTypes.includes('longtask')) {
        const o = new PerformanceObserver(garde((l) => { if (!actif()) return; const m = visite.mesures; for (const e of l.getEntries()) { m.tachesLongues = (m.tachesLongues || 0) + 1; m.tachesLonguesMs = (m.tachesLonguesMs || 0) + Math.round(e.duration); m.tacheMax = Math.max(m.tacheMax || 0, Math.round(e.duration)); } }));
        o.observe({ entryTypes: ['longtask'] }); nettoyages.push(() => o.disconnect());
      }
    } catch (e) { /* */ }

    /* ---------- erreurs ---------- */
    function erreur(genre, texte, pile) {
      if (!actif()) return;
      const cle = genre + ' : ' + court(texte, 220);
      let x = visite.erreurs[cle];
      if (!x) { if (Object.keys(visite.erreurs).length >= 40) return; x = visite.erreurs[cle] = { n: 0, ms: maintenant(), pile: court(pile, 400) }; const ev = noter(genre === 'warn' ? 'avertissement' : 'erreur', Object.assign({ genre, texte: court(texte, 220) }, situation())); if (genre !== 'warn') joindre(ev, 'erreur'); }
      x.n++;
    }
    const enTexte = (a) => [...a].map((v) => (v instanceof Error ? v.name + ': ' + v.message : typeof v === 'object' ? (() => { try { return JSON.stringify(v); } catch (e) { return String(v); } })() : String(v))).join(' ');
    addEventListener('error', garde((e) => {
      if (e.target && e.target !== window && e.target.tagName) { erreur('ressource', e.target.tagName.toLowerCase() + ' illisible : ' + String(e.target.src || e.target.href || '').split('/').slice(-2).join('/')); return; }
      erreur('exception', e.message + ' (' + String(e.filename || '').split('/').slice(-2).join('/') + ':' + e.lineno + ')', e.error && e.error.stack);
    }), true);
    addEventListener('unhandledrejection', garde((e) => { const r = e.reason; erreur('promesse', r && r.message ? r.name + ': ' + r.message : String(r), r && r.stack); }));
    for (const n of ['error', 'warn']) {
      const f = CONSOLE[n];
      console[n] = function () { try { erreur(n === 'error' ? 'console.error' : 'warn', enTexte(arguments)); } catch (e) { erreurInterne(e); } return f.apply(console, arguments); };
    }

    /* ---------- toucher ---------- */
    const doigts = new Map(), taps = [];
    const mutes = new WeakMap(), guet = new Set();
    try {
      const obs = new MutationObserver((l) => {
        const t = perf();
        for (const m of l) {
          const n = m.target;
          if (!guet.size) { mutes.set(n, t); continue; }
          for (const p of guet) { const avant = mutes.get(n); if (avant === undefined || p.t - avant > 1500 || (p.bouton && p.bouton.contains(n))) p.change++; }
        }
      });
      const lancer = () => obs.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
      lancer(); nettoyages.push(() => obs.disconnect());
    } catch (e) { /* */ }
    function cible(e) {
      const el = e.target; if (!el || !el.closest) return { quoi: 'page' };
      if (el.closest('input:not([type=range]):not([type=checkbox]):not([type=radio]),textarea,[contenteditable="true"]')) return { quoi: 'champ de saisie' };
      const b = el.closest('button,[role=button],[role=tab],a[href],label,select,input');
      if (b) return { quoi: 'bouton « ' + court(b.getAttribute('aria-label') || b.textContent || b.id || b.className, 32) + ' »', bouton: b };
      return { quoi: el.tagName === 'CANVAS' ? 'image (canevas ' + (el.id || '') + ')' : court(el.tagName.toLowerCase() + ' ' + (el.id || (typeof el.className === 'string' ? el.className : '')), 40) };
    }
    const dansJournal = (e) => e.target && e.target.id === 'vj-hote';
    const opt = { capture: true, passive: true };
    addEventListener('pointerdown', garde((e) => {
      if (!actif() || dansJournal(e)) return;
      const c = cible(e), t = perf();
      const p = { t, x: e.clientX, y: e.clientY, quoi: c.quoi, bouton: c.bouton, dep: 0, doigts: doigts.size + 1, delai: null, change: 0, choisi: !!(c.bouton && c.bouton.getAttribute('aria-selected') === 'true') };
      doigts.set(e.pointerId, p); for (const q of doigts.values()) q.doigts = Math.max(q.doigts, doigts.size);
      dernierToucher = { t, quoi: c.quoi }; agir(c.quoi, c.bouton);
      vraiRAF(() => vraiRAF(() => { p.delai = Math.round(perf() - t); }));
      guet.add(p);
    }), opt);
    addEventListener('pointermove', (e) => { const p = doigts.get(e.pointerId); if (p) p.dep = Math.max(p.dep, Math.hypot(e.clientX - p.x, e.clientY - p.y)); }, opt);
    function finDoigt(e, annule) {
      const p = doigts.get(e.pointerId); if (!p) return; doigts.delete(e.pointerId);
      const t = perf(), duree = Math.round(t - p.t), tap = !annule && p.dep < 14 && duree < 700;
      let repetes = 0;
      if (tap) { while (taps.length && t - taps[0].t > 2000) taps.shift(); repetes = taps.filter((q) => Math.hypot(q.x - p.x, q.y - p.y) < 30).length + 1; taps.push({ t, x: p.x, y: p.y }); }
      setTimeout(garde(() => {
        const d = { sur: p.quoi, x: Math.round(p.x), y: Math.round(p.y), duree, deplacement: Math.round(p.dep), delaiImage: p.delai };
        if (p.doigts > 1) d.doigts = p.doigts; if (annule) d.annule = true; if (repetes > 1) d.repetes = repetes;
        const anime = visite.mesures.imageBouge, change = p.change;
        guet.delete(p);
        noter('toucher', d);
        if (tap && p.bouton && !p.choisi && !change && p.bouton.isConnected && p.bouton.tagName !== 'INPUT' && p.bouton.tagName !== 'SELECT') {
          const f = { sur: p.quoi, indice: anime ? 'faible (l’image est animée, l’effet peut n’être que dans le dessin)' : 'net (rien n’a bougé à l’écran)', repetes };
          if (!anime || repetes > 1) noter('sans-effet', Object.assign(f, situation()));
          else noter('sans-effet-possible', f);
        }
        if (repetes === 3 && p.bouton) noter('appuis-repetes', Object.assign({ sur: p.quoi }, situation()));
      }), 900);
    }
    addEventListener('pointerup', garde((e) => finDoigt(e, false)), opt);
    addEventListener('pointercancel', garde((e) => finDoigt(e, true)), opt);

    /* ---------- rotation, arrière-plan ---------- */
    let rot = 0, forme = '';
    addEventListener('resize', garde(() => { clearTimeout(rot); rot = setTimeout(garde(() => { const f = innerWidth >= innerHeight ? 'paysage' : 'portrait'; if (actif()) noter(forme && f !== forme ? 'rotation' : 'redimension', { fenetre: innerWidth + '×' + innerHeight }); forme = f; calquesA = 0; ref = null; etatNoir.base.length = 0; for (const e of gls.values()) e.image = 0; ui.placer(true); }), 250); }));
    document.addEventListener('visibilitychange', garde(() => {
      prec = 0; ref = null; figeDepuis = perf(); finFige(); finNoir(); calquesA = 0;
      envoyer({ t: 'visible', v: !document.hidden });
      if (actif()) { if (document.hidden) finEtape(); noter(document.hidden ? 'arriere-plan' : 'retour', {}); ficher(); envoyer({ t: 'flush', n: 0 }); }
    }));
    addEventListener('pagehide', garde(() => { envoyer({ t: 'visible', v: false }); if (!arrete && !suspendu) { ficher(); envoyer({ t: 'flush', n: 0 }); } }));

    /* ---------- boutique et module : un seul journal à la fois montre sa pastille et mesure ---------- */
    let enfant = null;
    addEventListener('message', (e) => { if (e.data && e.data.vj === 'ici') { enfant = e.source; suivreEnfant(); } });
    if (!HAUT) try { window.parent.postMessage({ vj: 'ici' }, '*'); } catch (e) { /* */ }
    function suivreEnfant() {
      let s = false;
      if (enfant) { for (const f of document.querySelectorAll('iframe')) if (f.contentWindow === enfant) s = true; if (!s) enfant = null; }
      if (s === suspendu) return;
      if (s) finEtape(); suspendu = s; prec = 0; ref = null; finFige(); finNoir(); calquesA = 0; figeDepuis = perf(); etatNoir.base.length = 0;
      envoyer({ t: 'visible', v: !s });
      if (!s) for (const e2 of gls.values()) e2.image = 0; else echantillonA = 0;
      ui.peindre();
    }

    /* ---------- export ---------- */
    async function exporter(message) {
      message('Je prépare le fichier…');
      ficher();
      await new Promise((r) => setTimeout(r, 300));
      const rep = await demander({ t: 'lire' }, null, 30000);
      if (!rep) { message('Le journal est illisible.'); return false; }
      const html = await rapport(rep.r);
      const nom = 'voyages-journal-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.html';
      if (!(window.SOCLE && window.SOCLE.exporter)) await new Promise((ok) => { const s = document.createElement('script'); s.src = new URL('../socle/exporter.js', BASE).href; s.onload = s.onerror = ok; document.head.appendChild(s); });
      VJ.dernierExport = { nom, taille: html.size };
      if (!(window.SOCLE && window.SOCLE.exporter)) { message('Export impossible ici.'); return false; }
      const r = await window.SOCLE.exporter(html, nom, 'text/html', { telecharger: true, message: false });
      message(r ? 'Enregistré : ' + nom + (r === 'android' ? ' (dossier Téléchargements/Voyages)' : '') : 'L’enregistrement a échoué.');
      return r;
    }
    const ech = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const b64 = (ab) => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = ko; r.readAsDataURL(new Blob([ab], { type: 'image/jpeg' })); });
    async function rapport(R) {
      const visites = R.visites.sort((a, b) => a.debut - b.debut), ev = R.ev.sort((a, b) => a.at - b.at);
      /* le « gel en cours » écrit par le veilleur est effacé si la page s'est remise et l'a noté elle-même */
      const gels = ev.filter((e) => e.type === 'gel');
      const evs = ev.filter((e) => !(e.type === 'gel-en-cours' && gels.some((g) => g.vid === e.vid && Math.abs(g.at - e.at - g.d.duree) < 4000)));
      const rang = { signalement: 0, debut: 2, fin: 2, anomalie: 1 };
      const imgs = R.img.sort((a, b) => (rang[a.genre] - rang[b.genre]) || b.t - a.t);
      const gardees = new Map(); let poids = 0, laissees = 0;
      for (const i of imgs) { if (!i.octets) continue; if (poids + i.octets.byteLength > 28 * 1048576 && i.genre !== 'signalement') { laissees++; continue; } poids += i.octets.byteLength; gardees.set(i.id, i); }
      const heure = (t) => new Date(t).toLocaleString('fr-FR');
      const hms = (t) => new Date(t).toLocaleTimeString('fr-FR');
      const figure = async (id, legende) => { const i = gardees.get(id); return i ? '<figure><img alt="" width="' + i.l + '" src="' + (await b64(i.octets)) + '"><figcaption>' + ech(legende || i.motif) + '</figcaption></figure>' : ''; };
      const details = (d) => Object.entries(d || {}).filter(([, v]) => v !== '' && v != null).map(([k, v]) => ech(k) + ' : ' + ech(typeof v === 'object' ? JSON.stringify(v) : v)).join(' · ');
      const mods = [...new Set(visites.map((v) => v.module))];
      const par = (m) => visites.filter((v) => v.module === m);
      const nb = (m, types) => evs.filter((e) => e.module === m && types.includes(e.type)).length;
      const pire = (l, k) => l.reduce((s, v) => Math.max(s, v.mesures[k] || 0), 0);
      const med = (l, k) => { const t = l.map((v) => v.mesures[k]).filter((x) => x != null).sort((a, b) => a - b); return t.length ? t[t.length >> 1] : '–'; };
      let h = '<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Voyages · journal d’essai</title><style>body{font:14px/1.45 system-ui,sans-serif;margin:16px;max-width:1100px;color:#222}table{border-collapse:collapse;width:100%;margin:8px 0;font-size:13px}td,th{border:1px solid #bbb;padding:3px 6px;text-align:left;vertical-align:top}th{background:#eee}figure{display:inline-block;margin:4px 8px 4px 0;vertical-align:top}img{max-width:100%;height:auto;border:1px solid #888;background:#000}figcaption{font-size:12px;color:#555;max-width:480px}h2{margin-top:28px}.s{border-left:5px solid #c33;padding:4px 10px;margin:10px 0;background:#fff4f2}small{color:#666}</style>';
      h += '<h1>Voyages · journal d’essai</h1><p>Exporté le ' + heure(Date.now()) + ' · ' + visites.length + ' visites · ' + gardees.size + ' captures' + (laissees ? ' (' + laissees + ' anciennes non jointes)' : '') + ' · stockage : ' + ech(R.stockage) + '</p>';
      h += '<p><small>Les captures montrent les canevas et les images ; les menus y sont redessinés en cadres. « Image figée », « sans effet », noir et image unie sont des indices, pas des défauts certains.</small></p>';
      const sig = evs.filter((e) => e.type === 'signalement');
      h += '<h2>Signalements (' + sig.length + ')</h2>';
      for (const e of sig) h += '<div class="s"><b>' + ech(e.module) + ' · ' + ech(e.d.choix || 'sans choix') + '</b> · ' + heure(e.at) + (e.d.mot ? '<p>« ' + ech(e.d.mot) + ' »</p>' : '') + '<div>' + details(Object.assign({}, e.d, { choix: '', mot: '' })) + '</div>' + (await figure(e.img, 'capture au moment du signalement')) + '</div>';
      if (!sig.length) h += '<p>Aucun.</p>';
      h += '<h2>Résumé par module</h2><table><tr><th>module<th>visites<th>durée mesurée (s)<th>cadence au calme (i/s)<th>image médiane (ms)<th>95e<th>99e<th>pire<th>à-coups &gt; 100 ms<th>gels &gt; 1 s<th>1re image (ms)<th>noir / unie<th>figée<th>sans effet<th>erreurs<th>contexte perdu</tr>';
      for (const m of mods) {
        const l = par(m);
        h += '<tr><td>' + ech(m) + '<td>' + l.length + '<td>' + l.reduce((s, v) => s + (v.mesures.secondesMesurees || 0), 0) + '<td>' + med(l, 'cadenceEcran') + '<td>' + med(l, 'mediane') + '<td>' + med(l, 'p95') + '<td>' + med(l, 'p99') + '<td>' + pire(l, 'pire') + '<td>' + l.reduce((s, v) => s + (v.mesures.saccades || 0), 0) + '<td>' + nb(m, ['gel', 'gel-en-cours']) + '<td>' + med(l, 'premiereImage') + '<td>' + nb(m, ['noir-total', 'noir-partiel', 'image-unie', 'sans-image']) + '<td>' + nb(m, ['image-figee']) + '<td>' + nb(m, ['sans-effet']) + '<td>' + nb(m, ['erreur', 'webgl']) + '<td>' + nb(m, ['contexte-perdu']) + '</tr>';
      }
      h += '</table>';
      const poidsT = { 'gel-en-cours': 100, gel: 80, 'contexte-perdu': 90, 'noir-total': 85, 'sans-image': 75, 'noir-partiel': 60, 'image-figee': 55, erreur: 50, webgl: 65, 'image-unie': 40, 'appuis-repetes': 30, 'sans-effet': 25 };
      const graves = evs.filter((e) => poidsT[e.type] && !(e.type === 'gel' && e.d.auDemarrage && e.d.duree < 2000)).sort((a, b) => (poidsT[b.type] + Math.min(40, (b.d.duree || 0) / 1000)) - (poidsT[a.type] + Math.min(40, (a.d.duree || 0) / 1000))).slice(0, 25);
      /* la navigation : par expérience, puis pas à pas */
      const pas = visites.flatMap((v) => (v.parcours || []).map((q) => Object.assign({ module: v.module }, q))).sort((a, b) => a.at - b.at);
      const dur = (x) => (x < 60 ? Math.round(x) + ' s' : Math.floor(x / 60) + ' min ' + String(Math.round(x % 60)).padStart(2, '0'));
      const parExp = new Map(); for (const q of pas) { const c = q.module + '\u0000' + q.nom.replace(/ › fiche : .*$/, '').replace(/spectacle \d+ sur \d+/, 'spectacle'), e = parExp.get(c) || { module: q.module, nom: c.split('\u0000')[1], d: 0, n: 0, touchers: 0, max: 0 }; e.d += q.d; e.n++; e.touchers += q.touchers; e.max = Math.max(e.max, q.d); parExp.set(c, e); }
      const parMod = new Map(); for (const q of pas) parMod.set(q.module, (parMod.get(q.module) || 0) + q.d);
      const plus = Math.max(1, ...parMod.values());
      h += '<h2>Navigation</h2><h3>Temps par module</h3><table>' + [...parMod].sort((a, b) => b[1] - a[1]).map(([m, d]) => '<tr><td>' + ech(m) + '<td>' + dur(d) + '<td style="width:60%"><div style="height:10px;background:#d98a2b;width:' + (100 * d / plus).toFixed(1) + '%"></div>').join('') + '</table>';
      h += '<h3>Temps par expérience</h3><table><tr><th>module<th>expérience<th>temps<th>passages<th>le plus long<th>touchers</tr>' + [...parExp.values()].filter((e) => e.d >= 1).sort((a, b) => b.d - a.d).map((e) => '<tr><td>' + ech(e.module) + '<td>' + ech(e.nom) + '<td>' + dur(e.d) + '<td>' + e.n + '<td>' + dur(e.max) + '<td>' + e.touchers).join('') + '</table>';
      h += '<details><summary>Parcours pas à pas (' + pas.length + ' étapes)</summary><table><tr><th>heure<th>module<th>où<th>durée<th>touchers<th>venu par<th>boutons utilisés</tr>' + pas.map((q) => '<tr><td>' + hms(q.at) + '<td>' + ech(q.module) + '<td>' + ech(q.nom) + '<td>' + dur(q.d) + '<td>' + q.touchers + '<td>' + ech(q.par || '') + '<td>' + ech(q.actions.map((a) => a[0] + ' s ' + a[1]).join(', '))).join('') + '</table></details>';
      h += '<h2>Pires moments</h2>';
      for (const e of graves) h += '<div class="s"><b>' + ech(e.type) + '</b> · ' + ech(e.module) + ' · ' + heure(e.at) + '<div>' + details(e.d) + '</div>' + (await figure(e.img)) + '</div>';
      if (!graves.length) h += '<p>Rien de grave relevé.</p>';
      h += '<h2>Visite par visite</h2>';
      for (const v of visites) {
        const l = evs.filter((e) => e.vid === v.vid);
        h += '<details><summary><b>' + ech(v.module) + '</b> · ' + heure(v.debut) + ' · ' + Math.round((v.fin - v.debut) / 1000) + ' s · ' + l.length + ' événements</summary>';
        h += '<p>' + details(v.contexte) + '</p><p>' + details(v.mesures) + '</p>';
        if (v.qualite.length) h += '<p>qualité choisie : ' + ech(v.qualite.map((q) => q[0] + ' s ' + q[1]).join(' → ')) + '</p>';
        if (v.memoire.length) h += '<p>mémoire JS (s, Mo) : ' + ech(v.memoire.map((q) => q[0] + ':' + q[1]).join('  ')) + '</p>';
        for (const [titre, o] of [['Erreurs et avertissements', v.erreurs], ['WebGL', v.webgl]]) if (Object.keys(o).length) h += '<h4>' + titre + '</h4><table>' + Object.entries(o).map(([k, x]) => '<tr><td>' + x.n + '×<td>' + (x.ms / 1000).toFixed(1) + ' s<td>' + ech(k) + (x.pile ? '<br><small>' + ech(x.pile) + '</small>' : '')).join('') + '</table>';
        h += '<table><tr><th>heure<th>à (s)<th>quoi<th>détails</tr>' + l.map((e) => '<tr><td>' + hms(e.at) + '<td>' + ((e.ms || 0) / 1000).toFixed(1) + '<td>' + ech(e.type) + '<td>' + details(e.d)).join('') + '</table>';
        for (const i of [...gardees.values()].filter((i) => i.vid === v.vid).sort((a, b) => a.t - b.t)) h += await figure(i.id, hms(i.t) + ' · ' + i.genre + ' · ' + i.motif);
        h += '</details>';
      }
      const donnees = JSON.stringify({ exporte: Date.now(), stockage: R.stockage, visites, evenements: evs, captures: [...gardees.values()].map((i) => ({ id: i.id, vid: i.vid, genre: i.genre, motif: i.motif, t: i.t })) }).replace(/</g, '\\u003c');
      h += '<script type="application/json" id="donnees">' + donnees + '</scr' + 'ipt></html>';
      return new Blob([h], { type: 'text/html' });
    }

    /* ---------- signalement ---------- */
    function signaler(choix, mot, img, quand) {
      const e = noter('signalement', Object.assign({ choix, mot: court(mot, 300) }, quand, { mediane: images ? centile(histo, 0.5, images) : null, pire: Math.round(pire) }));
      if (img && img.c) { envoyerImage(img.o, img.c); img = img.o.id; } else img = null;
      if (e) { e.img = img; envoyer({ t: 'mettre', magasin: 'ev', o: e }); ficher(); envoyer({ t: 'flush', n: 0 }); }
    }
    async function vider() {
      await demander({ t: 'vider' });
      finFige(); finNoir(); aFaire.length = 0; histo.fill(0); calme.fill(0); images = pire = saccades = gels = sommeD = 0;
      nouvelleVisite(); ctxFait = gpuFait = false; utile = 0; ref = null; ficher();
    }

    const ui = interfaceJournal({
      arrete: () => arrete, suspendu: () => suspendu,
      avantPanneau: () => { const img = {}; capturer('signalement', 'signalement', img); return { img, quand: situation() }; },
      signaler, exporter, vider,
      arreter(oui) { if (!oui) { arrete = false; prec = 0; ref = null; figeDepuis = perf(); } else { ficher(); envoyer({ t: 'visible', v: false }); envoyer({ t: 'flush', n: 0 }); arrete = true; finFige(); finNoir(); } try { localStorage.setItem('voyages-journal:arret', oui ? '1' : '0'); } catch (e) { /* */ } ui.peindre(); }
    });
    nettoyages.push(() => ui.detruire());

    /* pour le banc d'essai et les vérifications */
    VJ.etat = () => ({ mort, echecs, arrete, suspendu, vid, module: MODULE, utile, images, magasin: modeTravail });
    VJ.lire = () => demander({ t: 'lire' }, null, 20000).then((r) => r && r.r);
    VJ.exporter = (m) => exporter(m || (() => {}));
    VJ.rapport = async () => { ficher(); await new Promise((r) => setTimeout(r, 300)); const r = await demander({ t: 'lire' }, null, 30000); return (await rapport(r.r)).text(); };
    VJ.vider = vider;
    VJ.analyses = () => ({ fige: figeDepuis ? perf() - figeDepuis : 0, noir: etatNoir.genre, base: etatNoir.base.slice() });
    VJ.casser = () => { erreurInterne(new Error('essai')); };
  }

  /* ---------- la pastille et son panneau (ombre fermée : les styles du module n'y touchent pas) ---------- */
  function interfaceJournal(api) {
    const T = 30, CHOIX = ['saccade', 'figé', 'noir', 'flou', 'bouton', 'son', 'autre'];
    let hote, rac, pastille, panneau = null, pos = null, posee = false, mortUi = false, verifA = 0;
    try { pos = JSON.parse(localStorage.getItem('voyages-journal:pastille') || 'null'); } catch (e) { /* */ }
    const el = (tag, cls, parent, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e; };
    function poser() {
      if (posee || mortUi || !document.body) return;
      posee = true;
      hote = document.createElement('div'); hote.id = 'vj-hote';
      hote.style.cssText = 'position:fixed!important;left:0;top:0;width:0;height:0;margin:0;padding:0;border:0;z-index:2147483646!important;display:block';
      rac = hote.attachShadow({ mode: 'open' });
      el('style', '', rac, ':host{all:initial}*{box-sizing:border-box;font:14px/1.3 system-ui,sans-serif}'
        + '.p{position:fixed;width:' + T + 'px;height:' + T + 'px;border-radius:50%;border:0;padding:0;background:transparent;pointer-events:auto;touch-action:none;cursor:pointer}'
        + '.p::after{content:"";position:absolute;inset:8px;border-radius:50%;background:rgba(235,150,60,.75);border:1.5px solid rgba(255,255,255,.75);box-shadow:0 0 4px rgba(0,0,0,.6)}.p.off::after{background:rgba(120,120,120,.6)}'
        + '.v{position:fixed;inset:0;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;pointer-events:auto;touch-action:none}'
        + '.f{background:#17141f;color:#f3ecdc;border-radius:16px;padding:14px;width:min(94vw,340px);max-height:94vh;overflow:auto;touch-action:pan-y}'
        + '.f h2{margin:0 0 8px;font-size:16px;font-weight:700}.f button{min-height:44px;border-radius:12px;border:1px solid #f3ecdc55;background:#262134;color:inherit;padding:0 12px;cursor:pointer}'
        + '.f .col{display:flex;flex-direction:column;gap:8px}.f .ch{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:8px}.f .on{background:#eb963c;color:#1a1207}'
        + '.f input{width:100%;min-height:44px;border-radius:12px;border:1px solid #f3ecdc55;background:#0d0b12;color:inherit;padding:0 12px;margin-bottom:8px}.f p{margin:8px 0 0;font-size:13px;color:#cfc6b4}');
      pastille = el('button', 'p', rac); pastille.type = 'button'; pastille.setAttribute('aria-label', 'Journal d’essai');
      document.documentElement.appendChild(hote);
      // rien de ce qui touche le journal ne descend vers le module
      for (const n of ['pointerdown', 'pointerup', 'pointermove', 'pointercancel', 'click', 'touchstart', 'touchmove', 'touchend', 'mousedown', 'mouseup', 'keydown', 'keyup', 'wheel', 'dblclick', 'contextmenu']) hote.addEventListener(n, (e) => e.stopPropagation(), { passive: true });
      let d = null;
      pastille.addEventListener('pointerdown', (e) => { d = { x: e.clientX, y: e.clientY, bouge: false }; try { pastille.setPointerCapture(e.pointerId); } catch (x) { /* */ } });
      pastille.addEventListener('pointermove', (e) => { if (!d) return; if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) d.bouge = true; if (d.bouge) { pos = { x: (e.clientX - T / 2) / innerWidth, y: (e.clientY - T / 2) / innerHeight }; mettre(e.clientX - T / 2, e.clientY - T / 2); } });
      pastille.addEventListener('pointerup', () => { if (!d) return; const b = d.bouge; d = null; if (b) { try { localStorage.setItem('voyages-journal:pastille', JSON.stringify(pos)); } catch (x) { /* */ } placer(true); } else setTimeout(ouvrir, 0); });
      pastille.addEventListener('pointercancel', () => { d = null; });
      const f = window.voyagesBack;
      window.voyagesBack = function () { if (panneau) { fermer(); return true; } return typeof f === 'function' ? f.apply(this, arguments) === true : false; };
      placer(true); peindre();
    }
    function mettre(x, y) { pastille.style.left = Math.max(0, Math.min(innerWidth - T, x)) + 'px'; pastille.style.top = Math.max(0, Math.min(innerHeight - T, y)) + 'px'; }
    function boutons() {
      const l = [];
      for (const b of document.querySelectorAll('button,[role=button],[role=tab],input,select,a[href],label,summary')) { const r = b.getBoundingClientRect(); if (r.width && r.height) l.push(r); }
      return l;
    }
    function placer(force) {
      if (!posee) { poser(); return; }
      const t = performance.now(); if (!force && t - verifA < 1200) return; verifA = t;
      const W = innerWidth, H = innerHeight, l = boutons();
      const libre = (x, y) => !l.some((r) => x + T + 4 > r.left && x - 4 < r.right && y + T + 4 > r.top && y - 4 < r.bottom);
      const voulu = pos ? [pos.x * W, pos.y * H] : [2, H * 0.36];
      const cand = [voulu];
      for (const fy of [0.36, 0.5, 0.24, 0.62, 0.14, 0.75]) cand.push([2, H * fy], [W - T - 2, H * fy]);
      for (const fx of [0.3, 0.7, 0.15, 0.85]) cand.push([W * fx, 2], [W * fx, H - T - 2]);
      for (let y = 40; y < H - T; y += 44) for (let x = 2; x < W - T; x += 44) cand.push([x, y]);
      const c = cand.find(([x, y]) => libre(Math.max(0, Math.min(W - T, x)), Math.max(0, Math.min(H - T, y)))) || voulu;
      mettre(c[0], c[1]);
    }
    function peindre() {
      if (!posee) return;
      pastille.className = 'p' + (api.arrete() ? ' off' : '');
      hote.style.display = api.suspendu() ? 'none' : 'block';
      if (api.suspendu()) fermer();
    }
    function fermer() { if (panneau) { panneau.remove(); panneau = null; } }
    function ouvrir() {
      if (panneau) return;
      const avant = api.arrete() ? null : api.avantPanneau(); // la capture d'abord
      panneau = el('div', 'v', rac);
      const f = el('div', 'f', panneau);
      panneau.addEventListener('click', (e) => { if (e.composedPath()[0] === panneau) fermer(); });
      let message;
      const dire = (t) => { message.textContent = t; };
      const bouton = (parent, txt, act) => { const b = el('button', '', parent, txt); b.type = 'button'; b.addEventListener('click', act); return b; };
      function accueil() {
        f.textContent = ''; el('h2', '', f, api.arrete() ? 'Journal arrêté' : 'Journal d’essai');
        const c = el('div', 'col', f);
        if (api.arrete()) bouton(c, 'Reprendre', () => { api.arreter(false); fermer(); });
        else bouton(c, 'Signaler un problème', signalement);
        bouton(c, 'Exporter le journal', () => { api.exporter(dire).catch(() => dire('L’export a échoué.')); });
        const v = bouton(c, 'Vider', () => { if (v.dataset.sur) api.vider().then(() => dire('Journal vidé.')); else { v.dataset.sur = 1; v.textContent = 'Toucher encore pour tout effacer'; } });
        if (!api.arrete()) bouton(c, 'Arrêter', () => { api.arreter(true); fermer(); });
        bouton(c, 'Fermer', fermer);
        message = el('p', '', f, 'Tout reste sur ton appareil.');
      }
      function signalement() {
        f.textContent = ''; el('h2', '', f, 'Qu’est-ce qui cloche ?');
        const ch = el('div', 'ch', f); const choisis = new Set();
        for (const n of CHOIX) { const b = bouton(ch, n, () => { if (choisis.has(n)) choisis.delete(n); else choisis.add(n); b.className = choisis.has(n) ? 'on' : ''; }); }
        const mot = el('input', '', f); mot.type = 'text'; mot.placeholder = 'Un mot, si tu veux'; mot.maxLength = 300; mot.autocomplete = 'off';
        const c = el('div', 'col', f);
        bouton(c, 'Envoyer au journal', () => { api.signaler([...choisis].join(', '), mot.value, avant && avant.img, (avant && avant.quand) || {}); f.textContent = ''; el('h2', '', f, 'C’est noté, merci.'); setTimeout(fermer, 900); });
        bouton(c, 'Annuler', fermer);
      }
      accueil();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { try { poser(); } catch (e) { erreurInterne(e); } }); else poser();
    return { placer, peindre, detruire() { mortUi = true; fermer(); if (hote) hote.remove(); } };
  }
})();
