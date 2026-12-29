/* La Note qu'on peut ramasser — l'empreinte. Un appui long sur la matière la soulève comme une feuille : la figure,
   son état exact et la note partent dans un carnet de planches (brique coffre). Toucher une planche rouvre
   l'instrument dans cet état ; la planche s'exporte en haute définition. */
(function () {
  'use strict';
  const CY = (window.CY = window.CY || {});
  const el = (b, c, t) => CY.el(b, c, t);
  const DELAI = 750, JEU = 12;            // appui long (ms) et tremblement permis (px)
  const ICONE_CARNET = '<path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h11M9 8h6"/>';
  const ICONE_FEUILLE = '<path d="M5 19C5 9 12 4 20 4c0 9-5 15-15 15zM5 19l9-9"/>';

  const MATIERES = ['forme', 'matiere', 'poudre', 'liquide', 'bout', 'style', 'choisi', 'vin'];
  // « or sur ardoise », « bout fermé »… : lu dans les réglages du banc, faute de mieux
  function matiere(inst) {
    try {
      if (inst.empreinte) { const e = inst.empreinte(); if (e && e.texte) return e.texte; }
      const r = inst.reglages(), mots = [];
      for (const cle of MATIERES) {
        const x = r.find((q) => q.cle === cle && q.type === 'choix');
        if (!x) continue;
        const o = (x.options || []).find((q) => String(q.id) === String(x.valeur));
        if (o && o.nom) mots.push(cle === 'bout' ? 'bout ' + o.nom.toLowerCase() : cle === 'style' ? 'feu ' + o.nom.toLowerCase() : o.nom);
      }
      return mots.slice(0, 3).join(' · ');
    } catch (e) { console.error(e); return ''; }
  }
  const hz = (f) => (f < 100 ? f.toFixed(1).replace('.', ',') : String(Math.round(f)));
  const jour = (t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  function ligneNote(r) {
    const f = r.note.freq, n = CY.nomNote(f);
    return hz(f) + ' Hz · ' + n.nom + (r.octaves ? ' (ici ' + CY.mention(r.octaves) + ' : ' + hz(f * Math.pow(2, r.octaves)) + ' Hz)' : '');
  }
  const charger = (src) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; });
  function reduire(c, largeur, q) {
    const k = Math.min(1, largeur / Math.max(c.width, c.height));
    const d = document.createElement('canvas'); d.width = Math.max(1, Math.round(c.width * k)); d.height = Math.max(1, Math.round(c.height * k));
    d.getContext('2d').drawImage(c, 0, 0, d.width, d.height);
    return d.toDataURL('image/jpeg', q);
  }

  // l'état d'un instrument (le sable surtout) pèse lourd : on le serre avant de le ranger
  async function serrer(etat) {
    if (!window.CompressionStream) return etat;
    try {
      const flux = new Blob([JSON.stringify(etat)]).stream().pipeThrough(new CompressionStream('gzip'));
      return { gz: CY.b64(new Uint8Array(await new Response(flux).arrayBuffer())) };
    } catch (e) { console.warn(e); return etat; }
  }
  async function deployer(e) {
    if (!e || !e.gz) return e;
    const flux = new Blob([CY.deB64(e.gz, Uint8Array)]).stream().pipeThrough(new DecompressionStream('gzip'));
    return JSON.parse(await new Response(flux).text());
  }

  // la planche : l'image sur un papier ivoire, avec sa légende ; au moins 2400 px de large
  async function planche(r) {
    const im = await charger(r.image);
    const L = Math.max(2400, im.width + 200), marge = Math.round(L * 0.055);
    const li = L - 2 * marge, hi = Math.round((li * im.height) / im.width);
    const bas = Math.round(L * (r.annotation ? 0.19 : 0.155));
    const c = document.createElement('canvas'); c.width = L; c.height = marge + hi + bas;
    const g = c.getContext('2d');
    g.fillStyle = '#f1e9d6'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(im, marge, marge, li, hi);
    g.strokeStyle = 'rgba(80,60,30,.45)'; g.lineWidth = 3; g.strokeRect(marge - 1, marge - 1, li + 2, hi + 2);
    const serif = '"Voyages Serif", Georgia, serif';
    g.textAlign = 'center'; g.fillStyle = '#2b2115';
    let y = marge + hi + Math.round(L * 0.05);
    g.font = Math.round(L * 0.032) + 'px ' + serif; g.fillText(r.titre + ' · ' + hz(r.note.freq) + ' Hz, ' + CY.nomNote(r.note.freq).nom, L / 2, y, li);
    g.fillStyle = '#6b5a40'; g.font = Math.round(L * 0.019) + 'px ' + serif;
    y += Math.round(L * 0.033); g.fillText([r.matiere, r.octaves ? 'entendu ' + CY.mention(r.octaves) + ' (' + hz(r.note.freq * Math.pow(2, r.octaves)) + ' Hz)' : ''].filter(Boolean).join(' — '), L / 2, y, li);
    y += Math.round(L * 0.029); g.fillText(jour(r.date), L / 2, y, li);
    if (r.annotation) { g.fillStyle = '#2b2115'; g.font = 'italic ' + Math.round(L * 0.022) + 'px ' + serif; y += Math.round(L * 0.038); g.fillText(r.annotation, L / 2, y, li); }
    return c;
  }

  CY.carnet = function (app) {
    const racine = app.racine, noyau = CY.noyau;
    const coffre = window.COFFRE ? window.COFFRE.creer({ cle: 'cymatique', version: 1 }) : null;
    let occupe = false, nombre = 0;

    // ───── le bouton du carnet, l'anneau sous le doigt, la feuille ─────
    const bouton = el('button', 'cy-rond cy-carnet-bouton cy-ui'); bouton.type = 'button';
    bouton.setAttribute('aria-label', 'Carnet d’empreintes');
    bouton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONE_CARNET + '</svg><i></i>';
    const anneau = el('div', 'cy-anneau'); anneau.innerHTML = '<svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19"/></svg>';
    const vue = el('section', 'cy-carnet'); vue.hidden = true; vue.setAttribute('role', 'dialog'); vue.setAttribute('aria-label', 'Carnet d’empreintes');
    racine.append(anneau, vue);                 // le carnet s'ouvre depuis les menus (cy-menu.js)

    async function compter() {
      if (!coffre) return;
      const l = await coffre.liste();
      nombre = l.length;
      bouton.querySelector('i').textContent = nombre || '';
    }
    compter();

    // ───── ramasser ─────
    // le cadrage de la planche : celui que le banc propose (`cadre()`), sinon la zone libre, pas plus haute que 4/3 de large
    function rogner(c, inst) {
      const l = Math.max(1, racine.clientWidth), h = Math.max(1, racine.clientHeight), k = c.width / l;
      let cadre = inst && inst.cadre ? inst.cadre() : null;
      if (!cadre) {
        const haut = app.marges.haut || 0, bas = h - (app.marges.bas || 0), hc = Math.min(h, l * 1.34);
        cadre = { x: 0, y: CY.borne((haut + bas) / 2 - hc / 2, 0, h - hc), l, h: hc };
      }
      const sx = Math.round(cadre.x * k), sy = Math.round(cadre.y * k), sl = Math.round(Math.min(cadre.l * k, c.width - sx)), sh = Math.round(Math.min(cadre.h * k, c.height - sy));
      if (sl < 2 || sh < 2) return c;
      const d = document.createElement('canvas'); d.width = sl; d.height = sh;
      d.getContext('2d').drawImage(c, sx, sy, sl, sh, 0, 0, sl, sh);
      return d;
    }
    function soulever(image, titre, legende) {
      const fond = el('div', 'cy-pris');
      const feuille = el('figure'), cap = el('figcaption'), im = new Image();
      im.src = image; im.alt = '';
      cap.append(el('strong', null, titre), el('span', null, legende));
      feuille.append(im, cap); fond.appendChild(feuille); racine.appendChild(fond);
      const doux = CY.reduit();
      const b = bouton.getBoundingClientRect(), dx = b.left + b.width / 2 - racine.clientWidth / 2, dy = b.top + b.height / 2 - racine.clientHeight / 2;
      fond.animate([{ background: 'rgba(4,5,8,0)' }, { background: 'rgba(4,5,8,.72)', offset: 0.18 }, { background: 'rgba(4,5,8,.72)', offset: 0.8 }, { background: 'rgba(4,5,8,0)' }], { duration: 3400, fill: 'forwards' });
      const a = feuille.animate(doux ? [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }] : [
        { transform: 'perspective(1100px) scale(1.06)', filter: 'brightness(1)', boxShadow: '0 0 0 rgba(0,0,0,0)', opacity: 1 },
        { transform: 'perspective(1100px) translateY(-6px) rotateX(24deg) rotateZ(-3deg) scale(.9)', filter: 'brightness(1.18)', boxShadow: '0 40px 70px rgba(0,0,0,.75)', offset: 0.13 },
        { transform: 'perspective(1100px) translateY(-14px) rotateX(2deg) rotateZ(-1.4deg) scale(.86)', filter: 'brightness(1)', boxShadow: '0 30px 60px rgba(0,0,0,.65)', offset: 0.3 },
        { transform: 'perspective(1100px) translateY(-10px) rotateX(0deg) rotateZ(-1.2deg) scale(.85)', boxShadow: '0 30px 60px rgba(0,0,0,.65)', opacity: 1, offset: 0.8 },
        { transform: 'perspective(1100px) translate(' + dx + 'px,' + dy + 'px) rotateZ(-14deg) scale(.06)', opacity: 0.25, boxShadow: '0 4px 10px rgba(0,0,0,.4)' },
      ], { duration: 3400, easing: 'cubic-bezier(.45,.05,.25,1)', fill: 'forwards' });
      const fin = () => fond.remove();
      a.onfinish = fin; setTimeout(fin, 4200);
    }

    async function ramasser() {
      if (occupe) return null;
      const inst = app.instance, banc = app.courant;
      if (!inst || inst.bouchon) return null;
      occupe = true;
      try {
        // l'état et l'image au même instant
        const etat = inst.etat();
        const note = { freq: noyau.note.freq, amplitude: noyau.molette.amplitude, active: noyau.molette.active };
        const octaves = CY.octaves(note.freq, inst.plage);
        const mat = matiere(inst);
        const l = racine.clientWidth, h = racine.clientHeight;
        const photo = await inst.photo(Math.round(2200 * Math.min(1, l / h)));
        if (!photo) { app.dire('Rien à ramasser ici pour le moment.'); return null; }
        const cadree = rogner(photo, inst), image = reduire(cadree, 2000, 0.86);
        const r = { v: 1, banc, titre: app.nom(banc), matiere: mat, etat: await serrer(etat), note, octaves, annotation: '', date: Date.now(), image };
        soulever(image, r.titre + ' · ' + hz(note.freq) + ' Hz', [CY.nomNote(note.freq).nom, mat].filter(Boolean).join(' · '));
        if (navigator.vibrate) try { navigator.vibrate(25); } catch (e) { /* */ }
        if (coffre) {
          r.id = await coffre.sauver(null, r, { nom: r.titre + ' · ' + hz(note.freq) + ' Hz', vignette: reduire(cadree, 420, 0.8) });
          await compter();
          if (window.COFFRE.mode() === 'memoire') app.dire('Gardée pour cette visite seulement : la mémoire de l’appareil est fermée.', 4000);
        }
        return r;
      } catch (e) { console.error(e); app.dire('L’empreinte n’a pas pu être ramassée.'); return null; }
      finally { occupe = false; }
    }

    // ───── l'appui long ─────
    let appui = null, minuteur = 0, apparait = 0;
    const doigts = new Set();
    function lacher() { clearTimeout(minuteur); clearTimeout(apparait); appui = null; anneau.classList.remove('on'); }
    function permis(x, y) {
      const inst = app.instance;
      if (!inst || inst.bouchon) return false;
      if (inst.ramassable) return inst.ramassable(x, y) !== false;
      // tant qu'on verse, rester appuyé verse : on ne ramasse pas
      try { return !inst.reglages().some((r) => r.cle === 'outil' && r.valeur === 'verser'); } catch (e) { return true; }
    }
    app.scene.addEventListener('pointerdown', (e) => {
      if (!e.isTrusted) return;                                  // un geste rejoué ne ramasse rien
      doigts.add(e.pointerId);
      lacher();
      if (doigts.size > 1 || (e.button || 0) > 0 || !vue.hidden) return;
      const b = racine.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
      if (!permis(x, y)) return;
      appui = { id: e.pointerId, x: e.clientX, y: e.clientY, cible: e.target };
      anneau.style.left = x + 'px'; anneau.style.top = y + 'px';
      apparait = setTimeout(() => anneau.classList.add('on'), 220);
      minuteur = setTimeout(() => {
        const a = appui;
        lacher();
        if (!a) return;
        // le banc lâche ce doigt : la suite est pour la feuille
        a.cible.dispatchEvent(new PointerEvent('pointercancel', { pointerId: a.id, bubbles: true }));
        ramasser();
      }, DELAI);
    }, true);
    addEventListener('pointermove', (e) => { if (appui && e.pointerId === appui.id && Math.hypot(e.clientX - appui.x, e.clientY - appui.y) > JEU) lacher(); }, true);
    const leve = (e) => { doigts.delete(e.pointerId); if (appui && e.pointerId === appui.id && e.isTrusted) lacher(); };
    addEventListener('pointerup', leve, true); addEventListener('pointercancel', leve, true);
    app.scene.addEventListener('contextmenu', (e) => e.preventDefault());

    // ───── le carnet ─────
    function fermer() { vue.hidden = true; racine.classList.remove('cy-avec-carnet'); }
    async function rouvrir(r) {
      fermer();
      app.ouvrir(r.banc);
      try { await app.instance.restaurer(await deployer(r.etat)); } catch (e) { console.error(e); app.dire('Cette planche n’a pas pu être rouverte en entier.'); }
      noyau.poser({ freq: r.note.freq, amplitude: r.note.amplitude, active: r.note.active });
      app.noteDeLaPersonne(r.banc, r.note.freq);
      app.noteChoisie();
    }
    function entete(titre, retour) {
      const h = el('header');
      const b = el('button', 'cy-rond'); b.type = 'button'; b.setAttribute('aria-label', retour ? 'Retour au carnet' : 'Fermer le carnet');
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (retour ? '<path d="M14.5 6l-6 6 6 6"/>' : '<path d="M6 6l12 12M18 6L6 18"/>') + '</svg>';
      b.onclick = retour || fermer;
      h.append(b, el('h2', null, titre));
      return h;
    }
    const action = (nom, fn) => { const b = el('button', 'cy-bouton', nom); b.type = 'button'; b.onclick = fn; return b; };
    async function detail(id) {
      const c = await coffre.lire(id);
      if (!c) return grille();
      const r = c.donnees;
      vue.textContent = '';
      vue.appendChild(entete(r.titre, grille));
      const corps = el('div', 'cy-corps cy-detail');
      const fig = el('figure'), im = el('img'); im.src = r.image; im.alt = r.titre + ', ' + ligneNote(r);
      const cap = el('figcaption'); cap.append(el('strong', null, ligneNote(r)), el('span', null, [r.matiere, jour(r.date)].filter(Boolean).join(' · ')));
      fig.append(im, cap);
      const mot = el('input'); mot.type = 'text'; mot.maxLength = 90; mot.value = r.annotation || ''; mot.placeholder = 'Écris un mot sur cette planche'; mot.setAttribute('aria-label', 'Annotation');
      mot.onchange = () => { r.annotation = mot.value.trim(); coffre.sauver(id, r, { nom: c.nom, vignette: c.vignette }); };
      const boutons = el('div', 'cy-actions');
      let sur = false;
      const retirer = action('Retirer', async () => {
        if (!sur) { sur = true; retirer.textContent = 'Retirer pour de bon ?'; return; }
        await coffre.supprimer(id); await compter(); grille();
      });
      boutons.append(
        action('Rouvrir l’instrument', () => rouvrir(r)),
        action('Exporter en haute définition', async () => {
          try { const p = await planche(r); await window.SOCLE.exporter(p, 'empreinte-' + r.banc + '-' + Math.round(r.note.freq) + 'Hz.png', 'image/png'); }
          catch (e) { console.error(e); app.dire('L’export n’a pas marché.'); }
        }),
        retirer);
      corps.append(fig, mot, boutons);
      vue.appendChild(corps);
    }
    async function grille() {
      vue.textContent = '';
      vue.appendChild(entete('Carnet d’empreintes'));
      const corps = el('div', 'cy-corps');
      const liste = coffre ? await coffre.liste() : [];
      nombre = liste.length; bouton.querySelector('i').textContent = nombre || '';
      if (!liste.length) {
        corps.appendChild(el('p', 'cy-vide', 'Le carnet est vide. Appuie longuement sur la matière, sans bouger : son empreinte se soulève et vient se ranger ici.'));
      } else {
        const g = el('div', 'cy-planches');
        for (const c of liste.slice().sort((a, b) => b.modifie - a.modifie)) {
          const b = el('button', 'cy-planche'); b.type = 'button';
          const im = el('img'); im.alt = ''; if (c.vignette) im.src = c.vignette;
          b.append(im, el('span', null, c.nom));
          b.onclick = () => detail(c.id);
          g.appendChild(b);
        }
        corps.appendChild(g);
      }
      const bas = el('div', 'cy-actions');
      if (coffre) {
        const fichier = el('input'); fichier.type = 'file'; fichier.accept = '.json,application/json'; fichier.hidden = true;
        fichier.onchange = async () => {
          if (!fichier.files[0]) return;
          try { await coffre.importer(fichier.files[0]); await grille(); app.dire('Carnet repris.'); }
          catch (e) { console.error(e); app.dire('Ce fichier n’est pas un carnet de cette application.'); }
        };
        if (liste.length) bas.appendChild(action('Emporter le carnet', () => coffre.exporter()));
        bas.append(action('Reprendre un carnet', () => fichier.click()), fichier);
      }
      corps.appendChild(bas);
      vue.appendChild(corps);
    }
    function ouvrir() {
      app.tiroir(false);
      vue.hidden = false; racine.classList.add('cy-avec-carnet');
      grille();
    }
    if (window.SOCLE && SOCLE.retour) SOCLE.retour.ajouter(() => { if (vue.hidden) return false; fermer(); return true; });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && !vue.hidden) fermer(); });

    // la commande « Ramasser », toujours à portée
    function commande() {
      const b = el('button', 'cy-bouton cy-ramasser'); b.type = 'button';
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONE_FEUILLE + '</svg><span>Ramasser</span>';
      b.onclick = () => ramasser();
      return b;
    }

    return {
      ramasser, ouvrir, fermer, commande, planche, rouvrir, coffre, deployer,
      get ouvert() { return !vue.hidden; },
      get nombre() { return nombre; },
    };
  };
})();
