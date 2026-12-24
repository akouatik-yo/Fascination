/* Le Cristal · le cabinet des plaques : les pièces gardées (CONTRAT.md, 6), la planche de velours avec leurs silhouettes
   exactes, nommer, rouvrir, projeter, photographier. La silhouette vient de la carte de la simulation, jamais d'une photo. */
(function (CR) {
  'use strict';
  const N = CR.noyau, el = N.el, esc = N.esc;
  const TEINTES = { flocon: [214, 236, 255], givre: [196, 224, 250], quartz: [190, 160, 255], cuve: [176, 226, 255], sel: [236, 240, 246], alun: [232, 236, 255], cuivre: [70, 140, 240], bismuth: [230, 190, 150], fluorite: [160, 130, 240], pyrite: [232, 204, 120] };
  const NOMS = { flocon: 'Flocon', givre: 'Givre', quartz: 'Quartz', cuve: 'Cuve', sel: 'Sel', alun: 'Alun', cuivre: 'Sulfate de cuivre', bismuth: 'Bismuth', fluorite: 'Fluorite', pyrite: 'Pyrite' };
  const OU = { flocon: ['flocon', 'flocon'], givre: ['vitre', 'fenetre'], quartz: ['pierre', 'geode'], fluorite: ['pierre', 'fluorite'], pyrite: ['pierre', 'caillou'], cuve: ['cuve', 'cuve'], sel: ['jardin', 'jardin'], alun: ['jardin', 'jardin'], cuivre: ['jardin', 'jardin'], bismuth: ['jardin', 'bismuth'] };

  /* dépôt : en mémoire, doublé dans le coffre (IndexedDB, repli localStorage) sans jamais bloquer */
  let pieces = [], coffre = null, charge = null, suite = 0;
  const ecoutes = new Set();
  const prevenir = () => ecoutes.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
  const ouvrirCoffre = () => {
    if (!coffre && window.COFFRE) { try { coffre = window.COFFRE.creer({ cle: 'cristal', version: 1 }); } catch (e) { coffre = null; } }
    return coffre;
  };
  const P = (CR.plaques = {
    charger() {
      if (charge) return charge;
      const K = ouvrirCoffre();
      charge = !K ? Promise.resolve() : K.liste().then((l) => Promise.all(l.map((x) => K.lire(x.id).then((c) => {
        const p = c && c.donnees;
        if (p && p.carte && !pieces.some((q) => q.id === p.id)) pieces.push(p);
      })))).then(() => { pieces.sort((a, b) => b.date - a.date); prevenir(); }).catch((e) => console.warn('cabinet : ' + e.message));
      return charge;
    },
    ajouter(p) {
      if (!p || !p.carte) return null;
      const q = Object.assign({}, p);
      q.id = q.id || 'p' + Date.now().toString(36) + (suite++).toString(36);
      pieces = [q].concat(pieces.filter((x) => x.id !== q.id));
      garder(q); prevenir();
      return q.id;
    },
    liste: () => pieces.slice(),
    lire: (id) => pieces.find((p) => p.id === id) || null,
    retirer(id) {
      pieces = pieces.filter((p) => p.id !== id);
      const K = ouvrirCoffre(), k = clefs[id];
      if (K && k) K.supprimer(k).catch(() => {});
      delete clefs[id]; prevenir();
    },
    renommer(id, nom) { const p = P.lire(id); if (!p) return; p.nom = String(nom).slice(0, 60) || p.nom; garder(p); prevenir(); },
    ecouter(fn) { ecoutes.add(fn); return () => ecoutes.delete(fn); }
  });
  const clefs = {};
  function garder(p) {
    const K = ouvrirCoffre(); if (!K) return;
    const connu = clefs[p.id] !== undefined ? Promise.resolve(clefs[p.id]) : K.liste().then((l) => { const x = l.find((y) => y.nom && y.nom.endsWith('#' + p.id)); return x ? x.id : null; });
    connu.then((k) => K.sauver(k, p, { nom: p.nom + ' #' + p.id })).then((k) => { clefs[p.id] = k; }).catch((e) => console.warn('cabinet : ' + e.message));
  }

  /* silhouette exacte : la matière là où R > 0, plus pleine où elle est plus épaisse, soulignée à ses bords */
  P.vignette = function (p, cote) {
    const out = document.createElement('canvas'); out.width = out.height = cote || 256;
    let c0;
    try { c0 = N.plaqueLire(p); } catch (e) { return out; }
    const { l, h, rvb } = c0, t = TEINTES[p.type] || TEINTES.flocon;
    const brut = document.createElement('canvas'); brut.width = l; brut.height = h;
    const im = brut.getContext('2d').createImageData(l, h), d = im.data;
    const R = (x, y) => (x < 0 || y < 0 || x >= l || y >= h ? 0 : rvb[(y * l + x) * 3]);
    for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
      const e = R(x, y), i = (y * l + x) * 4;
      if (!e) continue;
      const gx = R(x + 1, y) - R(x - 1, y), gy = R(x, y + 1) - R(x, y - 1);
      const jour = Math.max(0, (gx + gy) / 255), bord = Math.min(1, Math.hypot(gx, gy) / 140);
      const q = 0.5 + 0.34 * (e / 255) + 0.5 * jour + 0.22 * bord;
      d[i] = Math.min(255, t[0] * q); d[i + 1] = Math.min(255, t[1] * q); d[i + 2] = Math.min(255, t[2] * q);
      d[i + 3] = Math.min(255, 110 + e * 0.55 + bord * 90);
    }
    brut.getContext('2d').putImageData(im, 0, 0);
    const c = out.getContext('2d'); c.imageSmoothingQuality = 'high';
    const m = Math.round(out.width * 0.04), k = Math.min((out.width - 2 * m) / l, (out.height - 2 * m) / h);
    c.drawImage(brut, (out.width - l * k) / 2, (out.height - h * k) / 2, l * k, h * k);
    return out;
  };

  /* ── pièces d'exemple, montrées (jamais gardées) tant que le cabinet est vide ── */
  function exemples() {
    const n = 256;
    const tracer = (type, nom, graine, dessin) => {
      const cv = document.createElement('canvas'); cv.width = cv.height = n;
      const c = cv.getContext('2d', { willReadFrequently: true });
      c.fillStyle = '#000'; c.fillRect(0, 0, n, n); c.lineCap = 'round'; c.lineJoin = 'round';
      dessin(c, N.alea(graine));
      const d = c.getImageData(0, 0, n, n).data, e = new Uint8Array(n * n);
      for (let i = 0; i < n * n; i++) e[i] = d[i * 4] > 8 ? d[i * 4] : 0;
      const p = N.plaqueCreer({ type, nom, graine, l: n, h: n, epaisseur: e });
      p.id = 'exemple-' + type; p.essai = true;
      return p;
    };
    const gris = (v) => 'rgb(' + v + ',' + v + ',' + v + ')';
    return [
      tracer('flocon', 'Étoile à six branches', 6, (c, al) => {
        c.translate(128, 128);
        c.fillStyle = gris(190); c.beginPath(); for (let k = 0; k < 6; k++) c.lineTo(30 * Math.cos(k * Math.PI / 3), 30 * Math.sin(k * Math.PI / 3)); c.fill();
        const rameaux = []; for (let i = 0; i < 6; i++) rameaux.push([28 + i * 14, (48 - i * 6) * (0.7 + al() * 0.5)]);
        for (let k = 0; k < 6; k++) {
          c.save(); c.rotate(k * Math.PI / 3);
          c.strokeStyle = gris(170); c.lineWidth = 9; c.beginPath(); c.moveTo(0, 0); c.lineTo(114, 0); c.stroke();
          for (const [x, lg] of rameaux) for (const s of [-1, 1]) { c.lineWidth = 6; c.strokeStyle = gris(140); c.beginPath(); c.moveTo(x, 0); c.lineTo(x + lg * 0.5, s * lg * 0.866); c.stroke(); }
          c.strokeStyle = gris(245); c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(112, 0); c.stroke();
          c.restore();
        }
      }),
      tracer('givre', 'Fougère de la vitre', 12, (c, al) => {
        const branche = (x, y, a, long, ep, niv) => {
          let px = x, py = y, u = a;
          for (let i = 0; i < 10; i++) {
            u += (al() - 0.5) * 0.18 + 0.04;
            const nx = px + Math.cos(u) * long / 10, ny = py + Math.sin(u) * long / 10;
            c.strokeStyle = gris(120 + niv * 50); c.lineWidth = Math.max(0.8, ep * (1 - i / 13));
            c.beginPath(); c.moveTo(px, py); c.lineTo(nx, ny); c.stroke();
            if (niv > 0 && i > 0) for (const s of [-1, 1]) branche(nx, ny, u + s * 0.9, long * 0.36 * (1 - i / 14), ep * 0.55, niv - 1);
            px = nx; py = ny;
          }
        };
        branche(30, 240, -1.05, 230, 7, 2);
      }),
      tracer('quartz', 'Pointe de quartz', 3, (c) => {
        const face = (pts, v) => { c.fillStyle = gris(v); c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.fill(); };
        face([[80, 232], [80, 90], [128, 18], [112, 104], [112, 244]], 130);
        face([[112, 244], [112, 104], [128, 18], [160, 100], [160, 242]], 225);
        face([[160, 242], [160, 100], [128, 18], [182, 86], [182, 230]], 90);
      })
    ];
  }

  /* ── la planche de velours ── */
  P.ouvrirCabinet = function (ctx) {
    const boite = el('div', 'cr-cabinet');
    const nomDate = (p) => new Date(p.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
    let arret = null;
    const fermer = () => { arret && arret(); arret = null; ctx.fermerFeuille(); };
    function planche() {
      boite.innerHTML = '';
      const vraies = P.liste(), l = vraies.length ? vraies : exemples();
      if (!vraies.length) boite.appendChild(el('p', 'cr-cabinet-note', 'Ton cabinet est vide. Voici trois pièces d’exemple : dans chaque expérience, « En plaque » garde la tienne.'));
      const grille = el('div', 'cr-velours');
      l.forEach((p) => {
        const b = el('button', 'cr-piece', '', { type: 'button' });
        b.appendChild(P.vignette(p, 240));
        b.appendChild(el('span', '', '<b>' + esc(p.nom) + '</b><small>' + esc((NOMS[p.type] || p.type) + (p.essai ? ' · exemple' : ' · ' + nomDate(p))) + '</small>'));
        b.addEventListener('click', () => detail(p));
        grille.appendChild(b);
      });
      boite.appendChild(grille);
    }
    function detail(p) {
      boite.innerHTML = '';
      const retour = el('button', 'cr-puce', '‹ La planche', { type: 'button' }); retour.addEventListener('click', planche);
      const fond = el('div', 'cr-velours cr-velours-une'); fond.appendChild(P.vignette(p, 640));
      const nom = el('input', 'cr-cabinet-nom', null, { type: 'text', maxlength: 60, 'aria-label': 'Nom de la pièce' }); nom.value = p.nom;
      if (p.essai) nom.disabled = true;
      nom.addEventListener('change', () => P.renommer(p.id, nom.value.trim()));
      const rang = el('div', 'cr-cabinet-rang');
      const bouton = (t, f) => { const b = el('button', 'cr-puce', t, { type: 'button' }); b.addEventListener('click', f); rang.appendChild(b); return b; };
      const ou = OU[p.type];
      if (ou && p.etat) bouton('Rouvrir', () => { fermer(); ctx.aller(ou[0], ou[1], { etat: p.etat, plaque: p }); });
      bouton('Dans la lanterne', () => { fermer(); ctx.aller('lanterne', 'plaque', p); });
      bouton('Photo', () => {
        const c = document.createElement('canvas'); c.width = c.height = 1200;
        const x = c.getContext('2d'), g = x.createRadialGradient(480, 420, 40, 600, 600, 900);
        g.addColorStop(0, '#1b2750'); g.addColorStop(1, '#05070f'); x.fillStyle = g; x.fillRect(0, 0, 1200, 1200);
        x.drawImage(P.vignette(p, 1120), 40, 30);
        x.fillStyle = '#e9eef7'; x.font = '34px serif'; x.textAlign = 'center'; x.fillText(p.nom, 600, 1170);
        if (window.SOCLE && SOCLE.exporter) SOCLE.exporter(c, 'cristal-' + (p.type || 'plaque') + '.png');
      });
      if (!p.essai) { let sur = false; const r = bouton('Retirer', () => { if (!sur) { sur = true; r.textContent = 'Retirer pour de bon ?'; return; } P.retirer(p.id); planche(); }); }
      boite.append(retour, fond, nom, rang);
    }
    planche();
    ctx.feuille('Le cabinet des plaques', boite);
    P.charger().then(() => { if (boite.isConnected && boite.querySelector('.cr-velours:not(.cr-velours-une)')) planche(); });
  };
})(window.CR);
