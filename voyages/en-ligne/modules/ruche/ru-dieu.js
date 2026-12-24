/* GOD MODE — RETIRER AVANT PRODUCTION */
/* Outil d'essais : n'utilise que l'API publique de RU (sauter, appliquer, etat, on). Le moteur ne le connaît pas ; le supprimer ne casse rien
   (construire.mjs --sans-dieu coupe ce fichier). Actif seulement en mode essais : ?gm=1, ?essais ou #essais dans l'adresse,
   ou drapeau d'essais posé par la boutique (window.ACCES_TEST). Bouton « 🐝 GM » discret en bas à gauche. */
(function (g) {
  'use strict';
  const url = String(g.location && (g.location.search + g.location.hash));
  if (!(g.ACCES_TEST || /[?&](gm=1|essais)\b|#essais/.test(url))) return;
  const el = (t, css, html) => { const e = document.createElement(t); if (css) e.style.cssText = css; if (html != null) e.innerHTML = html; return e; };
  let panneau = null, dernierEvt = null;
  const attendre = setInterval(() => {
    if (!g.RU || !RU.etat || !document.getElementById('ru-app')) return; clearInterval(attendre);
    RU.on('evenement', (ev) => { dernierEvt = ev.id; });
    const b = el('button', 'position:fixed;left:6px;top:0;z-index:200;min-height:40px;padding:0 10px;border-radius:20px;border:1px solid #8a6a2a;background:#2a1d10cc;color:#f4ecd8;font:12px system-ui;opacity:.55', '🐝 GM');
    b.onclick = () => (panneau ? fermer() : ouvrir()); document.body.appendChild(b);
    // coin bas gauche de la scène : ne recouvre ni le journal ni les compteurs
    const place = () => { const r = document.getElementById('ru-scene').getBoundingClientRect(); b.style.top = Math.round(r.bottom - 46) + 'px'; }; place(); setInterval(place, 800); addEventListener('resize', place);
  }, 300);
  const fermer = () => { if (panneau) { panneau.remove(); panneau = null; RU.pause(false); } };
  function ligne(txt, fn, css) { const x = el('button', 'display:block;width:100%;text-align:left;min-height:40px;padding:6px 10px;margin:0 0 4px;border-radius:10px;border:1px solid #6a4f22;background:#3a2a1a;color:#f4ecd8;font:13px system-ui;' + (css || ''), txt); x.onclick = () => { fn(); }; return x; }
  function ouvrir() {
    RU.pause(true); const D = RU.donnees, E = RU.etat;
    panneau = el('div', 'position:fixed;inset:0;z-index:300;background:#1c130af2;color:#f4ecd8;padding:12px;overflow:auto;font:13px system-ui;-webkit-overflow-scrolling:touch');
    panneau.appendChild(el('div', 'display:flex;gap:8px;align-items:center;margin-bottom:8px', '<b style="flex:1;font-size:16px">GOD MODE — essais</b>')); const x = ligne('Fermer', fermer, 'width:auto;margin:0'); panneau.firstChild.appendChild(x);
    const sect = (t) => panneau.appendChild(el('div', 'margin:10px 0 4px;color:#e9b24a;font-weight:700', t));
    sect('Jalons (saut)'); for (const j of D.jalons) panneau.appendChild(ligne((j.pct != null ? j.pct + ' % · ' : '') + j.titre + (E.vus[j.id] ? ' ✓' : ''), () => { RU.sauter(j.id); fermer(); }));
    sect('Choix majeurs (saut au jalon, puis cartes)'); for (const c of D.choix.filter((c) => c.majeur || c.pct)) { const j = D.jalons.find((j) => (j.effets || []).some((e) => e.choix === c.id)); if (j) panneau.appendChild(ligne((c.pct || '') + ' % · ' + c.id + ' → ' + j.id, () => { RU.sauter(j.id); fermer(); })); }
    sect('Ressources et états');
    panneau.appendChild(ligne('× 1000 nectar, miel, cire', () => { for (const k of ['nectar', 'miel', 'cire']) RU.appliquer({ ajouter: { [k]: Math.max(1000000, E[k] * 999) } }); }));
    panneau.appendChild(ligne('Tout débloquer (améliorations, fleurs, catalogue)', () => { RU.appliquer([{ debloquer: D.ameliorations.map((a) => a.id).concat(D.fleurs.map((f) => f.id)) }, { catalogue: true }]); }));
    panneau.appendChild(ligne('+ 1 saison (90 jours)', () => { RU.appliquer({ fixer: { jour: Math.floor(E.jour) + 90 } }); }));
    panneau.appendChild(ligne('Population + 10 000', () => { RU.appliquer({ ajouter: { pop: 10000 } }); }));
    panneau.appendChild(ligne('Froid + 200', () => { RU.appliquer({ ajouter: { froid: 200 } }); }));
    panneau.appendChild(ligne('Rejouer le dernier événement (' + (dernierEvt || 'aucun') + ')', () => { if (dernierEvt) RU.appliquer({ evenement: dernierEvt }); }));
    sect('Peindre'); for (const n of ['printemps', 'ete', 'automne', 'delave', 'faux-printemps', 'gel', 'pluie', 'neige', 'ruines', 'printemps-final']) panneau.appendChild(ligne(n, () => RU.appliquer({ peindre: n }), 'display:inline-block;width:auto;margin-right:4px'));
    sect('Danses'); for (const n of ['fretillante', 'ronde', 'tremblante', 'stop', 'debat']) panneau.appendChild(ligne(n, () => { RU.appliquer({ danse: { genre: n } }); fermer(); }, 'display:inline-block;width:auto;margin-right:4px'));
    sect('Champs secrets'); for (const c of (D.cache.champs || [])) panneau.appendChild(ligne(c.id, () => { RU.appliquer({ danse: { genre: 'fretillante', champ: c.id } }); fermer(); }, 'display:inline-block;width:auto;margin-right:4px'));
    sect('Fins'); for (const f of D.fins) panneau.appendChild(ligne(f.nom || f.id, () => { RU.appliquer({ fin: f.id }); fermer(); }));
    sect('Persistance'); panneau.appendChild(ligne('Effacer la sauvegarde et recharger', () => { try { indexedDB.deleteDatabase('voyages-coffre'); Object.keys(localStorage).filter((k) => /^coffre:ruche/.test(k)).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* */ } setTimeout(() => location.reload(), 400); }, 'background:#6a2a1a'));
    document.body.appendChild(panneau);
  }
})(window);
/* FIN GOD MODE */
