/* Voyages · essais · profil jetable. Posé en tête de chaque page avec le journal d'essai, avant tout script de module.
   Tant que localStorage['voyages-journal:isole'] existe, la page ne voit qu'un stockage à part : tout ce qu'elle lit, écrit ou supprime
   porte le préfixe « essai~ ». Le profil et les sauvegardes de la personne ne sont ni lus, ni modifiés, ni supprimés, et aucun fichier
   n'est écrit à sa place (exports et téléchargements sont notés, pas faits). Les outils d'essai (journal, carnet du robot, remarques)
   gardent leur place habituelle. Fin : ESSAI_PROFIL.jeter() supprime seulement ce qui porte le préfixe. */
(function (g) {
  'use strict';
  if (g.ESSAI_PROFIL) return;
  const P = 'essai~', DRAPEAU = 'voyages-journal:isole';
  const OUTIL = /^(voyages-journal|voyages-essais|vy-remarques|vy-rm)/;
  let vrai = null, idb = null;
  try { vrai = g.localStorage; idb = g.indexedDB; } catch (e) { /* stockage interdit */ }
  const actif = (() => { try { return !!vrai && vrai.getItem(DRAPEAU) !== null; } catch (e) { return false; } })();
  const exportes = [];
  /* les fichiers des outils d'essai (résultats, journal, notes du bouton orange) sont pour la personne : eux sortent vraiment */
  const FICHIER_OUTIL = /^(voyages-(essais|journal)-|remarques-)/;
  const A = (g.ESSAI_PROFIL = {
    actif, prefixe: P, drapeau: DRAPEAU, exportes, outil: (n) => FICHIER_OUTIL.test(String(n || '')),
    noter(nom, taille) { const x = { nom: String(nom || ''), taille: taille || 0, t: Date.now() }; exportes.push(x); try { g.dispatchEvent(new CustomEvent('voyages-export', { detail: x })); } catch (e) { /* */ } },
    /* à appeler depuis une page qui n'est plus isolée ou qui va se recharger : seuls les noms préfixés sont touchés */
    async jeter() {
      const cles = []; for (let i = 0; i < vrai.length; i++) { const k = vrai.key(i); if (k && k.startsWith(P)) cles.push(k); }
      for (const k of cles) vrai.removeItem(k);
      try { const l = idb && idb.databases ? await idb.databases() : []; for (const d of l) if (d.name && d.name.startsWith(P)) await new Promise((ok) => { const r = A.supprimer.call(idb, d.name); r.onsuccess = r.onerror = r.onblocked = () => ok(); }); } catch (e) { /* */ }
      return cles.length;
    },
    supprimer: null,
  });
  if (idb) A.supprimer = idb.deleteDatabase;
  /* hors essai : ce qu'une séance aurait laissé (base encore ouverte au moment de la jeter) part au lancement suivant ; seuls les noms préfixés */
  if (!actif) { if (idb && vrai && g.parent === g) A.jeter().catch(() => {}); return; }

  const nom = (k) => { k = String(k); return OUTIL.test(k) || k.startsWith(P) ? k : P + k; };
  const miennes = () => { const l = []; for (let i = 0; i < vrai.length; i++) { const k = vrai.key(i); if (k.startsWith(P)) l.push(k.slice(P.length)); else if (OUTIL.test(k)) l.push(k); } return l; };
  const methodes = {
    getItem: (k) => vrai.getItem(nom(k)), setItem: (k, v) => vrai.setItem(nom(k), v), removeItem: (k) => vrai.removeItem(nom(k)),
    key: (i) => { const l = miennes(); return i < l.length ? l[i] : null; },
    clear: () => { for (const k of miennes()) if (!OUTIL.test(k)) vrai.removeItem(P + k); },
  };
  const faux = new Proxy(Object.create(null), {
    get: (_, k) => (k === 'length' ? miennes().length : methodes[k] || (typeof k === 'string' ? (vrai.getItem(nom(k)) ?? undefined) : undefined)),
    set: (_, k, v) => { vrai.setItem(nom(k), v); return true; },
    has: (_, k) => k in methodes || (typeof k === 'string' && vrai.getItem(nom(k)) !== null),
    deleteProperty: (_, k) => { vrai.removeItem(nom(k)); return true; },
    ownKeys: () => miennes(),
    getOwnPropertyDescriptor: (_, k) => (typeof k === 'string' && vrai.getItem(nom(k)) !== null ? { value: vrai.getItem(nom(k)), enumerable: true, configurable: true, writable: true } : undefined),
  });
  try { Object.defineProperty(g, 'localStorage', { configurable: true, get: () => faux }); } catch (e) { A.panne = 'localStorage non isolé'; }
  /* les bases : le même préfixe. (Posé avant ou après la garde des profils, le résultat reste un nom préfixé ou « essai~…@p… ».) */
  try {
    const o = idb.open, d = idb.deleteDatabase, l = idb.databases;
    idb.open = function (n, v) { return arguments.length > 1 ? o.call(idb, nom(n), v) : o.call(idb, nom(n)); };
    idb.deleteDatabase = function (n) { return d.call(idb, nom(n)); };
    if (l) idb.databases = async () => (await l.call(idb)).filter((x) => x.name.startsWith(P) || OUTIL.test(x.name)).map((x) => ({ name: x.name.startsWith(P) ? x.name.slice(P.length) : x.name, version: x.version }));
    A.supprimer = d;
    if (g.PFG && g.PFG.ouvrir) { const po = g.PFG.ouvrir, pd = g.PFG.detruire; g.PFG.ouvrir = (n, ...r) => po(nom(n), ...r); g.PFG.detruire = (n) => pd(nom(n)); }
  } catch (e) { A.panne = 'bases non isolées'; }
  try { if (g.caches) { const o = g.caches.delete.bind(g.caches); g.caches.delete = (n) => o(nom(n)); const p = g.caches.open.bind(g.caches); g.caches.open = (n) => p(nom(n)); } } catch (e) { /* */ }
  /* aucun fichier écrit dans les dossiers de la personne */
  const pont = g.VoyagesAndroid;
  if (pont) try { g.VoyagesAndroid = new Proxy({}, { get: (_, k) => (k === 'enregistrer' || k === 'partager' ? (b64, n, ...r) => { if (A.outil(n)) return pont[k](b64, n, ...r); A.noter(n, Math.round(String(b64).length * 0.75)); return true; } : typeof pont[k] === 'function' ? pont[k].bind(pont) : pont[k]), has: (_, k) => k in pont }); } catch (e) { /* */ }
  if (g.HTMLAnchorElement) {
    const clic = g.HTMLAnchorElement.prototype.click;
    g.HTMLAnchorElement.prototype.click = function () { if (this.hasAttribute('download') && !A.outil(this.download)) { A.noter(this.download, 0); return; } return clic.apply(this, arguments); };
    g.addEventListener('click', (e) => { const a = e.target && e.target.closest && e.target.closest('a[download]'); if (a && !A.outil(a.download)) { e.preventDefault(); A.noter(a.download, 0); } }, true);
  }
  if (g.navigator && g.navigator.share) try { const s = g.navigator.share.bind(g.navigator); g.navigator.share = async (x) => { const n = (x && x.files && x.files[0] && x.files[0].name) || 'partage'; if (A.outil(n)) return s(x); A.noter(n, 0); }; } catch (e) { /* */ }
})(typeof window !== 'undefined' ? window : globalThis);
