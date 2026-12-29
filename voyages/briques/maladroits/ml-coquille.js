/* Les maladroits — ml-coquille.js : la coquille commune. UN canevas, UNE ML.scene, cinq vues.
 *
 *  UNE VUE s'enregistre ainsi (fichier chargé APRÈS celui-ci) :
 *    ML.vues.salon = { id:'salon', nom:'Le salon', creer(ctx) { return vue; } };
 *    vue = { entrer(donnees), sortir(), image(t, dt), taille(l, h), pointeur(type, e, x, y),
 *            actions() → [{ id, nom, faire(), actif?:bool, gris?:bool }] (5 au plus), voir?(id),
 *            garderBarre?: true (ne jamais effacer la barre), hautBarre?: px réservés en bas par la vue }
 *    pointeur : type = 'bas' | 'bouge' | 'haut' | 'annule' ; e = l'événement du navigateur ; x, y = pixels CSS sur le canevas
 *               (les mêmes que ctx.scene.toucher(x, y)). Seuls les contacts commencés SUR LE CANEVAS arrivent ici.
 *    image(t, dt) : secondes. La vue met ses figurines à jour, la coquille appelle ctx.scene.image(t, dt) ensuite.
 *    creer(ctx) n'est appelé qu'une fois (au premier passage) ; entrer/sortir à chaque passage.
 *    À sortir, la vue retire ses figurines. La coquille remet ensuite le décor « table », la caméra et le ruban à zéro.
 *  ctx = { scene, hote (div par-dessus la scène, propre à la vue, ses enfants reçoivent les doigts), son, memoire, reglages,
 *          aller(id, donnees), message(texte, secondes?), actualiser() (relire actions()), taille() → [l, h], vue(id) → existe ?,
 *          qualite() → 0..3 }
 *  ctx.son : voir ml-son.js (muet à l'ouverture ; sans ml-son.js, tout est sans effet) :
 *    son.contacts(monde.contacts, pan?(contact) → -1..1) · son.choc(matiere, sol, force 0..1, pan) · son.souffle('effort'|'depit'|'joie', pan, taille)
 *    son.poc(pan) (un œil qu'on colle) · son.ui() · son.actif()
 *  ctx.memoire : { familles:[{ nom, type:'lignee', … lignee.exporter() }], creatures:[plan], parcours:[…], reglages:{} ,
 *                  sauver() (différé), famille(nom), garder(famille) (ajoute ou remplace par le nom), exporter() → texte, importer(texte),
 *                  telecharger(), choisirFichier() → Promise }         rangé dans localStorage « maladroits.v1 »
 *  ML.demarrer({ vue }) : le module entier · ML.seul(id) : banc d'une seule vue (charger maladroits.css).
 *  ML.coquille : { aller, voir(id), vue(), instance(id), scene } (pour les essais). */
(function (g) {
  'use strict';
  const ML = (g.ML = g.ML || {});
  ML.vues = ML.vues || {};
  const ORDRE = ['table', 'atelier', 'salon', 'cousines', 'cinema'];
  const NOMS = { table: 'La table', atelier: 'L’atelier', salon: 'Le salon', cousines: 'Les cousines', cinema: 'Le cinéma' };
  const CLE = 'maladroits.v1';
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  const el = (balise, classe, texte) => { const e = document.createElement(balise); if (classe) e.className = classe; if (texte != null) e.textContent = texte; return e; };

  // ——————————————————————————————— la mémoire
  function memoire() {
    const M = { familles: [], creatures: [], parcours: [], reglages: { son: false, varier: false, auto: true }, perdu: false };
    const charger = (j) => { if (!j || typeof j !== 'object') return false; for (const k of ['familles', 'creatures', 'parcours']) if (Array.isArray(j[k])) M[k] = j[k]; if (j.reglages) Object.assign(M.reglages, j.reglages); return true; };
    try { charger(JSON.parse(localStorage.getItem(CLE) || 'null')); } catch (e) { /* mémoire absente ou abîmée : on repart vide */ }
    let minuterie = 0;
    const ecrire = () => {
      minuterie = 0;
      const texte = () => JSON.stringify({ v: 1, familles: M.familles, creatures: M.creatures, parcours: M.parcours, reglages: M.reglages });
      try { localStorage.setItem(CLE, texte()); M.perdu = false; } catch (e) {
        // plein : on oublie les plus vieilles familles, sans toucher à la dernière
        while (M.familles.length > 1) { M.familles.shift(); try { localStorage.setItem(CLE, texte()); return; } catch (x) { /* encore plein */ } }
        M.perdu = true;
      }
    };
    M.sauver = () => { if (!minuterie) minuterie = setTimeout(ecrire, 600); };
    M.ecrire = () => { clearTimeout(minuterie); ecrire(); };
    M.famille = (nom) => M.familles.find((f) => f.nom === nom) || null;
    M.garder = (f) => { const i = M.familles.findIndex((q) => q.nom === f.nom); if (i >= 0) M.familles.splice(i, 1); M.familles.push(f); while (M.familles.length > 12) M.familles.shift(); M.sauver(); return f; };
    M.exporter = () => JSON.stringify({ v: 1, type: 'maladroits', familles: M.familles, creatures: M.creatures, parcours: M.parcours, reglages: M.reglages });
    M.importer = (texte) => { const j = JSON.parse(texte); if (!j || (j.type !== 'maladroits' && !Array.isArray(j.familles))) throw new Error('ce n’est pas une sauvegarde des maladroits'); charger(j); M.ecrire(); return true; };
    M.telecharger = () => { const a = el('a'); a.href = URL.createObjectURL(new Blob([M.exporter()], { type: 'application/json' })); a.download = 'mes-maladroits.json'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
    M.choisirFichier = () => new Promise((ok, non) => { const i = el('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = () => { const f = i.files && i.files[0]; if (!f) return non(new Error('rien')); if (f.size > 8e6) return non(new Error('fichier trop gros')); f.text().then((t) => { M.importer(t); ok(true); }).catch(non); }; i.click(); });
    g.addEventListener && g.addEventListener('pagehide', () => M.ecrire());
    return M;
  }

  const muet = () => ({ image() {}, glisser() {}, contacts() {}, choc() {}, souffle() {}, poc() {}, ui() {}, allumer() { return Promise.resolve(false); }, actif: () => false, taire() {} });

  // ——————————————————————————————— la coquille
  function coquille(options) {
    const o = options || {}, mem = memoire(), reg = mem.reglages;
    const racine = el('div', 'ml-racine'), canvas = el('canvas', 'ml-scene'), hotes = el('div', 'ml-hotes'), mot = el('div', 'ml-message');
    const titre = el('div', 'ml-titre', 'Les maladroits');
    racine.append(canvas, hotes, titre, mot); document.body.append(racine);
    document.body.classList.add('ml');

    const son = ML.son ? ML.son() : muet();
    const scene = ML.scene(canvas, { decor: 'table', qualite: 2, garder: !!o.garder });
    let niveau = 2;
    const Q = g.QUALITE ? g.QUALITE.creer({ niveaux: ['0', '1', '2', '3'], cle: 'voyages-maladroits', depart: 'auto', cible: 40, prudence: true, surChange(n, q) { niveau = +n; scene.qualite(niveau); dimensionner(q && q.echelle); } }) : null;
    if (Q) { niveau = +Q.niveau; if (!(niveau >= 0)) niveau = 2; scene.qualite(niveau); }

    let L = 1, H = 1;
    function dimensionner(echelle) { L = Math.max(1, racine.clientWidth || g.innerWidth); H = Math.max(1, racine.clientHeight || g.innerHeight); scene.taille(L, H, (g.devicePixelRatio || 1) * (echelle || (Q && Q.echelle) || 1)); if (courant && courant.vue.taille) courant.vue.taille(L, H); }

    const instances = {}; let courant = null;
    const disponibles = () => ORDRE.concat(Object.keys(ML.vues).filter((k) => !ORDRE.includes(k))).filter((k) => ML.vues[k] && (!o.seul || k === o.seul));
    let finMot = 0;
    const message = (texte, secondes) => { mot.textContent = texte || ''; mot.classList.toggle('la', !!texte); clearTimeout(finMot); if (texte) finMot = setTimeout(() => mot.classList.remove('la'), (secondes || 4.5) * 1000); };

    function instance(id) {
      if (instances[id]) return instances[id];
      const hote = el('div', 'ml-hote ml-hote-' + id); hote.hidden = true; hotes.append(hote);
      const ctx = { scene, hote, son, memoire: mem, reglages: reg, aller, message, actualiser: () => dessinerActions(true), taille: () => [L, H], vue: (i) => !!ML.vues[i], qualite: () => niveau };
      const vue = ML.vues[id].creer(ctx);
      return (instances[id] = { id, ctx, hote, vue });
    }
    function remettre() { // la scène telle qu'une vue doit la trouver
      while (scene.figurines.length) scene.retirer(scene.figurines[0]);
      scene.ruban(false); scene.craies = true; scene.placement(null); scene.pistes(0); scene.camera({ bas: 0, dessus: 0 });
      if (scene.decorActif && scene.decorId && scene.decorId !== 'table') scene.decor('table');
      scene.camera({ mode: 'libre' }); scene.camera({ mode: 'vedette', coupe: 1, vite: 3.2 });
    }
    function aller(id, donnees) {
      if (!ML.vues[id]) { message('Cette pièce de la maison n’est pas encore ouverte.'); return false; }
      message('');
      try {
        if (courant) { if (courant.vue.sortir) courant.vue.sortir(); courant.hote.hidden = true; remettre(); }
        courant = instance(id); courant.hote.hidden = false; document.body.dataset.mlVue = id;
        if (courant.vue.taille) courant.vue.taille(L, H);
        if (courant.vue.entrer) courant.vue.entrer(donnees);
      } catch (e) { console.error(e); message('Quelque chose s’est cassé ici : ' + String(e && e.message).slice(0, 80)); }
      dessinerActions(true);
      return true;
    }

    // ——— les actions de la vue : le menu commun (ml-menu.js) les affiche ; ici on ne fait que prévenir quand elles changent
    let signature = '', C = null, pause = false, sonVoulu = false;
    const actions = () => { try { return (courant && courant.vue.actions && courant.vue.actions()) || []; } catch (e) { console.error(e); return []; } };
    function dessinerActions(force) {
      const s = actions().map((a) => [a.id, a.nom, a.actif ? 1 : 0, a.gris ? 1 : 0].join(':')).join('|') + (courant ? courant.id : '');
      if (!force && s === signature) return; signature = s; if (C && C.surActions) C.surActions();
    }

    // ——— les doigts sur la scène
    const doigts = new Set();
    const passer = (type, e) => { if (!courant || !courant.vue.pointeur) return; const r = canvas.getBoundingClientRect(); try { courant.vue.pointeur(type, e, e.clientX - r.left, e.clientY - r.top); } catch (x) { console.error(x); } };
    canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); titre.classList.add('parti'); doigts.add(e.pointerId); try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* pointeur synthétique */ } passer('bas', e); });
    canvas.addEventListener('pointermove', (e) => { if (doigts.has(e.pointerId)) passer('bouge', e); });
    canvas.addEventListener('pointerup', (e) => { if (doigts.delete(e.pointerId)) passer('haut', e); });
    canvas.addEventListener('pointercancel', (e) => { if (doigts.delete(e.pointerId)) passer('annule', e); });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // ——— le son
    const sonner = (v) => { sonVoulu = !!v; son.allumer(sonVoulu).then(() => { if (sonVoulu) son.ui(); }, () => {}); };

    // ——— la boucle
    let avant = 0, temps = 0, compte = 0, arret = false;
    function une(dt) {
      if (pause) dt = 0;
      temps += dt;
      if (courant && courant.vue.image) courant.vue.image(temps, dt);
      scene.image(temps, dt); son.image();
    }
    function boucle(n) {
      if (arret) return; g.requestAnimationFrame(boucle);
      const dt = borne((n - avant) / 1000 || 0.016, 0, 0.1); avant = n;
      if (document.hidden) return;
      try { une(dt); } catch (e) { if (!boucle.vu) { boucle.vu = true; console.error(e); message('Quelque chose s’est cassé : ' + String(e && e.message).slice(0, 80)); } }
      if (Q && !g.VOYAGES_PREPARE) Q.image(); /* une préparation n’est pas une charge */
      if (++compte % 15 === 0) {
        dessinerActions(false);
      }
    }

    g.addEventListener('resize', () => dimensionner());
    dimensionner();
    const depart = o.seul || (ML.vues[o.vue] ? o.vue : disponibles()[0]);
    if (depart) aller(depart, o.donnees);
    setTimeout(() => titre.classList.add('parti'), 4200);
    g.requestAnimationFrame(boucle);

    C = {
      actions, sonner, sonVoulu: () => sonVoulu, reglages: reg, titre,
      pause: { lire: () => pause, ecrire: (v) => { pause = !!v; } },
      photo() { scene.image(temps, 0); const c = el('canvas'); c.width = canvas.width; c.height = canvas.height; c.getContext('2d').drawImage(canvas, 0, 0); return c; },
      aller, scene, son, memoire: mem, canvas, message,
      vue: () => (courant ? courant.id : null), instance: (id) => instances[id] || null,
      voir: (id) => courant && courant.vue.voir && courant.vue.voir(id),
      // pour les essais sous navigateur lent : fige la boucle, avance à la main
      figer(v) { arret = v !== false; if (!arret) g.requestAnimationFrame(boucle); },
      avance(secondes, pas, dessine) { const d = pas || 1 / 30; for (let t = 0; t < secondes - 1e-9; t += d) { temps += d; if (courant && courant.vue.image) courant.vue.image(temps, d); if (dessine) scene.image(temps, d); else if (scene.sansDessin) scene.sansDessin(temps, d); } scene.image(temps, 1e-3); dessinerActions(true); },
    };
    return C;
  }

  const styleLa = () => { if (!document.querySelector('link[href$="maladroits.css"], style[data-ml]')) { const l = el('link'); l.rel = 'stylesheet'; l.href = 'maladroits.css'; document.head.append(l); } };
  ML.demarrer = (options) => { styleLa(); return (ML.coquille = coquille(options)); };
  ML.seul = (id, options) => ML.demarrer(Object.assign({ seul: id }, options || {}));
})(typeof window !== 'undefined' ? window : globalThis);
