/* Le Graveur à deux mains · dessiner à deux : ta main est enregistrée, rejouée en boucle, et tu improvises avec l'autre.
   Global GV.deux. Marche avec tout banc qui offre `mains` (CONTRAT §9) : { noms, lire() → [v0, v1], poser(k, v), tenue(k) }.
   La coquille garde et rejoue ; le banc (la table aux deux fils) exécute. */
(function () {
  'use strict';
  const GV = (globalThis.GV = globalThis.GV || {});
  const HZ = 30, DUREE_MAX = 120;

  function creer(at) {
    const { el, E } = at;
    let prise = null, mode = 'repos', enr = null, tete = 0, a = 0, b = 0, vitesse = 1, qui = 0, acc = 0, garde = 0, glisse = null;
    const mains = () => (at.courant === 'fils' && at.inst() && at.inst().mains) || null;
    const carte = el('div', 'gv-prise', '', { role: 'group', 'aria-label': 'La main enregistrée', hidden: '' });
    const frise = el('canvas', 'gv-frise', null, { 'aria-label': 'Passage rejoué : tire les deux bords' });
    const info = el('div', 'gv-prise-info', ''), rang = el('div', 'gv-prise-rang', '');
    carte.append(info, frise, rang); E.ui.append(carte);

    const bouton = (cls, texte, f, presse) => { const x = el('button', cls, texte, { type: 'button' }); if (presse != null) x.setAttribute('aria-pressed', String(!!presse)); x.addEventListener('click', (ev) => { ev.stopPropagation(); f(x); }); return x; };
    function maj() {
      const m = mains(), voir = !!m && (mode === 'enregistre' || !!prise);
      const avant = E.racine.classList.contains('gv-enprise');
      carte.hidden = !voir; E.racine.classList.toggle('gv-enprise', voir);
      if (avant !== voir) setTimeout(at.mesurer, 0);
      if (!voir) return;
      rang.textContent = '';
      if (mode === 'enregistre') { info.textContent = 'Bouge une poignée, ou les deux, puis appuie sur « Arrêter ».'; return; }
      info.textContent = qui === 2 ? 'Les deux mains sont rejouées : regarde.' : 'Ta main ' + (qui ? 'droite' : 'gauche') + ' est rejouée : improvise avec la ' + (qui ? 'gauche' : 'droite') + '.';
      rang.append(el('span', '', 'Rejouer'));
      [['Gauche', 0], ['Droite', 1], ['Les deux', 2]].forEach(([n, k]) => rang.appendChild(bouton('', n, () => { qui = k; maj(); }, qui === k)));
      rang.appendChild(bouton('gv-vitesse', '×' + String(vitesse).replace('.', ','), () => { const V = [0.5, 0.75, 1, 1.5, 2, 3]; vitesse = V[(V.indexOf(vitesse) + 1) % V.length]; maj(); }));
      rang.appendChild(bouton('', 'Refaire', () => enregistrer()));
      dessiner();
    }
    function dessiner() {
      const l = frise.clientWidth, h = frise.clientHeight; if (!l || !h) return;
      const k = Math.min(2, devicePixelRatio || 1); if (frise.width !== Math.round(l * k)) { frise.width = Math.round(l * k); frise.height = Math.round(h * k); }
      const c = frise.getContext('2d'); c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, l, h);
      const src = mode === 'enregistre' ? enr : prise; if (!src || src.v[0].length < 2) return;
      const n = src.v[0].length, T = mode === 'enregistre' ? Math.max(8, (n - 1) / HZ) : src.duree;
      let lo = 1e9, hi = -1e9; for (const v of src.v) for (const x of v) { if (x < lo) lo = x; if (x > hi) hi = x; }
      if (hi - lo < 20) { const m = (hi + lo) / 2; lo = m - 10; hi = m + 10; }
      ['#e8b866', '#f3e6cc'].forEach((coul, j) => {
        c.strokeStyle = coul; c.lineWidth = 1.6; c.globalAlpha = mode !== 'enregistre' && qui !== 2 && qui !== j ? 0.28 : 1; c.beginPath();
        for (let i = 0; i < n; i++) { const x = 8 + ((i / HZ) / T) * (l - 16), y = h - 6 - ((src.v[j][i] - lo) / (hi - lo)) * (h - 12); if (i) c.lineTo(x, y); else c.moveTo(x, y); }
        c.stroke();
      });
      c.globalAlpha = 1;
      if (mode === 'enregistre') { c.fillStyle = '#ff7a4c'; c.beginPath(); c.arc(8 + (((n - 1) / HZ) / T) * (l - 16), 8, 4, 0, 7); c.fill(); return; }
      const X = (t) => 8 + (t / T) * (l - 16);
      c.fillStyle = 'rgba(12,6,2,.66)'; c.fillRect(0, 0, X(a), h); c.fillRect(X(b), 0, l - X(b), h);
      c.fillStyle = '#e0b061'; for (const t of [a, b]) { c.fillRect(X(t) - 1.5, 0, 3, h); c.beginPath(); c.arc(X(t), h / 2, 7, 0, 7); c.fill(); }
      if (mode === 'rejoue') { c.strokeStyle = '#ff7a4c'; c.lineWidth = 2; c.beginPath(); c.moveTo(X(tete), 0); c.lineTo(X(tete), h); c.stroke(); }
    }
    const tDe = (ev) => { const r = frise.getBoundingClientRect(); return Math.max(0, Math.min(1, (ev.clientX - r.left - 8) / Math.max(1, r.width - 16))) * prise.duree; };
    function viser(ev) { const t = tDe(ev); if (glisse === 'a') a = Math.min(t, b - 0.5); else b = Math.max(t, a + 0.5); a = Math.max(0, a); b = Math.min(prise.duree, b); tete = Math.max(a, Math.min(b, tete)); dessiner(); }
    frise.addEventListener('pointerdown', (ev) => { if (!prise || mode === 'enregistre') return; ev.preventDefault(); const t = tDe(ev); glisse = Math.abs(t - a) < Math.abs(t - b) ? 'a' : 'b'; try { frise.setPointerCapture(ev.pointerId); } catch (e) { /* */ } viser(ev); });
    frise.addEventListener('pointermove', (ev) => { if (glisse) viser(ev); });
    frise.addEventListener('pointerup', () => { glisse = null; }); frise.addEventListener('pointercancel', () => { glisse = null; });

    function enregistrer() {
      const m = mains(); if (!m) return;
      m.arreterDemo && m.arreterDemo();
      prise = null; mode = 'enregistre'; enr = { v: [[], []] }; acc = 1 / HZ; E.reveiller(); maj(); at.majOutils();
    }
    function arreter() {
      if (mode !== 'enregistre') return;
      const n = enr.v[0].length, bouge = enr.v.map((v) => (v.length ? Math.max(...v) - Math.min(...v) : 0));
      if (n < HZ || Math.max(...bouge) < 4) { mode = 'repos'; enr = null; E.toast('Rien n’a bougé : recommence en tirant une poignée.'); maj(); at.majOutils(); return; }
      /* on retire les silences du début et de la fin */
      const immobile = (i, j) => Math.abs(enr.v[0][i] - enr.v[0][j]) < 0.3 && Math.abs(enr.v[1][i] - enr.v[1][j]) < 0.3;
      let d = 0, f = n - 1; while (d < n - HZ && immobile(d, 0)) d++; while (f > d + HZ && immobile(f, n - 1)) f--;
      prise = { v: enr.v.map((v) => v.slice(Math.max(0, d - 2), f + 3)) };
      prise.duree = (prise.v[0].length - 1) / HZ; a = 0; b = prise.duree; qui = bouge[1] > bouge[0] ? 1 : 0; enr = null; mode = 'repos';
      rejouer(); E.toast('Ta main est gardée et rejouée. Prends l’autre !', 3600);
    }
    function rejouer() { if (!prise || !mains()) return; mains().arreterDemo && mains().arreterDemo(); mode = 'rejoue'; tete = a; maj(); at.majOutils(); }
    function stopper() { if (mode === 'rejoue') { mode = 'repos'; maj(); at.majOutils(); } }
    const valeur = (v, t) => { const x = t * HZ, i = Math.max(0, Math.min(v.length - 2, Math.floor(x))), u = Math.max(0, Math.min(1, x - i)); return v[i] + (v[i + 1] - v[i]) * u; };

    at.parImage.push((dt) => {
      const m = mains(); if (!m) return;
      if (mode === 'enregistre') {
        acc += dt;
        while (acc >= 1 / HZ && enr.v[0].length < DUREE_MAX * HZ) { acc -= 1 / HZ; const q = m.lire(); enr.v[0].push(q[0]); enr.v[1].push(q[1]); }
        if (enr.v[0].length >= DUREE_MAX * HZ) arreter();
        garde += dt; if (garde > 1) { garde = 0; E.reveiller(); }
        dessiner();
      } else if (mode === 'rejoue') {
        tete += dt * vitesse; if (tete > b) tete = a + ((tete - a) % Math.max(0.5, b - a));
        const q = m.lire(), doux = 1 - Math.exp(-dt * 16);
        for (const k of [0, 1]) if ((qui === 2 || qui === k) && !m.tenue(k)) m.poser(k, q[k] + (valeur(prise.v[k], tete) - q[k]) * doux);
        if (!carte.hidden && !E.racine.classList.contains('repos')) dessiner();
      }
    });

    return {
      /* le bouton de la rangée : un seul, qui dit ce qu'il fera */
      action() {
        const m = mains(); if (!m) return null;
        if (mode === 'enregistre') return { id: 'enregistrer', nom: 'Arrêter', icone: at.ICONES.arreter, actif: true, agir: arreter };
        if (prise) return { id: 'rejouer', nom: mode === 'rejoue' ? 'Stopper' : 'Rejouer', icone: mode === 'rejoue' ? at.ICONES.arreter : at.ICONES.jouer, agir: mode === 'rejoue' ? stopper : rejouer };
        return { id: 'enregistrer', nom: 'Enregistrer', icone: at.ICONES.enregistrer, agir: enregistrer };
      },
      panneau(t, relire) {
        if (!mains()) return;
        t.appendChild(el('h3', '', 'À deux mains'));
        t.appendChild(el('p', 'gv-explique', '« Enregistrer » garde les mouvements des poignées. Ensuite ta main revient en boucle : choisis le passage, la vitesse, et improvise avec l’autre.'));
        if (prise) { const s = el('div', 'gv-pastilles'); s.appendChild(bouton('', 'Effacer la main enregistrée', () => { prise = null; mode = 'repos'; maj(); relire(); })); t.appendChild(s); }
      },
      enregistrer, arreter, rejouer, stopper,
      quitter() { if (mode === 'enregistre') { enr = null; } mode = 'repos'; carte.hidden = true; E.racine.classList.remove('gv-enprise'); setTimeout(maj, 0); },
      get mode() { return mode; }, get prise() { return prise; },
    };
  }

  GV.deux = { creer };
})();
