/* Microcosmes — mc-modeles.js : « Au-delà des microscopes ». Quand même le plus fort des microscopes s'arrête, on passe aux modèles :
   le nuage d'un électron (hydrogène), la plus grande loupe du monde (collisions de particules), la pointe qui sent les atomes (effet tunnel).
   Le moteur de chaque modèle vient de MCAUDELA (mc-audela.js) ; ici : le poste, avec des pièces dont les réglages sont lus dans `controles`. */
(function () {
  'use strict';
  if (!window.MCAUDELA) return;
  const P = window.MCP;
  const LISTE = [{ id: 'hydrogene', nom: 'Hydrog\u00E8ne', couleur: '#7a58c8' }, { id: 'collision', nom: 'Collision', couleur: '#3a8fb0' }, { id: 'tunnel', nom: 'Pointe tunnel', couleur: '#b0793a' }];
  MC.enregistrer('audela', {
    nom: 'Au-del\u00E0 des microscopes', epoque: 'Mod\u00E8les, imagin\u00E9s mais justes', couleurs: ['#3a2a5c', '#0e0a1c', '#e6dcff'],
    monter(poste) {
      let m = null, titre = '';
      const zone = document.createElement('div'); poste.hote.append(zone);
      function charger(id) {
        m = MCAUDELA.creer(id); zone.innerHTML = ''; titre = m.titre || id;
        const kids = [];
        for (const c of m.controles || []) {
          if (c.type === 'curseur') { const val = P.levier({ valeur: (c.val - c.min) / (c.max - c.min), longueur: 180, matiere: 'chrome', etiquette: c.nom, texte: (v) => String(+(c.min + v * (c.max - c.min)).toPrecision(3)), cran: c.pas ? Math.round((c.max - c.min) / c.pas) : 0, surChange(v) { m.regler(c.id, c.min + v * (c.max - c.min)); } }); kids.push(poste.bloc(null, val)); }
          else if (c.type === 'choix') { const t = P.touches({ options: (c.options || []).map((o) => (typeof o === 'object' ? { id: String(o.v), etiq: o.nom } : { id: String(o), etiq: String(o) })), valeur: String(c.val), etiquette: c.nom, surChange(v) { const o = (c.options || []).find((q) => String(q.v) === v); m.regler(c.id, o ? o.v : v); } }); kids.push(poste.bloc(c.nom, t)); }
          else if (c.type === 'bouton') { const t = P.touches({ options: [{ id: 'x', etiq: c.nom }], valeur: '', surChange() { m.regler(c.id); setTimeout(() => t.regler('', true), 250); } }); kids.push(poste.bloc(null, t)); }
          else { const i = P.interrupteur({ valeur: !!c.val, etiquette: c.nom, surChange(v) { m.regler(c.id, v); } }); kids.push(poste.bloc(null, i)); }
        }
        if (kids.length) poste.rangee(...kids);
        const r = document.createElement('div'); r.className = 'rangee'; r.innerHTML = ''; const a = document.createElement('div'); a.className = 'aide'; a.textContent = m.texte || ''; r.append(a); zone.append(r);
        const rr = zone.parentNode.querySelectorAll('.rangee'); rr.forEach((x) => zone.append(x));
      }
      return {
        modele: true, rond: false, vivants: false, sansBarre: true, S: {},
        liste: () => LISTE, charger, anime: () => true, pas() { },
        dessiner2D(c, n, t) { if (m) { c.save(); c.fillStyle = '#05050c'; c.fillRect(0, 0, n, n); try { m.dessiner(c, n, n, t); } catch (e) { /* un modèle ne doit pas arrêter le poste */ } c.restore(); } },
        lecture() { return { titre: titre, grands: m && m.informations ? (() => { const q = m.informations(); return [['Ce que tu vois', q.texte || ''], ['Échelle', q.echelle || '']]; })() : [] }; },
        aideAppareil: () => 'Ces trois images ne sont pas des photos : ce sont des mod\u00E8les calcul\u00E9s. Les points de l\u2019hydrog\u00E8ne sont des tirages au sort de la position possible d\u2019un \u00E9lectron, jamais une trajectoire.',
      };
    },
  });
})();
