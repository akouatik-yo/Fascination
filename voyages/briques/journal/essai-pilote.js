/* Voyages · essais · le pilote d'une fiche : joue UNE expérience dans la page du module et dit passe / échoue / à vérifier, avec la raison.
   Le même à l'atelier (essai-atelier.mjs) et sur la tablette (essais.js, étape « fiche »). Il passe par les menus communs (MENU.courant) :
   aucun geste n'est inventé. window.__essaiImage (atelier seulement) rend la capture de l'écran : c'est elle qui voit le noir et ce qui bouge.
   VOYAGES_JEU = { niveau, etat } : le verdict de jeu commun, lu dans les modules sans les toucher. */
(function (g) {
  'use strict';
  if (g.VOYAGES_ESSAI) return;
  const d = document, dodo = (ms) => new Promise((r) => setTimeout(r, ms));
  const erreurs = [];
  g.addEventListener('error', (e) => /ResizeObserver loop/.test(e.message) || erreurs.push(String(e.message || (e.target && (e.target.src || e.target.href)) || 'erreur')), true);
  g.addEventListener('unhandledrejection', (e) => erreurs.push('promesse refusée : ' + String((e.reason && e.reason.message) || e.reason)));
  const exports_ = []; g.addEventListener('voyages-export', (e) => exports_.push(e.detail));

  const JEUX = { // [objet du jeu, comment lire le niveau et son état]
    fracas: () => { const J = g.FC && g.FC.jeu; return J && J.niveau ? { niveau: J.niveau.id, etat: J.fin || J.etat || null } : null; },
    badaboum: () => g.BF && g.BF.jeu && { niveau: (g.BF.jeu.niveau || {}).id, etat: g.BF.jeu.etat || null },
    patatras: () => g.MP && g.MP.jeu && { niveau: (g.MP.jeu.niveau || {}).id, etat: g.MP.jeu.etat || null },
    grenier: () => g.DF && g.DF.jeu && { niveau: (g.DF.jeu.niveau || {}).id, etat: g.DF.jeu.etat || null },
    cherche: () => g.CT && g.CT.jeu && { niveau: (g.CT.jeu.niveau || {}).id, etat: g.CT.jeu.etat || null },
  };
  if (!('VOYAGES_JEU' in g)) Object.defineProperty(g, 'VOYAGES_JEU', { configurable: true, get: () => { for (const k in JEUX) try { const v = JEUX[k](); if (v) return v; } catch (e) { /* */ } return null; } });

  const N = () => g.MENU && g.MENU.courant;
  const val = (x) => (typeof x === 'function' ? x() : x);
  const scene = () => { try { return N().cfg.scene ? N().cfg.scene() : undefined; } catch (e) { return undefined; } };
  const plan = () => { const p = g.MENU && g.MENU.plans && N() && g.MENU.plans[N().module]; return p ? p.scenes : []; };
  const attendreQue = async (f, ms) => { const fin = performance.now() + ms; for (;;) { let v = false; try { v = f(); } catch (e) { /* */ } if (v) return true; if (performance.now() > fin) return false; await dodo(150); } };
  const passe = (r) => ({ v: 'passe', r: r || '' }), rate = (r) => ({ v: 'echoue', r }), voir = (r) => ({ v: 'verifier', r });

  /* ---------- ce qu'on voit : la capture réduite à 64 × 36 gris (atelier), sinon rien */
  async function image() {
    if (!g.__essaiImage) return null;
    const b = await g.__essaiImage(), bm = await createImageBitmap(await (await fetch('data:image/jpeg;base64,' + b)).blob());
    const c = d.createElement('canvas'); c.width = 64; c.height = 36; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bm, 0, 0, 64, 36);
    const p = x.getImageData(0, 0, 64, 36).data, l = new Uint8Array(64 * 36); for (let i = 0; i < l.length; i++) l[i] = (p[i * 4] * 3 + p[i * 4 + 1] * 6 + p[i * 4 + 2]) / 10; return l;
  }
  const ecart = (a, b) => { if (!a || !b) return 0; let n = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 10) n++; return n / a.length; };
  const noire = (l) => !!l && l.filter((v) => v > 14).length < l.length * 0.004;
  const texte = () => (d.body ? d.body.innerText : '').replace(/[0-9]+([:,.][0-9]+)*/g, '0');
  const panneau = () => [...d.querySelectorAll('.mn-feuille,.mn-bulle,[role=dialog],dialog[open]')].some((e) => e.getClientRects().length && e.textContent.trim().length + e.querySelectorAll('canvas,img,svg,input,button').length > 2);
  const ranger = () => { try { const n = N(); if (n && n.fermerFeuille) n.fermerFeuille(); if (typeof g.voyagesBack === 'function') g.voyagesBack(); } catch (e) { /* */ } };

  /* Fracas et le Grenier : leurs menus sont là avant leur jeu ; un niveau demandé trop tôt bloque le démarrage */
  const jeuPret = () => { if (g.FC && g.FC.jeu && g.FC.ouvrirNiveau) return !!g.FC.jeu.pret; const n = N(); if (n && n.module === 'grenier') return !!(g.GR && g.GR.page && g.GR.page.ouvert && g.GR.atelier && g.GR.defis); return true; };
  async function pret() {
    if (!await attendreQue(() => d.readyState === 'complete', 30000)) return 'la page ne finit pas de charger';
    const A = g.VOYAGES_ATTENTE; if (A) await attendreQue(() => A.pret, 90000); if (A && A.couvre && A.passer) try { await Promise.race([A.passer(), dodo(20000)]); } catch (e) { /* */ }
    if (!await attendreQue(() => N(), 30000)) return 'pas de menu commun dans la page';
    await attendreQue(() => !(g.VOYAGES_PREPARE && g.VOYAGES_PREPARE.fait < g.VOYAGES_PREPARE.total), 45000);
    if (!await attendreQue(jeuPret, 80000)) return 'le jeu ne finit pas de démarrer';
    return '';
  }
  async function aller(id) {
    if (scene() === id) return true;
    const n = N(); if (!n.cfg.aller) return false;
    n.cfg.aller(id); await dodo(400); if (n.rafraichir) n.rafraichir();
    const ok = await attendreQue(() => scene() === id, 25000);
    await attendreQue(() => !(g.VOYAGES_PREPARE && g.VOYAGES_PREPARE.fait < g.VOYAGES_PREPARE.total), 45000); await dodo(600);
    return ok;
  }
  /* les boutons du module présents à cet écran : { id: { it, zone } } (groupes et feuilles dépliés) */
  function boutons() {
    const n = N(), l = {};
    const tous = (xs, zone) => { for (const x of val(xs) || []) { if (!x || (x.visible && !x.visible())) continue; if (x.id && !l[x.id]) l[x.id] = { it: x, zone }; if (x.type === 'groupe' || x.type === 'feuille' || x.id === 'sauver') try { tous(x.elements, zone); } catch (e) { /* un contenu fabriqué à l'ouverture */ } } };
    for (const z of ['gauche', 'bas', 'droite', 'haut']) try { tous(n.elements(z), z); } catch (e) { /* */ }
    return l;
  }
  /* où est ce bouton ? ici, à la scène indiquée, sinon on fait le tour des scènes (la carte trouvée est rendue à l'appelant) */
  async function trouver(id, ou, carte) {
    let x = boutons()[id]; if (x) return x;
    if (ou && await aller(ou) && boutons()[id]) return boutons()[id];
    if (carte.__sansTour) return null;
    const essayer = ou ? [] : plan().filter((s) => !(s.ferme && s.ferme())).map((s) => s.id);
    for (const s of essayer) { if (!await aller(s)) continue; const b = boutons(); for (const k in b) if (!carte[k]) carte[k] = s; if (b[id]) return b[id]; if (performance.now() - trouver.depart > 50000) break; }
    return outils(id, ou ? [ou] : plan().slice(0, 3).map((s) => s.id));
  }
  /* certains boutons n'existent qu'avec un outil en main : on les prend un à un */
  async function outils(id, scenes) {
    for (const s of scenes) {
      await aller(s);
      for (const [k, x] of Object.entries(boutons())) {
        if (x.it.type !== 'outil') continue; N().actionner(k); await dodo(300); ranger(); await dodo(150);
        const b = boutons(); if (b[id]) return b[id]; if (performance.now() - trouver.depart > 75000) return null;
      }
    }
    return null;
  }
  const memes = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  async function preuveImage(faire, quoi) {
    const s0 = scene(), t0 = texte(), n0 = exports_.length, a = await image(); await dodo(700); const b = await image(), bruit = ecart(a, b);
    await faire(); await dodo(900); const c = await image();
    const p = []; if (panneau()) p.push('un panneau s’ouvre'); if (scene() !== s0) p.push('la scène change'); if (exports_.length > n0) p.push('un fichier est produit'); if (texte() !== t0) p.push('le texte change');
    if (b && ecart(b, c) > bruit * 2 + 0.01) p.push('l’image change');
    ranger();
    return p.length ? passe(p.join(', ')) : voir((quoi || 'aucun effet') + ' visible pour la machine');
  }

  async function element(id, x) {
    const it = x.it, t = it.type || 'action', n = N();
    if (it.inactif && it.inactif()) return voir('bouton grisé à cet écran');
    if (/micro|camera|mouvement/.test(id)) return voir('micro, caméra ou capteur : à essayer sur la tablette');
    if (t === 'bascule') { const a = it.lire(); n.actionner(id); await dodo(500); const b = it.lire(); n.actionner(id); await dodo(300); return b === a ? voir('la bascule ne change pas d’état (il faut peut-être d’abord choisir quelque chose)') : memes(it.lire(), a) ? passe('bascule puis revient') : voir('la bascule ne revient pas à son état'); }
    if (t === 'outil') { n.actionner(id); await dodo(500); return it.lire() ? passe('outil en main') : rate('l’outil n’est pas pris'); }
    if (t === 'choix' || t === 'curseur') {
      const a = it.lire(); let v;
      if (t === 'choix') { const l = val(it.choix) || [], o = l.find((c) => !memes(c.id, a)); if (!o) return voir('un seul choix'); v = o.id; } else { const min = +val(it.min) || 0, max = val(it.max) == null ? 100 : +val(it.max); v = Math.abs(a - max) > (max - min) / 4 ? max : min; }
      it.ecrire(v); await dodo(600); if (n.rafraichir) n.rafraichir(); await attendreQue(() => memes(it.lire(), v), 8000); const b = it.lire(); it.ecrire(a); await dodo(300);
      return !memes(b, a) ? passe('valeur prise puis rendue') : voir('la valeur posée n’est pas relue (geste animé, ou choix qui demande un état)');
    }
    if (t === 'feuille') { n.actionner(id); const ok = await attendreQue(panneau, 5000); ranger(); return ok ? passe('la feuille s’ouvre') : rate('la feuille ne s’ouvre pas'); }
    if (t === 'groupe') return preuveImage(() => n.actionner(id), 'groupe sans effet');
    return preuveImage(() => n.actionner(id));
  }

  async function commun(c, carte) {
    const cfg = N().cfg, t = cfg.temps || {}, vue = cfg.vue || {}, f = (x) => (typeof x === 'function' ? x : x && x.faire);
    const basculer = async (p, nom) => { if (!p || !p.lire) return voir(nom + ' : pas branché par la voie commune'); const a = p.lire(); p.ecrire(!a); await dodo(500); const b = p.lire(); p.ecrire(a); await dodo(300); return b === a ? rate(nom + ' : l’état ne change pas') : passe(nom + ' : change puis revient'); };
    if (c === 'son') return basculer(cfg.son && cfg.son.muet, 'son');
    if (c === 'pause') return basculer(t.pause, 'pause');
    if (c === 'neon') return basculer(vue.neon, 'néon');
    if (c === 'vitesse') { const v = t.vitesse; if (!v) return voir('pas de vitesse à cet écran'); const a = v.lire(), o = (val(v.choix) || []).find((x) => !memes(x, a) && !memes(x && x.id, a)); if (o === undefined) return voir('une seule vitesse'); v.ecrire(o && o.id !== undefined ? o.id : o); await dodo(400); const b = v.lire(); v.ecrire(a); return memes(a, b) ? rate('la vitesse ne change pas') : passe('vitesse prise puis rendue'); }
    if (c === 'recul' || c === 'chapitre') { const noms = c === 'recul' ? ['avancer', 'reculer'] : ['suivant', 'precedent']; const l = noms.filter((k) => f(t[k])); if (!l.length) return voir('pas branché à cet écran'); return preuveImage(() => f(t[l[0]])(), 'rien de'); }
    if (c === 'photo') {
      const p = f(vue.photo); if (!p) return voir('pas de photo ici'); const n0 = exports_.length, r = await p();
      if (r && r.size > 1000) return passe('image de ' + Math.round(r.size / 1024) + ' ko'); if (r && r.width > 100 && r.height > 100) { const cv = d.createElement('canvas'); cv.width = 64; cv.height = 36; const x = cv.getContext('2d'); x.drawImage(r, 0, 0, 64, 36); const px = x.getImageData(0, 0, 64, 36).data; return px.some((v, i) => i % 4 < 3 && v > 20) ? passe('image ' + r.width + ' × ' + r.height) : rate('la photo est noire'); }
      await dodo(1500); return exports_.length > n0 ? passe('fichier ' + exports_[exports_.length - 1].nom) : voir('aucune image rendue par la photo');
    }
    if (c === 'oeil') { const n = N(), caches = () => n.racine.classList.contains('mn-cache'); if (!n.actionner('oeil')) return voir('pas de bouton œil'); await dodo(400); const a = caches(); ranger(); await dodo(300); return !a ? rate('les menus ne se cachent pas') : caches() ? rate('les menus ne reviennent pas au retour') : passe('cachés puis revenus'); }
    if (c === 'zoom') { if (!f(vue.zoom)) return voir('le zoom n’est pas branché par la voie commune'); const r = await preuveImage(() => vue.zoom(1.6), 'zoom sans effet'); try { if (f(vue.recentrer)) f(vue.recentrer)(); else vue.zoom(1 / 1.6); } catch (e) { return rate('recentrer casse : ' + e.message); } return r; }
    if (c === 'sauver') {
      const s = cfg.sauver, n = N(); if (!n.actionner('sauver') && !s) return voir('pas de sauvegarde ici'); const ouvert = await attendreQue(panneau, 5000); ranger();
      if (!s || !s.enregistrer || !s.liste) return ouvert ? passe('la feuille Garder s’ouvre') : voir('rien à enregistrer par la voie commune');
      if (!g.__essaiJetable) return voir('enregistrer demande un profil d’essai');
      const liste = async () => (await s.liste()) || [], a = await liste(); await s.enregistrer(); await dodo(1200); const b = await liste(); const neuf = b.find((x) => !a.some((y) => y.id === x.id));
      if (!neuf) return voir('enregistrer n’ajoute rien (il manque peut-être quelque chose à garder)'); if (s.ouvrir) await s.ouvrir(neuf.id); await dodo(800); if (s.supprimer) await s.supprimer(neuf.id); await dodo(500);
      return (await liste()).some((x) => x.id === neuf.id) ? rate('la sauvegarde d’essai ne se supprime pas') : passe('gardée, relue, supprimée (profil d’essai)');
    }
    if (c === 'profil') return voir('le profil ne se juge que dans l’application');
    if (c === 'entree' || c === 'sortie') return { v: 'boutique', r: c };
    return voir('bouton commun inconnu du pilote : ' + c);
  }

  /* Fracas : le niveau s'ouvre, le canon est là ; le tir est ensuite demandé au doigt (point rendu à l'appelant), puis constaté par « tir » */
  async function niveau(id) {
    const FC = g.FC; if (!FC || !FC.ouvrirNiveau) return voir('ouvrir un niveau par son nom n’est pas possible ici');
    if (!await attendreQue(() => FC.jeu && FC.jeu.pret, 80000)) return voir('le jeu n’a pas fini de démarrer à temps'); // demander un niveau avant bloque le démarrage
    FC.ouvrirNiveau(id);
    if (!await attendreQue(() => FC.jeu && FC.jeu.niveau && FC.jeu.niveau.id === id && FC.jeu.m, 40000)) return rate('le niveau ne s’ouvre pas');
    await dodo(2500); const J = FC.jeu; g.__tir = new Set(); const m = J.m, ev = m._ev; if (ev && !m.__essai) { m.__essai = 1; m._ev = function (t) { g.__tir.add(t); return ev.apply(this, arguments); }; }
    const z = J.M && J.M.zones && J.M.zones().find((q) => q.nom === 'bim');
    return z ? { v: 'tirer', point: [z.x, z.y], r: 'niveau ouvert' } : voir('niveau ouvert, bouton de tir non trouvé');
  }
  const tir = async () => (await attendreQue(() => g.__tir && (g.__tir.has('tir') || g.__tir.has('arme')), 20000)) ? passe('niveau ouvert, le tir part (la réussite n’est pas jouée)') : voir('niveau ouvert, le tir n’est pas parti à ce rythme');

  async function corps(cle, o) {
    const [sorte, id] = [cle.slice(0, cle.indexOf('/')), cle.slice(cle.indexOf('/') + 1)];
    const p = await pret(); if (p) return rate(p);
    if (sorte === 'sc') {
      const s = plan().find((x) => x.id === id);
      if (s && s.ferme && s.ferme()) return voir('scène fermée tant qu’elle n’est pas gagnée');
      if (!N().cfg.scene || !N().cfg.aller) return voir('le module ne dit pas sa scène');
      if (!await aller(id)) return rate('la scène demandée n’arrive pas (reste : ' + scene() + ')');
      const b = boutons(); for (const k in b) if (!o.carte[k]) o.carte[k] = id;
      return passe('scène affichée');
    }
    if (sorte === 'menu') { trouver.depart = performance.now(); const x = await trouver(id, o.carte[id], o.carte); return x ? element(id, x) : voir('bouton absent des écrans parcourus (il dépend d’un état du jeu)'); }
    if (sorte === 'commun') return commun(id, o.carte);
    if (sorte === 'niv') return niveau(id);
    return { v: 'geste', r: 'geste propre à ce module : la machine ne sait pas le juger seule' };
  }
  async function jouer(fiche, o) {
    o = o || {}; o.carte = o.carte || {}; const n0 = erreurs.length; let r;
    try { r = await corps(fiche[0], o); } catch (e) { r = rate('erreur : ' + String((e && e.message) || e).slice(0, 160)); }
    const neuves = erreurs.slice(n0); if (neuves.length && r.v !== 'echoue') r = rate('erreur dans la page : ' + neuves[0].slice(0, 160));
    if (noire(await image().catch(() => null)) && r.v !== 'echoue') r = rate('écran noir');
    r.carte = o.carte; r.scene = scene(); return r;
  }
  g.VOYAGES_ESSAI = { jouer, tir, pret, aller, boutons, erreurs, ranger, image, ecart, noire };
})(window);
