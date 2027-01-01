/* Voyages · remarques (CONTRAT.md) : commenter en jouant, à la voix ou par écrit. Autonome, sans réseau.
   REMARQUES.installer({ version, ou(), viser(x, y), capturer(), menu, joindre(), pause(oui), anciennes: { lire(), oublier() } })
   .ouvrirMenu() ; .retour() ; .montrer(oui) ; .composer({ attendre }) ; .etat() */
(function () {
  'use strict';
  if (window.REMARQUES) return;
  const R = (window.REMARQUES = {});
  const T_BREF = 500, T_LEVE = 1000, T_VOIX = 2000, T_MAX = 20000, GLISSE = 14, LARG_MAX = 1280, A_SORTIR = 10;
  let O = {}, U = null, liste = [], base = null, enMemoire = false, pret = null, visible = true;
  const lire = (k) => { try { return localStorage.getItem('vy-rm-' + k); } catch (e) { return null; } };
  const ecrire = (k, v) => { try { localStorage.setItem('vy-rm-' + k, v); } catch (e) { /* tant pis */ } };
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  const auPlus = (p, ms) => Promise.race([p, attendre(ms).then(() => { throw Object.assign(new Error('délai'), { code: 'delai' }); })]);
  const sur = (f, d) => { try { const v = f(); return v === undefined ? d : v; } catch (e) { console.warn(e); return d; } };
  const alea = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (x) => x.toString(16).padStart(2, '0')).join('');
  const deux = (n) => String(n).padStart(2, '0');
  const heure = (iso) => { const d = new Date(iso); return deux(d.getDate()) + '/' + deux(d.getMonth() + 1) + ' à ' + deux(d.getHours()) + ' h ' + deux(d.getMinutes()); };
  const pluriel = (n) => n + (n > 1 ? ' remarques' : ' remarque');
  const ouTexte = (r) => { const o = r.ou || {}, l = [o.nom || o.lieu, o.vueNom || o.vue].filter(Boolean).join(' · ') || 'Lieu inconnu'; return r.visee && r.visee.nom ? l + ' — ' + r.visee.nom : l; };
  const el = (tag, cls, parent, texte) => { const e = document.createElement(tag); if (cls) e.className = cls; if (texte != null) e.textContent = texte; if (parent) parent.appendChild(e); return e; };
  const bouton = (cls, parent, texte, faire) => { const b = el('button', cls, parent, texte); b.type = 'button'; if (faire) b.addEventListener('click', (ev) => { ev.stopPropagation(); faire(ev); }); return b; };
  const lireURL = (blob) => new Promise((ok, non) => { const f = new FileReader(); f.onload = () => ok(String(f.result)); f.onerror = () => non(f.error); f.readAsDataURL(blob); });
  const versBlob = (url) => { const i = url.indexOf(','), t = url.slice(5, i).split(';')[0], b = atob(url.slice(i + 1)), o = new Uint8Array(b.length); for (let k = 0; k < b.length; k++) o[k] = b.charCodeAt(k); return new Blob([o], { type: t }); };

  /* ---------- le journal : IndexedDB, sinon la mémoire ---------- */
  function ouvrirBase() {
    return auPlus(new Promise((ok, non) => { const q = indexedDB.open('vy-remarques', 1); q.onupgradeneeded = () => q.result.createObjectStore('r', { keyPath: 'id' }); q.onsuccess = () => ok(q.result); q.onerror = () => non(q.error); q.onblocked = () => non(new Error('bloquée')); }), 4000);
  }
  const tx = (mode, f) => new Promise((ok, non) => { const t = base.transaction('r', mode), q = f(t.objectStore('r')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => non(t.error); });
  async function charger() {
    try { base = await ouvrirBase(); const L = (await tx('readonly', (s) => s.getAll())) || []; for (const r of L) if (!liste.some((x) => x.id === r.id)) liste.push(r); }
    catch (e) { base = null; enMemoire = true; }
    liste.sort((a, b) => a.n - b.n);
  }
  async function garder(r) {
    if (!liste.includes(r)) { liste.push(r); liste.sort((a, b) => a.n - b.n); }
    maj();
    if (!base) { enMemoire = true; return false; }
    try { await tx('readwrite', (s) => s.put(r)); return true; } catch (e) { console.warn(e); enMemoire = true; dire('Impossible d’écrire sur l’appareil. Enregistre le fichier avant de fermer la page.'); return false; }
  }
  async function oter(r) { liste = liste.filter((x) => x !== r); maj(); if (base) try { await tx('readwrite', (s) => s.delete(r.id)); } catch (e) { console.warn(e); } }
  function numero() { const n = Math.max(+lire('n') || 0, ...liste.map((r) => r.n), 0) + 1; ecrire('n', n); return n; }

  function fiche(o) {
    return Object.assign({ id: alea(), n: numero(), t: new Date().toISOString(), ou: sur(() => (O.ou ? O.ou() : {}), {}), version: O.version || '',
      ecran: { l: innerWidth, h: innerHeight, dpr: window.devicePixelRatio || 1 }, genre: 'ecrit', texte: '', audio: null, duree: 0, image: null, detail: null, visee: null, sortie: false, envoyee: false }, o);
  }

  /* ---------- l'image : ce qu'on voit, recomposé (canevas, images, fonds, textes), sans les habillages de la brique ---------- */
  let enAttente = false; const calques = new Map();
  /* un canevas WebGL relu plus tard est noir : pendant qu'on attend une image, on le recopie juste après son dessin */
  function envelopper() {
    for (const P of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
      if (!P) continue;
      for (const nom of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'clear']) {
        const f = P.prototype[nom]; if (typeof f !== 'function') continue;
        P.prototype[nom] = function () {
          const v = f.apply(this, arguments), c = this.canvas;
          if (enAttente && c && c.isConnected && !calques.has(c)) {
            calques.set(c, null);
            queueMicrotask(() => { try { const k = document.createElement('canvas'); k.width = c.width; k.height = c.height; k.getContext('2d').drawImage(c, 0, 0); calques.set(c, k); } catch (e) { calques.delete(c); } });
          }
          return v;
        };
      }
    }
  }
  function degrade(g, css, r) {
    const a = /(-?[\d.]+)deg/.exec(css), ang = (a ? +a[1] : 180) * Math.PI / 180, s = [...css.matchAll(/(rgba?\([^)]*\))\s*([\d.]+%)?/g)];
    if (s.length < 2) return null;
    const dx = Math.sin(ang), dy = -Math.cos(ang), L = Math.abs(r.width * dx) + Math.abs(r.height * dy), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const d = g.createLinearGradient(cx - dx * L / 2, cy - dy * L / 2, cx + dx * L / 2, cy + dy * L / 2);
    s.forEach((m, i) => d.addColorStop(Math.min(1, m[2] ? parseFloat(m[2]) / 100 : i / (s.length - 1)), m[1]));
    return d;
  }
  const rond = (g, r, rayon) => { g.beginPath(); if (g.roundRect) g.roundRect(r.left, r.top, r.width, r.height, Math.min(rayon, r.width / 2, r.height / 2)); else g.rect(r.left, r.top, r.width, r.height); };
  function svgImage(svg, r) {
    const c = svg.cloneNode(true), a = [svg, ...svg.querySelectorAll('*')], b = [c, ...c.querySelectorAll('*')];
    a.forEach((e, i) => { const s = getComputedStyle(e); b[i].setAttribute('style', ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'opacity', 'font-family', 'font-size', 'font-weight', 'text-anchor', 'dominant-baseline', 'paint-order', 'vector-effect', 'display', 'visibility'].map((p) => p + ':' + s.getPropertyValue(p)).join(';')); });
    c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); c.setAttribute('width', r.width); c.setAttribute('height', r.height);
    const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(c));
    return auPlus(im.decode(), 1500).then(() => im, () => null);
  }
  async function composer(o = {}) {
    if (o.attendre) { calques.clear(); enAttente = true; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); await attendre(0); enAttente = false; }
    const W = innerWidth, H = innerHeight, k = Math.min(LARG_MAX, W * Math.min(2, window.devicePixelRatio || 1)) / W;
    const sortie = document.createElement('canvas'); sortie.width = Math.round(W * k); sortie.height = Math.round(H * k);
    const vus = new Map(), L = [];
    const racine = getComputedStyle(document.body).backgroundColor;
    for (const e of [document.body, ...document.body.querySelectorAll('*')]) {
      const p = vus.get(e.parentElement) || { op: 1, z: 0, coupe: null, hors: false };
      if (p.hors || e.hasAttribute('data-rm') || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(e.tagName) || (e.ownerSVGElement)) { vus.set(e, { hors: true }); continue; }
      const s = getComputedStyle(e);
      if (s.display === 'none') { vus.set(e, { hors: true }); continue; }
      const r = e.getBoundingClientRect(), z = s.zIndex !== 'auto' && s.position !== 'static' ? +s.zIndex : p.z, op = p.op * +s.opacity;
      let coupe = p.coupe;
      if (s.overflow !== 'visible' && e !== document.body) coupe = coupe ? [Math.max(coupe[0], r.left), Math.max(coupe[1], r.top), Math.min(coupe[2], r.right), Math.min(coupe[3], r.bottom)] : [r.left, r.top, r.right, r.bottom];
      vus.set(e, { op, z, coupe, hors: false });
      if (op < .05) continue;
      const item = { z, op, coupe: p.coupe, r, peindre: [] };
      const dedans = s.visibility !== 'hidden' && r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < W && r.top < H;
      if (dedans) {
        const fond = s.backgroundColor, grad = s.backgroundImage.startsWith('linear-gradient') ? s.backgroundImage : null, bord = parseFloat(s.borderTopWidth) || 0, rayon = s.borderTopLeftRadius.endsWith('%') ? r.width * parseFloat(s.borderTopLeftRadius) / 100 : parseFloat(s.borderTopLeftRadius) || 0;
        const plein = fond !== 'rgba(0, 0, 0, 0)' && fond !== 'transparent';
        if (plein || grad || (bord && s.borderTopStyle !== 'none')) item.peindre.push((g) => {
          rond(g, r, rayon);
          if (plein) { g.fillStyle = fond; g.fill(); }
          if (grad) { const d = degrade(g, grad, r); if (d) { g.fillStyle = d; g.fill(); } }
          if (bord && s.borderTopStyle !== 'none') { g.strokeStyle = s.borderTopColor; g.lineWidth = bord; g.stroke(); }
        });
        if (e.tagName === 'CANVAS') {   // lu maintenant, dans la même tâche que le dessin qui vient d'être fait
          let src = calques.get(e);
          if (!src && e.width && e.height) { src = document.createElement('canvas'); src.width = e.width; src.height = e.height; try { src.getContext('2d').drawImage(e, 0, 0); } catch (x) { src = null; } }
          if (src) item.peindre.push((g) => g.drawImage(src, r.left, r.top, r.width, r.height));
        } else if ((e.tagName === 'IMG' && e.complete && e.naturalWidth) || (e.tagName === 'VIDEO' && e.readyState > 1)) item.peindre.push((g) => g.drawImage(e, r.left, r.top, r.width, r.height));
        else if (e.tagName.toLowerCase() === 'svg') item.svg = e;
        else if (/^(INPUT|TEXTAREA)$/.test(e.tagName) && e.value) item.peindre.push((g) => { g.fillStyle = s.color; g.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; g.textBaseline = 'middle'; g.fillText(e.value.slice(0, 120), r.left + 8, r.top + Math.min(r.height / 2, 20), r.width - 16); });
      }
      if (s.visibility !== 'hidden' && e.tagName !== 'TEXTAREA') for (const n of e.childNodes) {
        if (n.nodeType !== 3 || !n.nodeValue.trim()) continue;
        const rg = document.createRange(), police = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`, c = s.color;
        for (const m of n.nodeValue.matchAll(/\S+/g)) {
          rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length); const q = rg.getBoundingClientRect();
          if (!q.width || q.right < 0 || q.bottom < 0 || q.left > W || q.top > H) continue;
          item.peindre.push((g) => { g.font = police; g.fillStyle = c; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(m[0], q.left, q.top + q.height / 2, q.width + 2); });
        }
      }
      if (item.peindre.length || item.svg) L.push(item);
    }
    calques.clear();
    for (const it of L) if (it.svg) { const im = await svgImage(it.svg, it.r); if (im) it.peindre.push((g) => g.drawImage(im, it.r.left, it.r.top, it.r.width, it.r.height)); }
    const g = sortie.getContext('2d');
    g.fillStyle = racine && racine !== 'rgba(0, 0, 0, 0)' ? racine : '#ffffff'; g.fillRect(0, 0, sortie.width, sortie.height);
    g.scale(k, k);
    L.sort((a, b) => a.z - b.z);
    for (const it of L) {
      g.save(); g.globalAlpha = Math.min(1, it.op);
      if (it.coupe) { g.beginPath(); g.rect(it.coupe[0], it.coupe[1], Math.max(0, it.coupe[2] - it.coupe[0]), Math.max(0, it.coupe[3] - it.coupe[1])); g.clip(); }
      for (const f of it.peindre) try { f(g); } catch (e) { /* un élément illisible ne gâche pas l'image */ }
      g.restore();
    }
    return sortie;
  }
  R.composer = composer;
  const jpeg = (c) => { try { const w = c.toDataURL('image/webp', .8); if (w.startsWith('data:image/webp')) return w; return c.toDataURL('image/jpeg', .8); } catch (e) { console.warn(e); return null; } };
  /* rend une promesse de canevas (ou null) ; la lecture du canevas WebGL se fait tout de suite, avant le premier « await » de composer */
  function prendre() {
    let p; try { p = Promise.resolve(O.capturer ? O.capturer() : composer({ attendre: true })); } catch (e) { p = Promise.reject(e); }
    return auPlus(p, 5000).catch((e) => { console.warn('image', e); return null; });
  }
  function reduire(c) {
    if (!c) return null;
    if (c.width <= LARG_MAX) return c;
    const p = document.createElement('canvas'); p.width = LARG_MAX; p.height = Math.round(c.height * LARG_MAX / c.width); p.getContext('2d').drawImage(c, 0, 0, p.width, p.height); return p;
  }
  function recadrer(c, x, y) {   // x, y : de 0 à 1
    if (!c) return null;
    const l = Math.min(480, c.width), h = Math.min(480, c.height), px = x * c.width, py = y * c.height, x0 = Math.max(0, Math.min(c.width - l, px - l / 2)), y0 = Math.max(0, Math.min(c.height - h, py - h / 2));
    const d = document.createElement('canvas'); d.width = l; d.height = h; const g = d.getContext('2d'); g.drawImage(c, x0, y0, l, h, 0, 0, l, h);
    for (const [e, t] of [[9, '#1c120a'], [5, '#ff7a1a']]) { g.strokeStyle = t; g.lineWidth = e; g.beginPath(); g.arc(px - x0, py - y0, 30, 0, 7); g.stroke(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.beginPath(); g.moveTo(px - x0 + a * 30, py - y0 + b * 30); g.lineTo(px - x0 + a * 46, py - y0 + b * 46); g.stroke(); } }
    return d;
  }
  async function imagesDe(capture, visee) {
    const c = reduire(await capture);
    if (!c) return {};
    return { image: jpeg(c), detail: visee ? jpeg(recadrer(c, visee.x, visee.y)) : null };
  }

  /* ---------- le micro ---------- */
  let micro = null, microPret = false, refuse = false;   // 'granted' | 'denied' | 'prompt' | 'absent' | null (inconnu)
  async function regarderMicro() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) return (micro = 'absent');
    if (micro === 'absent') return micro;
    try { const p = await navigator.permissions.query({ name: 'microphone' }), lu = () => { if (p.state === 'granted') refuse = false; micro = refuse ? 'denied' : p.state; }; lu(); p.onchange = lu; } catch (e) { /* appareil qui ne sait pas répondre */ }
    return micro;
  }
  /* peut-on enregistrer sans qu'une demande d'autorisation vienne couper le geste ? */
  const direct = () => micro !== 'denied' && micro !== 'absent' && (microPret || micro === 'granted' || (lire('micro') === 'ok' && (micro === null || !!window.VoyagesAndroid)));
  function ouvrirMicro() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject(Object.assign(new Error('absent'), { name: 'NotFoundError' }));
    return navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(
      (f) => { microPret = true; refuse = false; if (micro === 'denied') micro = null; ecrire('micro', 'ok'); return f; },
      (e) => { if (e.name === 'NotFoundError') micro = 'absent'; else if (e.name !== 'NotReadableError') { micro = 'denied'; refuse = true; ecrire('micro', ''); } microPret = false; throw e; });   // (NotReadable : micro pris ailleurs, on pourra réessayer)
  }
  const couper = (flux) => { if (flux) for (const t of flux.getTracks()) t.stop(); };
  /* enregistre un flux ; niveau(0 à 1, secondes) à chaque image ; fini() rend { audio, duree, muet } et ferme le micro */
  function enregistreur(flux, niveau, plein) {
    const type = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'].find((t) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t));
    let rec; try { rec = new MediaRecorder(flux, Object.assign({ audioBitsPerSecond: 28000 }, type ? { mimeType: type } : {})); } catch (e) { rec = new MediaRecorder(flux); }
    const morceaux = []; rec.ondataavailable = (e) => { if (e.data && e.data.size) morceaux.push(e.data); };
    let ctx = null, ana = null, max = 0, raf = 0, fin = null;
    try { const C = window.AudioContext || window.webkitAudioContext; ctx = new C(); ana = ctx.createAnalyser(); ana.fftSize = 1024; ctx.createMediaStreamSource(flux).connect(ana); if (ctx.resume) ctx.resume().catch(() => {}); } catch (e) { ana = null; }
    const tampon = ana ? new Float32Array(ana.fftSize) : null;
    rec.start(1000);
    const t0 = performance.now();
    let limite = setTimeout(() => plein && plein(), T_MAX);
    const suivre = () => {
      let n = 0; if (ana) { ana.getFloatTimeDomainData(tampon); let s = 0; for (const v of tampon) s += v * v; n = Math.sqrt(s / tampon.length); max = Math.max(max, n); }
      niveau(Math.min(1, n * 5), (performance.now() - t0) / 1000); raf = requestAnimationFrame(suivre);
    };
    suivre();
    return {
      fini() {
        if (fin) return fin;
        const duree = Math.min(T_MAX, performance.now() - t0) / 1000, entendu = ctx && ctx.state === 'running';
        clearTimeout(limite); cancelAnimationFrame(raf);
        return (fin = new Promise((ok) => {
          const rendre = async () => {
            couper(flux); if (ctx) ctx.close().catch(() => {});
            const b = new Blob(morceaux, { type: rec.mimeType || type || 'audio/webm' });
            ok({ audio: b.size ? await lireURL(b) : null, duree: Math.round(duree * 10) / 10, muet: !b.size || (!!entendu && max < .006) });
          };
          rec.onstop = rendre;
          try { rec.stop(); } catch (e) { rendre(); }
        }));
      },
    };
  }

  /* ---------- l'interface ---------- */
  const MICRO = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="11.5" y="4" width="9" height="15" rx="4.5" fill="currentColor"/><path d="M7.5 15a8.5 8.5 0 0 0 17 0M16 23.5V28M11 28h10" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';
  const TOUR = 2 * Math.PI * 43;
  function monter() {
    const racine = el('div', 'rm-racine', document.body); racine.setAttribute('data-rm', '');
    const bouclier = el('div', 'rm-bouclier', racine); bouclier.hidden = true;
    const marque = el('div', 'rm-marque', racine); marque.hidden = true;
    const b = bouton('rm-bouton', racine); b.setAttribute('aria-label', 'Remarques : touche pour le menu, garde appuyé pour parler, glisse pour viser');
    const voix = el('span', 'rm-voix', b);
    const anneau = el('span', 'rm-anneau', b);
    anneau.innerHTML = '<svg viewBox="0 0 96 96"><circle class="rm-a-fond" cx="48" cy="48" r="43"/><circle class="rm-a-piste" cx="48" cy="48" r="43"/><circle class="rm-a-trait" cx="48" cy="48" r="43"/></svg>';
    el('span', 'rm-disque', b).innerHTML = MICRO;
    el('span', 'rm-mire', b).innerHTML = '<svg viewBox="0 0 96 96"><g class="rm-m-fond"><circle cx="48" cy="48" r="40"/><path d="M48 0V22M48 74V96M0 48H22M74 48H96"/></g><g class="rm-m-trait"><circle cx="48" cy="48" r="40"/><path d="M48 0V22M48 74V96M0 48H22M74 48H96"/></g><circle class="rm-m-point" cx="48" cy="48" r="4"/></svg>';
    const pastille = el('span', 'rm-pastille', b); pastille.hidden = true;
    const direct_ = el('div', 'rm-direct', racine); direct_.hidden = true; direct_.setAttribute('role', 'status');
    const viseNom = el('div', 'rm-vise', racine); viseNom.hidden = true;
    const toast = el('div', 'rm-toast', racine); toast.hidden = true; toast.setAttribute('role', 'status');
    const bandeau = el('div', 'rm-bandeau', racine); bandeau.hidden = true;
    const menu = el('div', 'rm-menu', racine); menu.hidden = true; menu.setAttribute('role', 'dialog'); menu.setAttribute('aria-label', 'Tes remarques');
    const carte = el('div', 'rm-carte', racine); carte.hidden = true; carte.setAttribute('role', 'dialog');
    for (const z of [menu, carte, toast, bandeau]) for (const n of ['pointerdown', 'pointerup', 'click', 'keydown', 'wheel', 'touchstart']) z.addEventListener(n, (e) => e.stopPropagation(), { passive: true });
    U = { racine, bouclier, marque, b, voix, anneau, trait: anneau.querySelector('.rm-a-trait'), pastille, direct: direct_, viseNom, toast, bandeau, menu, carte };
    gestes();
  }

  function maj() {
    if (!U) return;
    const n = liste.filter((r) => !r.sortie).length;
    U.pastille.hidden = !n; U.pastille.textContent = n > 99 ? '99+' : n;
    if (!n) U.bandeau.hidden = true;
    if (!U.menu.hidden) remplirMenu();
  }

  let tToast = 0;
  function dire(texte, o = {}) {
    if (!U) return;
    const t = U.toast; t.textContent = ''; t.hidden = false; clearTimeout(tToast);
    if (o.image) { const i = el('img', '', t); i.src = o.image; i.alt = ''; }
    el('span', '', t, texte);
    if (o.annuler) bouton('rm-b', t, 'Annuler', () => { t.hidden = true; o.annuler(); });
    tToast = setTimeout(() => { t.hidden = true; }, o.ms || (o.annuler ? 4000 : Math.max(3200, texte.length * 60)));
  }

  /* ---------- le bouton : trois gestes, un seul doigt ---------- */
  let G = null;   // le geste en cours
  function anneau(p) { U.trait.style.strokeDasharray = TOUR; U.trait.style.strokeDashoffset = TOUR * (1 - Math.max(0, Math.min(1, p))); }
  function barres(z, n) { let c = z.querySelector('.rm-barres'); if (!c) { c = el('span', 'rm-barres', z); for (let i = 0; i < 9; i++) el('i', '', c); } const forme = [.45, .65, .8, .95, 1, .95, .8, .65, .45]; [...c.children].forEach((i, k) => { i.style.height = 4 + Math.round(n * forme[k] * (.7 + .3 * Math.random()) * 20) + 'px'; }); }
  function gestes() {
    const b = U.b;
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    for (const n of ['touchstart', 'touchend']) b.addEventListener(n, (e) => { if (e.cancelable) e.preventDefault(); e.stopPropagation(); }, { passive: false });   // ni clic fantôme, ni loupe, ni menu d'Android
    b.addEventListener('click', (e) => { e.stopPropagation(); if (!e.detail) ouvrirMenu(); });   // clavier
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation(); e.preventDefault();
      if (G || (e.pointerType === 'mouse' && e.button !== 0)) return;
      if (!U.carte.hidden) { fermerCarte(); return; }
      try { b.setPointerCapture(e.pointerId); } catch (x) { /* */ }
      const r = b.getBoundingClientRect();
      G = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, cx: r.left + r.width / 2, cy: r.top + r.height / 2, t0: e.timeStamp, phase: 'pose' };
      U.bouclier.hidden = false; U.toast.hidden = true;
      b.classList.add('rm-pose'); anneau(0);
      G.capture = U.menu.hidden ? new Promise((ok) => setTimeout(() => ok(prendre()), 30)) : null;   // le bouton répond d'abord
      regarderMicro();
      G.t1 = setTimeout(lever, T_LEVE - (performance.now() - G.t0)); G.t2 = setTimeout(parler, T_VOIX - (performance.now() - G.t0));
      const g = G, avancer = () => { if (G !== g || (g.phase !== 'pose' && g.phase !== 'leve')) return; const t = performance.now() - g.t0; if (t > 180) anneau(t / T_VOIX); requestAnimationFrame(avancer); };
      requestAnimationFrame(avancer);
    });
    b.addEventListener('pointermove', (e) => {
      if (!G || e.pointerId !== G.id) return;
      e.stopPropagation(); G.x = e.clientX; G.y = e.clientY;
      const d = Math.hypot(G.x - G.x0, G.y - G.y0);
      if (G.phase === 'pose' && d > GLISSE) { G.phase = 'rate'; arreterMinuteries(); b.classList.remove('rm-pose'); }
      else if (G.phase === 'leve' && d > GLISSE) viser();
      else if (G.phase === 'viseur') suivre();
    });
    b.addEventListener('pointerup', (e) => { if (!G || e.pointerId !== G.id) return; e.stopPropagation(); G.x = e.clientX; G.y = e.clientY; lacher(false, e.timeStamp); });
    b.addEventListener('pointercancel', (e) => { if (!G || e.pointerId !== G.id) return; lacher(true); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && G) lacher(true); });
    addEventListener('blur', () => { if (G) lacher(true); });
  }
  const arreterMinuteries = () => { clearTimeout(G.t1); clearTimeout(G.t2); };
  const vibrer = (ms) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* */ } };
  function lever() {
    if (!G || G.phase !== 'pose') return;
    G.phase = 'leve'; if (!G.capture) { U.menu.hidden = true; G.capture = prendre(); } U.b.classList.add('rm-leve'); vibrer(18);
    if (direct()) { const g = G; g.flux = ouvrirMicro(); g.flux.catch(() => {}); }   // prêt à 2 s ; jamais de demande d'autorisation au milieu du geste
  }
  function lacherFlux(g) { if (g.flux && !g.rec) g.flux.then(couper, () => {}); }
  function parler() {
    if (!G || G.phase !== 'leve') return;
    const g = G;
    if (!g.flux) { g.phase = 'fini'; anneau(0); U.b.classList.remove('rm-leve', 'rm-pose'); sansMicro(g.capture, null); return; }
    g.phase = 'voix'; U.b.classList.add('rm-enreg'); anneau(0); vibrer(30);
    const d = U.direct; d.hidden = false; d.textContent = ''; d.classList.remove('rm-fin');
    const titre = el('b', '', d, 'Un instant…'); barres(d, 0); const aide = el('small', '', d, 'Relâche pour garder');
    g.flux.then((flux) => {
      if (g.phase !== 'voix' || G !== g) { couper(flux); return; }
      g.rec = enregistreur(flux, (n, s) => {
        anneau(s * 1000 / T_MAX); U.voix.style.transform = `scale(${1 + n * .75})`; barres(d, n);
        const reste = Math.ceil(T_MAX / 1000 - s), fin = s * 1000 > T_MAX - 5000;
        titre.textContent = fin ? 'Encore ' + Math.max(0, reste) + ' s' : 'Parle · ' + Math.floor(s) + ' s';
        d.classList.toggle('rm-fin', fin); U.b.classList.toggle('rm-bientot', fin);
      }, () => { if (g.phase !== 'voix') return; g.phase = 'fini'; vibrer(60); aide.textContent = '20 secondes : c’est gardé'; finirVoix(g); });
    }, (e) => { if (G === g) { g.phase = 'fini'; reposer(); } sansMicro(g.capture, null, e); });
  }
  async function finirVoix(g) {
    const rec = g.rec; g.rec = null;
    reposer(); if (G === g) U.bouclier.hidden = false;
    const v = await rec.fini();
    await garderVoix(v, g.capture, null);
  }
  function reposer() {
    const b = U.b; b.classList.remove('rm-pose', 'rm-leve', 'rm-enreg', 'rm-bientot', 'rm-viseur'); b.style.transform = ''; U.voix.style.transform = ''; anneau(0);
    U.direct.hidden = true; U.viseNom.hidden = true;
  }
  function lacher(coupe, quand) {
    const g = G; if (!g) return;
    G = null; clearTimeout(g.t1); clearTimeout(g.t2); U.bouclier.hidden = true;
    try { U.b.releasePointerCapture(g.id); } catch (e) { /* */ }
    const duree = (quand || performance.now()) - g.t0, phase = g.phase;   // l'heure du lever, même si l'appareil était occupé
    if (phase === 'voix') {
      if (g.rec) { const rec = g.rec; g.rec = null; reposer(); vibrer(15); rec.fini().then((v) => garderVoix(v, g.capture, null)); }
      else { g.phase = 'annule'; lacherFlux(g); reposer(); dire('Le micro n’était pas encore prêt. Recommence.'); }
      return;
    }
    const surLeCoin = Math.hypot(g.x - g.cx, g.y - g.cy) < 48;
    g.phase = 'fini'; lacherFlux(g); reposer();
    if (coupe) return;
    if ((phase === 'pose' || phase === 'leve') && duree < T_BREF) { if (!fermerMenu()) ouvrirMenu(g.capture); return; }
    if (phase === 'viseur') { if (surLeCoin) dire('Visée annulée.'); else poser(g.x, g.y); return; }
    if ((phase === 'pose' || phase === 'leve') && !lire('aide')) { ecrire('aide', '1'); dire('Touche : le menu. Garde 2 s : parler. Garde 1 s puis glisse : viser.', { ms: 6000 }); }
  }

  /* ---------- viser ---------- */
  function nommer(x, y) {
    const v = O.viser ? sur(() => O.viser(x, y), null) : null;
    if (v && v.nom) return v;
    const e = document.elementsFromPoint(x, y).find((q) => !q.closest('[data-rm]'));
    const t = e && (e.getAttribute('aria-label') || (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60));
    return Object.assign({ nom: t ? '« ' + t + ' »' : 'cet endroit' }, v);
  }
  function viser() {
    const g = G; clearTimeout(g.t2); lacherFlux(g); g.flux = null; g.phase = 'viseur';
    closeAll(); anneau(0); vibrer(12);
    U.b.classList.remove('rm-leve', 'rm-pose'); U.b.classList.add('rm-viseur'); U.viseNom.hidden = false;
    suivre();
  }
  function suivre() {
    const g = G;
    U.b.style.transform = `translate(${g.x - g.cx}px,${g.y - g.cy}px)`;
    if (g.raf) return;
    g.raf = requestAnimationFrame(() => {
      g.raf = 0; if (G !== g || g.phase !== 'viseur') return;
      const retour = Math.hypot(g.x - g.cx, g.y - g.cy) < 48, n = U.viseNom;
      n.textContent = retour ? 'Relâche ici pour annuler' : nommer(g.x, g.y).nom;
      const l = n.offsetWidth, h = n.offsetHeight, dessus = g.y - 66 - h;
      n.style.left = Math.max(6, Math.min(innerWidth - l - 6, g.x - l / 2)) + 'px';
      n.style.top = (dessus > 6 ? dessus : g.y + 66) + 'px';
    });
  }
  function closeAll() { U.menu.hidden = true; U.toast.hidden = true; }
  function poser(x, y) {
    const visee = Object.assign({ x: Math.round(x / innerWidth * 1e4) / 1e4, y: Math.round(y / innerHeight * 1e4) / 1e4 }, nommer(x, y));
    const capture = prendre(), ou = sur(() => (O.ou ? O.ou() : {}), {});
    U.marque.hidden = false; U.marque.style.left = x + 'px'; U.marque.style.top = y + 'px';
    const c = ouvrirCarte('Sur : ' + visee.nom, y > innerHeight / 2 ? 'rm-haut' : 'rm-bas');
    const rang = el('div', 'rm-rang', c);
    bouton('rm-b rm-principal', rang, 'Parler', () => parlerCarte(capture, visee, ou)).dataset.rm = 'parler';
    bouton('rm-b', rang, 'Écrire', () => { const m = [U.marque.style.left, U.marque.style.top]; ecrireNote({ capture, visee, ou }); U.marque.hidden = false; U.marque.style.left = m[0]; U.marque.style.top = m[1]; }).dataset.rm = 'ecrire';
    bouton('rm-b', rang, 'Annuler', fermerCarte).dataset.rm = 'annuler';
  }

  /* ---------- les petites cartes ---------- */
  let finCarte = null;
  function ouvrirCarte(titre, place) {
    const garde = U.marque.hidden ? null : [U.marque.style.left, U.marque.style.top];
    fermerCarte(); closeAll();
    const c = U.carte; c.textContent = ''; c.className = 'rm-carte ' + (place || 'rm-haut'); c.hidden = false; c.setAttribute('aria-label', titre);
    if (garde) U.marque.hidden = false;
    el('h2', '', c, titre);
    return c;
  }
  function fermerCarte() {
    if (!U) return false;
    const f = finCarte; finCarte = null; if (f) f();
    U.marque.hidden = true;
    if (U.carte.hidden) return false;
    U.carte.hidden = true; U.carte.textContent = ''; return true;
  }
  function parlerCarte(capture, visee, ou) {
    if (micro === 'denied' || micro === 'absent') return sansMicro(capture, visee, null, ou);
    if (!direct()) return autoriser(() => { poserCarteParole(capture, visee, ou); });
    const c = U.carte, rang = c.querySelector('.rm-rang');
    rang.textContent = ''; const z = el('div', 'rm-niveau', c), t = el('b', '', z, 'Un instant…'); barres(z, 0); c.insertBefore(z, rang);
    let rec = null, abandon = false;
    const finir = async () => { if (!rec) return; const r = rec; rec = null; finCarte = null; fermerCarte(); await garderVoix(await r.fini(), capture, visee, ou); };
    const ok = bouton('rm-b rm-principal rm-rouge', rang, 'Terminer', finir); ok.dataset.rm = 'terminer'; ok.disabled = true;
    bouton('rm-b', rang, 'Annuler', fermerCarte).dataset.rm = 'annuler';
    finCarte = () => { abandon = true; if (rec) { rec.fini(); rec = null; } };
    ouvrirMicro().then((flux) => {
      if (abandon) return couper(flux);
      ok.disabled = false;
      rec = enregistreur(flux, (n, s) => { barres(z, n); t.textContent = s > T_MAX / 1000 - 5 ? 'Encore ' + Math.max(0, Math.ceil(T_MAX / 1000 - s)) + ' s' : 'Parle · ' + Math.floor(s) + ' s'; }, finir);
    }, (e) => { if (!abandon) sansMicro(capture, visee, e, ou); });
  }
  function poserCarteParole(capture, visee, ou) {
    if (!visee) return;
    U.marque.hidden = false; U.marque.style.left = visee.x * innerWidth + 'px'; U.marque.style.top = visee.y * innerHeight + 'px';
    const c = ouvrirCarte('Sur : ' + visee.nom, visee.y > .5 ? 'rm-haut' : 'rm-bas'), rang = el('div', 'rm-rang', c);
    bouton('rm-b rm-principal', rang, 'Parler', () => parlerCarte(capture, visee, ou)).dataset.rm = 'parler';
    bouton('rm-b', rang, 'Annuler', fermerCarte).dataset.rm = 'annuler';
  }
  /* avant la demande de l'appareil, on explique */
  function autoriser(ensuite) {
    const c = ouvrirCarte('Autoriser le micro');
    el('p', '', c, 'Pour tes notes vocales, l’appareil va te demander le micro. La page peut se recharger : tes remarques sont gardées. Le micro ne sert que pendant une note.');
    const rang = el('div', 'rm-rang', c);
    bouton('rm-b rm-principal', rang, 'Autoriser le micro', () => {
      ecrire('demande', '1');
      ouvrirMicro().then((f) => { couper(f); fermerCarte(); dire('Micro prêt. Garde le doigt 2 s sur le bouton pour parler.'); if (ensuite) ensuite(); maj(); }, (e) => sansMicro(null, null, e));
    }).dataset.rm = 'autoriser';
    bouton('rm-b', rang, 'Plus tard', fermerCarte).dataset.rm = 'annuler';
  }
  /* pas de micro : on le dit, et on propose l'enregistreur du téléphone ou l'écrit. capture : l'image prise au moment du geste */
  function sansMicro(capture, visee, erreur, ou) {
    if (micro !== 'denied' && micro !== 'absent' && !erreur && !direct()) return autoriser(null);
    capture = capture || prendre(); ou = ou || sur(() => (O.ou ? O.ou() : {}), {});
    const c = ouvrirCarte('Pas de micro ici');
    el('p', '', c, micro === 'denied' ? 'Le micro est refusé à cette page. Tu peux passer par l’enregistreur du téléphone, ou écrire.' : 'Cette page ne peut pas écouter le micro. Tu peux passer par l’enregistreur du téléphone, ou écrire.');
    const fichier = el('input', 'rm-fichier', c); fichier.type = 'file'; fichier.accept = 'audio/*'; fichier.setAttribute('capture', '');
    fichier.addEventListener('change', async () => {
      const f = fichier.files && fichier.files[0]; if (!f) return;
      if (f.size > 3e6) { dire('Ce son est trop lourd (plus de 3 Mo). Fais-le plus court.'); fichier.value = ''; return; }
      const audio = await lireURL(f); fermerCarte();
      await garderVoix({ audio, duree: 0, muet: false, externe: true }, capture, visee, ou);
    });
    const rang = el('div', 'rm-rang', c);
    bouton('rm-b rm-principal', rang, 'Enregistreur du téléphone', () => fichier.click()).dataset.rm = 'telephone';
    bouton('rm-b', rang, 'Écrire', () => ecrireNote({ capture, visee, ou })).dataset.rm = 'ecrire';
    if (micro === 'denied') bouton('rm-b', rang, 'Réessayer le micro', () => ouvrirMicro().then((f) => { couper(f); fermerCarte(); dire('Micro prêt.'); }, () => dire('Toujours refusé. Regarde les réglages du navigateur.'))).dataset.rm = 'reessayer';
    bouton('rm-b', rang, 'Annuler', fermerCarte).dataset.rm = 'annuler';
  }
  function ecrireNote({ capture, visee, ou, fiche: r }) {
    capture = r ? null : capture || prendre(); ou = ou || sur(() => (O.ou ? O.ou() : {}), {});
    const c = ouvrirCarte(r ? 'Corriger le texte' : visee ? 'Sur : ' + visee.nom : 'Écrire une note');
    const z = el('textarea', '', c); z.maxLength = 2000; z.rows = 3; z.value = r ? r.texte : ''; z.setAttribute('aria-label', 'Ta note');
    const rang = el('div', 'rm-rang', c);
    const ok = bouton('rm-b rm-principal', rang, 'Garder', async () => {
      const t = z.value.trim(); if (!t && !(r && r.audio)) return;
      fermerCarte();
      if (r) { r.texte = t; r.sortie = false; r.envoyee = false; await garder(r); ouvrirMenu(); return; }
      const f = fiche({ genre: 'ecrit', texte: t, ou, visee: visee || null });
      await garder(f); Object.assign(f, await imagesDe(capture, visee)); await garder(f); bilan(f);
    }); ok.dataset.rm = 'garder';
    bouton('rm-b', rang, 'Annuler', fermerCarte).dataset.rm = 'annuler';
    if (O.pause) sur(() => O.pause(true));
    finCarte = () => { if (O.pause) sur(() => O.pause(false)); };
    z.focus({ preventScroll: true });
  }

  /* ---------- après une note ---------- */
  async function garderVoix(v, capture, visee, ou) {
    if (!v.audio) { dire('Rien n’a été enregistré. Recommence.'); return; }
    const f = fiche({ genre: 'voix', audio: v.audio, duree: v.duree, muet: !!v.muet, visee: visee || null });
    if (ou) f.ou = ou;
    await garder(f);   // la voix d'abord, écrite aussitôt ; l'image suit
    Object.assign(f, await imagesDe(capture, visee)); await garder(f);
    bilan(f, v.externe);
  }
  let tAuto = 0;
  function bilan(f, externe) {
    const court = f.genre === 'voix' && !externe && f.duree < .6;
    const texte = court ? 'Très court (' + String(f.duree).replace('.', ',') + ' s). Gardé quand même.' : f.muet ? 'On n’entend rien. Gardé quand même.'
      : f.genre === 'voix' ? (externe ? 'Son gardé' : 'Gardé · ' + Math.max(1, Math.round(f.duree)) + ' s') : 'Note gardée';
    dire(texte + (enMemoire ? ' (en mémoire seulement : enregistre le fichier)' : ''), { image: f.image, annuler: () => { oter(f); dire('Annulé.'); } });
    clearTimeout(tAuto);
    if (liste.filter((r) => !r.sortie).length >= A_SORTIR) tAuto = setTimeout(auDixieme, 4300);
  }
  const pageClaude = () => !!(window.claude && typeof window.claude.use === 'function');
  async function auDixieme() {
    const n = liste.filter((r) => !r.sortie).length; if (n < A_SORTIR) return;
    if (!pageClaude()) { const r = await enregistrerFichier(false); if (r) { dire(pluriel(n) + ' : le fichier est enregistré.'); return; } }
    bandeau(n);
  }
  function bandeau(n) {
    const z = U.bandeau; z.textContent = ''; z.hidden = false;
    bouton('rm-b rm-principal', z, pluriel(n) + ' : enregistrer le fichier', () => enregistrerFichier(false)).dataset.rm = 'bandeau';
  }

  /* ---------- le fichier ---------- */
  function donnees(L) {
    const joint = O.joindre ? sur(() => O.joindre(), null) : null;
    return { quoi: 'remarques', genere: new Date().toISOString(), version: O.version || '', enMemoire, remarques: L.map(({ sortie, envoyee, ...r }) => r), joint };
  }
  function page(d) {
    const json = JSON.stringify(d).replace(/</g, '\\u003c');
    return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Remarques</title>
<style>body{margin:0;padding:16px;font:16px/1.4 system-ui,sans-serif;background:#f6efe1;color:#2f2a25}main{max-width:760px;margin:auto}article{background:#fffaf0;border:1px solid #d8c9a8;border-radius:14px;padding:12px;margin:14px 0}img{max-width:100%;border-radius:8px;display:block;margin:8px 0}audio{width:100%}h2{font-size:16px;margin:0}small{opacity:.7}pre{white-space:pre-wrap}</style></head>
<body><main><h1>Remarques</h1><noscript>Ce fichier a besoin de JavaScript pour s’afficher. Les données sont dedans.</noscript><div id="liste"></div></main>
<script type="application/json" id="donnees">${json}<\/script>
<script>(function(){var d=JSON.parse(document.getElementById('donnees').textContent),L=document.getElementById('liste');
function e(t,p,x){var n=document.createElement(t);if(x!=null)n.textContent=x;p.appendChild(n);return n}
e('p',L,d.remarques.length+' remarque(s), fichier du '+new Date(d.genere).toLocaleString('fr-FR'));
d.remarques.forEach(function(r){var a=e('article',L),o=r.ou||{};e('h2',a,r.n+'. '+[o.nom||o.lieu,o.vueNom||o.vue].filter(Boolean).join(' · '));e('small',a,new Date(r.t).toLocaleString('fr-FR')+(r.genre==='voix'?' · voix'+(r.duree?' '+r.duree+' s':''):' · écrit')+(r.muet?' · muet':''));
if(r.visee)e('p',a,'Visé : '+r.visee.nom+(r.visee.point?' ('+r.visee.point.x+' ; '+r.visee.point.y+' ; '+r.visee.point.h+' m)':''));if(r.texte)e('p',a,r.texte);
if(r.audio){var s=e('audio',a);s.controls=true;s.src=r.audio}if(r.detail){var i=e('img',a);i.src=r.detail;i.alt='détail'}if(r.image){var j=e('img',a);j.src=r.image;j.alt='écran'}});
if(d.joint){var a=e('article',L);e('h2',a,d.joint.titre||'Joint au fichier');e('pre',a,d.joint.texte||JSON.stringify(d.joint,null,1))}})();<\/script>
</body></html>`;
  }
  const nomFichier = () => { const d = new Date(); return 'remarques-' + d.getFullYear() + deux(d.getMonth() + 1) + deux(d.getDate()) + '-' + deux(d.getHours()) + deux(d.getMinutes()) + '.html'; };
  let dl, dlPris = null;
  function prendreDownloads() { if (!dlPris) dlPris = pageClaude() ? Promise.resolve(window.claude.use('downloads')).then((v) => (dl = v), () => (dl = null)) : Promise.resolve((dl = null)); return dlPris; }
  function b64(texte) { const o = new TextEncoder().encode(texte); let s = ''; for (let i = 0; i < o.length; i += 32768) s += String.fromCharCode.apply(null, o.subarray(i, i + 32768)); return btoa(s); }
  const PAS_ICI = 'Ici, la page ne peut pas enregistrer de fichier. Ouvre-la dans un navigateur, ou envoie à l’atelier si le menu le propose.';
  async function sortir(nom, html) {
    const A = window.VoyagesAndroid;
    if (A && A.enregistrer) { try { if (A.enregistrer(b64(html), nom, 'text/html') !== false) return { ok: true }; } catch (e) { console.warn(e); } }
    if (pageClaude()) {
      if (dl === undefined) await Promise.race([prendreDownloads(), attendre(4000)]);
      if (!dl) return { ok: false, message: PAS_ICI };
      try { await dl.save({ filename: nom, data: html }); return { ok: true }; }
      catch (e) { return { ok: false, message: e && e.code === 'declined' ? 'Enregistrement annulé. Tes remarques restent là.' : e && e.code === 'rate_limited' ? 'Une demande est déjà ouverte. Réessaie dans un instant.' : PAS_ICI }; }
    }
    try {
      const u = URL.createObjectURL(new Blob([html], { type: 'text/html' })), a = el('a', '', U.racine); a.href = u; a.download = nom; a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
      return { ok: true };
    } catch (e) { console.warn(e); return { ok: false, message: PAS_ICI }; }
  }
  let enCours = false;
  async function sorties(L) { for (const r of L) { r.sortie = true; if (base) try { await tx('readwrite', (s) => s.put(r)); } catch (e) { /* */ } } maj(); }
  async function enregistrerFichier(tout) {
    const L = liste.filter((r) => tout || !r.sortie);
    if (!L.length) { dire('Rien à enregistrer.'); return false; }
    if (enCours) return false; enCours = true;
    try {
      const r = await sortir(nomFichier(), page(donnees(L)));
      if (!r.ok) { dire(r.message, { ms: 7000 }); return false; }
      U.bandeau.hidden = true; await sorties(L); dire(pluriel(L.length) + ' : fichier enregistré.'); return true;
    } finally { enCours = false; }
  }
  R.enregistrer = enregistrerFichier;
  const partageable = () => { try { return !!(navigator.share && navigator.canShare && navigator.canShare({ files: [new File(['a'], 'a.html', { type: 'text/html' })] })); } catch (e) { return false; } };
  async function partager() {
    const L = liste.filter((r) => !r.sortie), C = L.length ? L : liste; if (!C.length) return dire('Rien à partager.');
    try { await navigator.share({ files: [new File([page(donnees(C))], nomFichier(), { type: 'text/html' })] }); await sorties(C); } catch (e) { if (e.name !== 'AbortError') dire('Le partage n’a pas marché. Enregistre le fichier.'); }
  }

  /* ---------- envoyer à l'atelier (page claude.ai, à la demande) ---------- */
  let db = null, assets = null;
  function prendreAtelier() {
    if (!pageClaude()) return;
    Promise.resolve(window.claude.use('assets')).then((a) => { assets = a; }, () => {});
    Promise.resolve(window.claude.use('db')).then((d) => { db = d; if (db && U && !U.menu.hidden) remplirMenu(); }, () => {});
    Promise.resolve(window.claude.use('permissions')).then((p) => p && p.state && p.state('microphone')).then((s) => { if (s === 'unavailable') micro = 'absent'; }).catch(() => {});
  }
  let envoi = false;
  async function envoyer() {
    const L = liste.filter((r) => !r.envoyee); if (!db || envoi) return;
    if (!L.length) return dire('Tout est déjà parti à l’atelier.');
    envoi = true; dire('Envoi en cours…', { ms: 60000 });
    let n = 0, sansImage = 0, tropLongs = 0;
    try {
      const col = db.collection('remarques');
      for (const r of L) {
        const { image, detail, audio, sortie, envoyee, ...d } = r;
        for (const [cle, url] of [['imageId', image], ['detailId', detail]]) {
          if (!url) continue;
          try { if (!assets) throw new Error('sans'); d[cle] = (await auPlus(assets.upload(versBlob(url)), 20000)).id; } catch (e) { sansImage++; }
        }
        if (audio) { if (audio.length < 2e5) d.audio = audio; else { d.audioAbsent = true; tropLongs++; } }
        await auPlus(col.doc(r.id).set(JSON.parse(JSON.stringify(d))), 20000);
        r.envoyee = true; n++; if (base) await tx('readwrite', (s) => s.put(r));
      }
      const joint = O.joindre ? sur(() => O.joindre(), null) : null;
      if (joint) await auPlus(col.doc(alea()).set({ genre: 'joint', t: new Date().toISOString(), joint: JSON.parse(JSON.stringify(joint)) }), 20000);
      dire(pluriel(n) + ' à l’atelier.' + (sansImage ? ' Sans les images : elles restent dans le fichier.' : '') + (tropLongs ? ' Un son trop long : garde le fichier.' : ''), { ms: 7000 });
    } catch (e) {
      dire('L’envoi a été refusé ou a échoué' + (n ? ' après ' + pluriel(n) : '') + '. Le fichier reste possible.', { ms: 7000 });
      console.warn(e);
    } finally { envoi = false; maj(); }
  }

  /* ---------- le menu ---------- */
  function dessinAide(z) {
    const doigt = (x, y) => `<circle cx="${x}" cy="${y}" r="9" fill="#2f2a25" opacity=".35"/><circle cx="${x}" cy="${y}" r="5" fill="#2f2a25" opacity=".6"/>`, rondO = (x, y) => `<circle cx="${x}" cy="${y}" r="13" fill="#ff7a1a" stroke="#fff" stroke-width="2"/>`;
    const L = [['Touche : le menu', rondO(22, 22) + doigt(28, 28) + '<path d="M56 14h34M56 24h34M56 34h24" stroke="#6d6258" stroke-width="4" stroke-linecap="round"/>'],
      ['Garde 2 s : parle, puis relâche', rondO(26, 25) + '<circle cx="26" cy="25" r="20" fill="none" stroke="#d7261e" stroke-width="4" stroke-dasharray="94 126" transform="rotate(-90 26 25)"/>' + doigt(31, 31) + '<path d="M58 20v10M66 13v24M74 8v34M82 16v18M90 22v6" stroke="#d7261e" stroke-width="4" stroke-linecap="round"/>'],
      ['Garde 1 s, glisse, relâche : viser', rondO(16, 16) + '<path d="M30 24q22 6 38 12" fill="none" stroke="#6d6258" stroke-width="3" stroke-dasharray="4 5"/><circle cx="82" cy="38" r="12" fill="none" stroke="#ff7a1a" stroke-width="4"/><path d="M82 20v10M82 46v6M64 38h10M90 38h10" stroke="#ff7a1a" stroke-width="3"/>' + doigt(82, 38)]];
    for (const [t, s] of L) { const l = el('div', 'rm-geste', z); l.innerHTML = '<svg viewBox="0 0 104 54" aria-hidden="true">' + s + '</svg>'; el('span', '', l, t); }
  }
  let aideOuverte = false, imageMenu = null;
  function ouvrirMenu(capture) {
    if (!U) return;
    fermerCarte(); imageMenu = capture && capture.then ? capture : prendre();
    U.menu.hidden = false; U.toast.hidden = true; remplirMenu();
    regarderMicro().then(() => { if (!U.menu.hidden) remplirMenu(); });
  }
  R.ouvrirMenu = () => ouvrirMenu();
  const fermerMenu = () => { if (!U || U.menu.hidden) return false; U.menu.hidden = true; return true; };
  function remplirMenu() {
    const m = U.menu, haut = m.scrollTop; m.textContent = '';
    const tete = el('div', 'rm-tete', m); el('h2', '', tete, 'Tes remarques');
    const x = bouton('rm-b', tete, '✕', fermerMenu); x.setAttribute('aria-label', 'Fermer'); x.dataset.rm = 'fermer';
    if (enMemoire) el('p', 'rm-alerte', m, 'Cet appareil ne garde rien : enregistre le fichier avant de fermer la page.');
    const nouvelles = liste.filter((r) => !r.sortie).length, A = el('div', 'rm-actions', m);
    const action = (cle, nom, faire, cls) => { const b = bouton('rm-b ' + (cls || ''), A, nom, faire); b.dataset.rm = cle; return b; };
    action('ecrire', 'Écrire une note', () => { fermerMenu(); ecrireNote({ capture: imageMenu }); }, 'rm-principal');
    if (nouvelles) action('fichier', 'Enregistrer le fichier (' + nouvelles + (nouvelles > 1 ? ' nouvelles' : ' nouvelle') + ')', () => enregistrerFichier(false));
    if (liste.length && liste.length !== nouvelles) action('tout', 'Tout enregistrer (' + liste.length + ')', () => enregistrerFichier(true));
    if (db && liste.some((r) => !r.envoyee)) action('envoyer', 'Envoyer à l’atelier', envoyer);
    if (liste.length && partageable()) action('partager', 'Partager', partager);
    const plus = typeof O.menu === 'function' ? sur(() => O.menu(), []) : O.menu || [];
    for (const e of plus) action(e.id, e.nom, () => { fermerMenu(); e.faire(); });
    if (direct()) el('p', 'rm-micro', m, 'Micro prêt.');
    else if (micro === 'absent' || micro === 'denied') el('p', 'rm-micro', m, micro === 'denied' ? 'Micro refusé à cette page : passe par l’écrit ou l’enregistreur du téléphone.' : 'Pas de micro ici : passe par l’écrit ou l’enregistreur du téléphone.');
    else action('micro', 'Autoriser le micro', () => { fermerMenu(); autoriser(null); });
    const aide = bouton('rm-b rm-plat', m, aideOuverte || !liste.length ? 'Les trois gestes' : 'Les trois gestes ▸', () => { aideOuverte = !aideOuverte; remplirMenu(); }); aide.dataset.rm = 'aide';
    if (aideOuverte || !liste.length) dessinAide(m);
    for (const r of [...liste].reverse()) {
      const l = el('div', 'rm-ligne', m); l.dataset.n = r.n;
      if (r.image) { const i = el('img', '', l); i.src = r.detail || r.image; i.alt = ''; }
      const t = el('div', '', l); el('b', '', t, ouTexte(r)); el('small', '', t, heure(r.t) + (r.genre === 'voix' ? ' · voix' + (r.duree ? ' ' + Math.max(1, Math.round(r.duree)) + ' s' : '') : '') + (r.muet ? ' · muet' : '') + (r.sortie ? ' · enregistrée' : ''));
      if (r.texte) el('p', '', t, r.texte);
      const a = el('div', 'rm-rang', l);
      if (r.audio) bouton('rm-b', a, 'Réécouter', () => { const s = t.querySelector('audio') || el('audio', '', t); s.controls = true; s.src = r.audio; s.play().catch(() => {}); }).dataset.rm = 'ecouter';
      bouton('rm-b', a, r.texte ? 'Corriger' : 'Ajouter un texte', () => { fermerMenu(); ecrireNote({ fiche: r }); }).dataset.rm = 'corriger';
      bouton('rm-b', a, 'Supprimer', () => { oter(r); dire('Supprimée.', { annuler: () => { garder(r); } }); }).dataset.rm = 'supprimer';
    }
    m.scrollTop = haut;
  }

  /* ---------- l'hôte ---------- */
  R.retour = () => (U && visible ? fermerCarte() || fermerMenu() : false);
  R.montrer = (oui) => { visible = oui; if (!U) return; if (!oui) { if (G) lacher(true); fermerCarte(); fermerMenu(); } U.racine.hidden = !oui; document.documentElement.classList.toggle('rm-present', oui); };
  R.etat = () => ({ phase: G ? G.phase : null, total: liste.length, nouvelles: liste.filter((r) => !r.sortie).length, enMemoire, micro, direct: direct(), menu: !!U && !U.menu.hidden, carte: !!U && !U.carte.hidden, db: !!db });
  R.liste = () => liste.slice();
  R.page = (tout) => page(donnees(liste.filter((r) => tout || !r.sortie)));
  R.installer = (options = {}) => {
    O = options;
    if (U) { R.montrer(true); return pret; }
    envelopper(); monter(); document.documentElement.classList.add('rm-present');
    regarderMicro(); prendreDownloads(); prendreAtelier();
    return (pret = charger().then(async () => {
      /* des notes prises avant cette brique : reprises une fois dans le journal, puis oubliées par l'hôte si elles sont bien écrites */
      const A = O.anciennes;
      if (A) { const L = sur(() => A.lire(), []) || []; let ecrites = true; for (const a of L) { const id = 'a' + Date.parse(a.t); if (!liste.some((r) => r.id === id)) ecrites = (await garder(fiche(Object.assign({}, a, { id })))) && ecrites; } if (L.length && ecrites) sur(() => A.oublier()); }
      maj();
      const n = liste.filter((r) => !r.sortie).length; if (n >= A_SORTIR) bandeau(n);
    }));
  };
})();
