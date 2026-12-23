/* L'Auberge · « Le bal des apparences » : huit à dix minutes où l'auberge se montre toute seule.
   Le soir tombe, le vestibule s'éclaire, on passe de pièce en pièce : l'illusion, sa révélation, un repos ; à la fin le masque
   suit des yeux et les bougies s'éteignent une à une. Aucune coupe sèche : la caméra du vestibule et un grand cadre font
   les passages. Un toucher suspend tout (le temps s'arrête, la pièce reste manipulable). Barre et titres : brique voyage.
   La pièce montrée est la vraie : le bal ne fait qu'appeler le contrat des bancs. */
(function (AU) {
  'use strict';
  const N = AU.noyau, el = N.el, TAU = Math.PI * 2;
  const SERIF = "'Voyages Serif', Georgia, serif";
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const doux = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const PORTES = ['voyageurs', 'masque', 'photographe', 'miroir', 'escalier', 'silhouettes', 'oubli', 'atelier'];
  /* une pièce encore à l'ouvrage se met ici : son étape est alors sautée */
  const EN_ATTENTE = [];

  const agir = (i, id) => i.agir && i.agir(id);
  const actif = (i, id) => !!(i.actions && (i.actions().find((a) => a.id === id) || {}).actif);
  const lancerAnnonce = () => { const b = document.querySelector('.au-annonce:not(.au-en-cours) .au-fort'); b && b.click(); };
  /* un tableau mouvant a été annoncé au départ du bal : son voile se lève derrière le cadre */
  const tableau = (id) => ({ banc: 'galerie', pret: () => !!AU.illusions[id], entree: (i) => { i.appliquer(id); lancerAnnonce(); i.reveler(false); } });

  /* les étapes : durée en secondes, et les gestes faits à la place du visiteur (secondes après l'ouverture) */
  const ETAPES = [
    { id: 'soir', titre: 'Le soir tombe', sous: 'Une à une, les fenêtres de l’auberge s’allument', duree: 26, banc: 'vestibule', soir: true },
    { id: 'entree', titre: 'Le vestibule', sous: 'Ce tableau est immobile. Regarde autour de lui.', duree: 30, banc: 'vestibule',
      entree: (i) => { i.vue('hall'); i.moteur && i.moteur.rallumer && i.moteur.rallumer(); },
      actes: [[11, (i) => i.vue('tableau')], [24, (i) => i.vue('hall')]] },
    { id: 'voyageurs', titre: 'La chambre aux deux voyageurs', sous: 'Ils ont la même taille', duree: 60, banc: 'voyageurs',
      entree: (i) => { i.reveler(false); },
      actes: [[7, (i) => agir(i, 'echanger')], [19, (i) => agir(i, 'echanger')], [29, (i) => i.reveler(true)], [37, (i) => { if (!actif(i, 'etalons')) agir(i, 'etalons'); }], [49, (i) => { if (actif(i, 'etalons')) agir(i, 'etalons'); i.reveler(false); }]] },
    Object.assign({ id: 'echiquier', titre: 'L’échiquier à la chandelle', sous: 'A et B : lequel est le plus sombre ?', duree: 38, actes: [[16, (i) => i.reveler(true)], [30, (i) => i.reveler(false)]] }, tableau('echiquier')),
    Object.assign({ id: 'kanizsa', titre: 'Les trois lunes', sous: 'Une forme que personne n’a peinte', duree: 32, actes: [[16, (i) => i.reveler(true)], [26, (i) => i.reveler(false)]] }, tableau('kanizsa')),
    { id: 'silhouettes', titre: 'Le théâtre des points', sous: 'Treize lanternes. Qui marche ?', duree: 44, banc: 'silhouettes',
      entree: (i) => { i.recommencer(); i.appliquer('danse'); },
      actes: [[7, (i) => agir(i, 'jouer')], [22, (i) => i.reveler(true)], [32, (i) => agir(i, 'desync')], [39, (i) => agir(i, 'desync')]], sortie: (i) => i.recommencer(), mouvement: true },
    Object.assign({ id: 'girouette', titre: 'La girouette indécise', sous: 'Dans quel sens tourne-t-elle ?', duree: 32, mouvement: true, actes: [[20, (i) => i.reveler(true)]] }, tableau('girouette')),
    Object.assign({ id: 'roseraie', titre: 'La roseraie', sous: 'Promène ton regard : rien ne bouge', duree: 28, mouvement: true, actes: [[18, (i) => i.reveler(true)]] }, tableau('derive')),
    { id: 'oubli', titre: 'La galerie qui oublie', sous: 'Un rideau passe : qu’est-ce qui a changé ?', duree: 42, banc: 'oubli',
      entree: (i) => { i.restaurer({ sc: 'buffet', niveau: 'moyen', graine: 1 + (Date.now() % 900), phase: 'voir' }); },
      actes: [[11, (i) => agir(i, 'rideau')], [27, (i) => i.reveler(true)]] },
    { id: 'photographe', titre: 'Le monde du photographe', sous: 'Une tasse aussi grande qu’une porte', duree: 44, banc: 'photographe', entree: (i) => i.recommencer(), actes: [[18, (i) => i.reveler(true)], [34, (i) => i.reveler(false)]] },
    { id: 'escalier', titre: 'L’escalier que personne ne descend', sous: 'Il monte, et revient à son départ', duree: 44, banc: 'escalier', entree: (i) => i.recommencer(), actes: [[5, (i) => agir(i, 'monter')], [24, (i) => i.reveler(true)], [37, (i) => i.reveler(false)]] },
    { id: 'miroir', titre: 'La table aux miroirs', sous: 'La tache se recompose', duree: 40, banc: 'miroir', entree: (i) => i.recommencer(), sortie: (i) => i.recommencer(), actes: [[16, (i) => i.reveler(true)], [22, (i) => agir(i, 'rayons')], [31, (i) => { agir(i, 'rayons'); i.reveler(false); }]] },
    { id: 'atelier', titre: 'La photographie truquée', sous: 'La tasse et le buste', duree: 30, banc: 'atelier',
      entree: (i) => i.appliquer('t-geant'),
      actes: [[15, (i) => i.restaurer(Object.assign(i.etat(), { mode: 'preuve', vote: 1, preuve: 'vue' }))]], sortie: (i) => i.recommencer() },
    { id: 'masque', titre: 'Le masque te regarde', sous: 'Puis les bougies s’éteignent', duree: 72, banc: 'masque',
      entree: (i) => i.recommencer(),
      actes: [[7, (i) => agir(i, 'passer')], [19, (i) => agir(i, 'passer')], [30, (i) => agir(i, 'tourner')], [39, (i) => agir(i, 'tourner')]],
      suit: (i, t) => eteindre(i, (t - 47) / 7), sortie: (i) => { eteindre(i, -1); i.recommencer(); } },
    { id: 'nuit', titre: 'Bonne nuit', sous: 'Demain, tu te méfieras un peu de tes yeux', duree: 18, banc: 'vestibule', entree: (i) => { i.vue('hall'); i.moteur && i.moteur.rallumer && i.moteur.rallumer(); }, actes: [[6, (i) => i.vue('tableau')]] }
  ];

  /* les bougies du masque, une à une (la dernière reste) ; n < 0 : tout rallumer */
  function eteindre(i, n) {
    const M = i.moteur, f = M && M.scene && M.scene.flammes;
    if (!f || !f.length) return;
    let change = false;
    f.forEach((b, j) => { const e = n >= j + 1 && j < f.length - 1; if (!!b.eteinte !== e) { b.eteinte = e; change = true; } });
    const q = clamp(n / f.length, 0, 1);
    M.dose = n < 0 ? null : [1 - 0.75 * doux(n / 2), 1 - 0.2 * doux(n - 2), 1 - 0.62 * q];
    if (change) { M._allumee = false; M.sale && M.sale(); }
  }

  /* ───── les peintures du bal : le soir sur l'auberge, et le grand cadre des passages ───── */
  function soir(c, W, H, t) {
    const p = doux(t / 24), u = Math.min(W, H), mix = (a, b) => 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * p)).join(',') + ')';
    const ciel = c.createLinearGradient(0, 0, 0, H * 0.72); ciel.addColorStop(0, mix([92, 120, 168], [12, 16, 44])); ciel.addColorStop(0.6, mix([226, 170, 130], [44, 46, 92])); ciel.addColorStop(1, mix([250, 196, 120], [150, 90, 100]));
    c.fillStyle = ciel; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) { const a = clamp(p * 1.6 - 0.5 - (i % 9) * 0.05, 0, 0.9); c.fillStyle = 'rgba(255,244,214,' + a + ')'; c.beginPath(); c.arc((i * 89 % 103) / 103 * W, (i * 37 % 71) / 71 * H * 0.42, u * 0.0022 * (1 + (i % 3) * 0.5), 0, TAU); c.fill(); }
    const sy = H * (0.5 + 0.22 * p), g = c.createRadialGradient(W * 0.2, sy, 0, W * 0.2, sy, u * 0.4); g.addColorStop(0, 'rgba(255,226,160,' + (0.9 - 0.7 * p) + ')'); g.addColorStop(1, 'rgba(255,180,110,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const colline = (y, a, f, coul) => { c.beginPath(); c.moveTo(0, H); for (let i = 0; i <= 30; i++) c.lineTo(W * i / 30, H * (y - a * Math.sin(i / 30 * f + 1) * Math.sin(i / 30 * 2.1 + 0.4))); c.lineTo(W, H); c.fillStyle = coul; c.fill(); };
    colline(0.66, 0.07, 5, mix([110, 104, 140], [34, 34, 70])); colline(0.72, 0.05, 8, mix([70, 66, 96], [20, 20, 44]));
    /* l'auberge */
    const l = Math.min(W * 0.86, H * 0.7), x = (W - l) / 2, sol = H * 0.82, h = l * 0.44, bois = mix([74, 48, 38], [30, 20, 26]);
    c.fillStyle = mix([50, 34, 30], [16, 12, 20]); c.fillRect(x + l * 0.14, sol - h - l * 0.3, l * 0.07, l * 0.2); c.fillRect(x + l * 0.78, sol - h - l * 0.26, l * 0.07, l * 0.18);
    c.fillStyle = bois; c.fillRect(x, sol - h, l, h);
    c.beginPath(); c.moveTo(x - l * 0.05, sol - h); c.lineTo(x + l * 0.22, sol - h - l * 0.2); c.lineTo(x + l * 0.78, sol - h - l * 0.2); c.lineTo(x + l * 1.05, sol - h); c.closePath(); c.fillStyle = mix([112, 56, 44], [42, 24, 34]); c.fill();
    c.beginPath(); c.moveTo(x + l * 0.36, sol - h); c.lineTo(x + l * 0.5, sol - h - l * 0.27); c.lineTo(x + l * 0.64, sol - h); c.closePath(); c.fillStyle = bois; c.fill();
    c.strokeStyle = mix([150, 110, 80], [64, 44, 46]); c.lineWidth = l * 0.008; for (let i = 0; i <= 6; i++) { c.beginPath(); c.moveTo(x + l * i / 6, sol - h); c.lineTo(x + l * i / 6, sol); c.stroke(); } c.beginPath(); c.moveTo(x, sol - h * 0.5); c.lineTo(x + l, sol - h * 0.5); c.stroke();
    let n = 0;
    const fenetre = (fx, fy, fl, fh) => {
      const a = doux((t - 3 - (n++ * 7 % 13) * 1.45) / 1.6);
      c.fillStyle = mix([80, 70, 92], [26, 24, 48]); c.fillRect(fx, fy, fl, fh);
      if (a > 0) { const q = c.createRadialGradient(fx + fl / 2, fy + fh / 2, 0, fx + fl / 2, fy + fh / 2, fl * 2.2); q.addColorStop(0, 'rgba(255,190,90,' + 0.42 * a + ')'); q.addColorStop(1, 'rgba(255,170,80,0)'); c.fillStyle = q; c.fillRect(fx - fl * 2, fy - fl * 2, fl * 5, fh + fl * 4); c.globalAlpha = a; c.fillStyle = '#ffcf72'; c.fillRect(fx, fy, fl, fh); c.globalAlpha = 1; }
      c.fillStyle = '#2a1a18'; c.fillRect(fx + fl / 2 - l * 0.003, fy, l * 0.006, fh); c.fillRect(fx, fy + fh * 0.45, fl, l * 0.006);
    };
    for (let i = 0; i < 6; i++) fenetre(x + l * (0.045 + i / 6), sol - h * 0.9, l * 0.075, h * 0.28);
    for (let i = 0; i < 6; i++) if (i !== 2 && i !== 3) fenetre(x + l * (0.045 + i / 6), sol - h * 0.4, l * 0.075, h * 0.28);
    fenetre(x + l * 0.465, sol - h - l * 0.14, l * 0.07, l * 0.08);
    const porte = doux((t - 18) / 3); c.fillStyle = '#20120c'; c.beginPath(); c.roundRect(x + l * 0.43, sol - h * 0.42, l * 0.14, h * 0.42, [l * 0.07, l * 0.07, 0, 0]); c.fill();
    if (porte > 0) { c.fillStyle = 'rgba(255,196,96,' + porte + ')'; c.fillRect(x + l * (0.5 - 0.035 * porte), sol - h * 0.34, l * 0.07 * porte, h * 0.34); c.beginPath(); c.moveTo(x + l * 0.465, sol); c.lineTo(x + l * 0.535, sol); c.lineTo(x + l * 0.66, H); c.lineTo(x + l * 0.34, H); c.fillStyle = 'rgba(255,186,90,' + 0.2 * porte + ')'; c.fill(); }
    c.fillStyle = mix([58, 48, 56], [14, 12, 24]); c.fillRect(0, sol, x + l * 0.34, H - sol); c.fillRect(x + l * 0.66, sol, W - x - l * 0.66, H - sol); c.fillRect(x + l * 0.34, sol, l * 0.32, (H - sol) * 0.02);
    for (let i = 0; i < 10; i++) { const q = ((t * 0.06 + i / 10) % 1); c.fillStyle = 'rgba(210,200,220,' + 0.16 * (1 - q) + ')'; c.beginPath(); c.arc(x + l * (0.175 + 0.06 * Math.sin(q * 5 + i) + q * 0.1), sol - h - l * (0.32 + q * 0.3), l * (0.012 + q * 0.05), 0, TAU); c.fill(); }
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#f7e2b0'; c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = u * 0.03;
    c.font = Math.round(u * 0.07) + 'px ' + SERIF; c.fillText('L’Auberge des témoins', W / 2, H * 0.17); c.fillText('incompatibles', W / 2, H * 0.17 + u * 0.085);
    c.font = 'italic ' + Math.round(u * 0.042) + 'px ' + SERIF; c.fillText('Le bal des apparences', W / 2, H * 0.17 + u * 0.17); c.shadowBlur = 0;
  }
  let fondMur = null;
  /* k = 0 : la pièce en plein écran ; k = 1 : elle a disparu derrière un tableau encadré qui annonce la suivante */
  function passage(c, W, H, k, titre) {
    if (k <= 0) return;
    const u = Math.min(W, H), a = doux(k / 0.62), b = doux((k - 0.62) / 0.38);
    const pl = Math.min(W * 0.74, H * 0.8), ph = pl * 0.66, e = u * 0.34 * (1 - a) + u * 0.04;
    const x = -e + (W / 2 - pl / 2 + e) * a, y = -e + (H * 0.44 - ph / 2 + e) * a, l = W + 2 * e + (pl - W - 2 * e) * a, h = H + 2 * e + (ph - H - 2 * e) * a;
    const F = u * 0.055, mur = AU.pretes && AU.pretes['au-tx-papier'];
    if (mur && (!fondMur || fondMur.u !== u)) { const t = document.createElement('canvas'); t.width = t.height = Math.round(u * 0.6); t.getContext('2d').drawImage(mur, 0, 0, t.width, t.height); fondMur = { u, t }; }
    c.save(); c.beginPath(); c.rect(0, 0, W, H); c.rect(x, y, l, h); c.clip('evenodd');
    c.fillStyle = fondMur ? c.createPattern(fondMur.t, 'repeat') : '#2e3a2a'; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(16,8,4,.45)'; c.fillRect(0, 0, W, H);
    const lu = c.createRadialGradient(W / 2, y - F * 2, 0, W / 2, y, Math.max(W, H) * 0.6); lu.addColorStop(0, 'rgba(255,195,115,.45)'); lu.addColorStop(1, 'rgba(255,170,80,0)'); c.fillStyle = lu; c.fillRect(0, 0, W, H);
    c.restore();
    const or = c.createLinearGradient(x - F, y - F, x + l + F, y + h + F); [[0, '#f8e2a4'], [0.2, '#a87a32'], [0.45, '#ecc878'], [0.7, '#6e4a18'], [1, '#d8ac5a']].forEach((s) => or.addColorStop(s[0], s[1]));
    c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = F; c.shadowOffsetY = F * 0.4; c.lineWidth = F; c.strokeStyle = or; c.strokeRect(x - F / 2, y - F / 2, l + F, h + F); c.restore();
    c.lineWidth = F * 0.14; c.strokeStyle = 'rgba(40,22,4,.75)'; c.strokeRect(x - F * 0.72, y - F * 0.72, l + F * 1.44, h + F * 1.44); c.strokeStyle = 'rgba(255,240,190,.7)'; c.strokeRect(x - F * 0.24, y - F * 0.24, l + F * 0.48, h + F * 0.48);
    if (b > 0) {
      c.save(); c.globalAlpha = b; c.beginPath(); c.rect(x, y, l, h); c.clip();
      const g = c.createRadialGradient(x + l / 2, y + h * 0.3, 0, x + l / 2, y + h / 2, l * 0.8); g.addColorStop(0, '#6a4632'); g.addColorStop(1, '#23140e'); c.fillStyle = g; c.fillRect(x, y, l, h);
      const fx = x + l / 2, fy = y + h * 0.33; const lu = c.createRadialGradient(fx, fy, 0, fx, fy, h * 0.4); lu.addColorStop(0, 'rgba(255,200,110,.8)'); lu.addColorStop(1, 'rgba(255,170,80,0)'); c.fillStyle = lu; c.fillRect(x, y, l, h);
      c.fillStyle = '#e9d6ac'; c.fillRect(fx - h * 0.018, fy, h * 0.036, h * 0.14); c.fillStyle = '#fff0c0'; c.beginPath(); c.moveTo(fx, fy - h * 0.12); c.bezierCurveTo(fx + h * 0.05, fy - h * 0.05, fx + h * 0.035, fy, fx, fy); c.bezierCurveTo(fx - h * 0.035, fy, fx - h * 0.05, fy - h * 0.05, fx, fy - h * 0.12); c.fill();
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#f4dfae'; let t = h * 0.12; c.font = t + 'px ' + SERIF; while (c.measureText(titre).width > l * 0.9) { t *= 0.94; c.font = t + 'px ' + SERIF; } c.fillText(titre, x + l / 2, y + h * 0.72);
      c.restore();
    }
  }

  const DUREES = [['court', 'Court', 0.8], ['normal', 'Normal', 1], ['long', 'Long', 1.3]];
  let courant = null;
  const prete = (e, o) => !EN_ATTENTE.includes(e.banc) && !!AU.bancs[e.banc] && (!e.pret || e.pret()) && !(o && o.fixe && e.mouvement);

  AU.bal = {
    ETAPES, EN_ATTENTE,
    get actif() { return !!courant; },
    get suspendu() { return !!courant && courant.suspendu; },
    get courant() { return courant; },
    etapes: (o) => ETAPES.filter((e) => prete(e, o) && !(o && o.sans && o.sans.includes(e.id))),
    /* la feuille du départ : annonce, tableaux, durée, mouvement */
    proposer(app) {
      const d = el('div', 'au-bal-choix'), sans = new Set();
      let duree = 'normal', fixe = !!app.ctx.reduit;
      const rendre = () => {
        d.innerHTML = '';
        d.appendChild(el('p', '', 'L’auberge se montre toute seule. Un toucher suspend tout pour regarder de près.'));
        d.appendChild(el('p', 'au-bal-avis', fixe ? 'Sans mouvement : les tableaux qui bougent sont laissés de côté.' : 'Quelques images bougent ou semblent tourner (la girouette, la roseraie, les points) : quelques secondes chacune, jamais de flash.'));
        const liste = el('div', 'au-bal-liste');
        for (const e of ETAPES) {
          if (!prete(e, { fixe }) || e.id === 'soir' || e.id === 'nuit') continue;
          const b = el('button', 'au-puce', N.esc(e.titre), { type: 'button', 'aria-pressed': String(!sans.has(e.id)) });
          b.onclick = () => { sans.has(e.id) ? sans.delete(e.id) : sans.add(e.id); rendre(); }; liste.appendChild(b);
        }
        d.appendChild(liste);
        const rang = el('div', 'au-bal-rang');
        for (const [id, nom, f] of DUREES) { const s = AU.bal.etapes({ fixe, sans: [...sans] }).reduce((a, e) => a + e.duree * f, 0); const b = el('button', 'au-puce', nom + ' · ' + Math.round(s / 60) + ' min', { type: 'button', 'aria-pressed': String(duree === id) }); b.onclick = () => { duree = id; rendre(); }; rang.appendChild(b); }
        d.appendChild(rang);
        const m = el('button', 'au-puce', 'Sans mouvement', { type: 'button', 'aria-pressed': String(fixe) }); m.onclick = () => { fixe = !fixe; rendre(); }; d.appendChild(m);
        const go = el('button', 'au-puce au-fort', 'Commencer le bal', { type: 'button' }); go.onclick = () => { app.ecrin.fermerFeuille(); AU.bal.ouvrir(app, { sans: [...sans], duree, fixe }); }; d.appendChild(go);
      };
      rendre(); app.ecrin.feuille('Le bal des apparences', d);
    },
    ouvrir(app, o) {
      o = o || {};
      if (courant) return courant;
      if (!window.VOYAGE || !window.ETATS) { app.ecrin.toast('Le bal n’est pas disponible ici.'); return null; }
      const f = o.facteur || (DUREES.find((q) => q[0] === o.duree) || DUREES[1])[2], liste = AU.bal.etapes(o);
      const boite = el('div', 'au-bal'), cv = el('canvas'), voile = el('div', 'au-bal-toucher', '', { 'aria-label': 'Toucher pour suspendre' });
      boite.append(cv, voile); document.body.appendChild(boite); document.body.classList.add('au-en-bal');
      const c = cv.getContext('2d'), reduitAvant = app.ctx.reduit;
      if (o.fixe) app.ctx.reduit = true;
      AU.charger && AU.charger(['au-tx-papier']);
      const s = courant = { suspendu: false, index: -1, etape: null, inst: null, t: 0, k: 1, fait: 0, ouvert: false, attente: 0, prec: 0, raf: 0, porte: false, journal: [], calme: 0 };
      let W = 2, H = 2;
      const tailler = () => { const d = Math.min(2, window.devicePixelRatio || 1); W = cv.width = Math.round(innerWidth * d); H = cv.height = Math.round(innerHeight * d); };
      tailler(); window.addEventListener('resize', tailler);
      const quitter = (e) => { if (e && e.sortie && s.inst) { try { e.sortie(s.inst); } catch (x) { console.warn(x); } } app.fermerAnnonce(); };
      const V = window.VOYAGE.creer({
        hote: boite, nom: 'Le bal des apparences', boucle: false, dureeTitre: 6000,
        tableaux: () => liste.map((e) => ({ id: e.id, titre: e.titre, sous: e.sous, etat: {}, fondu: 0, maintien: e.duree * f, style: 'coupe' })),
        appliquer(etat, info) { if (info.index !== s.index) suivant(info.index); s.local = info.local; },
        surFin: () => fermer()
      });
      function suivant(i) {
        quitter(s.etape);
        s.precedente = s.etape; s.index = i; s.etape = liste[i]; s.t = 0; s.fait = 0; s.ouvert = false; s.porte = false; s.attente = 0; s.reprise = false;
        if (s.suspendu) reprendre();
      }
      /* la pièce de l'étape est en place, derrière le cadre */
      function installer() {
        const e = s.etape;
        try {
          app.aller(e.banc); s.inst = app.instance;
          if (o.fixe && s.inst.doux) s.inst.doux(true);
          if (s.inst.reveler && s.inst.revele && s.inst.revele()) s.inst.reveler(false);
          e.entree && e.entree(s.inst);
        } catch (x) { console.warn(x); s.journal.push(e.id + ' : ' + x.message); }
        s.ouvert = true; s.attente = 0;
      }
      const enPlace = () => { const M = s.inst && s.inst.moteur; return !M || M.pret === undefined || (M.pret && (!M.cuite || M.cuite.finie)) || s.attente > 6; };
      function avancer(dt) {
        const e = s.etape; if (!e) return;
        const piece = app.id;
        if (!s.ouvert) {
          /* passage : d'abord la caméra du vestibule vers la bonne porte, puis le cadre se referme */
          if (piece === 'vestibule' && e.banc !== 'vestibule' && PORTES.includes(e.banc) && !o.fixe && !s.porte && app.instance.entrer) { s.porte = true; s.attente = 0; app.instance.entrer(e.banc); }
          s.attente += dt;
          if (s.porte && s.attente < 0.9) { s.k = 0; return; }
          const change = piece !== e.banc || (e.entree && s.precedente && s.index > 0);
          s.k = s.precedente ? Math.min(1, s.k + dt / (s.porte ? 0.55 : 1.5)) : 1;
          if (!change && !e.entree) s.k = 0;
          if (s.k >= 1 || (!change && !e.entree)) installer();
          return;
        }
        if (s.k > 0) {
          s.attente += dt;
          if (enPlace()) s.k = Math.max(0, s.k - dt / 1.6);
          return;
        }
        if (s.viser && s.viser.i === s.index) { s.t = s.viser.t; s.viser = null; } else s.t += dt;
        while (e.actes && s.fait < e.actes.length && s.t >= e.actes[s.fait][0] * f) { try { e.actes[s.fait][1](s.inst); } catch (x) { console.warn(x); s.journal.push(e.id + ' : ' + x.message); } s.fait++; }
        if (e.suit) e.suit(s.inst, s.t / f);
      }
      function image(now) {
        s.raf = requestAnimationFrame(image);
        const dt = s.prec ? Math.min(0.5, (now - s.prec) / 1000) : 0; s.prec = now;
        if (!s.suspendu) avancer(dt);
        /* la barre s'efface quand on contemple ; elle revient dès qu'on suspend */
        s.calme = s.suspendu ? 0 : s.calme + dt; boite.classList.toggle('au-calme', s.calme > 9);
        c.clearRect(0, 0, W, H);
        const e = s.etape; if (!e) return;
        const lever = e.soir ? 1 - doux((s.local - e.duree * f + 3) / 3) : 0;
        passage(c, W, H, s.k, e.titre);
        if (lever > 0) { c.globalAlpha = lever; soir(c, W, H, s.local / f); c.globalAlpha = 1; }
      }
      function suspendre() { if (s.suspendu) return; s.suspendu = true; V.pause(true); boite.classList.add('au-suspendu'); app.ecrin.toast('Tout est suspendu : regarde de près, puis « Reprendre ».'); }
      function reprendre() { s.suspendu = false; V.pause(false); boite.classList.remove('au-suspendu'); }
      voile.addEventListener('pointerup', suspendre);
      s.suspendre = suspendre; s.reprendre = reprendre;
      /* le bouton de la barre commune */
      const bp = boite.querySelector('.voy-pause'); if (bp) bp.onclick = () => (s.suspendu ? reprendre() : suspendre());
      function fermer() {
        if (!courant) return;
        courant = null; cancelAnimationFrame(s.raf); window.removeEventListener('resize', tailler);
        quitter(s.etape); app.ctx.reduit = reduitAvant;
        V.detruire(); boite.remove(); document.body.classList.remove('au-en-bal');
        app.aller('vestibule'); app.recadrer();
      }
      /* aller droit à la seconde T du bal (contrôles) : les gestes déjà dus sont faits à l'ouverture de la pièce */
      s.sauter = (T) => {
        let a = 0, i = 0; while (i < liste.length - 1 && a + liste[i].duree * f <= T) a += liste[i++].duree * f;
        V.demarrer(T); s.viser = { i, t: T - a }; return liste[i].id;
      };
      s.fermer = fermer; s.voyage = V;
      s.raf = requestAnimationFrame(image);
      app.recadrer();
      V.demarrer(0);
      return s;
    }
  };
})(window.AU);
