/* Fourmilière — bouchon du moteur (coquille). Tient la place de FOU.creer tant que le moteur n'est pas complet : un sol de couleur, des
   points qui errent, les mêmes méthodes et les mêmes évènements que le contrat de fo-outils.js. Il ne fait rien dès que le vrai moteur a
   défini FOU.creer (construire.mjs le retire de l'assemblage dès que tous les fichiers du moteur existent). Sert aux essais de la coquille. */
(function (FOU) {
  'use strict';
  if (typeof FOU.creer === 'function') return;
  const SOLS = { jardin: '#4a3523', prairie: '#4f4a24', gravier: '#6f6656', tropical: '#2c2a18' };
  function creer(zones, opt) {
    opt = opt || {};
    const cv = zones.canvas, c = cv.getContext('2d'), ecouteurs = {};
    const E = { scene: opt.scene || 'jardin', vue: opt.vue || 'terrain', ambiance: opt.ambiance || 'jour', outil: 'regarder', reglages: { cycle: true, vitesse: 1, population: 1 }, t: 0, heure: 17.5, suivi: null };
    const sc = () => (FOU.SCENES && FOU.SCENES[E.scene]) || {};
    const fourmis = []; let monde = { l: 900, h: 640, nids: [{ id: 0, espece: 'lasius-niger', x: 300, y: 320, entrees: [{ x: 300, y: 320, ouverte: true }], pop: 40 }, { id: 1, espece: 'lasius-niger', x: 620, y: 260, entrees: [{ x: 620, y: 260, ouverte: true }], pop: 40 }], objets: [] };
    let raf = 0, last = 0, W = 1, H = 1, cam = { x: 450, y: 320, zoom: 1 };
    const emit = (n, d) => (ecouteurs[n] || []).forEach((f) => { try { f(d); } catch (e) { /* écouteur */ } });
    function init() { fourmis.length = 0; for (let i = 0; i < 80; i++) { const n = monde.nids[i % 2]; fourmis.push({ id: i, x: n.x, y: n.y, a: Math.random() * 6.28, n: n.id }); } }
    function taille() { const dpr = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth || innerWidth; H = cv.clientHeight || innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); c.setTransform(dpr, 0, 0, dpr, 0, 0); cam.zoom = Math.min(W / monde.l, H / monde.h) * 0.95; }
    function pas(dt) { E.t += dt * E.reglages.vitesse; if (E.reglages.cycle) E.heure = (E.heure + dt * 24 / (60 * 12)) % 24; for (const f of fourmis) { f.a += (Math.random() - .5) * .6; f.x += Math.cos(f.a) * 18 * dt; f.y += Math.sin(f.a) * 18 * dt; const n = monde.nids[f.n]; if (Math.hypot(f.x - n.x, f.y - n.y) > 160) f.a = Math.atan2(n.y - f.y, n.x - f.x); } }
    function dessiner() {
      const nuit = E.ambiance === 'nuit', neon = E.ambiance === 'neon';
      c.fillStyle = neon ? '#05060d' : nuit ? '#0a0f1c' : (SOLS[(sc().terrain && sc().terrain.sol) || 'jardin'] || '#4a3523'); c.fillRect(0, 0, W, H);
      c.save(); c.translate(W / 2, H / 2); c.scale(cam.zoom, cam.zoom); c.translate(-cam.x, -cam.y);
      for (const n of monde.nids) { c.fillStyle = '#1b120a'; c.beginPath(); c.arc(n.x, n.y, 14, 0, 6.28); c.fill(); }
      for (const o of monde.objets) { c.fillStyle = '#f4e8c0'; c.beginPath(); c.arc(o.x, o.y, 7, 0, 6.28); c.fill(); }
      c.fillStyle = neon ? '#7ff' : '#0b0a09'; for (const f of fourmis) c.fillRect(f.x - 2, f.y - 1, 4, 2);
      c.restore();
      c.fillStyle = '#ffffff55'; c.font = '12px system-ui'; c.fillText('moteur provisoire', 12, H - 12);
    }
    function boucle(now) { raf = requestAnimationFrame(boucle); const dt = Math.min(.1, (now - (last || now)) / 1000); last = now; pas(dt); dessiner(); }
    let tStats = 0;
    const inst = {
      demarrer() { if (!raf) { last = 0; raf = requestAnimationFrame(boucle); tStats = setInterval(() => emit('stats', inst.etat()), 1000); } },
      arreter() { cancelAnimationFrame(raf); raf = 0; clearInterval(tStats); },
      pas, dessiner, redimensionner: taille,
      scene(id) { if (id === undefined) return E.scene; E.scene = id; init(); return E.scene; },
      vue(v) { if (v === undefined) return E.vue; E.vue = v; emit('vue', { vue: v }); return v; },
      camera: { aller(x, y, z) { cam.x = x; cam.y = y; cam.zoom = Math.max(.35, Math.min(z, 12)); }, suivre(id) { E.suivi = id; }, etat() { return { x: cam.x, y: cam.y, zoom: cam.zoom, vue: E.vue, suivi: E.suivi }; } },
      pointeur() {}, outil(id) { if (id === undefined) return E.outil; E.outil = id; return id; },
      regler(k, v) { if (k === 'ambiance') E.ambiance = v; else E.reglages[k] = v; }, reglage(k) { return k === 'ambiance' ? E.ambiance : E.reglages[k]; },
      action() {}, ecranVersMonde(x, y) { return { x: (x - W / 2) / cam.zoom + cam.x, y: (y - H / 2) / cam.zoom + cam.y, vue: 'dessus' }; }, mondeVersEcran(x, y) { return { x: (x - cam.x) * cam.zoom + W / 2, y: (y - cam.y) * cam.zoom + H / 2 }; },
      etat() { return { scene: E.scene, vue: E.vue, ambiance: E.ambiance, t: E.t, heure: E.heure, jour: Math.floor(E.t / 720) + 1, meteo: 'sec', ips: 60, qualite: 1, especes: { 'lasius-niger': { ouvrieres: fourmis.length, dehors: Math.round(fourmis.length / 3), couvain: { oeufs: 20, larves: 12, nymphes: 8 }, reines: 1, reserve: .5 } }, ressources: { sucre: .5, graines: .5, proies: 0, feuilles: 0 }, pistes: 0, suivi: null, pont: null, traceur: null }; },
      exporter() { return { scene: E.scene, reglages: Object.assign({}, E.reglages) }; }, importer(o) { if (o && o.scene) E.scene = o.scene; },
      photo() { return cv.toDataURL('image/png'); }, detruire() { inst.arreter(); },
      sur(evt, f) { (ecouteurs[evt] = ecouteurs[evt] || []).push(f); return () => { ecouteurs[evt] = (ecouteurs[evt] || []).filter((g) => g !== f); }; },
      monde: { l: monde.l, h: monde.h, nids: monde.nids, poser(t, x, y) { const o = { id: monde.objets.length + 1, type: t, x, y, reste: 1 }; monde.objets.push(o); return o.id; }, retirer() {}, deplacer() {}, objets: () => monde.objets, boucher() {}, effacer() {}, pheromone: () => 0, declencher(t) { emit('evenement', { type: t, texte: 'Évènement : ' + t, importance: 1 }); }, compter: () => fourmis.length, fourmi: () => null, traceur: () => ({ marquees: 0, partages: 0, generations: 0, recit: [] }), pont: null },
    };
    taille(); init(); addEventListener('resize', taille);
    cv.addEventListener('pointerdown', (e) => { const r = inst.ecranVersMonde(e.clientX, e.clientY); let b = null, bd = 400; for (const f of fourmis) { const d = (f.x - r.x) ** 2 + (f.y - r.y) ** 2; if (d < bd) { bd = d; b = f; } } if (b) emit('choix', { id: b.id, espece: 'lasius-niger', nom: 'Ouvrière', role: 'fourrageuse', etat: 'explore', lieu: 'dessus' }); });
    setTimeout(() => emit('pret', {}), 30);
    setInterval(() => emit('evenement', { type: 'piste', texte: 'Une éclaireuse a trouvé une miette.', x: 0, y: 0, importance: 1 }), 20000);
    return inst;
  }
  FOU.creer = creer;
  FOU.bouchon = true;
})(window.FOU = window.FOU || {});
