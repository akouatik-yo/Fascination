/* La Note qu'on peut ramasser — le noyau : la note commune, les événements, la boucle d'un banc seul.
   Contrat : CONTRAT.md. La note est tenue ici ; chaque banc la lit et répond selon son propre modèle.
   Le volume audio n'apparaît nulle part dans ce fichier : il n'agit jamais sur l'excitation. */
(function () {
  'use strict';
  const CY = (window.CY = window.CY || {});
  CY.bancs = CY.bancs || {};
  CY.images = CY.images || {};
  const TAU = Math.PI * 2;
  const F_MIN = 20, F_MAX = 2500;
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  CY.F_MIN = F_MIN; CY.F_MAX = F_MAX; CY.borne = borne;

  // ───── tableaux typés en base64 (pour etat() / restaurer()) ─────
  CY.b64 = (tab) => {
    const o = new Uint8Array(tab.buffer, tab.byteOffset, tab.byteLength);
    let s = '';
    for (let i = 0; i < o.length; i += 32768) s += String.fromCharCode.apply(null, o.subarray(i, i + 32768));
    return btoa(s);
  };
  CY.deB64 = (txt, Type = Float32Array) => {
    const s = atob(txt), o = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i);
    return new Type(o.buffer, 0, Math.floor(o.length / Type.BYTES_PER_ELEMENT));
  };

  // ───── nom d'une hauteur ─────
  const NOMS = ['do', 'do♯', 'ré', 'ré♯', 'mi', 'fa', 'fa♯', 'sol', 'sol♯', 'la', 'la♯', 'si'];
  CY.nomNote = (f) => {
    const m = 69 + 12 * Math.log2(f / 440), n = Math.round(m);
    return { nom: NOMS[((n % 12) + 12) % 12], octave: Math.floor(n / 12) - 2, cents: Math.round((m - n) * 100) };
  };

  // ───── la transposition : des octaves exactes (puissances de 2), jamais cachées ─────
  // le plus petit nombre d'octaves qui amène f dans [min, max] (max ≥ 2·min)
  CY.octaves = (f, plage) => {
    if (!plage || !(f > 0)) return 0;
    let k = 0;
    while (f * Math.pow(2, k) > plage.max * 1.000001 && k > -12) k--;
    while (f * Math.pow(2, k) < plage.min * 0.999999 && k < 12) k++;
    return k;
  };
  CY.mention = (k) => (!k ? '' : Math.abs(k) + (Math.abs(k) > 1 ? ' octaves ' : ' octave ') + (k < 0 ? 'plus bas' : 'plus haut'));

  // ───── la note ─────
  function creerNoyau() {
    const ecouteurs = new Map();
    const sources = new Map();
    const molette = { freq: 440, amplitude: 0.7, active: true };
    const note = { freq: molette.freq, amplitude: 0, phase: 0, phaseVue: 0, composantes: [], sources: [], active: true };
    let vuesF = -1, vuesA = null, touche = false;
    // la mémoire des deux dernières secondes : au concert, la note met un instant à arriver à chaque instrument
    const passe = [];
    let horloge = 0, retard = 0;

    function emettre(nom, d) {
      const l = ecouteurs.get(nom);
      if (l) for (const fn of Array.from(l)) { try { fn(d); } catch (e) { console.error(e); } }
    }
    function sur(nom, fn) {
      if (!ecouteurs.has(nom)) ecouteurs.set(nom, new Set());
      ecouteurs.get(nom).add(fn);
      return () => ecouteurs.get(nom).delete(fn);
    }
    function nouvelle(id, freq) {
      return { id, freq, fc: freq, cible: 0, amp: 0, timbre: 'pur', tau: null, phase: 0 };
    }
    sources.set('molette', Object.assign(nouvelle('molette', molette.freq), { cible: molette.amplitude }));

    function regler(p) {
      const s = sources.get('molette');
      if (p.freq != null && isFinite(p.freq)) molette.freq = borne(+p.freq, F_MIN, F_MAX);
      if (p.amplitude != null) molette.amplitude = borne(+p.amplitude, 0, 1);
      if (p.active != null) molette.active = !!p.active;
      s.freq = molette.freq;
      note.active = molette.active;
    }
    function source(id, p) {
      if (id === 'molette') return regler(p);
      let s = sources.get(id);
      if (!s) { s = nouvelle(id, borne(p.freq || note.freq, F_MIN, F_MAX)); sources.set(id, s); }
      if (p.freq != null) s.freq = borne(+p.freq, F_MIN, F_MAX);
      if (p.amplitude != null) s.cible = borne(+p.amplitude, 0, 1);
      if (p.timbre) s.timbre = p.timbre;
      s.tau = null;
    }
    function retirer(id, tau = 0.4) {
      const s = sources.get(id);
      if (s && id !== 'molette') { s.cible = 0; s.tau = Math.max(0.02, tau); }
    }
    function toutRetirer(tau) { for (const id of sources.keys()) retirer(id, tau); }

    // Avance la note d'un pas. Appelée une fois par image, avant les bancs.
    function avancer(dt) {
      if (!(dt > 0)) dt = 0;
      // quand autre chose joue (verre, micro, séquence), la molette s'efface : toutes les scènes reçoivent la même note
      let autre = 0;
      for (const s of sources.values()) if (s.id !== 'molette') autre = Math.max(autre, s.amp);
      const m = sources.get('molette');
      m.cible = molette.active ? molette.amplitude * borne(1 - autre * 2.5, 0, 1) : 0;
      const liste = [];
      for (const s of Array.from(sources.values())) {
        const kf = 1 - Math.exp(-dt / 0.05);
        s.fc = s.fc * Math.pow(s.freq / s.fc, kf);                       // glissé en hauteur logarithmique
        const tauA = s.cible > s.amp ? 0.07 : s.tau || 0.14;
        s.amp += (s.cible - s.amp) * (1 - Math.exp(-dt / tauA));
        s.phase = (s.phase + TAU * s.fc * dt) % (TAU * 64);
        if (s.id !== 'molette' && s.tau && s.amp < 0.004) { sources.delete(s.id); continue; }
        if (s.amp > 0.004) liste.push(s);
      }
      liste.sort((a, b) => b.amp - a.amp);
      if (liste.length > 8) liste.length = 8;
      note.composantes = liste.map((s) => ({ id: s.id, freq: s.fc, amplitude: s.amp, phase: s.phase }));
      note.sources = liste.map((s) => ({ id: s.id, freq: s.fc, amplitude: s.amp, timbre: s.timbre }));
      const d = liste[0] || m;
      note.freq = d.fc;
      note.amplitude = liste.length ? d.amp : 0;
      note.phase = d.phase;
      note.phaseVue = (note.phaseVue + TAU * (CY.reduit() ? 0.3 : 0.8) * dt) % (TAU * 1000);
      horloge += dt;
      passe.push({ t: horloge, composantes: note.composantes, freq: note.freq, amplitude: note.amplitude });
      while (passe.length > 2 && passe[0].t < horloge - 2.5) passe.shift();
      if (Math.abs(note.freq - vuesF) > vuesF * 0.002 || vuesA !== note.active) {
        vuesF = note.freq; vuesA = note.active;
        emettre('note', { freq: note.freq, active: note.active });
      }
    }
    // la note vue par un instrument : transposée dans sa plage, composante par composante
    function alors(r) {
      const t = horloge - r;
      for (let i = passe.length - 1; i >= 0; i--) if (passe[i].t <= t) return passe[i];
      return passe[0] || note;
    }
    function pour(plage) {
      const vue = retard > 0 ? alors(retard) : note;
      const composantes = vue.composantes.map((c) => {
        const k = CY.octaves(c.freq, plage), m = Math.pow(2, k);
        return { id: c.id, freq: c.freq * m, origine: c.freq, octaves: k, amplitude: c.amplitude, phase: (c.phase * m) % TAU };
      });
      const d = composantes[0], k = d ? d.octaves : CY.octaves(vue.freq, plage);
      return { freq: vue.freq * Math.pow(2, k), origine: vue.freq, octaves: k, amplitude: vue.amplitude, phase: d ? d.phase : 0, phaseVue: note.phaseVue, composantes, active: note.active };
    }
    function toucher() { if (!touche) { touche = true; emettre('toucher', {}); } }
    // un geste sur un instrument ou sur la molette (le son s'éveille, puis s'éteint seul)
    function geste(d) { toucher(); emettre('geste', d || {}); }

    return {
      note, molette, sur, emettre, regler, source, retirer, toutRetirer, avancer, toucher, geste, pour,
      set retard(v) { retard = v > 0 ? Math.min(2.2, v) : 0; }, get retard() { return retard; },
      get touche() { return touche; },
      // saute les rampes (essais, reprise d'un état)
      poser(p) { regler(p); const s = sources.get('molette'); s.fc = s.freq; s.amp = molette.active ? molette.amplitude : 0; avancer(0); },
    };
  }

  CY.reduit = () => {
    if (CY._reduit != null) return CY._reduit;
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  };
  CY.creerNoyau = creerNoyau;
  CY.noyau = CY.noyau || creerNoyau();
  CY.note = CY.noyau.note;
  // remplacé par cy-son.js ; sans lui, le module est muet
  CY.son = CY.son || { muet: true, contexte: null, entree: null, quandPret() {}, reveiller() {}, regler() {}, actif() {}, image() {} };
  CY.qualite = { niveau: 'beau', index: 2, echelle: 1 };
  CY.dpr = () => Math.min(2, window.devicePixelRatio || 1) * CY.qualite.echelle;

  // ───── les commandes d'un banc (préréglages et réglages), partagées par la coquille et le banc seul ─────
  const nombre = (v, pas) => {
    const d = pas >= 1 || !pas ? 0 : Math.min(3, Math.ceil(-Math.log10(pas) - 1e-9));
    return Number(v).toFixed(d).replace('.', ',');
  };
  function el(balise, classe, texte) {
    const e = document.createElement(balise);
    if (classe) e.className = classe;
    if (texte != null) e.textContent = texte;
    return e;
  }
  CY.el = el;
  function commande(instance, r, apres) {
    const fait = (v) => { instance.regler(r.cle, v); if (apres) apres(r); };
    if (r.type === 'action') {
      const b = el('button', 'cy-bouton', r.nom); b.type = 'button'; b.onclick = () => fait(true); return b;
    }
    if (r.type === 'bascule') {
      const b = el('button', 'cy-bouton cy-bascule', r.nom); b.type = 'button';
      b.setAttribute('aria-pressed', String(!!r.valeur));
      b.onclick = () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(v)); fait(v); };
      return b;
    }
    if (r.type === 'choix') {
      const boite = el('div', 'cy-choix'); boite.setAttribute('role', 'group'); boite.setAttribute('aria-label', r.nom);
      if (r.acces !== 'direct') boite.appendChild(el('span', 'cy-etiquette', r.nom));
      for (const o of r.options || []) {
        const id = typeof o === 'string' ? o : o.id;
        const b = el('button', 'cy-bouton', typeof o === 'string' ? o : o.nom); b.type = 'button';
        b.setAttribute('aria-pressed', String(id === r.valeur));
        b.onclick = () => { boite.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); fait(id); };
        boite.appendChild(b);
      }
      return boite;
    }
    const lab = el('label', 'cy-curseur');
    const tete = el('span', 'cy-etiquette', r.nom), val = el('output', 'cy-valeur');
    const montrer = (v) => { val.textContent = nombre(v, r.pas) + (r.unite ? ' ' + r.unite : ''); };
    const i = el('input'); i.type = 'range'; i.min = r.min; i.max = r.max; i.step = r.pas || (r.max - r.min) / 100; i.value = r.valeur;
    montrer(r.valeur);
    i.oninput = () => { montrer(+i.value); fait(+i.value); };
    lab.append(tete, val, i);
    return lab;
  }
  // un réglage « phare » se met en première ligne du tiroir (dessiner sa plaque)
  const phare = (r) => r.phare || r.cle === 'dessiner';
  function panneau(conteneur, instance, apres) {
    conteneur.textContent = '';
    const tous = instance.reglages ? instance.reglages() : [];
    for (const r of tous.filter(phare)) {
      const b = commande(instance, r, apres); b.classList.add('cy-phare');
      conteneur.appendChild(b);
    }
    const pre = instance.prereglages ? instance.prereglages() : [];
    if (pre.length) {
      const g = el('div', 'cy-prereglages');
      for (const p of pre) {
        const b = el('button', 'cy-pre'); b.type = 'button';
        if (p.vignette) {
          const im = typeof p.vignette === 'string' ? Object.assign(el('img'), { src: p.vignette, alt: '' }) : p.vignette;
          b.appendChild(im);
        }
        b.append(el('strong', null, p.nom), el('small', null, p.phrase || ''));
        b.onclick = () => { instance.appliquer(p.id); if (apres) apres({ prereglage: p.id }); };
        g.appendChild(b);
      }
      conteneur.appendChild(g);
    }
    const groupes = new Map();
    for (const r of tous) {
      if (r.acces === 'direct' || phare(r)) continue;
      const n = r.groupe || '';
      if (!groupes.has(n)) groupes.set(n, []);
      groupes.get(n).push(r);
    }
    for (const [n, liste] of groupes) {
      const g = el('div', 'cy-groupe');
      if (n) g.appendChild(el('h3', null, n));
      for (const r of liste) g.appendChild(commande(instance, r, apres));
      conteneur.appendChild(g);
    }
  }
  CY.outils = { commande, panneau, el, nombre };

  // ───── un banc seul (banc-<id>.html) ─────
  const STYLE_SEUL = `
  html,body{margin:0;height:100%;overflow:hidden;background:#07080b;color:#eae3d4;font:14px/1.35 system-ui,sans-serif;touch-action:none}
  .cy-hote{position:fixed;inset:0;touch-action:none;user-select:none;-webkit-user-select:none}
  .cy-seul{position:fixed;left:0;right:0;bottom:0;display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 12px;background:linear-gradient(transparent,#000c)}
  .cy-seul input[type=range]{flex:1;min-width:140px}
  .cy-seul button,.cy-tiroir-seul button{font:inherit;color:inherit;background:#ffffff14;border:1px solid #ffffff2a;border-radius:18px;padding:7px 12px;min-height:36px}
  .cy-seul button[aria-pressed=true],.cy-tiroir-seul button[aria-pressed=true]{background:#e9b96a33;border-color:#e9b96a}
  .cy-seul .cy-choix{display:flex;gap:4px;flex-wrap:wrap}
  .cy-tiroir-seul{position:fixed;left:8px;right:8px;bottom:110px;max-height:52vh;overflow:auto;background:#101218f2;border:1px solid #ffffff22;border-radius:14px;padding:10px;touch-action:pan-y}
  .cy-tiroir-seul[hidden]{display:none}
  .cy-tiroir-seul .cy-prereglages{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}
  .cy-tiroir-seul .cy-pre{text-align:left;display:flex;flex-direction:column;max-width:170px}
  .cy-tiroir-seul .cy-curseur{display:grid;grid-template-columns:1fr auto;margin:8px 0}.cy-tiroir-seul .cy-curseur input{grid-column:1/3;width:100%}
  .cy-tiroir-seul .cy-groupe>*{margin:4px 4px 4px 0}`;

  CY.seul = function (id) {
    const def = CY.bancs[id], noyau = CY.noyau;
    const q = new URLSearchParams(location.search);
    document.head.appendChild(Object.assign(document.createElement('style'), { textContent: STYLE_SEUL }));
    const hote = el('div', 'cy-hote'); document.body.appendChild(hote);
    if (!def) { hote.textContent = 'Banc « ' + id + ' » absent.'; return; }
    const marges = { haut: 0, bas: 110, gauche: 0, droite: 0 };
    const ctx = { noyau, son: CY.son, qualite: CY.qualite, reduit: CY.reduit(), compact: false, marges };
    const instance = def.creer(hote, ctx);
    let touchee = false;
    if (q.get('f')) { touchee = true; noyau.regler({ freq: +q.get('f') }); }
    else if (instance.noteInitiale) noyau.regler({ freq: instance.noteInitiale() });
    if (q.get('a')) noyau.regler({ amplitude: +q.get('a') });
    noyau.poser({});
    const taille = () => instance.taille(hote.clientWidth, hote.clientHeight, CY.dpr());
    taille(); instance.actif(true);
    addEventListener('resize', taille);

    const barre = el('div', 'cy-seul'), tiroir = el('div', 'cy-tiroir-seul'); tiroir.hidden = true;
    const bouton = (t, fn) => { const b = el('button', null, t); b.type = 'button'; b.onclick = fn; barre.appendChild(b); return b; };
    const k = Math.log(F_MAX / F_MIN);
    const lecture = el('strong'); const curseur = el('input'); curseur.type = 'range'; curseur.min = 0; curseur.max = 1; curseur.step = 0.0002;
    curseur.setAttribute('aria-label', 'Fréquence');
    const montrer = () => {
      const k = CY.octaves(noyau.note.freq, instance.plage);
      lecture.textContent = nombre(noyau.note.freq, 0.1) + ' Hz' + (k ? ' → ' + nombre(noyau.note.freq * Math.pow(2, k), 0.1) + ' Hz ici, ' + CY.mention(k) : '');
    };
    curseur.value = Math.log(noyau.molette.freq / F_MIN) / k;
    curseur.oninput = () => { touchee = true; noyau.regler({ freq: F_MIN * Math.exp(k * curseur.value) }); };
    const force = el('input'); force.type = 'range'; force.min = 0; force.max = 1; force.step = 0.01; force.value = noyau.molette.amplitude;
    force.setAttribute('aria-label', 'Force'); force.style.flex = '0 1 90px';
    force.oninput = () => noyau.regler({ amplitude: +force.value });
    barre.append(lecture, curseur, force);
    const marche = bouton('Note', () => { noyau.regler({ active: !noyau.molette.active }); marche.setAttribute('aria-pressed', String(noyau.molette.active)); });
    marche.setAttribute('aria-pressed', 'true');
    const direct = el('span', 'cy-choix');
    const refaire = () => {
      direct.textContent = '';
      for (const r of instance.reglages()) if (r.acces === 'direct') direct.appendChild(commande(instance, r));
      if (!tiroir.hidden) panneau(tiroir, instance, () => refaire());
    };
    barre.appendChild(direct);
    bouton('Réglages', () => { tiroir.hidden = !tiroir.hidden; if (!tiroir.hidden) panneau(tiroir, instance, () => refaire()); });
    document.body.append(barre, tiroir);
    refaire();
    noyau.sur('reglages', refaire);
    noyau.sur('note', () => { montrer(); if (document.activeElement !== curseur) curseur.value = Math.log(noyau.note.freq / F_MIN) / k; });
    noyau.sur('message', (m) => { lecture.textContent = m.texte; setTimeout(montrer, 1600); });
    montrer();
    addEventListener('pointerdown', () => { CY.son.reveiller(); noyau.geste(); }, true);
    addEventListener('pointermove', (e) => { if (e.buttons) noyau.geste(); }, true);

    let t = 0, dernier = null, raf = 0;
    const pas = (dt, dessiner = true) => { t += dt; noyau.avancer(dt); CY.son.image(dt); if (!touchee && instance.noteInitiale && !noyau.touche) noyau.regler({ freq: instance.noteInitiale() }); if (dessiner) instance.image(t, dt); };
    const boucle = (ms) => {
      raf = requestAnimationFrame(boucle);
      const dt = dernier == null ? 1 / 60 : Math.min(0.05, (ms - dernier) / 1000);
      dernier = ms; pas(dt);
    };
    const manuel = q.has('manuel');
    if (!manuel) raf = requestAnimationFrame(boucle);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { cancelAnimationFrame(raf); instance.actif(false); CY.son.actif(false); }
      else { instance.actif(true); CY.son.actif(true); dernier = null; if (!manuel) raf = requestAnimationFrame(boucle); }
    });
    window.__cy = {
      noyau, instance,
      avancer(s, h = 1 / 60) { const n = Math.max(1, Math.round(s / h)); for (let i = 0; i < n; i++) pas(h, true); },
      figer() { cancelAnimationFrame(raf); },
    };
  };
})();
