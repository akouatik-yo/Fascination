/* Voyages · attente : l'écran de chargement. Une image foisonnante, un coureur qui avance sur la piste selon l'avancement VRAI,
   et l'image ne part jamais seule : on touche pour entrer. Posé en tête de page par inserer.mjs, avant tout autre script ; les scripts
   du module sont mis de côté (type="voyages/apres") et ne partent qu'après la première image.
   Attend window.AT_FICHE = { module, petit, image, co:{src,w,h}, h, mode, piste, fin, arrivee, sol, anim, vie, poids, scenes, css }.
   Ce qu'il expose : window.VOYAGES_ATTENTE = { couvre, pret, entrer(), passer(), temps:{debut,image,scripts,pret,entree} }.
   Couper (essais) : « sans-attente » dans l'adresse, ou localStorage 'voyages-attente' = 'non' : les scripts partent comme d'habitude. */
(function () {
  'use strict';
  const F = window.AT_FICHE; if (!F || window.VOYAGES_ATTENTE) return;
  const L = 1672, H = 941, doc = document, perf = () => performance.now();
  let coupe = /sans-attente/.test(location.href);
  try { coupe = coupe || localStorage.getItem('voyages-attente') === 'non'; } catch (e) { /* stockage refusé */ }
  const T = { debut: perf(), image: 0, scripts: 0, pret: 0, entree: 0 };
  const A = (window.VOYAGES_ATTENTE = { couvre: !coupe, pret: false, temps: T, entrer: () => {}, passer: () => Promise.resolve() });

  /* ------------------------------------------------------------ le module derrière : en pause et muet */
  const vraiRAF = window.requestAnimationFrame.bind(window), vraiCAF = window.cancelAnimationFrame.bind(window);
  let pause = false, num = 0; const enCours = new Map(); // notre numéro → { id natif, fonction, retenue }
  const lancer = (n, c) => { c.id = vraiRAF((t) => { if (pause) { c.id = 0; return; } enCours.delete(n); c.f(t); }); };
  const contextes = new Set();
  if (!coupe) {
    window.requestAnimationFrame = function (f) { const n = ++num, c = { f, id: 0 }; enCours.set(n, c); if (!pause) lancer(n, c); return n; };
    window.cancelAnimationFrame = function (n) { const c = enCours.get(n); if (c) { if (c.id) vraiCAF(c.id); enCours.delete(n); } };
    for (const nom of ['AudioContext', 'webkitAudioContext']) {
      const C = window[nom]; if (!C) continue;
      try {
        window[nom] = class extends C {
          constructor(...a) { super(...a); if (A.couvre) { contextes.add(this); super.suspend().catch(() => {}); } }
          resume() { if (A.couvre) { contextes.add(this); return Promise.resolve(); } return super.resume(); }
        };
      } catch (e) { /* le navigateur refuse : le son restera celui du module */ }
    }
  }
  function figer() { pause = true; }
  function reprendre() {
    if (!pause) return; pause = false;
    for (const [n, c] of enCours) if (!c.id) lancer(n, c);
  }
  /* les images que le module charge : pour ne pas le dire prêt avant qu'elles soient là */
  let imagesEnRoute = 0; let srcDorigine = null;
  function compterImages() {
    const P = window.HTMLImageElement && HTMLImageElement.prototype; if (!P) return;
    srcDorigine = Object.getOwnPropertyDescriptor(P, 'src'); if (!srcDorigine) return;
    Object.defineProperty(P, 'src', { configurable: true, enumerable: true, get: srcDorigine.get, set(v) {
      if (!this.__at && v) { this.__at = 1; imagesEnRoute++; const fini = () => { if (this.__at) { this.__at = 0; imagesEnRoute--; } this.removeEventListener('load', fini); this.removeEventListener('error', fini); }; this.addEventListener('load', fini); this.addEventListener('error', fini); setTimeout(fini, 8000); }
      srcDorigine.set.call(this, v);
    } });
  }
  const rendreImages = () => { if (srcDorigine) { Object.defineProperty(HTMLImageElement.prototype, 'src', srcDorigine); srcDorigine = null; } };

  /* ------------------------------------------------------------ les scripts du module, après la première image */
  let chargeFait = false; window.addEventListener('load', () => { chargeFait = true; }, { once: true });
  let poidsTotal = 1, poidsFait = 0;
  /* la part des scripts sur la piste ; les modules qui annoncent une longue préparation (scenes) lui laissent le reste */
  const PART = F.scenes ? 0.35 : 0.7;
  async function scripts() {
    const tous = [...doc.querySelectorAll('script[type="voyages/apres"]')];
    /* dans l'ordre d'origine : les scripts classiques, puis les modules (que le navigateur différait) */
    const liste = tous.filter((x) => x.getAttribute('data-type') !== 'module').concat(tous.filter((x) => x.getAttribute('data-type') === 'module'));
    const poids = liste.map((s) => +s.getAttribute('data-poids') || s.textContent.length || 1000);
    poidsTotal = poids.reduce((a, b) => a + b, 0) || 1;
    /* pour le module, la page est encore en train de se lire : mêmes chemins qu'avec ses <script> d'origine */
    const attendusD = [], attendusL = [];
    Object.defineProperty(doc, 'readyState', { configurable: true, get: () => 'loading' });
    const ajoutD = doc.addEventListener, ajoutW = window.addEventListener;
    doc.addEventListener = function (t, f, o) { if (t === 'DOMContentLoaded') attendusD.push(f); else ajoutD.call(this, t, f, o); };
    window.addEventListener = function (t, f, o) { if (t === 'DOMContentLoaded') attendusD.push(f); else if (t === 'load' && chargeFait) attendusL.push(f); else ajoutW.call(this, t, f, o); };
    let groupe = [];
    const unFait = (p) => { poidsFait += p; if (!coupe) viser(0.05 + (PART - 0.05) * poidsFait / poidsTotal); };
    const vider = () => Promise.all(groupe.splice(0));
    for (let i = 0; i < liste.length; i++) {
      const vieux = liste[i], s = doc.createElement('script'), type = vieux.getAttribute('data-type'), p = poids[i];
      for (const a of vieux.attributes) if (!['type', 'data-src', 'data-type', 'data-poids'].includes(a.name)) s.setAttribute(a.name, a.value);
      if (type) s.type = type;
      const src = vieux.getAttribute('data-src');
      if (src) {
        s.async = false;
        groupe.push(new Promise((ok) => { s.onload = s.onerror = () => { unFait(p); ok(); }; }));
        s.src = src; vieux.replaceWith(s);
      } else {
        await vider();
        if (type === 'module') {
          await new Promise((ok) => { window.__atSuite = ok; s.textContent = vieux.textContent + '\n;window.__atSuite&&window.__atSuite();'; vieux.replaceWith(s); setTimeout(ok, 8000); });
        } else { s.textContent = vieux.textContent; vieux.replaceWith(s); }
        unFait(p);
      }
    }
    await vider();
    delete window.__atSuite; delete doc.readyState;
    doc.addEventListener = ajoutD; window.addEventListener = ajoutW;
    const jouer = (cible, type, f) => { try { const e = new Event(type); if (typeof f === 'function') f.call(cible, e); else if (f && f.handleEvent) f.handleEvent(e); } catch (x) { setTimeout(() => { throw x; }); } };
    for (const f of attendusD) jouer(doc, 'DOMContentLoaded', f);
    for (const f of attendusL) jouer(window, 'load', f);
    T.scripts = perf();
  }
  const apresLecture = (f) => { if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', f, { once: true }); else setTimeout(f, 0); };
  if (coupe) { apresLecture(() => { scripts(); }); return; }
  compterImages();

  /* ------------------------------------------------------------ l'image */
  const el = (nom, classe, parent, texte) => { const e = doc.createElement(nom); if (classe) e.className = classe; if (texte != null) e.textContent = texte; if (parent) parent.appendChild(e); return e; };
  let vie, hote, ombre, fond, scene, plan, coureur, corps, bande, bulle, baille, invite, grande;
  let s = 1, ox = 0, oy = 0, W = 0, Hh = 0, x0 = 40, xf = 1500;
  const anims = []; // les animations du coureur en cours
  const V = F.mode === 'vole' || F.mode === 'nage' || F.mode === 'glisse' || F.mode === 'roule';

  function monter() {
    hote = doc.createElement('voyages-attente');
    hote.setAttribute('style', 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:2147483647;display:block;margin:0;padding:0;background:#140d12;transform:none;filter:none;opacity:1;visibility:visible;pointer-events:auto;touch-action:none');
    ombre = hote.attachShadow({ mode: 'open' });
    el('style', '', ombre, F.css);
    fond = el('div', 'at', ombre); fond.setAttribute('role', 'status'); fond.setAttribute('aria-label', 'Préparation en cours. Touche pour entrer dès que c’est prêt.');
    scene = el('div', 'at-scene', fond);
    plan = el('div', 'at-plan', scene);
    const petit = el('img', 'at-image', plan); petit.alt = ''; petit.draggable = false; poser(petit, F.petit);
    vie = el('div', 'at-vie', plan);   // rempli après la première image (decorVivant)
    coureur = el('div', 'at-coureur', plan); const ombrePieds = el('i', 'at-ombre' + (F.mode === 'vole' ? ' haut' : ''), coureur);
    corps = el('div', 'at-corps', coureur);
    const fen = el('div', 'at-fenetre', corps); bande = el('img', 'at-bande', fen); bande.alt = ''; bande.draggable = false; poser(bande, F.co.src);
    const k = F.h / F.co.h, w = F.co.w * k;
    coureur.style.width = w + 'px'; coureur.style.height = F.h + 'px'; fen.style.width = w + 'px'; fen.style.height = F.h + 'px';
    bande.style.width = w * 6 + 'px'; bande.style.height = F.h + 'px'; ombrePieds.style.width = w * 0.7 + 'px';
    A.largeur = w;
    bulle = el('div', 'at-bulle', coureur);
    baille = el('div', 'at-baille', coureur, F.baille || 'aaah…');
    invite = el('div', 'at-invite', fond);
    doc.documentElement.appendChild(hote);
    cadrer();
    return petit;
  }
  /* l'attribut src sans passer par notre compteur d'images */
  const poser = (img, src) => img.setAttribute('src', src);

  function yPiste(x) {
    const P = F.piste; let i = 1; while (i < P.length - 1 && P[i][0] < x) i++;
    const a = P[i - 1], b = P[i], t = Math.max(0, Math.min(1, (x - a[0]) / Math.max(1, b[0] - a[0])));
    const haut = a[1] + (b[1] - a[1]) * t, bas = a[2] + (b[2] - a[2]) * t;
    return { haut, bas, y: haut + (bas - haut) * F.sol };
  }
  function cadrer() {
    W = window.innerWidth || 1280; Hh = window.innerHeight || 800;
    s = Math.max(W / L, Hh / H);
    const lw = L * s, lh = H * s, mil = yPiste(L / 2).y;
    ox = (W - lw) / 2; if (F.arrivee[0] * s + ox > W - 40) ox = Math.max(W - lw, W - 40 - F.arrivee[0] * s);
    oy = Math.max(Hh - lh, Math.min(0, Hh * 0.82 - mil * s));
    plan.style.transform = `translate(${ox}px,${oy}px) scale(${s})`;
    const demi = (A.largeur || F.h) / 2;
    x0 = Math.max(20, (-ox + 16) / s) + demi;
    xf = Math.min(F.fin, (W - ox - 16) / s - demi);
    placer();
  }

  /* la place du coureur pour un avancement u (0..1) : pieds sur la piste (les volants flottent au-dessus) */
  function etat(u) {
    const x = x0 + (xf - x0) * u, q = yPiste(x), k = F.h;
    let y = q.y;
    if (F.mode === 'vole') y = q.haut + (q.bas - q.haut) * 0.55 + k * 0.32;
    const avant = yPiste(x - 30), apres = yPiste(x + 30), pente = Math.atan2(apres.y - avant.y, 60) * 180 / Math.PI;
    return { x: x - (A.largeur || k) / 2, y: y - k, r: F.mode === 'roule' ? 0 : F.mode === 'rail' ? pente : pente * 0.6 };
  }
  const tr = (p) => `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) rotate(${p.r.toFixed(1)}deg)`;
  let de = 0, vers = 0, t0 = 0, duree = 1, vise = 0;
  const ici = () => (duree <= 1 ? vers : de + (vers - de) * Math.max(0, Math.min(1, (perf() - t0) / duree)));
  function placer() { if (coureur) coureur.style.transform = tr(etat(ici())); }

  const CYCLE = { court: 560, bond: 800, vole: 620, nage: 900, glisse: 640, roule: 760, rampe: 1100, rail: 720 };
  /* le coureur va vers l'avancement u, à vitesse de course ; tout est confié au compositeur : il court même pendant qu'un script lourd bloque */
  function viser(u) {
    u = Math.min(1, u); if (!coureur || u <= vise + 0.001) return;
    vise = u; const d = ici(), dist = u - d;
    de = d; vers = u; t0 = perf(); duree = Math.max(u >= 1 ? 320 : 420, dist * (u >= 1 ? 900 : 1700));
    animer();
  }
  function animer() {
    for (const a of anims.splice(0)) a.cancel();
    const n = 14, cles = []; for (let i = 0; i <= n; i++) cles.push({ transform: tr(etat(de + (vers - de) * i / n)) });
    coureur.style.transform = tr(etat(vers));
    if (vers !== de) anims.push(coureur.animate(cles, { duration: duree, easing: 'linear' }));
    const c = CYCLE[F.mode] || 600, pas = [{ transform: 'translateX(0)' }, { transform: `translateX(${-A.largeur * 6}px)` }];
    const toujours = V || F.mode === 'bond';
    if (vers !== de || toujours) anims.push(bande.animate(pas, { duration: c, easing: 'steps(6, end)', iterations: toujours ? Infinity : Math.max(1, Math.round(duree / c)) }));
    if (vers < 1) attente(vers !== de ? duree + 700 : 500);
    else if (!V && F.mode !== 'rail') anims.push(corps.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${-F.h * 0.3}px)` }, { transform: 'translateY(0)' }, { transform: `translateY(${-F.h * 0.16}px)` }, { transform: 'translateY(0)' }], { duration: 1500, delay: duree, iterations: Infinity, easing: 'ease-in-out' }));
    else anims.push(corps.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${-F.h * 0.12}px)` }, { transform: 'translateY(0)' }], { duration: 1600, iterations: Infinity, easing: 'ease-in-out' }));
    if (F.mode === 'vole' || F.mode === 'nage') anims.push(coureur.animate([{ translate: '0 0' }, { translate: `0 ${F.h * 0.07}px` }, { translate: '0 0' }], { duration: 1900, iterations: Infinity, easing: 'ease-in-out' }));
    if (F.mode === 'roule') anims.push(corps.animate([{ rotate: '0deg' }, { rotate: '7deg' }, { rotate: '0deg' }, { rotate: '-5deg' }, { rotate: '0deg' }], { duration: 1300, iterations: Infinity }));
  }
  /* rien de neuf : il s'échauffe, regarde en arrière, bâille */
  function attente(delai) {
    const h = F.h, haut = (k) => `translateY(${(-h * k).toFixed(1)}px)`;
    /* sur des rails on ne saute pas et on ne se retourne pas : deux petits coups de sifflet */
    const k = F.mode === 'rail' ? [[0, 'none'], [.05, haut(.025)], [.1, 'none'], [.15, haut(.025)], [.2, 'none'], [.66, 'none'], [.74, 'scale(1.04,.96)'], [.8, 'scale(.98,1.03)'], [.86, 'none'], [1, 'none']].map(([offset, transform]) => ({ offset, transform })) : [
      [0, 'none'], [.04, haut(.18)], [.08, 'scale(1.08,.9)'], [.12, haut(.2)], [.16, 'scale(1.08,.9)'], [.20, haut(.14)], [.24, 'none'],
      [.34, 'none'], [.37, 'scaleX(-1)'], [.50, 'scaleX(-1)'], [.53, 'none'],
      [.64, 'none'], [.71, 'rotate(-9deg) scale(.93,1.13)'], [.79, 'rotate(-10deg) scale(.92,1.15)'], [.85, 'scale(1.1,.88)'], [.90, 'none'], [1, 'none'],
    ].map(([offset, transform]) => ({ offset, transform }));
    const o = { duration: 7200, delay: delai, iterations: Infinity };
    anims.push(corps.animate(k, o));
    anims.push(baille.animate([{ offset: 0, opacity: 0 }, { offset: .68, opacity: 0, transform: 'translateY(8px)' }, { offset: .74, opacity: 1, transform: 'translateY(0)' }, { offset: .84, opacity: 0, transform: 'translateY(-14px)' }, { offset: 1, opacity: 0 }], o));
  }

  /* ------------------------------------------------------------ la vie du décor : légère, tout au compositeur */
  const alea = (() => { let g = 11; return () => (g = (g * 16807) % 2147483647) / 2147483647; })();
  const PLUIE = {
    neige: { c: '#fff', t: [4, 9], dy: 1, v: [7, 13] }, petales: { c: '#ffd3e2', t: [6, 11], dy: 1, v: [8, 14], f: '60% 0' },
    bulles: { c: 'transparent', b: '1.5px solid rgba(255,255,255,.85)', t: [6, 14], dy: -1, v: [6, 11] }, pollen: { c: '#fff3b0', t: [3, 6], dy: -0.25, v: [6, 10] },
    lucioles: { c: '#fff2a0', t: [4, 7], dy: -0.15, v: [3, 6], h: 1 }, etoiles: { c: '#fff', t: [3, 7], dy: 0, v: [1.6, 4], h: 1 },
    poussiere: { c: '#ffeec0', t: [3, 5], dy: -0.2, v: [7, 12] }, braises: { c: '#ffb347', t: [4, 8], dy: -1, v: [3, 6] },
    cire: { c: '#ff9a2a', t: [8, 16], dy: 0.6, v: [6, 10] }, eclats: { c: '#fff', t: [5, 9], dy: 0, v: [1.4, 3.5], h: 1 },
    plumes: { c: '#fff', t: [7, 12], dy: 0.5, v: [12, 18], f: '70% 10% 70% 10%' }, notes: { c: 'transparent', t: [26, 38], dy: -0.5, v: [5, 9], n: ['♪', '♫'] },
    sable: { c: '#f0c470', t: [3, 6], dy: 1, v: [1, 2] }, astres: { c: '#fff4d8', t: [3, 5], dy: 0, v: [5, 10], h: 1 },
  };
  function decorVivant() {
    const pos = (e, x, y) => { e.style.left = x + 'px'; e.style.top = y + 'px'; };
    if (F.anim) pisteVivante();
    for (const v of F.vie || []) {
      const genre = v[0];
      if (genre === 'lueur' && v[3]) {
        const e = el('i', 'at-lueur', vie), r = v[3]; pos(e, v[1] - r, v[2] - r); e.style.width = e.style.height = 2 * r + 'px';
        e.style.background = `radial-gradient(closest-side, ${v[4]}cc, ${v[4]}44 45%, transparent)`;
        e.animate([{ opacity: .15, transform: 'scale(.9)' }, { opacity: .8, transform: 'scale(1.1)' }, { opacity: .15, transform: 'scale(.9)' }], { duration: 1800 + alea() * 2200, delay: -alea() * 3000, iterations: Infinity, easing: 'ease-in-out' });
      } else if (genre === 'veille') {   /* des ampoules : une lueur presque constante, qui respire très lentement, jamais de clignotement */
        const e = el('i', 'at-lueur', vie), r = v[3]; pos(e, v[1] - r, v[2] - r); e.style.width = e.style.height = 2 * r + 'px';
        e.style.background = `radial-gradient(closest-side, ${v[4]}88, ${v[4]}30 50%, transparent)`;
        e.animate([{ opacity: .6 }, { opacity: .8 }, { opacity: .6 }], { duration: 9000, delay: -alea() * 9000, iterations: Infinity, easing: 'ease-in-out' });
      } else if (genre === 'respire') {  /* un dormeur : le même morceau d'image, au bord fondu, qui se gonfle doucement */
        const [, x, y, w, h] = v, e = el('i', 'at-respire', vie); pos(e, x, y); e.style.width = w + 'px'; e.style.height = h + 'px';
        e.style.backgroundImage = `url("${F.image}")`; e.style.backgroundSize = `${L}px ${H}px`; e.style.backgroundPosition = `${-x}px ${-y}px`;
        e.animate([{ transform: 'scale(1,1)' }, { transform: 'scale(1.008,1.035)' }, { transform: 'scale(1,1)' }], { duration: 3800, iterations: Infinity, easing: 'ease-in-out' });
      } else if (genre === 'pluie') {
        const [, nom, n, ax, ay, bx, by] = v, P = PLUIE[nom]; if (!P) continue;
        for (let i = 0; i < n; i++) {
          const e = el('i', 'at-grain', vie, P.n ? P.n[i % P.n.length] : null), t = P.t[0] + alea() * (P.t[1] - P.t[0]);
          pos(e, ax + alea() * (bx - ax), ay + alea() * (by - ay));
          if (P.n) { e.style.fontSize = t + 'px'; e.style.color = '#ffd6ff'; } else { e.style.width = e.style.height = t + 'px'; e.style.background = P.c; e.style.borderRadius = P.f || '50%'; if (P.b) e.style.border = P.b; if (P.h) e.style.boxShadow = `0 0 ${t * 1.6}px ${P.c}`; }
          const d = (P.v[0] + alea() * (P.v[1] - P.v[0])) * 1000, c = nom === 'sable' ? by - ay : 70 + alea() * 90, dx = (alea() - .5) * 60, dy = P.dy * c;
          e.animate(P.dy === 0 ? [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1.2)' }, { opacity: 0, transform: 'scale(.4)' }]
            : [{ opacity: 0, transform: 'translate(0,0)' }, { opacity: .95, transform: `translate(${dx}px,${dy * .3}px)`, offset: .3 }, { opacity: .8, transform: `translate(${-dx * .5}px,${dy * .7}px)`, offset: .7 }, { opacity: 0, transform: `translate(${dx * .4}px,${dy}px)` }], { duration: d, delay: -alea() * d, iterations: Infinity });
        }
      } else if (genre === 'fume') {
        for (let i = 0; i < 3; i++) {
          const e = el('i', 'at-fume', vie), t = v[3]; pos(e, v[1] - t / 2, v[2] - t / 2); e.style.width = e.style.height = t + 'px';
          e.animate([{ opacity: 0, transform: 'translate(0,0) scale(.5)' }, { opacity: .6, transform: `translate(${t * .3}px,${-t * 1.2}px) scale(1.1)`, offset: .35 }, { opacity: 0, transform: `translate(${t * .7}px,${-t * 3}px) scale(1.9)` }], { duration: 4200, delay: -i * 1400, iterations: Infinity });
        }
      } else if (genre === 'eclair') {
        const e = el('i', 'at-eclair', vie); pos(e, v[1], v[2]); e.style.width = v[3] + 'px'; e.style.height = v[4] + 'px';
        e.animate([{ opacity: 0 }, { opacity: 0, offset: .72 }, { opacity: .9, offset: .74 }, { opacity: .1, offset: .77 }, { opacity: .8, offset: .79 }, { opacity: 0, offset: .86 }, { opacity: 0 }], { duration: 3600, iterations: Infinity });
      } else if (genre === 'feux') {
        v[1].forEach((p, i) => {
          const e = el('i', 'at-feu', vie), t = 90 + alea() * 60; pos(e, p[0] - t / 2, p[1] - t / 2); e.style.width = e.style.height = t + 'px'; e.style.color = ['#ffd27a', '#ff8ad8', '#9ae8ff', '#c8ff9a'][i % 4];
          e.animate([{ opacity: 0, transform: 'scale(.1)' }, { opacity: 1, transform: 'scale(.7)', offset: .12 }, { opacity: 0, transform: 'scale(1.15)', offset: .34 }, { opacity: 0, transform: 'scale(1.2)' }], { duration: 3200, delay: -i * 790, iterations: Infinity });
        });
      } else if (genre === 'reflets') {
        for (let i = 0; i < 6; i++) {
          const e = el('i', 'at-reflet', vie); pos(e, v[1] - 8, v[2] - 8);
          const a = i * 60, r = 130 + alea() * 180;
          e.animate([{ opacity: 0, transform: `rotate(${a}deg) translateX(40px)` }, { opacity: .85, offset: .5 }, { opacity: 0, transform: `rotate(${a + 90}deg) translateX(${r}px)` }], { duration: 3600, delay: -i * 600, iterations: Infinity });
        }
      } else if (genre === 'projecteurs') {
        v[1].forEach((p, i) => {
          const e = el('i', 'at-projecteur', vie); pos(e, p[0] - 45, p[1]);
          e.animate([{ transform: 'rotate(-24deg)' }, { transform: 'rotate(24deg)' }], { duration: 2400 + i * 500, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
        });
      }
    }
  }
  /* les pistes d'eau, de ciel, de lumière : des rides et des voiles qui glissent, découpés au contour de la piste */
  function pisteVivante() {
    const P = F.piste, anim = F.anim;
    if (anim === 'sable' || anim === 'papier') return;
    if (anim === 'fil') { /* la rosée qui brille sur le fil */
      for (let i = 0; i < 16; i++) { const x = 60 + i * 96 + alea() * 40, e = el('i', 'at-grain', vie); const y = yPiste(x).haut; e.style.left = x - 4 + 'px'; e.style.top = y - 4 + 'px'; e.style.width = e.style.height = '8px'; e.style.borderRadius = '50%'; e.style.background = '#fff'; e.style.boxShadow = '0 0 14px #fff'; e.animate([{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'scale(1.2)' }, { opacity: 0, transform: 'scale(.3)' }], { duration: 2200, delay: -alea() * 2200, iterations: Infinity }); }
      return;
    }
    const ys = P.flatMap((p) => [p[1], p[2]]), y0 = Math.min(...ys), y1 = Math.max(...ys), h = y1 - y0 + 8;
    const boite = el('div', 'at-nappe', vie); boite.style.left = '0'; boite.style.top = y0 - 4 + 'px'; boite.style.width = L + 'px'; boite.style.height = h + 'px';
    boite.style.clipPath = 'polygon(' + P.map((p) => `${p[0]}px ${p[1] - y0 + 9}px`).concat([...P].reverse().map((p) => `${p[0]}px ${p[2] - y0 - 2}px`)).join(',') + ')';
    const ciel = anim === 'ciel', TL = 560;
    const tuile = (graine) => {
      const c = doc.createElement('canvas'); c.width = TL; c.height = 160; const g = c.getContext('2d'); let z = graine; const r = () => (z = (z * 16807) % 2147483647) / 2147483647;
      const trait = (x, y, lx, ly, a) => { for (const dx of [-TL, 0, TL]) { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.save(); g.translate(x + dx, y); g.scale(lx, ly); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); } };
      if (ciel) for (let i = 0; i < 16; i++) { const x = r() * TL, y = 20 + r() * 120; for (let j = 0; j < 4; j++) trait(x + j * 22 + r() * 14, y + r() * 12 - 6, 24 + r() * 30, 9 + r() * 12, .34); }
      else for (let i = 0; i < 70; i++) trait(r() * TL, 6 + r() * 148, 10 + r() * 34, 1.6 + r() * 2, .5 + r() * .45);
      return c.toDataURL();
    };
    for (let k = 0; k < 2; k++) {
      const n = el('i', 'at-rides', boite); n.style.width = L + TL + 'px'; n.style.height = Math.max(h, 160) + 'px'; n.style.backgroundImage = `url(${tuile(5 + k * 91)})`; n.style.left = -TL + 'px'; n.style.top = k * 9 + 'px';
      n.style.opacity = anim === 'noir' ? .2 : anim === 'lueur' ? .45 : anim === 'marbre' || anim === 'verre' ? .5 : ciel ? (k ? .65 : .95) : (k ? .55 : .85);
      n.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${k ? -TL : TL}px)` }], { duration: (ciel ? 26000 : anim === 'touches' ? 4200 : 9000) * (k ? 1.6 : 1), iterations: Infinity, direction: k ? 'reverse' : 'normal' });
      if (!ciel) n.animate([{ translate: '0 0' }, { translate: '0 7px' }, { translate: '0 0' }], { duration: 2600 + k * 900, iterations: Infinity, easing: 'ease-in-out' });
    }
  }

  /* ------------------------------------------------------------ toucher */
  let voeu = false, fini = false, sorti = null, fois = 0; const attendusSortie = [];
  const DITS = ['J’y vais dès que c’est prêt !', 'Promis, je me dépêche !', 'Oui, oui, j’arrive !'];
  function dire(texte) {
    bulle.textContent = texte; const x = etat(ici()).x * s + ox;
    bulle.className = 'at-bulle vue' + (x > W * 0.6 ? ' droite' : x < W * 0.25 ? ' gauche' : '');
    bulle.style.transform = `scale(${1 / s})`;
  }
  function toucher() {
    if (A.pret) { entrer(); return; }
    voeu = true; dire(DITS[fois++ % DITS.length]);
  }
  const TYPES = ['pointerdown', 'pointerup', 'pointermove', 'pointercancel', 'mousedown', 'mouseup', 'click', 'dblclick', 'touchstart', 'touchmove', 'touchend', 'keydown', 'keyup', 'wheel', 'contextmenu'];
  function barrer(e) {
    if (!e.isTrusted) return;                                                   // les clics que le module se donne à lui-même passent
    const chemin = e.composedPath ? e.composedPath() : [];
    if (chemin.some((n) => n && n.id === 'vj-hote')) return;                    // la pastille du journal d'essai reste à portée
    if (e.key === 'Escape' && !window.VoyagesAndroid) return;                    // sur ordinateur, Échap ramène à la boutique même pendant l'attente
    e.stopImmediatePropagation();
    if (e.type === 'wheel' || e.type === 'contextmenu') e.preventDefault();
    if (!A.couvre) return;
    if (e.type === 'click' || (e.type === 'keydown' && (e.key === 'Enter' || e.key === ' '))) toucher();
  }
  const barrieres = (oui) => { for (const t of TYPES) window[oui ? 'addEventListener' : 'removeEventListener'](t, barrer, { capture: true, passive: false }); };

  let ebauche = null;
  function pret() {
    if (A.pret) return; A.pret = true; T.pret = perf();
    if (!voeu && ebauche) affiner(ebauche);
    figer(); viser(1); rendreImages(); bulle.className = 'at-bulle';
    fete();
    if (voeu) { entrer(); return; }
    invite.textContent = scenesEnCours ? 'Touche pour continuer' : 'Touche pour entrer'; invite.classList.add('vue');
    fond.setAttribute('aria-label', 'C’est prêt. ' + invite.textContent + '.');
  }
  function fete() {
    const [x, y] = F.arrivee;
    for (let i = 0; i < 18; i++) {
      const e = el('i', 'at-confetti', plan); e.style.left = x + 'px'; e.style.top = y + 'px'; e.style.background = ['#ffd45e', '#ff7aa8', '#7ad8ff', '#b4f27a', '#fff'][i % 5];
      const a = i / 18 * 6.283, r = 60 + (i % 3) * 34;
      e.animate([{ opacity: 1, transform: 'translate(0,0) rotate(0)' }, { opacity: 1, transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r - 40}px) rotate(200deg)`, offset: .45 }, { opacity: 0, transform: `translate(${Math.cos(a) * r * 1.25}px,${Math.sin(a) * r + 60}px) rotate(420deg)` }], { duration: 1500, delay: 120, iterations: 2, fill: 'both' });
    }
  }
  function entrer() {
    if (!A.couvre) return;
    A.couvre = false; T.entree = perf(); viser(1);
    reprendre(); rendreImages();
    for (const c of contextes) { try { if (c.state !== 'closed') c.resume().catch(() => {}); } catch (e) { /* */ } }
    contextes.clear();
    const h = hote; sorti = h; h.style.pointerEvents = 'none';
    h.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: 'forwards' });
    setTimeout(() => {
      h.remove(); if (sorti !== h) return;
      /* tout est rendu : les animations, et l'image fine (25 Mo décodés) */
      sorti = null; for (const a of anims.splice(0)) a.cancel(); vie = hote = ombre = fond = scene = plan = coureur = corps = bande = bulle = baille = invite = grande = null;
    }, 260);
    setTimeout(() => { if (!A.couvre) barrieres(false); }, 0);
    window.removeEventListener('resize', cadrer);
    clearTimeout(garde);
    for (const f of attendusSortie.splice(0)) f();
    if (F.scenes && !veille) veiller();
  }
  A.entrer = entrer;
  A.passer = () => new Promise((ok) => { if (!A.couvre) return ok(); attendusSortie.push(ok); voeu = true; if (A.pret) entrer(); });

  /* ------------------------------------------------------------ quand est-ce prêt ? */
  const annonce = () => { const P = window.VOYAGES_PREPARE; return P && P.total > 0 && P.fait < P.total ? P : null; };
  let garde = 0, scenesEnCours = false, tour = 0;
  /* Passé 45 s, l'écran ne reste que si la préparation avance pour de bon : un nouveau plus haut (0,2 % au moins) dans les 15 dernières secondes.
     Un module figé, ou qui tremble sur place pour dire « je vis », est libéré ; quatre minutes au plus, quoi qu'il annonce. */
  const LONG = 45000, FIGE = 15000, JAMAIS = 240000;
  const suivre = () => ({ dernier: 0, bouge: perf(), haut: 0, monte: perf(), quoi: null });
  function noter(E, P, u) {
    if (Math.abs(u - E.dernier) > 0.002) { E.dernier = u; E.bouge = perf(); }
    const quoi = P.scene + '/' + P.total; if (quoi !== E.quoi) { E.quoi = quoi; E.haut = 0; }   // un autre lieu se prépare : on repart de zéro
    if (u > E.haut + 0.002) { E.haut = u; E.monte = perf(); }
  }
  const abandon = (E, depuis) => { const l = perf() - depuis; return perf() - E.bouge > FIGE || (l > LONG && perf() - E.monte > FIGE) || l > JAMAIS; };
  function guetter(depuis, base, deFin, etat) {
    const E = etat || suivre(), moi = ++tour;
    let n = 0, calme = 0, avant = 0, premier = true;
    const image = (t) => {
      if (!A.couvre || A.pret || moi !== tour) return;
      const dt = avant ? t - avant : 100; avant = t; n++;
      const P = annonce();
      if (P) {
        const u = Math.max(0, Math.min(1, P.fait / P.total)); noter(E, P, u);
        viser(base + (deFin - base) * u); calme = 0;
      } else calme = dt < 120 && !imagesEnRoute ? calme + 1 : 0;
      const long = perf() - depuis;
      if ((!P && n >= 3 && calme >= 3) || (!P && long > 7000) || (P && abandon(E, depuis))) return pret();
      if (!P && premier && n > 2) { premier = false; viser(base + (deFin - base) * 0.6); }
      vraiRAF(image);
    };
    vraiRAF(image);
    /* filet : un onglet caché ne donne pas d'images */
    clearTimeout(garde); garde = setTimeout(() => { if (A.couvre && !A.pret && !annonce()) pret(); else if (A.couvre && !A.pret) guetter(depuis, base, deFin, E); }, 9000);
  }

  /* ------------------------------------------------------------ les longs changements de lieu (Refuge, Îles, Cristal) */
  let veille = 0, depuisScene = 0, sceneVue = null;
  function veiller() {
    veille = setInterval(() => {
      if (A.couvre) return;
      const P = annonce();
      if (!P) { depuisScene = 0; sceneVue = null; return; }
      if (P.scene === sceneVue) return;                        // déjà montrée, ou abandonnée
      if (!depuisScene) { depuisScene = perf(); return; }
      if (perf() - depuisScene < 900) return;
      sceneVue = P.scene; depuisScene = 0; recouvrir();
    }, 150);
  }
  function recouvrir() {
    scenesEnCours = true; A.couvre = true; A.pret = false; voeu = false; fois = 0; T.debut = perf();
    if (sorti) { sorti.remove(); sorti = null; }
    vise = 0; de = 0; vers = 0; duree = 1; anims.length = 0;
    barrieres(true); window.addEventListener('resize', cadrer);
    const petit = monter(); hote.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
    animer(); decorVivant(); affiner(petit);
    const P = annonce(); if (P) viser(0.9 * P.fait / P.total);
    guetter(perf(), 0, 0.93);
  }
  /* l'image fine remplace l'ébauche dès qu'elle est décodée */
  function affiner(petit) {
    if (!A.couvre || !petit || petit.__fin) return; petit.__fin = true;
    const g = new Image(); g.className = 'at-image'; g.alt = ''; g.draggable = false; poser(g, F.image); grande = g;
    g.decode().then(() => { if (petit.parentNode) petit.parentNode.insertBefore(g, petit.nextSibling); }).catch(() => {});
  }

  /* ------------------------------------------------------------ départ */
  barrieres(true); window.addEventListener('resize', cadrer);
  const petit = monter();
  animer();
  const dire2parent = (etat) => { try { if (window.parent !== window) window.parent.postMessage({ voyages: 'attente', etat }, '*'); } catch (e) { /* page isolée */ } };
  /* 1. l'image est décodée et posée : la boutique peut montrer son cadre (encore caché, rien ne s'y peint) ;
     2. elle est peinte pour de bon (« first-contentful-paint ») : les scripts peuvent partir sans retenir la première image.
     Dans un cadre, on laisse à la boutique le temps de finir sa transition avant de s'en passer. */
  const dansUnCadre = window.parent !== window;
  const vue = new Promise((ok) => {
    let fait = false, posee = false; const f = () => { if (!fait) { fait = true; ok(); } };
    const poseeVue = () => { if (!posee) { posee = true; dire2parent('visible'); } };
    const peinte = () => { const limite = perf() + (dansUnCadre ? 1500 : 600); const voir = () => { if (performance.getEntriesByName('first-contentful-paint').length || perf() > limite) f(); else setTimeout(voir, 12); }; voir(); };
    petit.decode().catch(() => {}).then(() => vraiRAF(() => { poseeVue(); vraiRAF(peinte); }));
    setTimeout(() => { poseeVue(); f(); }, dansUnCadre ? 2500 : 1200);
  });
  vue.then(() => { T.image = perf(); viser(0.05); });
  apresLecture(() => {
    vue.then(async () => {
      cadrer();
      await scripts();
      viser(PART + 0.05); if (A.couvre) decorVivant();   // après les scripts : rien ne les retarde
      /* l'image fine (25 Mo à décoder) attend que le module ait fini de s'ouvrir, sauf s'il fait durer */
      if (F.scenes) affiner(petit); else { ebauche = petit; setTimeout(() => affiner(petit), 1500); }
      guetter(perf(), PART + 0.05, 0.95);
    });
  });
})();
