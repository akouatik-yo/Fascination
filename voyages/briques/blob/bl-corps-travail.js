/* Le Blob · le corps dans un travailleur, avec repli dans la page si le travailleur manque (fichier ouvert hors serveur : passe par un Blob, donc possible).
 * t = BL.corpsTravail({ monde, graine, fragments, avance: secondes déjà vécues, cadence: images par seconde }) ;
 * t.image : dernier état dessinable (mêmes noms que le corps : voile, masse, trace, sel, lumiere, interdit, flocons, tubes, nx, nz…), à donner à vrai.recevoir ;
 * t.pas(dt) ; t.geste('nourrir', x, z, r) ; t.surImage = f ; t.surEvenement = f ; t.photo() → Promise ; t.dansLaPage ; t.detruire().
 * Les champs du monde (relief, interdit, sel) doivent être des Float32Array nx × nz, pas des fonctions. */
(function (racine) {
  'use strict';
  const BL = racine.BL = racine.BL || {};
  /* Ce qui tourne de l'autre côté : une boucle sans horloge propre, c'est la page qui donne le temps. */
  BL.fabriqueBoucle = function (BL, envoyer) {
    let c = null, cadence = 15, du = 0, ev = [], libres = [], fixes = '';
    const CH = ['voile', 'masse', 'trace', 'lumiere'];
    function image(force) {
      c.champs();
      const N = c.nx * c.nz, b = libres.pop() || {}; for (const k of CH) { if (!b[k] || b[k].length !== N) b[k] = new Float32Array(N); b[k].set(c[k]); }
      const T = c.tubes(); if (!b.donnees || b.donnees.length < T.nb * 12) { b.donnees = new Float32Array(T.nb * 12 + 6000); b.liens = new Int32Array(T.nb * 3 + 1500); } b.donnees.set(T.donnees); b.liens.set(T.liens);
      const m = { type: 'image', b, nb: T.nb, nx: c.nx, nz: c.nz, points: c.maille.n, aretes: c.maille.ne, t: c.t, ev, court: c.etatCourt(), ms: image.ms, flocons: c.flocons.map((f) => ({ id: f.id, num: f.num, x: f.x, z: f.z, r: f.r, reste: f.reste, couvert: f.couvert, enveloppe: f.enveloppe })) }; ev = [];
      let s = 0; for (let i = 0; i < N; i += 7) s += c.sel[i] * (i % 97 + 1) + c.interdit[i] * (i % 89 + 1); s = s.toFixed(3); if (s !== fixes || force) { fixes = s; m.sel = c.sel.slice(); m.interdit = c.interdit.slice(); }
      envoyer(m, CH.map((k) => b[k].buffer).concat([b.donnees.buffer, b.liens.buffer]));
    }
    return function (m) {
      if (m.type === 'creer') { c = BL.corps(m.o); c.rythmeChamps = 0; cadence = m.o.cadence || 15; if (m.o.photo) c.reprendre(m.o.photo); c.surEvenement((e) => ev.push(e)); if (m.o.avance) c.avancer(m.o.avance); image(true); }
      else if (m.type === 'pas') { const t0 = Date.now(), k = c.pas(m.dt); if (k) image.ms = (image.ms || 0) * 0.9 + (Date.now() - t0) / k * 0.1; du += m.dt; if (du >= 1 / cadence) { du = 0; image(false); } }
      else if (m.type === 'geste') { c[m.nom](...m.args); }
      else if (m.type === 'rendre') { if (libres.length < 3) libres.push(m.b); }
      else if (m.type === 'graphe') envoyer({ type: 'reponse', n: m.n, v: c.graphe(m.r) }, []);
      else if (m.type === 'photo') envoyer({ type: 'reponse', n: m.n, v: c.photo() }, []);
    };
  };
  BL.corpsTravail = function (o) {
    const t = { image: null, pret: false, dansLaPage: false, surImage: null, surEvenement: null }; let w = null, boucle = null, sel, interdit, n = 0, attente = 0; const demandes = {};
    function recevoir(m) {
      if (m.type === 'reponse') { demandes[m.n](m.v); delete demandes[m.n]; return; }
      if (m.sel) { sel = m.sel; interdit = m.interdit; } const av = t.image && t.image.b; attente = 0;
      t.image = Object.assign(m, { voile: m.b.voile, masse: m.b.masse, trace: m.b.trace, lumiere: m.b.lumiere, sel, interdit, tubes: { nb: m.nb, donnees: m.b.donnees.subarray(0, m.nb * 12), liens: m.b.liens.subarray(0, m.nb * 3) } }); t.pret = true;
      if (av) envoyer({ type: 'rendre', b: av }, ['voile', 'masse', 'trace', 'lumiere', 'donnees', 'liens'].map((k) => av[k].buffer));
      if (t.surEvenement) for (const e of m.ev) t.surEvenement(e); if (t.surImage) t.surImage(t.image);
    }
    function envoyer(m, tr) { if (w) w.postMessage(m, tr || []); else boucle(m); }
    function dansPage() { w = null; t.dansLaPage = true; boucle = BL.fabriqueBoucle(BL, recevoir); boucle({ type: 'creer', o }); }
    try {
      if (o.sansTravailleur || typeof Worker === 'undefined') throw 0;
      const src = '(' + BL.fabriques.maille + ')(self);(' + BL.fabriques.corps + ')(self);const B=(' + BL.fabriqueBoucle + ')(self.BL,(m,t)=>postMessage(m,t));onmessage=(e)=>B(e.data);';
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })); w = new Worker(url); w.onmessage = (e) => { if (!t.pret) URL.revokeObjectURL(url); recevoir(e.data); }; w.onerror = () => { if (!t.pret) dansPage(); }; w.postMessage({ type: 'creer', o });
    } catch (e) { setTimeout(dansPage, 0); }
    t.pas = (dt) => { if (!t.pret || attente > 0.5) return; attente += dt; envoyer({ type: 'pas', dt }); };   // le travailleur prend du retard : on ralentit, on n'empile pas
    t.geste = (nom, ...args) => envoyer({ type: 'geste', nom, args });
    const demander = (m) => new Promise((ok) => { m.n = ++n; demandes[m.n] = ok; envoyer(m); }); t.photo = () => demander({ type: 'photo' }); t.graphe = (r) => demander({ type: 'graphe', r });
    t.detruire = () => { if (w) w.terminate(); w = boucle = null; };
    return t;
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
