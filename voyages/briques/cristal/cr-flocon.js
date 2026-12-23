/* Le Cristal · le flocon : le banc (agent A). Réunit la croissance (cr-flocon-sim.js, dans un travailleur), l'image
   (cr-flocon-rendu.js) et la vie de la scène : le cristal pousse, la lampe tourne, le regard s'approche, un autre germe naît. */
(function (CR) {
  'use strict';
  const TAU = Math.PI * 2, borne = (v, a, b) => (v < a ? a : v > b ? b : v), mele = (a, b, t) => a + (b - a) * t;
  const doux = (t) => { t = borne(t, 0, 1); return t * t * (3 - 2 * t); };
  const SOMMAIRE = { velours: 'Velours', couleurs: 'Couleurs', clair: 'Fond clair' };
  const FORMES = { plaque: 'plaque', secteurs: 'plaque à secteurs', etoile: 'étoile', fougere: 'fougère', colonnes: 'colonne' };

  async function gonfler(b64) {
    const s = atob(b64), o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i);
    return new Uint8Array(await new Response(new Blob([o]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  }

  let noyau = null;
  function creer(hote, ctx) {
    const K = noyau || (noyau = CR.floconNoyau()), V = CR.floconVoyages, N = ctx.noyau;
    const toile = N.toile(hote, { budget: 1.9e6, dprMax: 2 });
    let perdu = false;
    const R = CR.floconRendu.creer(toile.canvas, K, (p) => { perdu = p; if (!p && derniere) R.matiere(derniere, null); });
    if (!R) throw new Error('WebGL 2 manque');
    const etiquette = N.el('div', 'cr-etiquette cr-flocon-lecture'); etiquette.hidden = true;
    etiquette.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;transition:opacity .5s;opacity:0;white-space:nowrap;font-size:14px;line-height:1.35;text-shadow:0 1px 8px #000c';
    hote.appendChild(etiquette);
    N.image('flocon-velours').then((i) => { if (i && !mort) R.velours(i); });

    /* ── état ── */
    let mort = false, eveil = true, pause = false, L = 1, H = 1, k = 1, T = 0, calme = 0;
    let voyage = V.liste[0], graine = voyage.graine, meteo = voyage.meteo, gen = 0, genVue = -1, derniere = null, info = { phase: 0, rayon: 120, fini: false, air: { T: -15, sigma: 40 } }, pret = false;
    let lumiere = 'velours', lum = [1, 0, 0], renouveler = true, nettete = 'photo', vitesse = 1, vite = 0, outil = 'observer';
    let fini = 0, passage = null;                          // passage : { t, etape: 'part' | 'vient' }
    const lampe = { az: 2.45, el: 0.27, x: 0, y: 0, libre: 0 }, cam = { x: 0, y: 0, zoom: 1.32, px: 1 }, vue = { x: 0, y: 0, zoom: 1.32 }, pente = { x: 0.2, y: -0.12 };
    let main = false, rayonVu = 140, presence = 0, brume = 0, loin = 0, lueur = 0, surprise = 1, moyen = 0;
    if (ctx.reduit) renouveler = false;

    /* ── la croissance ── */
    const recevoir = (m) => {
      if (mort) return;
      if (m.type === 'image') {
        if (m.gen === gen) { info = m; if (!perdu) R.matiere(m.cellules, m.gen === genVue ? m.lignes : null); genVue = m.gen; const a = derniere; derniere = m.cellules; if (!pret) { pret = true; if (!passage) rayonVu = Math.max(24, m.rayon); } if (a) coureur.envoyer({ type: 'rendre', cellules: a }, [a.buffer]); }
        else coureur.envoyer({ type: 'rendre', cellules: m.cellules }, [m.cellules.buffer]);
      } else if (m.type === 'lu') dire(m.r, m.id);
      else if (attentes[m.id]) { attentes[m.id](m); delete attentes[m.id]; }
    };
    const attentes = {}; let numero = 0;
    const coureur = TRAVAILLEUR.coureur(recevoir, {
      source: TRAVAILLEUR.source({ fabriques: [], amorce: 'const N = (' + CR.floconNoyau.toString() + ')(); const B = N.boucle((m, t) => postMessage(m, t || []), 24); onmessage = (e) => B.handle(e.data);' }),
      repli: (rec) => K.boucle((m) => rec(m), 9), delai: 9000
    });
    const allure = () => (pause || !eveil ? 0 : vitesse * (vite > 0 ? 0.055 : 0.0030));
    let allureDite = -1;
    function semer(o) {
      gen++; graine = o.graine; meteo = o.meteo; pret = false; fini = 0; vite = o.etat ? 0 : (o.jusqu == null ? 0.52 : o.jusqu); allureDite = allure();
      info = { phase: 0, rayon: 0, fini: false, air: { T: -15, sigma: 4 } };
      coureur.demarrer({ type: 'semer', gen, graine, meteo, etat: o.etat || null, allure: allureDite });
    }
    async function ouvrir() {
      const d = CR.floconDepart;
      if (d && typeof DecompressionStream === 'function') try { const o = await gonfler(d.b64); if (!mort && !gen) semer({ graine: d.graine, meteo: d.meteo, etat: { bord: d.bord, pas: d.pas, octets: o } }); return; } catch (e) { console.warn(e); }
      if (!mort && !gen) semer({ graine, meteo });
    }
    ouvrir();

    /* ── le passage d'un flocon au suivant : il s'éloigne et se perd dans le flou ; un germe arrive au même endroit ── */
    function suivant(o) { if (passage) { passage.o = o; return; } passage = { t: 0, etape: 'part', o }; }
    function neuf() { surprise++; const g = (graine * 1103515245 + 12345 + surprise * 7919) >>> 0; return { graine: g, meteo: V.surprise(g), voyage: { id: 'surprise', nom: 'Un ciel inconnu', phrase: '' } }; }

    /* ── la vie ── */
    function vivre(dt) {
      T += dt; calme += dt; moyen = Math.min(1, moyen + dt / 2);
      const lent = ctx.reduit ? 0.3 : 1;
      // passage
      if (passage) {
        passage.t += dt;
        if (passage.etape === 'part') {
          const a = doux(passage.t / 4.2); loin = -420 * a * a; brume = 4.5 * a; presence = 1 - doux((passage.t - 1.6) / 2.4);
          if (passage.t > 4) { voyage = passage.o.voyage || voyage; semer(passage.o); passage = { t: 0, etape: 'vient' }; if (!main) { vue.x = vue.y = 0; vue.zoom = 1; } ctx.emettre('reglages'); }
        } else { loin = 0; if (!pret) passage.t = 0; const a = doux(passage.t / 1.6); presence = a; brume = 2.4 * (1 - a); if (passage.t > 1.6) { passage = null; presence = 1; brume = 0; } }
      } else if (pret && presence < 1) presence = Math.min(1, presence + dt / 0.5);
      if (vite > 0 && info.phase >= vite) vite = 0;
      if (info.fini && pret) { fini += dt; if (renouveler && fini > 26 && !passage && calme > 12 && !pause) suivant(neuf()); }
      // cadrage : l'image suit la taille du cristal
      // (au passage, le regard plonge vers l'endroit où le germe va naître : le velours grandit sans saut)
      const part = passage && passage.etape === 'part', but = part ? (passage.t > 1.2 ? 24 : info.rayon + 6) : pret ? Math.max(20, info.rayon + 6) : rayonVu; rayonVu *= Math.exp(Math.log(but / rayonVu) * (1 - Math.exp(-dt * (part ? 1.5 : 1.1))));
      // le regard : tant que personne ne touche, des plans lents
      if (!main || calme > 50) {
        main = false; const c = (T / 96) % 1, plans = [[0, 1.32, 0.00, 0.00], [0.22, 1.0, 0, 0], [0.42, 1.02, 0, 0], [0.62, 2.3, 0.50, 0.28], [0.80, 1.7, -0.34, 0.40], [1, 1.32, 0, 0]];
        let i = 1; while (c > plans[i][0]) i++; const a = plans[i - 1], b = plans[i], u = doux((c - a[0]) / (b[0] - a[0]));
        const z = Math.exp(mele(Math.log(a[1]), Math.log(b[1]), u)), kk = 1 - Math.exp(-dt * 0.8 * lent), pet = ctx.reduit ? 0 : 1;
        vue.zoom += ((pet ? z : 1) - vue.zoom) * kk; vue.x += (mele(a[2], b[2], u) * pet - vue.x) * kk; vue.y += (mele(a[3], b[3], u) * pet - vue.y) * kk;
      }
      const s = 1 - Math.exp(-dt * 7); cam.zoom += (vue.zoom - cam.zoom) * s; cam.x += (vue.x - cam.x) * s; cam.y += (vue.y - cam.y) * s;
      // la lampe : un tour en 80 s, basse ; le doigt la tient, elle repart de là où on l'a laissée
      if (lampe.libre > 0) lampe.libre -= dt; else { lampe.az += dt * lent * (TAU / 80) * (0.75 + 0.45 * Math.sin(T * 0.21)); lampe.el += (0.27 + 0.085 * Math.sin(T * 0.13) - lampe.el) * (1 - Math.exp(-dt * 0.3)); }
      // l'inclinaison respire
      const pa = pente.main ? 0 : 1; if (pa) { const e = 1 - Math.exp(-dt * 0.5); pente.x += (0.20 + 0.09 * Math.sin(T * 0.117) - pente.x) * e; pente.y += (0.16 * Math.sin(T * 0.083 - 0.9) - pente.y) * e; }
      const cible = CR.floconRendu.LUMIERES[lumiere].p, e = 1 - Math.exp(-dt * 2.6); for (let i = 0; i < 3; i++) lum[i] = Math.abs(cible[i] - lum[i]) < 0.004 ? cible[i] : lum[i] + (cible[i] - lum[i]) * e;
    }

    /* ── image ── */
    function vueRendu(w, h, marges) {
      const libre = h - marges.haut - marges.bas, base = 2 * rayonVu / (Math.min(w * 1.0, libre * 0.98) * 0.93), px = base / cam.zoom;
      const ax = pente.x, ay = pente.y, cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay), rz = 0.13;
      // colonnes : axes du flocon ; il penche en arrière (ax) et de côté (ay) ; rz, dans son plan, est donné à la carte de matière
      const m = (v) => { let [x, y, z] = v; [y, z] = [y * cx + z * sx, -y * sx + z * cx]; [x, z] = [x * cy + z * sy, -x * sy + z * cy]; return [x, y, z]; };
      const X = m([1, 0, 0]), Y = m([0, 1, 0]), Z = m([0, 0, 1]);
      const cxM = cam.x * rayonVu, cyM = cam.y * rayonVu, f = m([cxM, cyM, 0]);
      const el = lampe.el, az = lampe.az, lampeV = [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)];
      const q = ctx.qualite.niveau, incline = Math.hypot(ax, ay);
      return {
        px, cam: [f[0], f[1]], pos: [0, 0], decale: [0, (marges.bas - marges.haut) / 2], repere: [...X, ...Y, ...Z], tour: [Math.cos(rz), Math.sin(rz)], lampe: lampeV, lum, t: T, D: 1150, ep: 8.5, zf: f[2], loin, brume, presence,
        ouverture: nettete === 'nette' ? 0 : (q === 'eco' ? 0.03 : 0.04), gros: Math.max(8, w * 0.018), pas: incline > 0.5 ? (q === 'eco' ? 10 : 20) : incline > 0.28 ? (q === 'eco' ? 6 : 10) : 4, couches: 52, ecart: 16, lueur
      };
    }
    function image(t, dt) {
      if (mort || perdu) return; dt = Math.min(dt || 0, 0.5);
      if (ajuster) { ajuster = false; tailler(); }
      if (!pause) vivre(dt); else { calme += dt; cam.zoom += (vue.zoom - cam.zoom) * (1 - Math.exp(-dt * 7)); }
      const al = allure(); if (al !== allureDite) { allureDite = al; coureur.envoyer({ type: 'allure', v: al }); }
      const mg = ctx.marges(); derniereVue = vueRendu(toile.canvas.width, toile.canvas.height, { haut: mg.haut * k, bas: mg.bas * k });
      R.dessiner(derniereVue);
    }
    let ajuster = false, derniereVue = null, dernDpr = 1;
    function tailler() { const r = toile.tailler(L, H, dernDpr, ctx.qualite.echelle * (ctx.qualite.niveau === 'eco' ? 0.8 : 1)); k = r.k; R.taille(r.w, r.h); }
    const retirer = ctx.qualite.ecouter ? ctx.qualite.ecouter(() => { ajuster = true; }) : null;

    /* ── gestes : un doigt tient la lampe ; deux doigts déplacent et approchent ; un toucher lit la branche ── */
    const doigts = new Map(); let bas = null;
    const local = (e) => { const r = hote.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    function versCellule(x, y) {
      const v = derniereVue; if (!v) return null; const w = toile.canvas.width, h = toile.canvas.height, m = v.repere;
      const ex = (x * k - w / 2 - v.decale[0]) * v.px, ey = (h / 2 - y * k - v.decale[1]) * v.px, d = [ex, ey, -v.D], O = [v.cam[0], v.cam[1], v.D];
      const s = (a, i) => a[0] * m[i] + a[1] * m[i + 1] + a[2] * m[i + 2], t = -s(O, 6) / s(d, 6); const X = s(O, 0) + t * s(d, 0), Y = s(O, 3) + t * s(d, 3), [c, n] = v.tour; return [X * c + Y * n, Y * c - X * n];
    }
    toile.canvas.addEventListener('pointerdown', (e) => { try { toile.canvas.setPointerCapture(e.pointerId); } catch (x) { /* pointeur déjà levé */ } const p = local(e); doigts.set(e.pointerId, { p, d: p, t: e.timeStamp }); calme = 0; bas = doigts.size === 1 ? { p, t: e.timeStamp, bouge: false } : null; });
    toile.canvas.addEventListener('pointermove', (e) => {
      const q = doigts.get(e.pointerId); if (!q) return; const p = local(e), dx = p[0] - q.p[0], dy = p[1] - q.p[1]; calme = 0;
      if (doigts.size === 1) {
        if (bas && Math.hypot(p[0] - bas.p[0], p[1] - bas.p[1]) > 9) bas.bouge = true;
        if (!bas || bas.bouge) { const c = Math.min(L, H); lampe.az += (-dy * Math.cos(lampe.az) - dx * Math.sin(lampe.az)) / c * 3.2; const vers = (dx * Math.cos(lampe.az) - dy * Math.sin(lampe.az)) / c; lampe.el = borne(lampe.el - vers * 0.8, 0.12, 0.95); lampe.libre = 9; }
      } else if (doigts.size === 2) {
        const a = [...doigts.values()].filter((x) => x !== q)[0], d0 = Math.hypot(q.p[0] - a.p[0], q.p[1] - a.p[1]), d1 = Math.hypot(p[0] - a.p[0], p[1] - a.p[1]);
        main = true; if (d0 > 8) vue.zoom = borne(vue.zoom * d1 / d0, 0.7, 14); const c = (derniereVue ? derniereVue.px * k : 1) / rayonVu; vue.x = borne(vue.x - dx / 2 * c, -1.1, 1.1); vue.y = borne(vue.y + dy / 2 * c, -1.1, 1.1);
      }
      q.p = p;
    });
    const lever = (e) => { const q = doigts.get(e.pointerId); if (!q) return; doigts.delete(e.pointerId); if (e.type === 'pointerup' && bas && !bas.bouge && e.timeStamp - bas.t < 450) toucher(bas.p); bas = null; };
    for (const n of ['pointerup', 'pointercancel']) toile.canvas.addEventListener(n, lever);
    toile.canvas.addEventListener('wheel', (e) => { e.preventDefault(); main = true; calme = 0; vue.zoom = borne(vue.zoom * Math.exp(-e.deltaY * 0.0015), 0.7, 14); }, { passive: false });
    let lu = null;
    function toucher(p) { const c = versCellule(p[0], p[1]); if (!c) return; lu = p; ctx.son.jouer('touche', { force: 0.3 }); coureur.envoyer({ type: 'lire', id: ++numero, x: c[0], y: c[1] }); }
    let effacer = 0;
    function dire(r) {
      clearTimeout(effacer); if (!r || !lu) { etiquette.style.opacity = 0; lueur = 0; return; }
      const f = K.decrire(r.T, r.sigma); etiquette.innerHTML = '<b>' + N.nombre(r.T, 0.1).replace('-', '−') + ' °C</b> · ' + (r.sigma < 15 ? 'air presque sec' : r.sigma < 30 ? 'un peu de vapeur' : 'beaucoup de vapeur') + '<br>née à ' + Math.round(r.phase * 100) + ' % du voyage · ' + (FORMES[f] || '');
      etiquette.hidden = false; const x = borne(lu[0] + 16, 12, L - 240), y = borne(lu[1] - 58, ctx.marges().haut + 8, H - ctx.marges().bas - 60); etiquette.style.transform = 'translate(' + x + 'px,' + y + 'px)'; etiquette.style.opacity = 1;
      R.choisir(Math.max(0, r.phase - 0.012), r.phase + 0.012); lueur = 1; effacer = setTimeout(() => { etiquette.style.opacity = 0; lueur = 0; R.choisir(2, -1); }, 5200);
    }

    const api = {
      taille(l, h, dpr) { L = l; H = h; dernDpr = dpr || 1; tailler(); },
      image,
      actif(oui) { eveil = !!oui; coureur.envoyer({ type: 'veille', oui: !eveil }); },
      pause(oui) { pause = !!oui; }, enPause: () => pause,
      recommencer() { suivant({ graine, meteo, voyage }); },
      actions: () => ['velours', 'couleurs', 'clair'].map((id) => ({ id, nom: SOMMAIRE[id], actif: lumiere === id })).concat([{ id: 'semer', nom: 'Semer' }]),
      action(id) { if (id === 'semer') { calme = 0; suivant(neuf()); } else api.regler('lumiere', id); },
      reglages: () => [
        { cle: 'lumiere', nom: 'Lumière', type: 'choix', valeur: lumiere, options: Object.keys(SOMMAIRE).map((id) => ({ id, nom: SOMMAIRE[id] })), groupe: 'matiere' },
        { cle: 'vitesse', nom: 'Croissance', type: 'curseur', min: 0, max: 8, pas: 0.5, valeur: vitesse, unite: '×', groupe: 'temps' },
        { cle: 'nettete', nom: 'Mise au point', type: 'choix', valeur: nettete, options: [{ id: 'photo', nom: 'Photographie' }, { id: 'nette', nom: 'Tout net' }], groupe: 'avance' },
        { cle: 'renouveler', nom: 'Un autre flocon ensuite', type: 'bascule', valeur: renouveler, groupe: 'avance' }
      ],
      regler(c, v) { if (c === 'lumiere' && SOMMAIRE[v]) { lumiere = v; ctx.emettre('reglages'); } else if (c === 'vitesse') vitesse = borne(+v || 0, 0, 12); else if (c === 'nettete') nettete = v; else if (c === 'renouveler') renouveler = !!v; },
      prereglages: () => V.liste.map((v) => ({ id: v.id, nom: v.nom, phrase: v.phrase })).concat([{ id: 'surprise', nom: 'Un ciel inconnu', phrase: 'Un voyage tiré au hasard.' }]),
      appliquer(id) { const v = V.liste.find((x) => x.id === id); calme = 0; suivant(v ? { graine: v.graine, meteo: v.meteo, voyage: v } : neuf()); },
      legende() {
        const a = info.air || {}, f = K.decrire(a.T, a.sigma);
        return { titre: voyage.nom, texte: f === 'colonnes' ? 'Ici naîtraient des colonnes, que ce modèle plat ne sait pas faire : il montre la plaque équivalente.' : info.fini ? 'Il s’est posé. Déplace la lampe avec le doigt.' : 'Il traverse un air à ' + N.nombre(a.T || 0, 1).replace('-', '−') + ' °C, ' + (a.sigma < 15 ? 'presque sec : des facettes.' : a.sigma < 30 ? 'un peu humide : des éventails.' : 'très humide : des branches.') };
      },
      etat: () => ({ v: 1, banc: 'flocon', graine, meteo, voyage: voyage.id, phase: info.phase, lumiere, nettete, vitesse, renouveler, lampe: [lampe.az, lampe.el] }),
      restaurer(e) { if (!e) return; if (e.lumiere) api.regler('lumiere', e.lumiere); if (e.nettete) nettete = e.nettete; if (e.vitesse != null) vitesse = e.vitesse; if (e.renouveler != null) renouveler = !!e.renouveler; if (e.lampe) { lampe.az = e.lampe[0]; lampe.el = e.lampe[1]; } if (e.meteo && (e.graine !== graine || JSON.stringify(e.meteo) !== JSON.stringify(meteo))) { voyage = V.liste.find((x) => x.id === e.voyage) || { id: 'garde', nom: 'Le flocon gardé', phrase: '' }; semer({ graine: e.graine, meteo: e.meteo, jusqu: e.phase }); } },
      doux(oui) { ctx.reduit = !!oui; },
      ouvrirSur() { },
      async photo(largeur) {
        const c = document.createElement('canvas'), l = Math.min(largeur || 2048, 2048), h = Math.round(l * H / L), X = R.contexte(), w0 = toile.canvas.width, h0 = toile.canvas.height; c.width = l; c.height = h;
        R.taille(l, h); const cb = X.cible(l, h, { format: 'rgba8' }), mg = ctx.marges(); R.dessiner(vueRendu(l, h, { haut: mg.haut * l / L, bas: mg.bas * l / L }), cb);
        const o = X.lire(cb), im = new ImageData(l, h); for (let y = 0; y < h; y++) im.data.set(o.subarray((h - 1 - y) * l * 4, (h - y) * l * 4), y * l * 4);
        X.liberer(cb); R.taille(w0, h0); c.getContext('2d').putImageData(im, 0, 0); return c;
      },
      detruire() { mort = true; clearTimeout(effacer); if (retirer) retirer(); coureur.detruire(); R.detruire(); toile.canvas.remove(); etiquette.remove(); },
      // essais
      _: { info: () => info, lampe, vue, cam, pente, poser(o) { if (o.zoom) { vue.zoom = cam.zoom = o.zoom; } if (o.x != null) vue.x = cam.x = o.x; if (o.y != null) vue.y = cam.y = o.y; if (o.az != null) { lampe.az = o.az; lampe.libre = 1e9; } if (o.el != null) lampe.el = o.el; if (o.px != null) { pente.x = o.px; pente.main = true; } if (o.py != null) pente.y = o.py; if (o.lumiere) { api.regler('lumiere', o.lumiere); lum = CR.floconRendu.LUMIERES[o.lumiere].p.slice(); } main = true; calme = 0; }, R, semer, suivant, pret: () => pret }
    };
    return api;
  }

  CR.bancs.flocon = { id: 'flocon', nom: 'Le flocon', phrase: 'Un cristal de neige qui pousse, et le ciel qu’il raconte.', creer };
})(window.CR);
