/* Lucarnes · l'interface vers la pièce.
     LU.ouvrir(hote, options)  l'ordinateur remplit « hote » (bureau beige, écran bombé) ; options : { boucle: false } si la pièce
                               appelle elle-même LU.pas(dt), { audio } (contexte partagé), { voirEnGrand() }, { quitter() },
                               { image } (adresse de la vraie image du bureau), { cadre: { x, y, l, h } } (écran dans l'image, en fractions)
     LU.toile()                l'écran seul (640 × 480), à voir de loin : redessiné 4 fois par seconde au plus
     LU.endormir()             plus de boucle, la partie est gardée, l'écran passe en veille
     LU.sorties(calque)        l'élément posé au-dessus de la pièce où sortent les cartes et les poissons */
(function (g) {
  'use strict';
  const LU = g.LU, S = LU.systeme;
  let toile = null, ecran = null, racine = null, cadre = null, hote = null, calque = null, brume = null, options = {}, boucle = 0, dernier = 0, vuLe = 0, allume = 0, appui = null, demarre = false, poisson = null;

  function source() {
    if (!toile) { toile = document.createElement('canvas'); toile.width = 640; toile.height = 480; }
    return toile;
  }
  const peindre = () => S.dessiner(source().getContext('2d'));

  function placer() {
    if (!racine) return;
    const W = hote.clientWidth, H = hote.clientHeight;
    if (!W || !H) return;
    let l, h, x, y;
    if (options.cadre) { const q = options.cadre; x = q.x * W; y = q.y * H; l = q.l * W; h = q.h * H; }
    else { h = Math.min(H - 10, (W - 16) * 0.75); l = h * 4 / 3; x = (W - l) / 2; y = (H - h) / 2 - 1; }
    const s = ecran.toile.style;
    s.left = x + 'px'; s.top = y + 'px'; s.width = l + 'px'; s.height = h + 'px';
    const c = cadre.style, m = 9;
    c.left = x - m + 'px'; c.top = y - m + 'px'; c.width = l + 2 * m + 'px'; c.height = h + 2 * m + 'px';
    cadre.hidden = !!options.image;
  }
  /* position de l'écran dans le calque (pour que les cartes en sortent au bon endroit) */
  LU.final.ecran = () => {
    const a = ecran.toile.getBoundingClientRect(), b = LU.final.calque.getBoundingClientRect();
    return { x: a.left - b.left, y: a.top - b.top, l: a.width, h: a.height };
  };

  function doigt(e) {
    const r = ecran.toile.getBoundingClientRect();
    return ecran.versToile(e.clientX - r.left, e.clientY - r.top);
  }
  function enBas(e) {
    e.preventDefault();
    LU.son.reveiller(options.audio);
    if (appui) return;
    const [x, y] = doigt(e);
    if (!S.toucheUtile()) return;
    peindre();
    const z = LU.ui.chercher(x, y);
    if (!z) return;
    appui = { id: e.pointerId, x, y, cx: e.clientX, cy: e.clientY, z, glisse: false, long: false, d: null };
    if (z.debut) appui.d = z.debut(x, y);
    if (z.long) appui.minuteur = setTimeout(() => { if (appui && !appui.glisse) { appui.long = true; z.long(x, y); } }, 380);
    try { ecran.toile.setPointerCapture(e.pointerId); } catch (er) { /* rien */ }
  }
  function bouge(e) {
    if (!appui || e.pointerId !== appui.id) return;
    const [x, y] = doigt(e);
    if (!appui.glisse && Math.hypot(e.clientX - appui.cx, e.clientY - appui.cy) > 9) { appui.glisse = true; clearTimeout(appui.minuteur); }
    if (appui.glisse && appui.d && appui.d.glisse) appui.d.glisse(x, y);
  }
  function enHaut(e) {
    if (!appui || e.pointerId !== appui.id) return;
    const a = appui; appui = null;
    clearTimeout(a.minuteur);
    const [x, y] = doigt(e);
    if (e.type === 'pointercancel') { if (a.d && a.d.fin) a.d.fin(a.x, a.y); return; }
    if (a.long) return;
    if (a.d) { if (a.glisse) a.d.fin && a.d.fin(x, y); else a.d.tap ? a.d.tap(x, y) : a.d.fin && a.d.fin(x, y); }
    else if (!a.glisse && a.z.tap) a.z.tap(x, y);
  }

  /* un poisson sort de l'écran, fait un tour sur le bureau et rentre par l'autre bord */
  LU.faireSortir = function (f) {
    if (!calque) return;
    if (!brume) { brume = document.createElement('canvas'); brume.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:5'; }
    if (brume.parentNode !== calque) calque.appendChild(brume);
    const e = LU.final.ecran(), k = e.l / 640, d = Math.sign(f.v);
    const x0 = e.x + LU.borne(f.x, 0, 640) * k, y0 = e.y + f.y * k, x1 = e.x + (d > 0 ? 0 : 640) * k;
    poisson = { t: 0, f, p: [[x0, y0], [x0 + d * e.l * 0.55, y0 - e.h * 0.55], [x1 - d * e.l * 0.55, e.y + e.h * 1.25], [x1, e.y + e.h * (0.25 + Math.random() * 0.5)]], k, d };
    LU.son.jouer('bulle');
  };
  function nager(dt) {
    if (!brume) return;
    const W = calque.clientWidth, H = calque.clientHeight;
    if (brume.width !== W || brume.height !== H) { brume.width = W; brume.height = H; }
    const c = brume.getContext('2d');
    c.clearRect(0, 0, W, H);
    if (!poisson) return;
    const P = poisson, pos = (t) => [0, 1].map((i) => { const u = 1 - t; return u * u * u * P.p[0][i] + 3 * u * u * t * P.p[1][i] + 3 * u * t * t * P.p[2][i] + t * t * t * P.p[3][i]; });
    P.t += dt / 6;
    if (P.t >= 1 || S.etat !== 'veille') { poisson = null; return; }
    const [x, y] = pos(P.t), [a, b] = pos(Math.min(1, P.t + 0.01));
    const grand = P.f.t * P.k * (1 + Math.sin(P.t * Math.PI) * 1.4);
    c.save(); c.translate(x, y); c.rotate(Math.atan2(b - y, a - x));
    c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 10; c.shadowOffsetY = 30 * Math.sin(P.t * Math.PI);
    if (a < x) c.scale(1, -1);
    LU.dessinerPoisson(c, 0, 0, grand, 1, P.f.col, P.t * 60);
    c.restore();
    c.fillStyle = 'rgba(190,225,255,.6)';
    for (let i = 1; i < 6; i++) { const t = P.t - i * 0.025; if (t > 0) { const [u, v] = pos(t); c.beginPath(); c.arc(u + Math.sin(i * 7 + P.t * 30) * 7, v - i * 4, 2.5 + (i % 3), 0, 7); c.fill(); } }
  }

  LU.pas = function (dt) {
    dt = Math.min(dt, 0.1);
    if (!ecran) return;
    allume = Math.min(1, allume + dt * 2.2);
    S.pas(dt);
    if (LU.final.actif) { S.repos = 0; LU.final.pas(dt); LU.final.dessiner(); }
    nager(dt);
    peindre();
    ecran.dessiner(S.t, allume);
    vuLe = performance.now();
  };
  function tour(t) {
    boucle = requestAnimationFrame(tour);
    const dt = (t - dernier) / 1000;
    if (dt < 0.028) return;                                           // 30 images par seconde suffisent
    dernier = t;
    LU.pas(dt);
  }
  const marcher = () => { if (!boucle && options.boucle !== false && !document.hidden) { dernier = performance.now(); boucle = requestAnimationFrame(tour); } };
  const arreter = () => { if (boucle) cancelAnimationFrame(boucle); boucle = 0; };

  LU.sorties = function (el) { calque = el; LU.final.calque = el; if (LU.final.actif) LU.final.preparer(); };

  LU.ouvrir = function (el, o) {
    options = LU.options = o || {};
    if (hote !== el || !racine) {
      if (racine) racine.remove();
      hote = el;
      racine = document.createElement('div');
      racine.style.cssText = 'position:absolute;inset:0;overflow:hidden;user-select:none;-webkit-user-select:none;background:' +
        (options.image ? 'url("' + options.image + '") center/cover' : 'linear-gradient(#2a2140 0 62%,#7a5236 62% 64%,#5b3b28 64%)');
      cadre = document.createElement('div');
      cadre.style.cssText = 'position:absolute;border-radius:16px;background:linear-gradient(160deg,#efe3c6,#cbb992 60%,#b29f7a);box-shadow:0 10px 30px rgba(0,0,0,.55),inset 0 0 0 2px rgba(255,255,255,.35)';
      ecran = ecran || LU.ecran(source());
      racine.appendChild(cadre); racine.appendChild(ecran.toile);
      if (options.quitter) {
        const b = document.createElement('button');
        b.textContent = '↩'; b.setAttribute('aria-label', 'Reculer');
        b.style.cssText = 'position:absolute;left:12px;top:12px;width:46px;height:46px;border-radius:50%;border:1px solid #e0b45a;background:rgba(20,14,34,.8);color:#ffe9b8;font-size:22px';
        b.onclick = () => { LU.endormir(); options.quitter(); };
        racine.appendChild(b);
      }
      el.appendChild(racine);
      const t = ecran.toile;
      if (!t.dataset.ecoute) {
        t.dataset.ecoute = 1;
        t.addEventListener('pointerdown', enBas); t.addEventListener('pointermove', bouge);
        t.addEventListener('pointerup', enHaut); t.addEventListener('pointercancel', enHaut);
        t.addEventListener('contextmenu', (e) => e.preventDefault());
        g.addEventListener('resize', placer);
        document.addEventListener('visibilitychange', () => { if (document.hidden) arreter(); else if (racine && !racine.hidden) marcher(); });
      }
    }
    racine.hidden = false;
    if (!calque) LU.sorties(el);
    placer();
    allume = 0;
    if (!demarre || S.etat === 'demarrage') { demarre = true; S.rallumer(); }
    else if (S.etat === 'veille') { S.etat = S.app ? 'app' : 'bureau'; }
    S.repos = 0;
    LU.final.preparer();                                             // l'atlas des cartes part tout de suite, pas au grand moment
    LU.pas(0.016);
    marcher();
    return LU;
  };
  LU.endormir = function () {
    arreter();
    appui = null; poisson = null;
    if (LU.final.actif) LU.final.arreter();
    if (brume) brume.remove();
    if (S.app && S.app.fermer) { S.app.fermer(); S.app = null; S.appId = null; }
    S.veiller();
    if (racine) racine.hidden = true;
  };
  LU.toile = function () {
    const t = performance.now();
    if (!boucle && t - vuLe >= 250) {
      const dt = Math.min(0.4, (t - vuLe) / 1000);
      vuLe = t;
      if (S.etat !== 'veille') S.veiller();
      S.prochaineSortie = 99;
      S.pas(dt);
      peindre();
    }
    return source();
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
