/* Voyages · coffre — sauvegarde locale, export/import JSON, liste « Mes créations ». Global COFFRE. Voir NOTES.md.
   IndexedDB (base « voyages-coffre », partagée par tous les modules de la même origine), repli sur localStorage, repli final en mémoire :
   le module marche toujours, sans jamais lever d'exception. Tout est asynchrone (Promesses). */
(function (g) {
  'use strict';
  const BASE = 'voyages-coffre', MAGASIN = 'creations', FORMAT = 'voyages-creation';
  let dbP = null, mode = null; const memoire = new Map();
  const maintenant = () => Date.now();
  const nouvelId = () => maintenant().toString(36) + Math.random().toString(36).slice(2, 6);

  function ouvrirIDB() {
    if (dbP) return dbP;
    dbP = new Promise((res) => {
      try {
        if (!g.indexedDB) return res(null);
        const r = g.indexedDB.open(BASE, 1);
        r.onupgradeneeded = () => { const s = r.result.createObjectStore(MAGASIN, { keyPath: 'cle' }); s.createIndex('module', 'module'); };
        r.onsuccess = () => res(r.result); r.onerror = () => res(null); r.onblocked = () => res(null);
      } catch (e) { res(null); }
    });
    return dbP;
  }
  const LS = 'coffre:';
  const ls = {
    ok() { try { const k = LS + '_t'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; } catch (e) { return false; } },
    tous() { const o = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(LS) && k !== LS + '_t') { try { o.push(JSON.parse(localStorage.getItem(k))); } catch (e) { /* entrée illisible : ignorée */ } } } } catch (e) { /* */ } return o; },
    ecrire(e) { localStorage.setItem(LS + e.cle, JSON.stringify(e)); }, lire(c) { try { return JSON.parse(localStorage.getItem(LS + c)); } catch (e) { return null; } }, effacer(c) { try { localStorage.removeItem(LS + c); } catch (e) { /* */ } }
  };
  async function moteur() {
    if (mode) return mode; const db = await ouvrirIDB();
    if (db) { mode = 'idb'; return mode; } mode = ls.ok() ? 'ls' : 'memoire'; return mode;
  }
  function tx(db, ecriture) { return db.transaction(MAGASIN, ecriture ? 'readwrite' : 'readonly').objectStore(MAGASIN); }
  const pr = (rq) => new Promise((res, rej) => { rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); });

  async function ecrire(e) {
    const m = await moteur();
    if (m === 'idb') { try { await pr(tx(await ouvrirIDB(), true).put(e)); return true; } catch (x) { /* quota ou base fermée : on bascule */ } }
    try { ls.ecrire(e); mode = 'ls'; return true; } catch (x) { memoire.set(e.cle, e); mode = 'memoire'; return false; }
  }
  async function lire(cle) {
    const m = await moteur(); let e = null;
    if (m === 'idb') { try { e = await pr(tx(await ouvrirIDB()).get(cle)); } catch (x) { e = null; } }
    return e || ls.lire(cle) || memoire.get(cle) || null;
  }
  async function toutes() {
    const m = await moteur(); let l = [];
    if (m === 'idb') { try { l = await pr(tx(await ouvrirIDB()).getAll()); } catch (x) { l = []; } }
    const vus = new Set(l.map((e) => e.cle)); ls.tous().concat([...memoire.values()]).forEach((e) => { if (!vus.has(e.cle)) { vus.add(e.cle); l.push(e); } });
    return l;
  }
  async function effacer(cle) {
    const m = await moteur(); if (m === 'idb') { try { await pr(tx(await ouvrirIDB(), true).delete(cle)); } catch (x) { /* */ } }
    ls.effacer(cle); memoire.delete(cle);
  }
  const resume = (e) => ({ id: e.id, module: e.module, nom: e.nom, vignette: e.vignette || null, cree: e.cree, modifie: e.modifie, taille: e.taille || 0, version: e.version });

  function creer(o) {
    o = o || {}; const module = o.cle || o.module; if (!module) throw new Error('COFFRE.creer : « cle » (nom du module) est nécessaire.');
    const version = o.version || 1; let minuteur = 0;
    const C = {
      module, version,
      /* sauver(id|null, donnees, {nom, vignette}) → id. `donnees` : tout ce qui se sérialise en JSON. */
      async sauver(id, donnees, meta) {
        meta = meta || {}; id = id || nouvelId(); const ancien = await lire(module + '/' + id); const t = maintenant();
        const json = JSON.stringify(donnees === undefined ? null : donnees);
        const e = { cle: module + '/' + id, id, module, nom: meta.nom || (ancien && ancien.nom) || 'Sans titre', vignette: meta.vignette || (ancien && ancien.vignette) || null, cree: ancien ? ancien.cree : t, modifie: t, version, taille: json.length, donnees: json };
        const ok = await ecrire(e); if (o.surSauvegarde) o.surSauvegarde(resume(e), ok); return id;
      },
      /* lire(id) → { id, nom, donnees, … } ou null. Si la version diffère, `migrer(donnees, ancienneVersion)` du module est appelé. */
      async lire(id) {
        const e = await lire(module + '/' + id); if (!e) return null; let d = null; try { d = JSON.parse(e.donnees); } catch (x) { return null; }
        if (e.version !== version && o.migrer) { try { d = o.migrer(d, e.version); } catch (x) { return null; } }
        return Object.assign(resume(e), { donnees: d });
      },
      async liste() { return (await toutes()).filter((e) => e.module === module).map(resume).sort((a, b) => b.modifie - a.modifie); },
      async supprimer(id) { await effacer(module + '/' + id); },
      async renommer(id, nom) { const e = await lire(module + '/' + id); if (!e) return false; e.nom = nom; e.modifie = maintenant(); await ecrire(e); return true; },
      /* Sauvegarde automatique : `fournir()` rend les données (ou null pour sauter) ; une seule création « auto » par module. */
      auto(fournir, secondes, meta) {
        clearInterval(minuteur); const faire = async () => { let d; try { d = fournir(); } catch (x) { return; } if (d != null) await C.sauver('auto', d, Object.assign({ nom: 'Reprise automatique' }, meta)); };
        minuteur = setInterval(faire, (secondes || 60) * 1000); const quitter = () => { if (document.visibilityState === 'hidden') faire(); };
        document.addEventListener('visibilitychange', quitter); return () => { clearInterval(minuteur); document.removeEventListener('visibilitychange', quitter); };
      },
      /* Fichier .json lisible, passé par SOCLE.exporter (partage Android, téléchargement ailleurs). */
      async paquet(id) {
        const e = id ? await C.lire(id) : null; const l = id ? [e] : await Promise.all((await C.liste()).map((r) => C.lire(r.id)));
        const paquet = { format: FORMAT, module, version, date: new Date().toISOString(), creations: l.filter(Boolean).map((x) => ({ nom: x.nom, vignette: x.vignette, version: x.version, donnees: x.donnees })) };
        const nom = module + (id && e ? '-' + String(e.nom).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : '-sauvegarde') + '.json';
        return { texte: JSON.stringify(paquet), nom };
      },
      async exporter(id) { const p = await C.paquet(id); if (g.SOCLE && g.SOCLE.exporter) return g.SOCLE.exporter(p.texte, p.nom, 'application/json'); return false; },
      /* importer(texte | File | Blob) → liste des identifiants créés. Refuse un fichier d'un autre module. */
      async importer(src) {
        const texte = typeof src === 'string' ? src : await src.text(); let p; try { p = JSON.parse(texte); } catch (x) { throw new Error('Ce fichier n’est pas une sauvegarde Voyages.'); }
        if (!p || p.format !== FORMAT || !Array.isArray(p.creations)) throw new Error('Ce fichier n’est pas une sauvegarde Voyages.');
        if (p.module !== module) throw new Error('Cette sauvegarde vient d’un autre module (' + p.module + ').');
        const ids = []; for (const c of p.creations) { const id = nouvelId(); const e = { cle: module + '/' + id, id, module, nom: c.nom || 'Importée', vignette: c.vignette || null, cree: maintenant(), modifie: maintenant(), version: c.version || p.version || 1, taille: JSON.stringify(c.donnees).length, donnees: JSON.stringify(c.donnees) }; await ecrire(e); ids.push(id); }
        return ids;
      },
      /* Liste « Mes créations » dans une feuille de l'écrin. rappels : { ouvrir(creation), nouveau?(), capturer?() → {donnees, nom, vignette} } */
      async ouvrirListe(E, r) {
        r = r || {}; const l = await C.liste(); const div = document.createElement('div'); div.className = 'coffre-liste';
        const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
        div.innerHTML = '<div class="coffre-actions"></div><ul></ul>'; const ul = div.querySelector('ul'), ac = div.querySelector('.coffre-actions');
        const bt = (txt, cls, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'e-bouton ' + (cls || ''); b.textContent = txt; b.onclick = fn; ac.appendChild(b); return b; };
        if (r.capturer) bt('Garder cette création', 'principal', async () => { const c = r.capturer(); if (!c) return; await C.sauver(null, c.donnees, c); E.toast('Création gardée'); C.ouvrirListe(E, r); });
        bt('Tout exporter', '', async () => { try { await C.exporter(); } catch (x) { E.toast('Export impossible'); } });
        bt('Importer', '', () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => { try { const n = (await C.importer(i.files[0])).length; E.toast(n + ' création(s) importée(s)'); C.ouvrirListe(E, r); } catch (x) { E.toast(x.message, 4000); } }; i.click(); });
        if (!l.length) ul.innerHTML = '<li class="coffre-vide">Rien de gardé pour l’instant.</li>';
        l.forEach((c) => {
          const li = document.createElement('li'); const d = new Date(c.modifie).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
          li.innerHTML = (c.vignette ? '<img alt="" src="' + esc(c.vignette) + '">' : '<span class="coffre-sans"></span>') + '<span class="coffre-nom"><b>' + esc(c.nom) + '</b><small>' + d + ' · ' + Math.max(1, Math.round(c.taille / 1024)) + ' Ko</small></span>';
          const ou = document.createElement('button'); ou.type = 'button'; ou.className = 'e-bouton principal'; ou.textContent = 'Ouvrir'; ou.onclick = async () => { const x = await C.lire(c.id); if (x) { E.fermerFeuille(); r.ouvrir && r.ouvrir(x); } else E.toast('Création illisible'); };
          const ex = document.createElement('button'); ex.type = 'button'; ex.className = 'e-bouton'; ex.textContent = 'Exporter'; ex.onclick = () => C.exporter(c.id);
          const su = document.createElement('button'); su.type = 'button'; su.className = 'e-bouton'; su.textContent = 'Effacer'; su.onclick = async () => { if (su.dataset.sur) { await C.supprimer(c.id); C.ouvrirListe(E, r); } else { su.dataset.sur = 1; su.textContent = 'Sûr ?'; setTimeout(() => { su.dataset.sur = ''; su.textContent = 'Effacer'; }, 3000); } };
          const bb = document.createElement('div'); bb.className = 'coffre-btns'; bb.append(ou, ex, su); li.appendChild(bb); ul.appendChild(li);
        });
        E.feuille(r.titre || 'Mes créations', div); return div;
      }
    };
    return C;
  }
  /* Toutes les créations de tous les modules (carnet de la boutique) : résumés seulement. */
  async function toutesLesCreations() { return (await toutes()).map(resume).sort((a, b) => b.modifie - a.modifie); }
  g.COFFRE = { creer, toutesLesCreations, mode: () => mode, FORMAT };
})(typeof window !== 'undefined' ? window : globalThis);
