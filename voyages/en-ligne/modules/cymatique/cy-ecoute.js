/* La Note qu'on peut ramasser — l'écoute : le micro (sur demande, rien d'enregistré, jamais rejoué), une musique de
   l'appareil ou un son de la nature fabriqué sur place fait vibrer les instruments. Analyse temps-fréquence (fenêtres de Fourier glissantes), jusqu'à cinq
   composantes dominantes envoyées à la note commune, chacune suivie d'une image à l'autre.
   Les niveaux sont ajustés automatiquement (la plus forte composante vaut presque le maximum) : c'est dit à l'écran. */
(function () {
  'use strict';
  const CY = (window.CY = window.CY || {});
  const VOIX = 5, F_BAS = 40, F_HAUT = 2500;

  // les pics du spectre (en dB) : interpolation parabolique, voisins trop proches écartés
  function pics(spectre, fe, n, max) {
    const pas = fe / (2 * spectre.length), i0 = Math.max(2, Math.floor(F_BAS / pas)), i1 = Math.min(spectre.length - 2, Math.ceil(F_HAUT / pas));
    let haut = -200;
    for (let i = i0; i <= i1; i++) if (spectre[i] > haut) haut = spectre[i];
    const trouves = [];
    if (haut < -68) return { haut, pics: trouves };          // le bruit du fond : silence
    const seuil = Math.max(-74, haut - 28);
    for (let i = i0; i <= i1; i++) {
      const b = spectre[i];
      if (b < seuil || b <= spectre[i - 1] || b < spectre[i + 1] || b <= spectre[i - 2] || b < spectre[i + 2]) continue;
      const a = spectre[i - 1], c = spectre[i + 1], d = a - 2 * b + c, delta = d < 0 ? (0.5 * (a - c)) / d : 0;
      trouves.push({ freq: (i + delta) * pas, db: b - 0.25 * (a - c) * delta });
    }
    trouves.sort((x, y) => y.db - x.db);
    const gardes = [];
    for (const p of trouves) {
      if (gardes.every((q) => Math.abs(Math.log2(p.freq / q.freq)) > 1 / 18)) gardes.push(p);
      if (gardes.length >= (max || n)) break;
    }
    return { haut, pics: gardes };
  }

  // ───── les sons de la nature, tous fabriqués ici (aucun fichier) ─────
  const NATURE = { pluie: 'Pluie', ruisseau: 'Ruisseau', bois: 'Bois frappé', pierre: 'Pierres', vent: 'Vent' };
  const hasard = (a, b) => a + Math.random() * (b - a);
  // fond continu et événements programmés un peu d'avance ; rend { avancer(), arreter() }
  function nature(id, cx, sortie) {
    const noeuds = [], g = (v, vers) => { const n = cx.createGain(); n.gain.value = v; n.connect(vers); noeuds.push(n); return n; };
    const filtre = (type, f, q, vers) => { const n = cx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(vers); noeuds.push(n); return n; };
    const tampon = cx.createBuffer(1, cx.sampleRate * 2, cx.sampleRate), d = tampon.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const bruit = (vers) => { const s = cx.createBufferSource(); s.buffer = tampon; s.loop = true; s.loopStart = Math.random(); s.connect(vers); s.start(0, Math.random()); noeuds.push(s); return s; };
    const onde = (f, quand, fort, tau, vers, glisse) => {
      const o = cx.createOscillator(), e = cx.createGain();
      o.frequency.setValueAtTime(f, quand); if (glisse) o.frequency.exponentialRampToValueAtTime(f * glisse, quand + tau * 2);
      e.gain.setValueAtTime(0, quand); e.gain.linearRampToValueAtTime(fort, quand + 0.004); e.gain.setTargetAtTime(0, quand + 0.006, tau);
      o.connect(e).connect(vers); o.start(quand); o.stop(quand + tau * 7);
    };
    let prochain = cx.currentTime + 0.05, mouvant = [], t0 = cx.currentTime;
    if (id === 'pluie') bruit(filtre('highpass', 900, 0.5, filtre('lowpass', 5200, 0.5, g(0.07, sortie))));
    if (id === 'ruisseau') {
      bruit(filtre('lowpass', 700, 0.6, g(0.09, sortie)));
      mouvant = [260, 430, 720].map((f) => { const b = filtre('bandpass', f, 14, g(0.5, sortie)); bruit(b); return { b, f }; });
    }
    if (id === 'vent') {
      bruit(filtre('lowpass', 420, 0.7, g(0.12, sortie)));
      mouvant = [310, 620].map((f, i) => { const a = g(i ? 0.5 : 0.9, sortie), b = filtre('bandpass', f, 22, a); bruit(b); return { b, f, a, v: i ? 0.5 : 0.9 }; });
    }
    function avancer() {
      const t = cx.currentTime;
      for (let i = 0; i < mouvant.length; i++) {
        const m = mouvant[i], s = t - t0;
        if (id === 'vent') {
          m.b.frequency.setTargetAtTime(m.f * (1 + 0.42 * Math.sin(s * (0.31 + i * 0.17) + i * 2) + 0.16 * Math.sin(s * 1.13 + i)), t, 0.2);
          m.a.gain.setTargetAtTime(m.v * Math.max(0.05, 0.6 + 0.55 * Math.sin(s * 0.23 + i * 1.9)), t, 0.4);
        } else if (Math.random() < 0.18) m.b.frequency.setTargetAtTime(m.f * hasard(0.72, 1.5), t, 0.05);
      }
      while (prochain < t + 0.25) {
        const q = Math.max(prochain, t);
        if (id === 'pluie') { onde(hasard(380, 2300), q, hasard(0.04, 0.22), hasard(0.012, 0.035), sortie, hasard(1.15, 1.9)); prochain += -Math.log(1 - Math.random()) / 13; }
        else if (id === 'ruisseau') { onde(hasard(300, 900), q, hasard(0.02, 0.1), 0.03, sortie, hasard(1.3, 2)); prochain += -Math.log(1 - Math.random()) / 7; }
        else if (id === 'bois') {                                 // une lame de bois : ses trois premiers modes
          const f = [196, 220, 262, 294, 392][(Math.random() * 5) | 0], v = hasard(0.2, 0.42);
          onde(f, q, v, 0.09, sortie); onde(f * 2.76, q, v * 0.4, 0.035, sortie); onde(f * 5.4, q, v * 0.15, 0.015, sortie);
          prochain += [0.28, 0.28, 0.42, 0.56, 0.84][(Math.random() * 5) | 0];
        } else if (id === 'pierre') {                             // deux cailloux : clair, bref, sans harmonie
          const f = hasard(520, 1500), v = hasard(0.12, 0.34);
          onde(f, q, v, 0.028, sortie); onde(f * 1.47, q, v * 0.6, 0.018, sortie); onde(f * 2.09, q, v * 0.35, 0.012, sortie);
          prochain += Math.random() < 0.3 ? hasard(0.05, 0.11) : hasard(0.25, 0.8);
        } else prochain += 1;
      }
    }
    return { avancer, arreter() { for (const n of noeuds) try { if (n.stop) n.stop(); n.disconnect(); } catch (e) { /* */ } } };
  }

  CY.ecoute = function (app) {
    const noyau = CY.noyau, el = (b, c, t) => CY.el(b, c, t);
    let source = null, analyseur = null, spectre = null, micro = null, audio = null, url = null, ambiance = null, noeuds = [], reference = -45, moletteAvant = null;
    const voix = Array.from({ length: VOIX }, () => ({ freq: 0, a: false }));

    const puce = el('div', 'cy-puce'); puce.hidden = true; puce.setAttribute('role', 'status');
    const point = el('i'), texte = el('span'), detail = el('small'), stop = el('button', null, 'Arrêter');
    stop.type = 'button'; stop.onclick = () => arreter();
    const t = el('div'); t.append(texte, detail); puce.append(point, t, stop); app.racine.appendChild(puce);
    const fichier = el('input'); fichier.type = 'file'; fichier.accept = 'audio/*'; fichier.hidden = true; app.racine.appendChild(fichier);

    function annoncer(quoi) {
      puce.hidden = false; puce.classList.toggle('micro', source === 'micro');
      texte.textContent = quoi; detail.textContent = 'niveaux ajustés automatiquement';
      moletteAvant = noyau.molette.active; noyau.regler({ active: false }); app.noteChoisie();
    }
    function arreter() {
      if (!source) return;
      const etait = source;
      source = null;
      if (micro) { micro.arreter(); micro = null; }
      if (audio) { audio.pause(); audio.removeAttribute('src'); audio = null; }
      if (url) { URL.revokeObjectURL(url); url = null; }
      if (ambiance) { ambiance.arreter(); ambiance = null; }
      for (const n of noeuds) try { n.disconnect(); } catch (e) { /* */ }
      noeuds = []; analyseur = null;
      voix.forEach((v, i) => { if (v.a) noyau.retirer(etait + '-' + i, 0.2); v.a = false; });
      puce.hidden = true;
      if (moletteAvant != null) { noyau.regler({ active: moletteAvant }); moletteAvant = null; }
      app.noteChoisie();
    }
    async function ecouterMicro() {
      arreter();
      const s = CY.son.ouvrir && CY.son.ouvrir();
      if (!s || !window.CAPTEURS) { app.dire('Le micro n’est pas disponible ici.'); return false; }
      const m = window.CAPTEURS.micro({ contexte: s.contexte, taille: 8192, autorisation: {
        module: 'cymatique', titre: 'Ta voix dans l’eau',
        raison: 'Pour que ta note dessine sa figure dans la cuve, il faut que je l’entende.',
        sans: 'Sans micro : la molette, ou une musique de l’appareil.',
        surCoupure: () => arreter() } });
      const r = await m.demarrer();
      if (!r.ok) { app.dire(r.erreur, 3600); return false; }
      micro = m; analyseur = m.analyseur; analyseur.smoothingTimeConstant = 0.3; spectre = new Float32Array(analyseur.frequencyBinCount);
      source = 'micro'; reference = -45;
      annoncer('Micro ouvert · rien n’est enregistré');
      return true;
    }
    async function jouer(f) {
      arreter();
      const s = CY.son.ouvrir && CY.son.ouvrir();
      if (!s) { app.dire('Le son n’est pas disponible ici.'); return false; }
      const cx = s.contexte;
      url = URL.createObjectURL(f); audio = new Audio(url);
      const src = cx.createMediaElementSource(audio), an = cx.createAnalyser(), g = cx.createGain();
      an.fftSize = 8192; an.smoothingTimeConstant = 0.3;
      g.gain.value = CY.son.muet ? 0 : 0.8;
      src.connect(an); src.connect(g).connect(s.entree);
      noeuds = [src, an, g]; analyseur = an; spectre = new Float32Array(an.frequencyBinCount); source = 'musique'; reference = -45;
      audio.onended = () => arreter();
      annoncer('Musique · ' + (f.name || 'sans titre').replace(/\.[a-z0-9]+$/i, '').slice(0, 32));
      try { await audio.play(); } catch (e) { console.warn(e); app.dire('Ce fichier ne peut pas être lu.'); arreter(); return false; }
      return true;
    }
    function ecouterNature(id) {
      arreter();
      const s = CY.son.ouvrir && CY.son.ouvrir();
      if (!s || !NATURE[id]) { app.dire('Le son n’est pas disponible ici.'); return false; }
      const cx = s.contexte, bus = cx.createGain(), an = cx.createAnalyser(), g = cx.createGain();
      an.fftSize = 8192; an.smoothingTimeConstant = 0.55;
      g.gain.value = CY.son.muet ? 0 : 0.7;
      bus.connect(an); bus.connect(g).connect(s.entree);
      ambiance = nature(id, cx, bus);
      noeuds = [bus, an, g]; analyseur = an; spectre = new Float32Array(an.frequencyBinCount); source = 'nature'; reference = -45;
      annoncer(NATURE[id] + ' · son fabriqué sur place');
      return true;
    }
    fichier.onchange = () => { if (fichier.files[0]) jouer(fichier.files[0]); fichier.value = ''; };

    function image(dt) {
      if (!source || !analyseur) return;
      if (micro && !micro.actif && document.hidden) return;
      if (ambiance) ambiance.avancer();
      if (noeuds[2]) noeuds[2].gain.value = CY.son.muet ? 0 : source === 'nature' ? 0.7 : 0.8;
      analyseur.getFloatFrequencyData(spectre);
      const r = pics(spectre, analyseur.context.sampleRate, VOIX);
      reference = Math.max(r.haut, reference - 5 * dt, -48);
      // chaque voix garde la composante la plus proche de la sienne
      const libres = r.pics.slice(), pris = new Array(VOIX).fill(null);
      voix.forEach((v, i) => {
        if (!v.a) return;
        let k = -1, d = 1 / 10;
        libres.forEach((p, j) => { const x = Math.abs(Math.log2(p.freq / v.freq)); if (x < d) { d = x; k = j; } });
        if (k >= 0) pris[i] = libres.splice(k, 1)[0];
      });
      voix.forEach((v, i) => { if (!pris[i] && libres.length) pris[i] = libres.shift(); });
      voix.forEach((v, i) => {
        const p = pris[i];
        if (p) {
          v.freq = p.freq; v.a = true;
          noyau.source(source + '-' + i, { freq: p.freq, amplitude: CY.borne(0.9 * Math.pow(10, (p.db - reference) / 20), 0, 0.95) });
        } else if (v.a) { v.a = false; noyau.retirer(source + '-' + i, 0.18); }
      });
      const vus = r.pics.slice(0, 3).map((p) => Math.round(p.freq)).join(' · ');
      const dit = vus ? vus + ' Hz · niveaux ajustés' : 'silence · niveaux ajustés automatiquement';
      if (detail.textContent !== dit) detail.textContent = dit;
    }
    addEventListener('pagehide', arreter);
    document.addEventListener('visibilitychange', () => { if (document.hidden) arreter(); });

    return { micro: ecouterMicro, choisir: () => fichier.click(), jouer, nature: ecouterNature, NATURE, arreter, image, pics, get source() { return source; } };
  };
})();
