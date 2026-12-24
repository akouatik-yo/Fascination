/* Fracas — fc-carnet.js : le carnet de découvertes. Une page dessinée se colle à la première fois ; rien n'est expliqué avant.
 *  FC.carnet(racine, { connues, surChange }) → { decouvre(id) → bool, ouvrir(), fermer(), connues() → [ids], recette(id), ouvert() } */
(function (g) {
  'use strict';
  const FC = (g.FC = g.FC || {});
  const TAU = Math.PI * 2, ENCRE = '#241a22';

  /* ───── les petits dessins à l'encre, dans une case de 100 × 100 ───── */
  const chemin = (x, pts, ferme) => { x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); if (ferme) x.closePath(); };
  const peint = (x, c) => { x.fillStyle = c; x.fill(); x.stroke(); };
  const rond = (x, cx, cy, r, c) => { x.beginPath(); x.arc(cx, cy, r, 0, TAU); if (c) peint(x, c); else x.stroke(); };
  const rect = (x, a, b, w, h, c, r) => { x.beginPath(); x.roundRect(a, b, w, h, r || 4); peint(x, c); };
  const trait = (x, ...p) => { x.beginPath(); for (let i = 0; i < p.length; i += 4) { x.moveTo(p[i], p[i + 1]); x.lineTo(p[i + 2], p[i + 3]); } x.stroke(); };
  const DESSINS = {
    eau(x) { x.beginPath(); x.moveTo(50, 8); x.bezierCurveTo(62, 34, 82, 48, 82, 66); x.arc(50, 64, 32, 0.06, Math.PI - 0.06); x.bezierCurveTo(18, 48, 38, 34, 50, 8); peint(x, '#4fb8e8'); x.strokeStyle = '#fff'; x.beginPath(); x.arc(50, 64, 20, 2.2, 3.3); x.stroke(); },
    feu(x) { x.beginPath(); x.moveTo(50, 6); x.bezierCurveTo(70, 26, 66, 36, 72, 42); x.quadraticCurveTo(80, 38, 80, 28); x.bezierCurveTo(98, 60, 80, 94, 50, 94); x.bezierCurveTo(16, 94, 6, 62, 26, 38); x.quadraticCurveTo(28, 52, 38, 52); x.bezierCurveTo(34, 34, 44, 22, 50, 6); peint(x, '#f0702a'); x.beginPath(); x.moveTo(50, 48); x.bezierCurveTo(70, 66, 68, 88, 50, 88); x.bezierCurveTo(30, 88, 32, 68, 50, 48); peint(x, '#ffd23c'); },
    carton(x) { chemin(x, [[14, 36], [50, 22], [86, 36], [86, 74], [50, 90], [14, 74]], true); peint(x, '#cf9a5a'); chemin(x, [[14, 36], [50, 50], [86, 36]]); x.stroke(); trait(x, 50, 50, 50, 90, 32, 29, 68, 43); },
    vapeur(x) { for (const [a, b, r] of [[32, 66, 20], [58, 68, 22], [70, 46, 16], [44, 44, 20], [55, 26, 14]]) rond(x, a, b, r, '#f4efe6'); },
    electricite(x) { chemin(x, [[58, 4], [22, 56], [44, 56], [34, 96], [80, 40], [56, 40], [72, 4]], true); peint(x, '#ffd92e'); },
    froid(x) { x.strokeStyle = '#2f8fd8'; x.lineWidth = 7; for (let i = 0; i < 6; i++) { x.save(); x.translate(50, 50); x.rotate(i * Math.PI / 3); trait(x, 0, 0, 0, -42, 0, -26, -11, -36, 0, -26, 11, -36); x.restore(); } },
    glace(x) { chemin(x, [[18, 34], [56, 18], [86, 34], [80, 78], [44, 92], [12, 74]], true); peint(x, '#bfeaf8'); chemin(x, [[18, 34], [46, 50], [86, 34]]); x.stroke(); trait(x, 46, 50, 44, 92); x.strokeStyle = '#fff'; trait(x, 24, 46, 24, 66); },
    eponge(x) { rect(x, 14, 30, 72, 48, '#ffd34d', 16); for (const [a, b, r] of [[32, 46, 7], [56, 58, 9], [70, 42, 5], [42, 66, 4]]) rond(x, a, b, r, '#d99a1c'); },
    poudre(x) { rect(x, 24, 30, 52, 60, '#d8302c', 14); trait(x, 24, 46, 76, 46, 24, 74, 76, 74); x.beginPath(); x.moveTo(50, 30); x.quadraticCurveTo(56, 8, 76, 14); x.stroke(); DESSINS_PETIT(x, 'etincelle', 78, 14); },
    sable(x) { x.beginPath(); x.moveTo(8, 86); x.quadraticCurveTo(34, 76, 50, 30); x.quadraticCurveTo(66, 76, 92, 86); x.closePath(); peint(x, '#e8c37a'); for (let i = 0; i < 14; i++) { x.fillStyle = ENCRE; x.fillRect(28 + (i * 37) % 46, 58 + (i * 23) % 24, 3, 3); } },
    tissu(x) { chemin(x, [[34, 14], [66, 14], [90, 32], [78, 48], [70, 42], [70, 88], [30, 88], [30, 42], [22, 48], [10, 32]], true); peint(x, '#d85a6a'); },
    bois(x) { rect(x, 10, 34, 80, 34, '#b5713a', 8); trait(x, 20, 46, 58, 46, 34, 57, 80, 57); rond(x, 72, 46, 5); },
    papier(x) { chemin(x, [[24, 10], [62, 10], [78, 28], [78, 90], [24, 90]], true); peint(x, '#fff6dd'); trait(x, 34, 40, 66, 40, 34, 54, 66, 54, 34, 68, 56, 68); },
    corde(x) { x.lineWidth = 13; x.beginPath(); x.moveTo(18, 12); x.bezierCurveTo(90, 30, 4, 62, 78, 90); x.stroke(); x.strokeStyle = '#d9b06c'; x.lineWidth = 7; x.stroke(); },
    metal(x) { chemin(x, [[12, 38], [66, 38], [90, 30], [88, 46], [68, 56], [62, 68], [74, 84], [26, 84], [38, 68], [32, 56], [12, 38]], true); peint(x, '#9fb0bf'); },
    huile(x) { rect(x, 28, 26, 44, 64, '#6a4a9a', 10); rect(x, 40, 10, 20, 16, '#c9ccd4', 4); x.beginPath(); x.moveTo(50, 44); x.quadraticCurveTo(66, 66, 50, 72); x.quadraticCurveTo(34, 66, 50, 44); peint(x, '#e8c030'); },
    verre(x) { chemin(x, [[24, 14], [76, 14], [68, 52], [56, 60], [56, 80], [70, 88], [30, 88], [44, 80], [44, 60], [32, 52]], true); peint(x, '#c8eef4'); trait(x, 62, 14, 52, 30, 52, 30, 62, 40); },
    colle(x) { x.beginPath(); x.moveTo(12, 46); x.bezierCurveTo(10, 14, 90, 12, 88, 46); x.bezierCurveTo(88, 60, 74, 50, 70, 62); x.bezierCurveTo(68, 92, 54, 92, 54, 64); x.bezierCurveTo(52, 50, 38, 52, 36, 66); x.bezierCurveTo(34, 78, 22, 76, 24, 60); x.bezierCurveTo(24, 52, 12, 58, 12, 46); peint(x, '#8ed62a'); },
    savon(x) { rect(x, 18, 46, 64, 36, '#f7a8c8', 16); for (const [a, b, r] of [[34, 30, 12], [58, 22, 9], [72, 36, 7]]) rond(x, a, b, r, '#e8fbff'); },
    mousse(x) { for (const [a, b, r] of [[30, 68, 20], [62, 72, 18], [72, 50, 15], [44, 48, 22], [56, 30, 13], [28, 40, 11]]) rond(x, a, b, r, '#ffffff'); },
    vent(x) { x.lineWidth = 6; x.beginPath(); x.moveTo(8, 34); x.lineTo(62, 34); x.arc(62, 24, 10, Math.PI / 2, -Math.PI, true); x.moveTo(8, 52); x.lineTo(80, 52); x.arc(80, 66, 14, -Math.PI / 2, Math.PI * 0.8); x.moveTo(14, 70); x.lineTo(50, 70); x.stroke(); },
    aimant(x) { x.beginPath(); x.moveTo(16, 14); x.lineTo(38, 14); x.lineTo(38, 54); x.arc(50, 54, 12, Math.PI, 0, true); x.lineTo(62, 14); x.lineTo(84, 14); x.lineTo(84, 54); x.arc(50, 54, 34, 0, Math.PI); x.closePath(); peint(x, '#d5231c'); rect(x, 16, 14, 22, 16, '#e9eef2', 1); rect(x, 62, 14, 22, 16, '#e9eef2', 1); },
    baudruche(x) { x.beginPath(); x.ellipse(50, 40, 28, 34, 0, 0, TAU); peint(x, '#e23a3a'); chemin(x, [[50, 74], [44, 82], [56, 82]], true); peint(x, '#e23a3a'); x.beginPath(); x.moveTo(50, 82); x.quadraticCurveTo(62, 90, 48, 98); x.stroke(); },
    meca(x) { x.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, r = (i % 4 < 2) ? 40 : 31; const px = 50 + Math.cos(a) * r, py = 50 + Math.sin(a) * r; if (i) x.lineTo(px, py); else x.moveTo(px, py); } x.closePath(); peint(x, '#e2a92c'); rond(x, 50, 50, 12, '#fff3d6'); },
    inconnu(x) { rond(x, 50, 50, 40, '#d9c8a2'); x.fillStyle = ENCRE; x.font = '56px "Bangers",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', 50, 54); },
  };
  function DESSINS_PETIT(x, quoi, a, b) { if (quoi === 'etincelle') for (let i = 0; i < 6; i++) { const t = i * Math.PI / 3; trait(x, a + Math.cos(t) * 4, b + Math.sin(t) * 4, a + Math.cos(t) * 13, b + Math.sin(t) * 13); } }

  function icone(x, nom, a, b, t) {
    x.save(); x.translate(a, b); x.scale(t / 100, t / 100); x.strokeStyle = ENCRE; x.lineWidth = 4.5; x.lineJoin = x.lineCap = 'round';
    (DESSINS[nom] || DESSINS.meca)(x); x.restore();
  }
  /* les croquis peints pour le projet : une planche de 6 × 4 cases de 192 points */
  const PEINTS = { 'eau-eteint': 0, 'eau-carton': 1, trempe: 1, 'eau-gele': 2, 'pris-dans-la-glace': 2, 'eau-vapeur': 3, 'feu-vapeur': 3, 'eponge-boit': 4, 'feu-fond': 5, 'feu-corde': 6, 'feu-meche': 7, 'huile-glisse': 8, 'feu-huile': 9, 'eau-poudre': 10, 'froid-cassant': 11, 'eau-conduit': 12, 'aimant-attire': 13, 'colle-fixe': 14, 'savon-decolle': 15, 'mousse-etouffe': 16, 'vent-attise': 17, 'vent-bougie': 18, 'sable-mouille': 19, 'sable-coule': 20, flotte: 21, 'verre-brise': 22, 'mousse-amortit': 23 };
  let planche = null;
  function peinte() { if (!planche && FC.imagesJeu) { planche = new Image(); planche.src = FC.imagesJeu.carnet; } return planche; }
  // le croquis de la page : le dessin peint s'il existe, sinon ceci + cela, avec des flèches tremblées
  function croquis(c, regle) {
    const x = c.getContext('2d'), w = c.width, h = c.height; x.clearRect(0, 0, w, h);
    if (regle && regle.fusion && FC.machine && FC.machine.peindre) { c.height = 180; c.width = 300; c.classList.add('fc-peint'); if (FC.machine.peindre(regle.fusion, c.getContext('2d'), 60, 0, 180)) return; c.width = w; c.height = h; }
    const k = regle ? PEINTS[regle.id] : null, img = k != null ? peinte() : null;
    if (img) {
      c.height = 200; c.width = 300; c.classList.add('fc-peint');
      const poser = () => c.getContext('2d').drawImage(img, (k % 6) * 192 + 3, Math.floor(k / 6) * 192 + 3, 186, 186, 50, 0, 200, 200);
      if (img.complete && img.naturalWidth) poser(); else img.addEventListener('load', poser, { once: true });
      return;
    }
    const m = (regle && regle.matieres) || ['inconnu'];
    const t = h * 0.78;
    if (m.length >= 2) {
      icone(x, m[0], 8, h * 0.08, t);
      x.strokeStyle = ENCRE; x.lineWidth = 5; x.lineCap = 'round';
      const cx = 8 + t + 14; trait(x, cx, h / 2, cx + 22, h / 2, cx + 11, h / 2 - 11, cx + 11, h / 2 + 11);
      icone(x, m[1], cx + 36, h * 0.08, t);
      const ex = cx + 36 + t + 10; x.beginPath(); x.moveTo(ex, h / 2); x.quadraticCurveTo(ex + 14, h / 2 - 6, ex + 30, h / 2); x.moveTo(ex + 20, h / 2 - 11); x.lineTo(ex + 31, h / 2); x.lineTo(ex + 20, h / 2 + 10); x.stroke();
      x.font = (h * 0.72) + 'px "Bangers","Arial Black",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#d5231c'; x.strokeStyle = ENCRE; x.lineWidth = 6; x.strokeText('!', ex + 56, h / 2 + 4); x.fillText('!', ex + 56, h / 2 + 4);
    } else icone(x, m[0], (w - t) / 2, h * 0.08, t);
  }

  const el = (balise, classe, texte, parent) => { const e = document.createElement(balise); if (classe) e.className = classe; if (texte != null) e.textContent = texte; if (parent) parent.appendChild(e); return e; };
  const regle = (id) => (FC.regle && FC.regle[id]) || (FC.regles || []).find((r) => r.id === id) || null;

  FC.carnet = function (racine, o) {
    o = o || {};
    const vues = new Set(o.connues || []), file = [];
    let page = null, minuterie = 0, livre = null;
    function feuille(r, parent, classe) {
      const f = el('div', 'fc-page ' + (classe || ''), null, parent);
      el('div', 'fc-scotch', null, f);
      el('b', null, r ? r.nom : '???', f);
      const c = el('canvas', null, null, f); c.width = 300; c.height = 92; croquis(c, r);
      if (r) { el('p', 'fc-si', r.si + ' : ' + r.alors, f); el('p', 'fc-phrase', r.phrase, f); }
      return f;
    }
    function suivante() {
      if (page || !file.length) return;
      const r = file.shift();
      page = feuille(r, racine, 'fc-collee');
      el('small', null, 'Nouvelle page du carnet', page);
      if (o.surPage) o.surPage(page);
      const p = page;
      const partir = () => { if (page !== p) return; clearTimeout(minuterie); p.classList.add('fc-part'); page = null; setTimeout(() => { p.remove(); suivante(); }, 380); };
      p.addEventListener('pointerdown', partir);
      minuterie = setTimeout(partir, file.length ? 3200 : 4800);
    }
    peinte();
    const C = {
      decouvre(id) {
        if (!id || vues.has(id)) return false;
        const r = regle(id); if (!r) return false;
        vues.add(id); file.push(r); if (file.length > 4) file.splice(0, file.length - 4);
        if (o.surChange) o.surChange([...vues]);
        suivante();
        return true;
      },
      // une fusion réussie s'écrit aussi dans le carnet
      recette(id) {
        const mu = FC.munitions && FC.munitions[id];
        if (!mu || vues.has('fusion:' + id)) return false;
        vues.add('fusion:' + id); if (o.surChange) o.surChange([...vues]);
        file.push({ nom: mu.nom, si: 'au creuset', alors: mu.effet || '', phrase: mu.caractere ? 'Caractère : ' + mu.caractere + '.' : '', matieres: ['meca'], fusion: id });
        suivante(); return true;
      },
      ouvert: () => !!livre,
      connues: () => [...vues],
      ouvrir() {
        if (livre) return;
        livre = el('div', 'fc-voile', null, racine);
        const b = el('div', 'fc-livre', null, livre);
        const tete = el('header', null, null, b);
        const total = (FC.regles || []).length;
        el('h2', null, 'Le carnet', tete);
        el('span', null, [...vues].filter((v) => !v.startsWith('fusion:')).length + ' découvertes sur ' + total, tete);
        const x = el('button', 'fc-btn', '✕', tete); x.setAttribute('aria-label', 'Fermer'); x.onclick = C.fermer;
        const liste = el('div', 'fc-pages', null, b);
        const connues = (FC.regles || []).filter((r) => vues.has(r.id)), cachees = total - connues.length;
        for (const r of connues) feuille(r, liste);
        for (const v of vues) if (v.startsWith('fusion:')) { const mu = FC.munitions && FC.munitions[v.slice(7)]; if (mu) feuille({ nom: mu.nom, si: 'au creuset', alors: mu.effet || '', phrase: '', matieres: ['meca'], fusion: v.slice(7) }, liste, 'fc-recette'); }
        for (let i = 0; i < Math.min(cachees, 8); i++) feuille(null, liste, 'fc-cachee');
        if (cachees > 8) el('p', 'fc-reste', '… et ' + (cachees - 8) + ' pages encore vierges.', liste);
        livre.addEventListener('pointerdown', (e) => { if (e.target === livre) C.fermer(); });
      },
      fermer() { if (livre) { livre.remove(); livre = null; } },
    };
    return C;
  };
  FC.carnet.icone = icone;
})(typeof window !== 'undefined' ? window : globalThis);
