/* L'Eau — « Le laboratoire » : les cinq vues du reçu (la Mare, la Cuve, la Goutte, la Croisée, le Piano) dans la coque commune.
   Moteurs inchangés (eau-labo-mare.js, eau-labo-cuve.js, eau-labo-goutte.js, eau-labo-croisee.js, eau-labo-son.js) ; ici : un contexte graphique à la fois,
   des gestes sur le canvas, et les panneaux Regarder / Façonner / Mesurer / Écouter de chaque vue, au tutoiement. */
(function (g) {
  'use strict';
  const fr = (v, n) => (+v).toFixed(n == null ? 1 : n).replace('.', ',');
  const pc = (v) => Math.round(v * 100) + ' %';
  const bornes = (v, a, b) => Math.max(a, Math.min(b, v));
  const VUES = [
    ['mare', 'La Mare', 'Pluie, koïs, gerris : la surface d’un étang au soleil.'],
    ['cuve', 'La Cuve à ondes', 'Interférences, fentes, lentille : la lumière est une onde.'],
    ['goutte', 'La Goutte retrouvée', 'Rejouer le film à l’envers : l’onde revient à son point de départ.'],
    ['croisee', 'La Mer croisée', 'Deux houles qui se croisent dessinent des damiers.'],
    ['piano', 'Le Piano des marées', 'Des flotteurs jouent une note quand la houle les soulève.']
  ];

  function creer(ctx) {
    const { hote, E, EAU } = ctx, ui = EAU.ui, h = ui.h, esc = ui.esc;
    let audio = null, enSon = false, vue = null, vueId = null;
    const S = { pause: false, lent: false, echelle: 1 };
    const moteurSon = () => { if (!audio && typeof SurfAudioEngine === 'function') audio = new SurfAudioEngine(); return audio; };

    // ── fabrique d'une vue : renvoie { canvas, image(dt), panneau(onglet, racine), detruire(), lieux?() } ──
    function monter(id) {
      const canvas = h('canvas', 'eau-cv'); hote.appendChild(canvas);
      const bientot = []; // nettoyages
      const ecouteur = (el, ev, fn, o) => { el.addEventListener(ev, fn, o); bientot.push(() => el.removeEventListener(ev, fn, o)); };
      const aud = () => moteurSon();
      if (aud() && aud().setScene) aud().setScene(id);
      const base = { canvas, detruire() { bientot.slice().reverse().forEach((f) => f()); try { const gl = canvas.getContext && canvas.__gl; void gl; } catch (x) { /* rien */ } canvas.remove(); } };

      // ─────────── la Mare ───────────
      if (id === 'mare') {
        const sim = new PondSimulation(aud()), rend = new PondRenderer(canvas, sim);
        sim.drop(0.45, 0.48, 1.0, false); for (let i = 0; i < 36; i++) sim.step(0.016);
        let outil = 'rain', legende = false;
        const leg = h('div', 'eau-legende', ''); hote.appendChild(leg); bientot.push(() => leg.remove());
        const txt = { top: 'Dessus : vase claire, nénuphars qui amortissent les vagues, quatre koïs, des gyrins et des gerris.', macro: 'Gros plan sur un gerris : ses six pattes sentent chacune le passage des rides.', underwater: 'Sous l’eau : les caustiques viennent de la courbure réelle des vagues.', dewdrop: 'Une goutte de rosée renverse l’image de la mare, par réfraction.' };
        const majLeg = () => { leg.textContent = legende ? txt[sim.view] || '' : ''; leg.classList.toggle('visible', legende); };
        const coord = (e) => { const r = canvas.getBoundingClientRect(); return { u: bornes((e.clientX - r.left) / Math.max(1, r.width), 0.02, 0.98), v: bornes((e.clientY - r.top) / Math.max(1, r.height), 0.02, 0.98) }; };
        ecouteur(canvas, 'pointerdown', (e) => {
          canvas.setPointerCapture(e.pointerId); const { u, v } = coord(e);
          if (outil === 'rain') { sim.drop(u, v, 1.0, false); sim.activeShowers.set(e.pointerId, { u, v, timer: 0 }); }
          else if (outil === 'pellet') sim.dropPellet(u, v); else if (outil === 'startle') sim.startleAt(u, v); else if (outil === 'fly') sim.dropFly(u, v); else if (outil === 'pad') sim.moveCenterPad(u, v);
        });
        ecouteur(canvas, 'pointermove', (e) => { const { u, v } = coord(e); if (sim.activeShowers.has(e.pointerId)) { const s = sim.activeShowers.get(e.pointerId); s.u = u; s.v = v; } else if (outil === 'pad' && e.buttons > 0) sim.moveCenterPad(u, v); });
        const fini = (e) => sim.activeShowers.delete(e.pointerId); ecouteur(canvas, 'pointerup', fini); ecouteur(canvas, 'pointercancel', fini);
        return Object.assign(base, {
          image(dt) { if (!S.pause) sim.step(dt * (S.lent ? 0.35 : 1)); rend.render(); },
          panneau(onglet, r) {
            if (onglet === 'regarder') {
              const v = ui.sect('Vue');
              v.appendChild(ui.puces([['top', 'Dessus'], ['macro', 'Gerris de près'], ['underwater', 'Sous l’eau'], ['dewdrop', 'Goutte de rosée']], sim.view, (x) => { sim.view = x; majLeg(); }));
              v.appendChild(ui.bascule('Légende', legende, (x) => { legende = x; majLeg(); }, 'Une phrase qui dit ce que tu regardes.'));
              r.appendChild(v);
              const a = ui.sect('Ambiance');
              a.appendChild(ui.puces([['mirror', 'Miroir'], ['wind', 'Grand vent'], ['overcast', 'Ciel couvert'], ['puddle', 'Flaque']], null, (p) => { sim.applyPreset(p); r.innerHTML = ''; r.appendChild(h('h3', '', 'Regarder')); this.panneau('regarder', r); }));
              a.appendChild(ui.rang({ nom: 'Brise', min: 0, max: 1, pas: 0.02, val: sim.breeze, fmt: pc, change: (x) => { sim.breeze = x; } }));
              a.appendChild(ui.rang({ nom: 'Soleil', min: 0, max: 1, pas: 0.02, val: sim.sun, fmt: pc, change: (x) => { sim.sun = x; } }));
              a.appendChild(ui.rang({ nom: 'Reflets du ciel', min: 0, max: 1, pas: 0.02, val: sim.reflections, fmt: pc, change: (x) => { sim.reflections = x; } }));
              a.appendChild(ui.rang({ nom: 'Profondeur', min: 0.15, max: 1, pas: 0.02, val: sim.depth, fmt: pc, change: (x) => { sim.depth = x; } }));
              a.appendChild(ui.rang({ nom: 'Calme des rides', min: 0.003, max: 0.035, pas: 0.001, val: sim.damping, fmt: (x) => fr(x, 3), change: (x) => { sim.damping = x; }, aria: 'Amortissement' }));
              a.appendChild(ui.bascule('Météo qui change seule', sim.autoWeather, (x) => { sim.autoWeather = x; }, 'Rafales, nuage, une dernière goutte.'));
              r.appendChild(a); commun(r);
            } else if (onglet === 'faconner') {
              const t = ui.sect('Ce que tu fais tomber ou poses', 'Touche la mare avec l’outil choisi.');
              t.appendChild(ui.puces([['rain', 'Pluie'], ['pellet', 'Granulé'], ['startle', 'Tap qui fait fuir'], ['fly', 'Mouche'], ['pad', 'Feuille']], outil, (x) => { outil = x; }));
              t.appendChild(ui.bascule('Feuille centrale', sim.centerPad && sim.centerPad.visible !== false, (x) => { void x; sim.toggleCenterPad(); }));
              r.appendChild(t);
            } else if (onglet === 'mesurer') {
              const m = ui.sect('Les gerris et les rides', 'Un gerris ne connaît jamais la place de la mouche : il lit seulement l’amplitude de l’eau sous ses six pattes. Glisse la feuille mobile pour lui compliquer la tâche.');
              m.appendChild(ui.bascule('Montrer les signaux perçus par le gerris', sim.showGerrisSignals, (x) => { sim.showGerrisSignals = x; }));
              m.appendChild(ui.bascule('Énigme : l’ombre du calme', sim.calmShadowMode, (x) => { sim.calmShadowMode = x; if (x) sim.view = 'top'; }, 'Un endroit calme dessine une ombre derrière un obstacle.'));
              const l = ui.lecture(null, ''); l.dataset.vive = '1'; m.appendChild(l); r.appendChild(m);
              this._lect = () => { l.textContent = 'Bruit d’onde : ' + fr(sim.field.rainNoiseLevel * 100) + ' % · gerris : ' + (sim.gerris && sim.gerris[0] ? sim.gerris[0].huntingState : '—'); };
            }
          },
          lecture() { this._lect && this._lect(); }
        });
      }

      // ─────────── la Cuve ───────────
      if (id === 'cuve') {
        const sol = new WaveTankSolver(192, 144), rend = new WaveTankRenderer(canvas, sol);
        for (let i = 0; i < 160; i++) sol.stepFixed(0.016);
        const ov = h('canvas', 'eau-cv eau-ov', '', { 'aria-hidden': 'true' }); hote.appendChild(ov); bientot.push(() => { ov.remove(); try { const x = canvas.getContext('webgl2'); x && x.getExtension('WEBGL_lose_context') && x.getExtension('WEBGL_lose_context').loseContext(); } catch (e) { /* rien */ } });
        const octx = ov.getContext('2d'), puce = h('div', 'eau-sonde', 'Touche la cuve pour placer la sonde.'); hote.appendChild(puce); bientot.push(() => puce.remove());
        let outil = 'pulse', sonde = { u: 0.52, v: 0.5 }, sondeVue = false, sondeSon = false, trace = false, regs = {};
        let garde = null; if (g.SOCLE && SOCLE.gardeGL) garde = SOCLE.gardeGL(canvas, { perdu() { S.perdu = true; }, restaure() { S.perdu = false; } }); bientot.push(() => garde && garde.detruire());
        function gest(e, bas) {
          const uv = rend.screenToTankUV(e.clientX, e.clientY); if (!uv) return; sonde = uv; sondeVue = true;
          if (outil === 'pulse') {
            if (bas && sol.preset === 'moving_source') { sol.movingPath = [uv]; sol.movingPathT = 0; trace = true; }
            else if (trace && sol.preset === 'moving_source') { const l = sol.movingPath[sol.movingPath.length - 1]; if (!l || Math.hypot(uv.u - l.u, uv.v - l.v) > 0.025) sol.movingPath.push(uv); }
            else sol.addImpulse(uv.u, uv.v, 2.8, bas ? 1.15 : 0.42);
          } else if (outil === 'wall') sol.drawWall(uv.u, uv.v, 2.6, 1); else if (outil === 'erase') sol.drawWall(uv.u, uv.v, 3.8, 0); else if (outil === 'lens') sol.sculptDepth(uv.u, uv.v, 7.5, !e.shiftKey);
        }
        ecouteur(canvas, 'pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); gest(e, true); });
        ecouteur(canvas, 'pointermove', (e) => { const uv = rend.screenToTankUV(e.clientX, e.clientY); if (uv) sonde = uv; if (e.buttons > 0) gest(e, false); });
        const fini = () => { trace = false; }; ecouteur(canvas, 'pointerup', fini); ecouteur(canvas, 'pointercancel', fini);
        function choisir(p) { sol.loadPreset(p); for (let i = 0; i < 150; i++) sol.stepFixed(0.016); }
        function surcouche() {
          const dpr = Math.min(window.devicePixelRatio || 1, 1.75), r = hote.getBoundingClientRect(), w = Math.max(2, Math.floor(r.width * dpr)), hh = Math.max(2, Math.floor(r.height * dpr));
          if (ov.width !== w || ov.height !== hh) { ov.width = w; ov.height = hh; }
          const c = octx; c.clearRect(0, 0, w, hh); c.save(); c.scale(dpr, dpr);
          sol.sources.forEach((s, i) => { const p = rend.tankUVToScreen(s.x / sol.nx, s.y / sol.nz); c.strokeStyle = '#ffdf78'; c.lineWidth = 2.2; c.beginPath(); c.arc(p.x, p.y, 9, 0, 6.2832); c.stroke(); c.fillStyle = '#fff5cc'; c.beginPath(); c.arc(p.x, p.y, 3.2, 0, 6.2832); c.fill(); if (sol.sources.length === 2) { c.font = 'bold 12px \'Voyages Sans\',system-ui,sans-serif'; c.fillText('S' + (i + 1), p.x + 12, p.y + 4); } });
          if (sol.preset === 'moving_source' && sol.movingSpeed > 1.02 && sol.sources.length) {
            const s = sol.sources[0], p = rend.tankUVToScreen(s.x / sol.nx, s.y / sol.nz), al = Math.asin(1 / sol.movingSpeed), L = 260;
            c.strokeStyle = 'rgba(255,200,92,.75)'; c.setLineDash([6, 5]); c.lineWidth = 1.6; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - Math.cos(al) * L, p.y - Math.sin(al) * L); c.moveTo(p.x, p.y); c.lineTo(p.x - Math.cos(al) * L, p.y + Math.sin(al) * L); c.stroke(); c.setLineDash([]);
            c.fillStyle = '#ffe59c'; c.font = '600 12px \'Voyages Sans\',system-ui,sans-serif'; c.fillText('Cône de Mach : ' + fr(al * 180 / Math.PI) + '°', p.x + 14, p.y - 12);
          }
          if (sol.preset === 'moving_source' && sol.movingPath.length >= 2) { c.strokeStyle = 'rgba(130,232,255,.5)'; c.lineWidth = 1.5; c.beginPath(); sol.movingPath.forEach((pt, i) => { const sp = rend.tankUVToScreen(pt.u, pt.v); i ? c.lineTo(sp.x, sp.y) : c.moveTo(sp.x, sp.y); }); c.closePath(); c.stroke(); }
          if (sol.raceActive) { const rp = rend.tankUVToScreen(sol.racePulseX, 0.5); c.strokeStyle = 'rgba(255,130,92,.9)'; c.lineWidth = 2; c.beginPath(); c.moveTo(rp.x, rp.y - 24); c.lineTo(rp.x, rp.y + 24); c.stroke(); }
          if (sondeVue || outil === 'probe') {
            const pp = rend.tankUVToScreen(sonde.u, sonde.v), pr = sol.sampleProbe(sonde.u, sonde.v);
            c.strokeStyle = '#6cf0ff'; c.lineWidth = 2; c.beginPath(); c.arc(pp.x, pp.y, 10, 0, 6.2832); c.stroke(); c.fillStyle = '#6cf0ff'; c.beginPath(); c.arc(pp.x, pp.y, 2.5, 0, 6.2832); c.fill();
            puce.textContent = 'Sonde : hauteur ' + (pr.eta >= 0 ? '+' : '−') + fr(Math.abs(pr.eta), 3) + ' · agitation ' + fr(pr.rms, 3) + ' · vitesse ' + fr(pr.c, 2); puce.classList.add('visible');
            if (sondeSon && aud() && aud().updateTankProbe) aud().updateTankProbe(pr.rms, pr.eta);
          }
          c.restore();
        }
        return Object.assign(base, {
          image(dt) { if (S.perdu) return; if (!S.pause) sol.step(dt * (S.lent ? 0.35 : 1)); rend.render(); surcouche(); },
          panneau(onglet, r) {
            if (onglet === 'regarder') {
              const p = ui.sect('Montages');
              p.appendChild(ui.puces([['two_sources', 'Deux sources'], ['single_slit', 'Une fente'], ['double_slit', 'Fentes de Young'], ['prism', 'Prisme'], ['lens', 'Lentille'], ['moving_source', 'Source mobile']], sol.preset, (x) => { choisir(x); if (regs.f) regs.f.maj(sol.freqHz); }));
              r.appendChild(p);
              const c = ui.sect('Réglages');
              regs.f = ui.rang({ nom: 'Fréquence', min: 1, max: 4.5, pas: 0.1, val: sol.freqHz, fmt: (x) => fr(x) + ' Hz', change: (x) => { sol.freqHz = x; } }); c.appendChild(regs.f);
              c.appendChild(ui.rang({ nom: 'Écart des sources', min: 0.08, max: 0.62, pas: 0.02, val: sol.sourceSep || 0.24, fmt: pc, change: (x) => sol.updateTwoSourcesParams(x, sol.phaseDiffDeg) }));
              c.appendChild(ui.rang({ nom: 'Phase de la source 2', min: 0, max: 360, pas: 5, val: sol.phaseDiffDeg || 0, fmt: (x) => Math.round(x) + '°', change: (x) => sol.updateTwoSourcesParams(sol.sourceSep, x) }));
              c.appendChild(ui.rang({ nom: 'Largeur de la fente', min: 0.03, max: 0.28, pas: 0.01, val: sol.slitWidth, fmt: pc, change: (x) => { sol.slitWidth = x; if (sol.preset === 'single_slit' || sol.preset === 'double_slit') choisir(sol.preset); } }));
              c.appendChild(ui.rang({ nom: 'Vitesse de la source', min: 0.2, max: 2.2, pas: 0.05, val: sol.movingSpeed, fmt: (x) => fr(x, 2) + ' × c', change: (x) => { sol.movingSpeed = x; } }));
              r.appendChild(c);
              const a = ui.sect('Affichage');
              a.appendChild(ui.bascule('Carte des ventres et des nœuds', rend.showRMS, (x) => { rend.showRMS = x; }, 'Les zones agitées s’allument, les nœuds restent calmes.'));
              a.appendChild(ui.bascule('Quadrillage', rend.showGrid, (x) => { rend.showGrid = x; }));
              a.appendChild(ui.puces([['absorb', 'Bords qui absorbent'], ['reflect', 'Bords qui renvoient']], sol.boundary, (x) => { sol.boundary = x; }));
              r.appendChild(a); commun(r);
            } else if (onglet === 'faconner') {
              const t = ui.sect('Outils', 'Touche la cuve : une onde, un mur, une zone moins profonde (l’onde y ralentit).');
              t.appendChild(ui.puces([['pulse', 'Onde'], ['wall', 'Mur'], ['erase', 'Gomme'], ['lens', 'Fond'], ['probe', 'Sonde']], outil, (x) => { outil = x; }));
              t.appendChild(ui.boutons([['Lentille : ' + (sol.lensSign > 0 ? 'convergente' : 'divergente'), (b) => { sol.lensSign *= -1; b.textContent = 'Lentille : ' + (sol.lensSign > 0 ? 'convergente' : 'divergente'); if (sol.preset === 'lens') choisir('lens'); }], ['Tout remettre', () => choisir(sol.preset)]]));
              r.appendChild(t);
            } else if (onglet === 'mesurer') {
              const m = ui.sect('Défi', 'Trouve une zone presque immobile entre les deux sources (un nœud, avec la carte des ventres et des nœuds), puis change la phase : elle s’agite sans que tu y touches.');
              m.appendChild(ui.boutons([['Course : onde contre impulsion', () => sol.startRace()]]));
              m.appendChild(ui.note('Mach et Doppler : si la source va plus vite que l’onde, un cône net apparaît, d’angle sin α = c / v.'));
              r.appendChild(m);
            } else if (onglet === 'ecouter') {
              const s = ui.sect(); s.appendChild(ui.bascule('Son de la sonde', sondeSon, (x) => { sondeSon = x; aud() && aud().setProbeEnabled && aud().setProbeEnabled(x); if (x && !enSon) E.toast('Lance aussi le son avec le haut-parleur.'); }, 'Presque muet sur un nœud, clair sur un ventre.')); r.appendChild(s);
            }
          }
        });
      }

      // ─────────── la Goutte ───────────
      if (id === 'goutte') {
        const sol = new TimeReversalSolver(160, 120), rend = new TimeReversalRenderer(canvas, sol); bientot.push(() => rend.detruire());
        let outil = 'drop'; const carte = ui.lecture(null, 'Lâche une goutte ou lance le montage éprouvé.');
        const maj = () => {
          if (sol.phase === 'revealed' && sol.measuredFocus) {
            const err = sol.lastDrop ? Math.hypot((sol.measuredFocus.u - sol.lastDrop.u) * sol.nx, (sol.measuredFocus.v - sol.lastDrop.v) * sol.nz) : 0;
            const eg = sol.lastDrop && sol.userGuess ? ' · Ton estimation : ' + fr(Math.hypot((sol.userGuess.u - sol.lastDrop.u) * sol.nx, (sol.userGuess.v - sol.lastDrop.v) * sol.nz)) + ' cellules.' : '';
            carte.textContent = sol.silentControl ? 'Contrôle sans réémission : rien n’est renvoyé, la cuve reste calme.' : 'Foyer mesuré, loin des capteurs : contraste ' + fr(sol.measuredFocus.pnr) + ' · écart au point de départ : ' + fr(err) + ' cellules.' + eg;
          } else if (sol.recordedSignals) carte.textContent = 'Enregistrement prêt (' + sol.recordedLength + ' pas). Capteurs actifs : ' + (sol.halfSensors ? '12 sur 24' : '24 sur 24') + '.';
        };
        // tant que personne n'a touché la cuve, elle montre l'expérience d'elle-même : une goutte, l'écoute, un temps, le film à l'envers
        let seule = true, attente = 0.6, tour = 0; const GOUTTES = [[0.28, 0.42], [0.74, 0.62], [0.22, 0.70], [0.60, 0.24]];
        const demo = (dt) => {
          if (!seule || sol.phase === 'recording' || sol.phase === 'replaying') return;
          attente -= dt; if (attente > 0) return;
          if (sol.phase === 'ready') { sol.startReplay(false); attente = 6; } else { const q = GOUTTES[tour++ % GOUTTES.length]; sol.dropAndRecord(q[0], q[1]); attente = 1.8; }
          maj();
        };
        ecouteur(canvas, 'pointerdown', (e) => {
          const uv = rend.screenToUV(e.clientX, e.clientY); if (!uv) return; seule = false;
          if (outil === 'guess' || sol.phase === 'replaying') sol.setUserGuess(uv.u, uv.v);
          else if (sol.dropAndRecord(uv.u, uv.v) && aud() && aud().triggerSensorTick) aud().triggerSensorTick((uv.u - 0.5) * 1.4, 0.7);
          maj();
        });
        return Object.assign(base, {
          image(dt) { rend.echelle = S.echelle; if (!S.pause) { demo(dt * (S.lent ? 0.35 : 1)); const av = sol.phase; sol.stepFrame(dt * (S.lent ? 0.35 : 1), aud()); if (av !== sol.phase) maj(); } rend.render(); },
          panneau(onglet, r) {
            seule = false;   // qui ouvre les réglages prend la main
            if (onglet === 'regarder') {
              const e = ui.sect('Le film à l’envers', 'On enregistre une goutte avec 24 capteurs, on vide la cuve, puis on rejoue les signaux à l’envers : l’onde revient se concentrer à l’endroit de la goutte. (Fink, retournement temporel.)');
              e.appendChild(ui.boutons([['Montage éprouvé', () => { sol.wallOffset = 0; sol.doorOpen = false; sol.setHalfSensors(false); sol.listenFraction = 1; sol.dropAndRecord(0.28, 0.42); while (sol.phase === 'recording') sol.stepOnce(); maj(); E.tiroir(null); }, true], ['Réémettre à l’envers', () => { if (sol.recordedSignals) { sol.startReplay(false); maj(); E.tiroir(null); } else E.toast('Enregistre d’abord une goutte.'); }], ['Révéler le foyer', () => { sol.revealResult(); maj(); }]]));
              e.appendChild(carte); r.appendChild(e);
              const a = ui.sect('Affichage'); a.appendChild(ui.bascule('Montrer les signaux', rend.showSignals, (x) => { rend.showSignals = x; }));
              a.appendChild(ui.bascule('Ralenti au bon moment', sol.autoSlowMo, (x) => { sol.autoSlowMo = x; })); r.appendChild(a); commun(r);
            } else if (onglet === 'faconner') {
              const t = ui.sect('Ce que tu fais', 'Lâche une goutte, ou devine où elle est tombée.');
              t.appendChild(ui.puces([['drop', 'Lâcher une goutte'], ['guess', 'Deviner le foyer']], outil, (x) => { outil = x; }));
              const o = ui.sect('Compliquer l’expérience');
              o.appendChild(ui.bascule('Porte au milieu du mur', sol.doorOpen, (x) => { sol.doorOpen = x; sol.rebuildWalls(); }));
              o.appendChild(ui.bascule('Mur déplacé', sol.wallOffset > 0.2, (x) => { sol.wallOffset = x ? 0.75 : 0; sol.rebuildWalls(); }));
              r.append(t, o);
            } else if (onglet === 'mesurer') {
              const m = ui.sect('Capteurs');
              m.appendChild(ui.puces([[false, '24 capteurs'], [true, '12 capteurs']], !!sol.halfSensors, (x) => { sol.setHalfSensors(x); maj(); }));
              m.appendChild(ui.rang({ nom: 'Durée d’écoute gardée', min: 0.3, max: 1, pas: 0.05, val: sol.listenFraction, fmt: pc, change: (x) => { sol.listenFraction = x; } }));
              m.appendChild(ui.boutons([['Contrôle sans réémission', () => { if (sol.recordedSignals) { sol.startReplay(true); maj(); E.tiroir(null); } else E.toast('Enregistre d’abord une goutte.'); }]]));
              m.appendChild(carte); r.appendChild(m);
            }
          }
        });
      }

      // ─────────── la Croisée et le Piano ───────────
      if (id === 'croisee' || id === 'piano') {
        const champ = new CrossSeaField(), rend = new CrossSeaRenderer(canvas, champ); champ.mode = id; bientot.push(() => rend.detruire());
        let tire = null; const regs = {};
        ecouteur(canvas, 'pointerdown', (e) => { if (champ.mode !== 'piano' || !champ.keysVisible) return; const w = rend.screenToWorldTop(e.clientX, e.clientY); for (const f of champ.floats) if (Math.hypot(f.x - w.x, f.z - w.z) < 0.78) { tire = f; canvas.setPointerCapture(e.pointerId); return; } });
        ecouteur(canvas, 'pointermove', (e) => { if (!tire) return; const w = rend.screenToWorldTop(e.clientX, e.clientY); tire.x = w.x; tire.z = w.z; });
        const fin = () => { tire = null; }; ecouteur(canvas, 'pointerup', fin); ecouteur(canvas, 'pointercancel', fin);
        const note = ui.lecture(null, '');
        return Object.assign(base, {
          image(dt) { rend.echelle = S.echelle; if (!S.pause) champ.step(dt * (S.lent ? 0.35 : 1), aud()); rend.render(); if (id === 'piano') note.textContent = 'Notes jouées : ' + champ.notesPlayedCount + ' · gamme : ' + ({ pentatonic: 'pentatonique', lydian: 'lydienne', minor: 'mineure', hirajoshi: 'hirajoshi' }[champ.scaleKey] || champ.scaleKey); },
          panneau(onglet, r) {
            const houle = (nom, w) => { const s = ui.sect(nom); s.appendChild(ui.rang({ nom: 'Direction', min: -90, max: 180, pas: 1, val: w.dirDeg, fmt: (x) => Math.round(x) + '°', change: (x) => { w.dirDeg = x; } })); s.appendChild(ui.rang({ nom: 'Période', min: 2, max: 6.5, pas: 0.1, val: w.period, fmt: (x) => fr(x) + ' s', change: (x) => { w.period = x; } })); s.appendChild(ui.rang({ nom: 'Hauteur', min: 0, max: 0.9, pas: 0.02, val: w.amp, fmt: (x) => fr(x, 2) + ' m', change: (x) => { w.amp = x; } })); return s; };
            if (onglet === 'regarder') {
              const v = ui.sect('Vue'); v.appendChild(ui.puces([['skimming', 'Ras de l’eau'], ['top', 'Vue verticale']], champ.view, (x) => { champ.view = x; })); r.appendChild(v);
              r.appendChild(houle('Première houle', champ.w1)); r.appendChild(houle('Deuxième houle', champ.w2));
              const c = ui.sect('Lumière'); c.appendChild(ui.rang({ nom: 'Crépuscule', min: 0, max: 1, pas: 0.02, val: champ.dusk, fmt: pc, change: (x) => { champ.dusk = x; } })); r.appendChild(c); commun(r);
            } else if (onglet === 'faconner' && id === 'piano') {
              const d = ui.sect('Les touches', 'Les flotteurs jouent une note quand la houle les soulève au-delà du seuil. Glisse-les à la main.');
              d.appendChild(ui.puces([['line', 'En ligne'], ['pass', 'Dans une passe'], ['island', 'Autour d’une île']], champ.layout, (x) => { champ.buildFloats(x); }));
              d.appendChild(ui.rang({ nom: 'Écartement', min: 0.55, max: 1.25, pas: 0.05, val: champ.spacing, fmt: (x) => fr(x, 2) + ' ×', change: (x) => { champ.spacing = x; champ.buildFloats(champ.layout); } }));
              d.appendChild(ui.rang({ nom: 'Seuil de déclenchement', min: 0.05, max: 0.45, pas: 0.01, val: champ.threshold, fmt: (x) => fr(x, 2) + ' m', change: (x) => { champ.threshold = x; } }));
              d.appendChild(ui.bascule('Digue', champ.dike.enabled, (x) => { champ.dike.enabled = x; }));
              d.appendChild(ui.bascule('Montrer le clavier', champ.keysVisible, (x) => { champ.keysVisible = x; }));
              r.appendChild(d);
            } else if (onglet === 'mesurer' && id === 'piano') { const m = ui.sect('Ce qui se joue'); m.appendChild(note); r.appendChild(m); }
            else if (onglet === 'ecouter' && id === 'piano') {
              const s = ui.sect('Musique des marées');
              s.appendChild(ui.puces([['pentatonic', 'Pentatonique'], ['lydian', 'Lydienne'], ['minor', 'Mineure'], ['hirajoshi', 'Hirajoshi']], champ.scaleKey, (x) => { champ.scaleKey = x; }));
              s.appendChild(ui.bascule('Concert au crépuscule', champ.concertActive, (x) => { champ.concertActive = x; if (x) { champ.dusk = Math.max(champ.dusk, 0.8); if (aud() && !aud().enabled) { aud().setEnabled(true); enSon = true; } } }, 'La mer joue seule, en mélodie.'));
              r.appendChild(s);
            }
            if (id === 'croisee' && onglet === 'mesurer') r.appendChild(ui.note('Là où les crêtes se rencontrent, la hauteur s’ajoute : de gros monticules (jusqu’à la somme des deux houles) alternent avec des creux calmes.'));
          }
        });
      }
      return base;
    }

    function commun(r) {
      const s = ui.sect();
      s.appendChild(ui.boutons([[S.pause ? 'Reprendre' : 'Pause', (b) => { S.pause = !S.pause; b.textContent = S.pause ? 'Reprendre' : 'Pause'; }], [S.lent ? 'Vitesse normale' : 'Ralenti', (b) => { S.lent = !S.lent; b.textContent = S.lent ? 'Vitesse normale' : 'Ralenti'; }]]));
      r.appendChild(s);
    }

    function aller(id) {
      if (vue) { try { vue.detruire(); } catch (x) { console.error(x); } vue = null; }
      vueId = VUES.some((v) => v[0] === id) ? id : 'mare'; S.perdu = false;
      try { vue = monter(vueId); } catch (x) { console.error(x); hote.insertAdjacentHTML('beforeend', '<p class="eau-erreur">Cette vue ne peut pas s’ouvrir ici.</p>'); vue = null; }
      lieuxListe.forEach((l) => { l.actif = l.id === vueId; });
      EAU.ecrire('labo', vueId);
    }
    const lieuxListe = VUES.map(([id, nom, note]) => ({ id, nom, court: nom.replace(/^La |^Le /, '').replace(/^./, (c) => c.toUpperCase()), note, groupe: 'Cinq vues', actif: false }));
    aller(ctx.sous || EAU.lire('labo', 'mare'));
    let tLect = 0;
    return {
      titreLieux: 'Les vues du laboratoire', lieux: lieuxListe,
      ou: () => vueId,
      lieu(id) { aller(id); },
      ouvrirLieu(id) { aller(id); E.toast(VUES.find((v) => v[0] === id)[1] + '.'); },
      panneau(onglet, racine, e) { if (vue && vue.panneau) vue.panneau(onglet, racine, e); },
      qualite(q) { S.echelle = q.echelle || 1; },
      image(dt) { if (vue && vue.image) { vue.image(dt); tLect += dt; if (tLect > 0.4) { tLect = 0; vue.lecture && vue.lecture(); } } },
      son(actif) { enSon = actif; const a = moteurSon(); if (a) { const p = a.setEnabled(actif); p && p.catch && p.catch(() => {}); } },
      fiche: () => 'labo-' + vueId,
      photo: () => (vue && vue.canvas) || null,
      detruire() { if (vue) vue.detruire(); try { audio && audio.setEnabled(false); } catch (x) { /* rien */ } },
      _vue: () => vue
    };
  }

  (window.EAU_ESPACES = window.EAU_ESPACES || []).push({
    id: 'labo', nom: 'Le laboratoire', court: 'Labo', resume: 'La mare, la cuve à ondes, la goutte retrouvée, la mer croisée, le piano.',
    icone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3"/><path d="M7.5 15h9" opacity=".6"/></svg>',
    creer
  });
})(typeof window !== 'undefined' ? window : globalThis);
