/* Voyages · banc de durée commun (dans la page) — simule des heures à pas fixe et relève temps de calcul, tas et indicateurs propres au module.
   Pour les simulations qui avancent à pas fixe (fourmilière, microcosmes…). Global BANC. Page d'essai : banc-duree-page.html.
   const b = BANC.lancer({
     pas: () => monde.avancer(1/30),          // un pas de simulation (obligatoire)
     image: () => rendu.dessiner(),           // facultatif : une image (mesurée séparément)
     indicateurs: () => ({ fourmis: n }),     // facultatif : colonnes propres au module
     heures: 2, dt: 1/30, releveChaque: 300,  // durée simulée, pas, relevé toutes les N secondes simulées
     limites: { pasP99: 8, tasCroissance: 0.15 }, surLigne(l), surFin(verdict, lignes)
   });  b.arreter(); */
(function (g) {
  'use strict';
  const quant = (a, p) => { if (!a.length) return NaN; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
  const tas = () => (performance.memory ? performance.memory.usedJSHeapSize / 1048576 : NaN);
  function lancer(o) {
    const dt = o.dt || 1 / 30, total = Math.round((o.heures || 1) * 3600 / dt), chaque = Math.round((o.releveChaque || 300) / dt), lim = Object.assign({ pasP99: 12, tasCroissance: 0.15 }, o.limites);
    const lignes = []; let n = 0, tPas = [], tImg = [], stop = false;
    function releve() {
      if (g.gc) { try { g.gc(); } catch (e) { /* */ } }
      const l = Object.assign({ min: Math.round(n * dt / 60), tas: tas(), pasMed: quant(tPas, .5), pasP99: quant(tPas, .99), imgMed: quant(tImg, .5), imgP99: quant(tImg, .99) }, o.indicateurs ? o.indicateurs() : {});
      lignes.push(l); tPas = []; tImg = []; o.surLigne && o.surLigne(l);
    }
    function verdict() {
      const v = []; const a = lignes[1] || lignes[0], z = lignes[lignes.length - 1];
      if (a && z && a.tas > 0 && z.tas > a.tas * (1 + lim.tasCroissance) && z.tas - a.tas > 3) v.push('tas JavaScript : ' + a.tas.toFixed(1) + ' → ' + z.tas.toFixed(1) + ' Mo');
      const pire = Math.max(...lignes.map((l) => l.pasP99 || 0)); if (pire > lim.pasP99) v.push('pas de calcul : 99ᵉ centile jusqu’à ' + pire.toFixed(1) + ' ms (limite ' + lim.pasP99 + ')');
      return { ok: !v.length, problemes: v };
    }
    function tranche() {
      if (stop) return; const debut = performance.now();
      while (n < total && performance.now() - debut < 12) {
        let t0 = performance.now(); o.pas(dt); tPas.push(performance.now() - t0); n++;
        if (o.image && n % 3 === 0) { t0 = performance.now(); o.image(); tImg.push(performance.now() - t0); }
        if (n % chaque === 0) releve();
      }
      if (n < total) setTimeout(tranche, 0); else { releve(); const v = verdict(); o.surFin && o.surFin(v, lignes); }
    }
    setTimeout(tranche, 0);
    return { arreter() { stop = true; }, lignes, avancement: () => n / total };
  }
  g.BANC = { lancer, quant };
})(typeof window !== 'undefined' ? window : globalThis);
