/* L'Aquarium des lois minuscules · le son : doux, muet à l'ouverture.
   Les notes naissent d'événements réels : quand le son est allumé, une ligne de lecture traverse l'écran ; chaque cellule
   qui s'allume sur cette ligne (chaque électron qui la franchit, chaque bord d'être qui l'atteint) sonne, plus aigu en haut.
   Rien d'inventé : la ligne lit le moteur. Six voix au plus, jamais deux notes à moins de 110 ms. */
(function (LO) {
  'use strict';
  const N = LO.noyau, el = N.el;
  const GAMME = [50, 53, 55, 57, 60, 62, 65, 67, 69, 72, 74, 77, 79];   // ré pentatonique mineur, deux octaves et demie
  const VOIX_MAX = 6, ECART_MS = 110;
  const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

  function creer(app, couche) {
    let ac = null, entree = null, allume = false, voix = 0, notes = 0, derniere = 0, lu = 0, avant = null, genVue = -1;
    const ligne = el('div', 'lo-ligne'); ligne.hidden = true; couche.appendChild(ligne);

    function preparer() {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return false;
      ac = new C({ latencyHint: 0.08 });
      let dest = ac.destination;
      if (window.SORTIE_AUDIO) {
        const s = window.SORTIE_AUDIO.creer(ac, { reglages: { espace: 34, salle: 'sous-la-mer', ajustement: -0.85 } });
        dest = s.entree;
      }
      const gain = ac.createGain(), doux = ac.createBiquadFilter();
      gain.gain.value = 0.2; doux.type = 'lowpass'; doux.frequency.value = 2400;
      doux.connect(gain); gain.connect(dest); entree = doux;
      return true;
    }
    /* une goutte : fondamentale et octave très douce, longue extinction */
    function note(midi, force, pan, duree) {
      if (!ac || !allume || voix >= VOIX_MAX) return false;
      const t = ac.currentTime + 0.01, env = ac.createGain(), sortie = ac.createStereoPanner ? ac.createStereoPanner() : null;
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(0.55 * (force == null ? 0.6 : force), t + 0.018);
      env.gain.exponentialRampToValueAtTime(0.0004, t + (duree || 1.7));
      if (sortie) { sortie.pan.value = pan || 0; env.connect(sortie); sortie.connect(entree); } else env.connect(entree);
      const oscillateurs = [[1, 1], [2.001, 0.16]].map(([rapport, niveau]) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o.frequency.value = hz(midi) * rapport; g.gain.value = niveau;
        o.connect(g); g.connect(env); o.start(t); o.stop(t + (duree || 1.7) + 0.05);
        return o;
      });
      voix++; notes++;
      oscillateurs[0].onended = () => { voix--; env.disconnect(); if (sortie) sortie.disconnect(); };
      return true;
    }
    function eclat(y) {
      const p = el('i', 'lo-eclat'); p.style.top = y + 'px'; ligne.appendChild(p); setTimeout(() => p.remove(), 900);
    }

    /* la colonne du monde sous la ligne de lecture, du haut au bas de la partie visible */
    function lire(inst) {
      const m = inst.moteur;
      if (!m || !m.lire || !inst.sonder) return null;
      const L = window.innerWidth, H = window.innerHeight, a = inst.sonder(L / 2, 24), b = inst.sonder(L / 2, H - 90);
      if (!a || !b) return null;
      const n = Math.min(m.h, ((b.y - a.y + m.h) % m.h) || m.h);
      if (n < 4) return null;
      const haut = Math.min(n, m.h - a.y), v = new Float32Array(n);
      v.set(m.lire(a.x, a.y, 1, haut), 0);
      if (haut < n) v.set(m.lire(a.x, 0, 1, n - haut), haut);
      return { x: a.x, y: a.y, v, type: m.type, gen: m.generation };
    }
    function suivre(inst, now) {
      if (!allume || !ac) return;
      if (now - lu < 90 || inst.enPause()) return;
      lu = now;
      const m = inst.moteur;
      if (!m || m.generation === genVue) return;
      genVue = m.generation;
      const c = lire(inst);
      if (!c) { avant = null; return; }
      const prec = avant; avant = c;
      /* la ligne a changé de place (le cadrage a bougé) : on repart sans sonner */
      if (!prec || prec.x !== c.x || Math.abs(prec.y - c.y) > 2 || prec.v.length !== c.v.length || prec.type !== c.type) return;
      const allumee = c.type === 'lenia' ? (i) => c.v[i] > 0.35 && prec.v[i] <= 0.35 : (i) => c.v[i] === 1 && prec.v[i] !== 1;
      const naissances = [];
      for (let i = 0; i < c.v.length; i++) if (allumee(i)) { naissances.push(i); i += 2; }
      if (!naissances.length || now - derniere < ECART_MS) return;
      derniere = now;
      const choisies = naissances.length > 1 ? [naissances[0], naissances[naissances.length >> 1]] : naissances;
      choisies.forEach((i, k) => {
        const h = 1 - i / c.v.length, degre = Math.max(0, Math.min(GAMME.length - 1, Math.floor(h * GAMME.length)));
        if (note(GAMME[degre], k ? 0.35 : 0.6, 0, c.type === 'lenia' ? 2.6 : 1.5)) {
          const p = inst.ecran && inst.ecran(c.x, (c.y + i) % m.h);
          eclat(p ? p.py + p.cote / 2 : 24 + (i / c.v.length) * (window.innerHeight - 114));
        }
      });
    }

    const api = {
      actif: () => allume,
      basculer() {
        if (!ac && !preparer()) { app.toast('Le son n’est pas disponible ici.'); return false; }
        allume = !allume; avant = null; genVue = -1; ligne.hidden = !allume;
        if (allume) { ac.resume(); note(62, 0.4, 0, 2); note(69, 0.3, 0, 2.4); } else ac.suspend();
        return allume;
      },
      /* les bancs signalent leurs propres événements (une décision des destins, une goutte posée) */
      jouer(genre, o) {
        if (!allume) return;
        o = o || {};
        const now = performance.now();
        if (now - derniere < ECART_MS) return;
        derniere = now;
        if (genre === 'decision') { note(38, 0.7, 0, 3.2); note(57, 0.35, 0, 3); }
        else note(GAMME[Math.round((o.hauteur == null ? 0.5 : o.hauteur) * (GAMME.length - 1))], o.force, o.pan);
      },
      suivre,
      etat: () => ({ actif: allume, voix, notes, max: VOIX_MAX })
    };
    document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else if (allume) ac.resume(); });
    return api;
  }
  LO.son = { creer, GAMME };
})(window.LO);
