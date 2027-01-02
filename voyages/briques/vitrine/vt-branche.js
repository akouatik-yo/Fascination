/* La vitrine dans le domaine : les zones à toucher des pièces finies, et l'ouverture. Chargé avec le domaine, il ne pèse rien :
   seules les zones (quelques Ko) sont lues à l'entrée d'une pièce ; la visionneuse, le catalogue et three viennent au premier toucher.
   VTB.preparer(piece) ; VTB.zones(piece) ; VTB.ouvrir(piece, { t, x, y }) ; VTB.regarder(piece, vue) ; VTB.oublier(). */
(function (racine) {
  'use strict';
  const VTB = (racine.VTB = racine.VTB || {});
  const BASE = (document.currentScript && document.currentScript.src.replace(/[^/]*$/, '')) || '';
  /* les touches déjà dans les pièces dont l'objet est au catalogue (les autres portent déjà son nom) */
  const objetDe = {};
  for (const n of ['dejeuner', 'chasse', 'tonte', 'peche', 'bergere', 'cartes', 'canards', 'loup', 'corbeaux', 'escargot']) objetDe['salon/' + n] = 'toile-' + n;
  /* ce qui a déjà son propre geste garde son geste (dm-raccord, microscope, rosace, salle de jeu) */
  const GESTES = {
    salon: 'lave feu chouette plaque piano', bibliotheque: 'herbier graveur cherche', 'salle-de-jeu': '',
    cathedrale: 'kaleidoscope resonance lumiere sillage lutherie manivelle', verriere: 'paillasse blob ferrofluide lois pendules maladroits aquareve',
  };
  const aSonGeste = (piece, id) => (GESTES[piece] || '').split(' ').includes(id) || !!(racine.DM && racine.DM.pieces && racine.DM.pieces[piece] && (racine.DM.pieces[piece].objets || {})[id]);

  const lire = (url) => new Promise((ok) => { const x = new XMLHttpRequest(); x.open('GET', BASE + url); x.onload = () => { try { ok(JSON.parse(x.responseText)); } catch (e) { ok([]); } }; x.onerror = () => ok([]); x.send(); });
  const zones = {}, promesses = {};
  VTB.preparer = (piece) => promesses[piece] || (promesses[piece] = Promise.all([lire('touches/' + piece + '-murs.json'), lire('touches/' + piece + '.json')]).then(([a, b]) => { zones[piece] = a.concat(b).filter((z) => !aSonGeste(piece, z.objet || z.id)); return zones[piece]; }));
  VTB.zones = (piece) => zones[piece] || [];

  /* ---------- ouvrir ---------- */
  let charge = null;
  const charger = () => charge || (charge = new Promise((ok, non) => {
    if (racine.VT && racine.VT.ouvrir) return ok();
    const s = document.createElement('script'); s.src = BASE + 'vitrine.js'; s.onload = ok; s.onerror = () => { charge = null; s.remove(); non(new Error('vitrine.js')); }; document.head.appendChild(s);
  }));
  /* la pièce telle qu'elle est à l'écran, prise sur son canvas juste après son dessin */
  const photo = () => new Promise((ok) => {
    const M = racine.MANOIR, E = M && M.interne(); if (!E || E.manuel || !M.sonder) return ok(null);
    let fini = false; const rendre = (c) => { if (fini) return; fini = true; M.sonder(null); ok(c); };
    M.sonder((image) => { image(); try { const t = E.toile, c = document.createElement('canvas'); c.width = 640; c.height = Math.max(2, Math.round(640 * t.height / t.width)); c.getContext('2d').drawImage(t, 0, 0, c.width, c.height); rendre(c); } catch (e) { rendre(null); } });
    setTimeout(() => rendre(null), 300);
  });
  let enCours = false, connus = null;
  /* les noms du catalogue : lus au premier toucher seulement */
  const noms = async () => connus || (connus = Object.assign({}, ...(await Promise.all([lire('catalogue.json'), lire('catalogue-volumes.json')]))));
  VTB.ouvrir = async (piece, d) => {
    let t = d && d.t; if (!t || enCours || (racine.VT && racine.VT.ouverte && racine.VT.ouverte())) return false;
    if (aSonGeste(piece, t.id)) return false;
    /* une touche de la pièce sans objet à montrer laisse la place à la zone qui est aussi sous le doigt */
    enCours = true;
    try {
      if (!t.objet && !objetDe[piece + '/' + t.id] && !(await noms())[t.id]) { if (!d.zone) return false; t = d.zone; }
      const id = t.objet || objetDe[piece + '/' + t.id] || t.id;
      await charger(); const VT = racine.VT, C = await VT.charger(); if (!C[id]) return false;
      const M = racine.MANOIR, E = M.interne(), fond = await photo(), reve = !!(E && E.reve), pause = !!(E && !E.manuel);
      const h = E && E.hote.getBoundingClientRect(), depuis = h ? { x: h.left + d.x, y: h.top + d.y } : { x: innerWidth / 2, y: innerHeight / 2 };
      const MT = racine.MANETTE, ecran = MT && MT.ecran; if (MT) MT.ecran = () => VT.manette();
      const surFermeture = () => { if (MT) MT.ecran = ecran; if (pause) M.pause(false); };
      if (pause) M.pause(true);
      const ok = await VT.ouvrir(id, { depuis, fond, reve, surFermeture, ovale: !!t.ovale });
      if (!ok) surFermeture();
      return ok;
    } catch (e) { console.warn('vitrine : ' + e.message); return false; } finally { enCours = false; }
  };
  /* la pièce s'en va : la vitrine avec elle */
  VTB.oublier = () => { if (racine.VT && racine.VT.ouverte && racine.VT.ouverte()) racine.VT.fermer(); };

  /* ---------- au premier regard d'une vue : un petit éclat sur ce qui se touche (trois au plus, une fois) ---------- */
  const vues = new Set(); let minuterie = 0, feuille = null;
  VTB.regarder = (piece, vue) => {
    const cle = piece + '/' + vue; if (!vue || vues.has(cle) || VTB.derniere === cle) return; VTB.derniere = cle; clearTimeout(minuterie);
    minuterie = setTimeout(async () => {
      await VTB.preparer(piece);
      const E = racine.MANOIR && racine.MANOIR.interne(); if (!E || !E.C || E.manuel || E.trans || !E.vue || E.vue.id !== vue) { VTB.derniere = null; return; }
      const ici = VTB.zones(piece).filter((z) => !z.de || z.de.includes(vue)).map((z) => { const [X, Y, w] = E.C.ecran(z.centre); return { X, Y, w }; })
        .filter((p) => p.w > .05 && p.X > .06 && p.X < .94 && p.Y > .14 && p.Y < .9).sort((a, b) => Math.hypot(a.X - .5, a.Y - .5) - Math.hypot(b.X - .5, b.Y - .5)).slice(0, 3);
      if (!ici.length) return; vues.add(cle);
      if (!feuille) { feuille = document.createElement('style'); feuille.textContent = '.vtb-eclat{position:absolute;z-index:3;width:34px;height:34px;margin:-17px 0 0 -17px;pointer-events:none;opacity:0;animation:vtb-eclat 1.7s ease-in-out forwards;filter:drop-shadow(0 0 5px rgba(255,214,140,.95))}.vtb-eclat::before{content:"";position:absolute;inset:0;background:#fff3d2;clip-path:polygon(50% 0,55% 43%,100% 50%,55% 57%,50% 100%,45% 57%,0 50%,45% 43%)}@keyframes vtb-eclat{0%{opacity:0;transform:scale(.2) rotate(0)}35%{opacity:1;transform:scale(1) rotate(35deg)}65%{opacity:.8;transform:scale(.75) rotate(60deg)}100%{opacity:0;transform:scale(.15) rotate(90deg)}}'; document.head.appendChild(feuille); }
      ici.forEach((p, i) => { const s = document.createElement('i'); s.className = 'vtb-eclat'; s.style.left = (p.X * 100) + '%'; s.style.top = ((1 - p.Y) * 100) + '%'; s.style.animationDelay = (i * .35) + 's'; E.hote.appendChild(s); setTimeout(() => s.remove(), 2900); });
    }, 1300);
  };
})(window);
