/* Le Graveur à deux mains · les menus communs, par l'adaptateur ../menu/depuis-ecrin.js. Tableau « ancien → nouveau » : NOTES.md. */
(function (GV) {
  'use strict';
  const M = window.MENU;
  const vus = new Set();
  const icone = (t, nom) => {
    if (!t || !/^<svg/.test(t)) return nom;
    const id = 'gv-' + nom;
    if (!vus.has(id)) { vus.add(id); M.icone(id, t.replace(/^<svg[^>]*>|<\/svg>$/g, '')); }
    return id;
  };

  /* x : ce que la coquille (gv-interface.js) prête aux menus */
  GV.menu = function (x) {
    const fils = () => (x.courant() === 'fils' && x.inst() && x.inst().mains) || null;
    const pause = () => { const a = x.inst(); return ((a && a.actions && a.actions()) || []).find((l) => l.id === 'pause'); };
    function bas() {
      if (!x.inst() || x.enPage()) return [];
      const l = x.rang().filter((r) => r.id !== 'pause').map((r) => ({
        id: 'g-' + r.id, nom: r.nom, icone: icone(r.icone, r.id), type: 'action', actif: () => !!r.actif, faire: () => { r.agir(); x.relire(); }
      }));
      l.push({ id: 'dessins', nom: x.courant() === 'cuivre' ? 'Tirage' : 'Dessins', icone: icone(x.icones.machineP, 'machine'), type: 'action', faire: x.panneau });
      return l.slice(0, 9);
    }
    /* la manette, à la table aux fils : un stick par main */
    const stick = (k, nom) => ({ nom, bouger: (dx, dy, dt) => { const m = fils(); if (m) m.poser(k, m.lire()[k] + dy * 60 * (dt || 0.016)); } });
    return {
      module: 'graveur', nom: 'Le Graveur à deux mains', classe: 'gv',
      peau: { matiere: 'laiton', accent: '#e0b061', fond: '#2a190e', trait: '#f3e6cc' },
      scene: () => (x.enBal() ? 'bal' : x.courant() || GV.reglages.ouverture.banc),
      aller: (id) => x.aller(id),
      temps: { pause: { visible: () => !!pause(), lire: () => !!(pause() || {}).actif, ecrire: (v) => { if (v !== !!(pause() || {}).actif) { x.inst().agir('pause'); x.relire(); } } } },
      manette: () => (fils() && !x.enPage() ? { stickG: stick(0, 'Main gauche'), stickD: stick(1, 'Main droite') } : {}),
      /* les quatre machines et le bal sont au plan */
      onglets: { pendules: false, compas: false, fils: false, cuivre: false, machine: false, carnet: false },
      gauche: () => [
        { id: 'carnet', nom: 'Carnet', icone: 'carnet', type: 'action', faire: x.carnet },
        { id: 'machine', nom: 'Machine', icone: icone(x.icones.machineP, 'machine'), type: 'action', faire: x.panneau }],
      bas,
      creations: { coffre: () => x.coffre(), garder: x.garder, ouvrir: x.reprendre },
      cache: () => x.enBal()
    };
  };
})(window.GV);
