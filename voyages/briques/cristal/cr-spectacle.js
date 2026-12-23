/* Le Cristal · le spectacle « Un hiver » (brique voyage) : il ne dessine aucun monde, il conduit les bancs. La scène
   suivante est montée, cachée, pendant que la courante vit encore ; on passe de l'une à l'autre par la matière (givre,
   lumière de la lanterne, buée), à l'horloge du voyage (temps réel). Toucher l'écran : pause, puis reprise. */
(function (CR) {
  'use strict';
  const PASSE = 2.4;            // secondes de part et d'autre d'un changement
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));
  const doux = (v) => v * v * (3 - 2 * v);
  const essayer = (f) => { try { return f(); } catch (e) { console.warn('un hiver', e); return null; } };

  /* ── la trame : banc, matière d'arrivée, durée (s), entrer(i, m), actes [[t, f(i, m)]], vivre(i, t, m), dire [[t, phrase]] ── */
  const pierre = (id) => (i) => { i.appliquer(id); };
  const ouvrir = (i) => { if (i._ && !i._.E.ouvert) i.action('ouvrir'); };
  const garder = (i, m) => { Promise.resolve(essayer(() => i.plaque())).then((p) => { if (p) m.plaque = p; }).catch(() => {}); };
  const PARTIES = [
    { id: 'flocon', banc: 'flocon', voile: 'givre', duree: 80,
      entrer(i) { i.regler('lumiere', 'velours'); i.regler('vitesse', 1); i.regler('renouveler', false); i.appliquer('etoile'); },
      actes: [[42, (i) => i.regler('lumiere', 'couleurs')], [62, (i) => i.regler('lumiere', 'velours')], [72, garder]],
      dire: [[3, 'Un flocon pousse, couche après couche.'], [24, 'Chaque branche raconte l’air qu’il a traversé.'], [44, 'Passe une lumière derrière lui, et la glace prend des couleurs.']] },
    { id: 'vitre', banc: 'vitre', voile: 'givre', duree: 82,
      entrer(i) { i.appliquer('aube'); i.regler('vitesse', 3); },
      vivre(i, t) {
        const a = i._; if (!a) return; a.toucher();
        a.v.z = 1 + 0.35 * doux(borne(t / 70, 0, 1)); a.cadrer();
        if (t > 66 && t < 74) a.geste('s', a.v.cx + 40 * Math.sin(t), a.v.cy, 0, 0, 120 + 26 * (t - 66), 1);
      },
      dire: [[3, 'La nuit a dessiné sur la fenêtre.'], [28, 'Le jour monte derrière le givre.'], [66, 'Un souffle suffit à ouvrir la glace.']] },
    { id: 'cuve', banc: 'cuve', voile: 'souffle', duree: 72,
      entrer(i) { i.ouvrirSur('cuve'); i.regler('matiere', 'glace'); i.regler('vitesse', 1); i.recommencer(); },
      actes: [[9, (i) => i.appliquer('trois')], [42, (i) => i.action('thermique')], [60, (i) => i.action('thermique')]],
      quitter(i, m) { if (m.t > 42 && m.t < 60) i.action('thermique'); },
      dire: [[2, 'Cette eau est sous zéro, et pourtant liquide.'], [12, 'Un germe, et elle se décide.'], [43, 'En gelant, elle se réchauffe.']] },
    { id: 'chaufferette', banc: 'cuve', voile: 'souffle', duree: 46,
      entrer(i) { i.ouvrirSur('chaufferette'); i.recommencer(); },
      actes: [[7, (i) => i.declencher && i.declencher()]],
      quitter(i) { i.ouvrirSur('cuve'); },
      dire: [[2, 'Un autre liquide attend son signal.'], [8, 'Un clic, et tout se met à prendre.'], [28, 'Tu pourrais y réchauffer tes mains.']] },
    { id: 'bismuth', banc: 'jardin', voile: 'lumiere', duree: 62,
      entrer(i) { i.ouvrirSur('bismuth'); i.appliquer('naissance'); i.regler('vitesse', 1.5); },
      actes: [[44, (i) => i.appliquer('arcenciel')]],
      dire: [[3, 'Un métal fondu bâtit des escaliers.'], [45, 'Une peau très fine d’oxyde lui donne ses couleurs.']] },
    { id: 'jardin', banc: 'jardin', voile: 'souffle', duree: 46,
      entrer(i) { i.appliquer('trois'); i.regler('vitesse', 3); },
      quitter(i) { i.regler('vitesse', 1); },
      dire: [[3, 'Dans trois verres, l’eau s’en va doucement.'], [22, 'Le cuivre, l’alun et le sel gardent chacun leur forme.']] },
    { id: 'geode', banc: 'pierre', voile: 'lumiere', duree: 72,
      entrer(i) { i.ouvrirSur('caillou'); i.ouvrirSur('geode'); i.action('ouvrir'); },
      actes: [[9, ouvrir], [38, (i) => i.action('pres')], [55, (i) => i.action('dedans')]],
      dire: [[2, 'Un caillou quelconque, fermé depuis très longtemps.'], [11, 'Il s’ouvre.'], [39, 'Tu es le premier à voir ces pointes.'], [56, 'Entre avec la lampe.']] },
    { id: 'fluorite', banc: 'pierre', voile: 'lumiere', duree: 36,
      entrer: pierre('fluorite'), actes: [[5, ouvrir], [17, (i) => i.action('uv')]],
      quitter(i) { if (i._ && i._.E.uv) i.action('uv'); },
      dire: [[3, 'Une cousine range ses cubes violets.'], [18, 'Sous la lampe noire, la fluorite luit.']] },
    { id: 'pyrite', banc: 'pierre', voile: 'lumiere', duree: 26,
      entrer: pierre('pyrite'), actes: [[5, ouvrir]], dire: [[4, 'La pyrite taille seule ses cubes dorés.']] },
    { id: 'noire', banc: 'pierre', voile: 'souffle', duree: 22,
      entrer: pierre('noire'), actes: [[8, ouvrir]], dire: [[3, 'La roche noire']] },
    { id: 'blanche', banc: 'pierre', voile: 'souffle', duree: 22,
      entrer: pierre('blanche'), actes: [[8, ouvrir]], dire: [[3, 'La roche blanche']] },
    { id: 'lanterne', banc: 'lanterne', voile: 'lumiere', duree: 62,
      entrer(i) { i.appliquer('net'); },
      actes: [[5, (i, m) => { if (m.plaque) i.ouvrirSur('plaque', m.plaque); }], [13, (i) => i.action('mur')], [38, (i) => i.action('quartz')]],
      vivre(i, t) { if (t > 16) i.regler('rotation', 9 * Math.sin((t - 16) / 7)); },
      quitter(i) { i.appliquer('net'); },
      dire: [[2, 'Ton flocon devient une plaque de verre.'], [15, 'La lanterne le pose en grand sur le mur.'], [40, 'Une pointe de quartz en fait plusieurs.']] },
    { id: 'retour', banc: 'vitre', voile: 'lumiere', duree: 48,
      entrer(i) { i.regler('vitesse', 3); },
      vivre(i, t) { const a = i._; if (!a) return; a.toucher(); a.v.z = 1.35 - 0.35 * doux(borne(t / 40, 0, 1)); a.cadrer(); },
      quitter(i) { i.regler('vitesse', 1); },
      dire: [[3, 'Te revoilà à la fenêtre.'], [20, 'Cette nuit, le givre écrira autre chose.']] }
  ];

  /* ── la matière qui passe : k = 0 rien, 1 tout est couvert ── */
  function voile(canvas) {
    const g = canvas.getContext('2d'), givre = document.createElement('canvas');
    let l = 0, h = 0, montre = false;
    function peindreGivre() {
      givre.width = l; givre.height = h;
      const c = givre.getContext('2d'), a = CR.noyau.alea(12);
      const fond = c.createLinearGradient(0, 0, l, h); fond.addColorStop(0, '#c4d6ea'); fond.addColorStop(0.5, '#e6eef8'); fond.addColorStop(1, '#a9c1de');
      c.fillStyle = fond; c.fillRect(0, 0, l, h); c.lineCap = 'round';
      /* des plumes courbes parties des bords, à barbes serrées : du givre de vitre, pas des étoiles */
      const plume = (x, y, an, long, courbe, n) => {
        const pas = long / 14;
        for (let k = 0; k < 14; k++) {
          const x1 = x + Math.cos(an) * pas, y1 = y + Math.sin(an) * pas;
          c.lineWidth = Math.max(0.5, n * 1.1 * (1 - k / 16)); c.beginPath(); c.moveTo(x, y); c.lineTo(x1, y1); c.stroke();
          if (n > 1 && k) for (const cote of [-1, 1]) plume(x, y, an + cote * (0.75 + 0.2 * a()), long * 0.24 * (1 - k / 15), courbe * 2.5 * cote, n - 1);
          x = x1; y = y1; an += courbe;
        }
      };
      for (let k = 0; k < 34; k++) {
        const u = a(), bord = k % 4, x = bord === 0 ? 0 : bord === 1 ? l : u * l, y = bord === 2 ? 0 : bord === 3 ? h : u * h;
        const an = [0, Math.PI, Math.PI / 2, -Math.PI / 2][bord] + (a() - 0.5) * 1.5;
        c.strokeStyle = k % 3 ? 'rgba(255,255,255,.6)' : 'rgba(84,116,160,.35)';
        plume(x, y, an, (0.15 + 0.3 * a()) * Math.max(l, h), (a() - 0.5) * 0.11, 2);
      }
    }
    return {
      poser(k, genre, t, calme) {
        if (k < 0.004) { if (montre) { canvas.style.display = 'none'; montre = false; } return; }
        const w = Math.max(2, Math.round(window.innerWidth * 0.5)), ht = Math.max(2, Math.round(window.innerHeight * 0.5));
        if (w !== l || ht !== h) { l = canvas.width = w; h = canvas.height = ht; peindreGivre(); }
        if (!montre) { canvas.style.display = ''; montre = true; }
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, l, h);
        if (calme) { g.globalAlpha = k; g.fillStyle = '#aebfd8'; g.fillRect(0, 0, l, h); return; }
        const R = Math.hypot(l, h) / 2;
        const disque = (x, y, r0, r1, c0, c1) => { const d = g.createRadialGradient(x, y, Math.max(0, r0), x, y, Math.max(1, r1)); d.addColorStop(0, c0); d.addColorStop(1, c1); g.fillStyle = d; g.fillRect(0, 0, l, h); };
        if (genre === 'givre') {                  // il prend par les bords, et fond par le milieu
          g.drawImage(givre, 0, 0);
          if (k < 0.999) { g.globalCompositeOperation = 'destination-in'; const r = R * (1.25 - 1.55 * k); disque(l / 2, h / 2, r, r + R * 0.45, 'rgba(0,0,0,0)', '#000'); }
        } else if (genre === 'lumiere') {          // la flamme grandit jusqu'à tout blanchir, puis se retire
          const x = l * (0.5 + 0.04 * Math.sin(t * 3)), y = h * 0.46, r = R * 1.7 * k;
          disque(x, y, r * 0.35, r + R * 0.2, 'rgba(255,233,190,1)', 'rgba(214,126,52,0)');
          if (k > 0.8) { g.globalAlpha = (k - 0.8) * 5; disque(x, y, 0, R * 1.3, '#ffe3b4', '#c98648'); }
        } else {                                   // la buée d'un souffle
          const a = CR.noyau.alea(5);
          for (let n = 0; n < 16; n++) {
            const x = l * (0.5 + (a() - 0.5) * 1.1 * k), y = h * (0.75 - a() * 0.8 * k), r = R * (0.2 + 0.6 * a()) * k * 1.5;
            disque(x, y, 0, r, 'rgba(214,226,240,' + (0.75 * k).toFixed(3) + ')', 'rgba(214,226,240,0)');
          }
          g.globalAlpha = doux(borne((k - 0.45) / 0.55, 0, 1)); g.fillStyle = '#c3d1e4'; g.fillRect(0, 0, l, h);
        }
      }
    };
  }

  /* api (fournie par la coquille) : E, ctx, id(), instance(), occupe(), aller(id), preparer(id) → instance */
  let V = null;
  function brancher(api) {
    const E = api.E;
    if (!window.VOYAGE || !window.ETATS) return null;
    const couche = CR.noyau.el('div', 'cr-sp'), toile = CR.noyau.el('canvas', 'cr-sp-voile'), ecran = CR.noyau.el('div', 'cr-sp-ecran');
    const leg = CR.noyau.el('div', 'cr-sp-legende', '', { 'aria-live': 'polite' });
    toile.style.display = 'none'; couche.append(ecran, toile, leg); couche.hidden = true; document.body.appendChild(couche);
    const B = voile(toile);
    const lancer = CR.noyau.el('button', 'cr-sp-lancer', '<i></i>Un hiver', { type: 'button', 'aria-label': 'Lancer le spectacle Un hiver (11 minutes)' });
    E.ui.appendChild(lancer);
    let rang = -1, entre = false, inst = null, m = {}, faits = 0, images = 0, tPrec = -1, arrete = false, prete = null, chauffe = 0, avant = 'flocon', fige = 0, leve = 0, hPrec = 0;
    const debuts = []; let total = 0; for (const p of PARTIES) { debuts.push(total); total += p.duree; }

    function sortir() { if (entre && inst && PARTIES[rang].quitter) essayer(() => PARTIES[rang].quitter(inst, m)); entre = false; }
    function pauser(v) { arrete = v; if (inst && inst.pause) essayer(() => inst.pause(v)); leg.classList.toggle('cr-pause', v); }
    function appliquer(_, info) {
      const i = info.index, p = PARTIES[i]; m.t = info.local;
      const stop = info.t === tPrec; tPrec = info.t;
      if (i !== rang) { sortir(); rang = i; faits = 0; images = 0; prete = null; fige = 0; inst = null; }
      if (stop !== arrete && entre) pauser(stop);
      if (!entre) {
        if (api.id() !== p.banc) api.aller(p.banc);
        else if (!api.occupe()) {
          inst = api.instance(); entre = true; arrete = false;
          if (inst.pause) essayer(() => inst.pause(false));
          essayer(() => p.entrer && p.entrer(inst, m));
          essayer(() => api.ctx.fermerFeuille());
        }
      } else {
        images++;
        const actes = p.actes || [];
        while (faits < actes.length && info.local >= actes[faits][0]) { const f = actes[faits++][1]; essayer(() => f(inst, m)); }
        if (!stop && p.vivre) essayer(() => p.vivre(inst, info.local, m));
      }
      /* la scène suivante se monte cachée, puis reçoit quelques images au ralenti : la courante reste vivante */
      const s = PARTIES[i + 1];
      if (s && s.banc !== p.banc && entre && info.local > p.duree - 18 && info.local < p.duree - 3) {
        if (!prete) { prete = api.preparer(s.banc); chauffe = 0; }
        else if (chauffe < 40 && images % 6 === 0) { chauffe++; essayer(() => prete.image(performance.now() / 1000, 0.016)); if (chauffe === 40) essayer(() => prete.actif(false)); }
      }
      /* le voile suit l'horloge ; il reste fermé tant que la scène n'est pas là */
      let k = 0, genre = p.voile;
      if (info.local < PASSE) k = 1 - info.local / PASSE;
      if (s && p.duree - info.local < PASSE) { k = 1 - (p.duree - info.local) / PASSE; genre = s.voile; }
      if (i === 0 && info.local < PASSE) k *= 0.7;
      if (!entre || images < 3) { fige = 1; k = 1; } else if (fige > 0) { fige -= 0.03; k = Math.max(k, fige); }
      /* en pause, un voile ne reste jamais à demi fermé (ou tout bleu) : il se lève en 0,6 s sur la scène, et revient de même */
      const h = performance.now() / 1000, dt = Math.min(0.1, h - hPrec); hPrec = h;
      leve = borne(leve + (stop && entre && images >= 3 ? dt : -dt) / 0.6, 0, 1);
      B.poser(doux(borne(k * 1.08, 0, 1)) * (1 - doux(leve)), genre, info.t, api.ctx.reduit);
      let phrase = ''; for (const d of p.dire) if (info.local >= d[0] && info.local < d[0] + 9) phrase = d[1];
      if (phrase) leg.textContent = phrase;
      leg.classList.toggle('cr-visible', !!phrase);
    }
    V = window.VOYAGE.creer({
      ecrin: E, nom: 'Un hiver', boucle: false, get vitesse() { return CR.spectacle.vitesse || 1; },
      tableaux: () => PARTIES.map((p) => ({ id: p.id, titre: '', etat: { p: p.id }, fondu: 0, maintien: p.duree, style: 'velours' })),
      appliquer,
      surDebut() { avant = api.id(); rang = -1; entre = false; inst = null; m = {}; tPrec = -1; arrete = false; leve = 0; couche.hidden = false; lancer.hidden = true; leg.textContent = ''; document.body.classList.add('cr-spectacle'); E.reveiller(); },
      surFin() {
        if (arrete && inst && inst.pause) essayer(() => inst.pause(false));
        sortir(); if (api.id() === 'flocon' && api.instance()) essayer(() => api.instance().regler('renouveler', !api.ctx.reduit));
        arrete = false; couche.hidden = true; lancer.hidden = false; toile.style.display = 'none'; leg.classList.remove('cr-visible', 'cr-pause');
        document.body.classList.remove('cr-spectacle'); api.aller(avant); E.reveiller();
      }
    });
    lancer.addEventListener('click', (ev) => { ev.stopPropagation(); V.demarrer(); });
    /* toucher la matière : pause, puis reprise (et les commandes reviennent) */
    ecran.addEventListener('pointerdown', (ev) => { ev.preventDefault(); const b = E.ui.querySelector('.voy-pause'); if (b) b.click(); E.reveiller(); });
    return V;
  }
  CR.spectacle = { brancher, parties: PARTIES, get voyage() { return V; } };
})(window.CR);
