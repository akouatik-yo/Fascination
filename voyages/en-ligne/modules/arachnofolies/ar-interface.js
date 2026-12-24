// Arachnofolies — coquille et interface unique (dernier script chargé : il démarre tout).
// Accueil (menu unique : mosaïque des scènes, voyage, atlas, réglages, à propos), médaillon, boutons ronds, dock des modes
// (Contempler, Chantier, Écouter, Harpe, Songe, Fiche), tiroir du mode, légende vivante, toasts, feuilles (atlas et fiches sur
// papier de carnet, réglages, à propos), voyage automatique par la brique générique de régie (ETATS.lireSuite : une scène par
// tableau, passage au noir), régie en direct (REGIE.creer : un pad par scène + actions), clavier, interface discrète.
//
// Ordre de chargement (index.html est la seule liste ; construire.mjs la lira) :
//   1. briques voisines : ../regie/etats.js, ../regie/regie.js (puis, à brancher par l'agent du son : ../son/sortie.js, nappe…)
//   2. moteur (T)       : ar-outils, ar-gl, ar-physique, ar-orbe, ar-soie, ar-rosee, ar-araignee, ar-moteur (MOTEUR, AR, world…)
//   3. nappes (N)       : ar-nappes (ARN, NAPPES), ar-terriers (TERRIERS) — scènes autonomes hébergées ici dans leur canevas
//   4. espèces (E)      : ar-especes (ESPECES), ar-songe (SONGE)
//   5. interface (I)    : ar-fiches (FICHES), ar-harpe (HARPE), ar-ecoute (ECOUTE), ar-interface (ARI, démarre)
// Points d'accroche pour les agents suivants : window.IMAGES_AR = { fonds: { idScene: url }, portraits: { idScene: url }, papier, glandes }
// (lu au démarrage) ; ARI.surSon(f) (bascule du son) ; FICHES.vignette (vignettes rendues par le moteur) ; ARI.lumiere (réservé).
// Rien n'est copié dans le stockage local hormis les réglages (quelques octets, sous try).
'use strict';

const ARI = (() => {
const $ = id => document.getElementById(id);
// Les globaux des autres fichiers sont des « const » de scripts classiques : ils ne sont pas sur window, on les lit par typeof.
const G = {
 get FICHES() { try { return FICHES; } catch (e) { return null; } },
 get ESPECES() { try { return ESPECES; } catch (e) { return null; } },
 get NAPPES() { try { return NAPPES; } catch (e) { return null; } },
 get TERRIERS() { try { return TERRIERS; } catch (e) { return null; } },
 get SONGE() { try { return SONGE; } catch (e) { return null; } },
 get HARPE() { try { return HARPE; } catch (e) { return null; } },
 get ECOUTE() { try { return ECOUTE; } catch (e) { return null; } },
 get ORBE() { try { return ORBE; } catch (e) { return null; } },
 get REGIE() { try { return REGIE; } catch (e) { return null; } },
 get ETATS() { try { return ETATS; } catch (e) { return null; } },
 get MOTEUR() { try { return MOTEUR; } catch (e) { return null; } },
 get AR() { try { return AR; } catch (e) { return null; } },
 get ROSEE() { try { return ROSEE; } catch (e) { return null; } },
 get STAGES() { try { return STAGES; } catch (e) { return null; } },
 get world() { try { return world; } catch (e) { return null; } },
 get builder() { try { return builder; } catch (e) { return null; } },
 get spider() { try { return spider; } catch (e) { return null; } },
 get IMAGES_AR() { try { return IMAGES_AR; } catch (e) { return window.IMAGES_AR || null; } },
};
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ICONES = {
 contempler: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
 chantier: 'M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4M12 8.5a3.5 3.5 0 1 1-3.5 3.5M12 5.2A6.8 6.8 0 1 1 5.2 12',
 ecouter: 'M8 9a4 4 0 1 1 8 0c0 3-3 4-3 7a2.5 2.5 0 0 1-5 0M4.5 6.5a9 9 0 0 0 0 8M19.5 6.5a9 9 0 0 1 0 8',
 harpe: 'M5 21V4l14 3c0 6-4 10-10 14M8 6.5v12M11 7.2v9.4M14 7.9v5.6',
 songe: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
 fiche: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5zM4 19a2 2 0 0 1 2-2h13M8 7h7M8 10h5',
 son: 'M4 9h4l5-4v14l-5-4H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12',
 muet: 'M4 9h4l5-4v14l-5-4H4zM16 9l5 6M21 9l-5 6',
 reglages: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4',
 plein: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
 photo: 'M4 8h3l1.6-2.5h6.8L17 8h3v11H4zM12 17a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8z',
 fermer: 'M6 6l12 12M18 6L6 18',
 lecture: 'M7 5l12 7-12 7z', pause: 'M8 5v14M16 5v14', debut: 'M6 5v14M19 5l-10 7 10 7z',
 voyage: 'M3 18c4-1 5-9 9-9s5 8 9 9M12 9V4M9 6l3-2 3 2',
 info: 'M12 8v.5M12 11v6M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
 regie: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
 araignee: 'M12 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM12 18a3 3.5 0 1 0 0-7 3 3.5 0 0 0 0 7zM10 8L5 4M14 8l5-4M10 9H3M14 9h7M10 12l-6 3M14 12l6 3M10 14l-4 6M14 14l4 6',
};
const ic = n => '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICONES[n] + '"/></svg>';
const NOMS_MODES = { contempler: 'Contempler', chantier: 'Chantier', ecouter: 'Écouter', harpe: 'Harpe', songe: 'Songe', fiche: 'Fiche' };

// ═══════════ Réglages (seul contenu gardé en local : quelques octets) ═══════════
const CLE = 'arachnofolies:reglages';
const R = { rosee: .55, vent: .25, nuit: 0, heureJour: 0, masquer: false, son: false, qualite: 'auto', discret: false };
try { Object.assign(R, JSON.parse(localStorage.getItem(CLE) || '{}')); } catch (e) {}
let tSauve = 0;
function sauver() { clearTimeout(tSauve); tSauve = setTimeout(() => { try { localStorage.setItem(CLE, JSON.stringify(R)); } catch (e) {} }, 300); }
const QUALITE = { eco: .6, auto: 1, fin: 1.4 };

// ═══════════ Scènes ═══════════
// Liste de repli (ordre du voyage) ; les champs d'ESPECES (agent E) et les classes de NAPPES/TERRIERS (agent N) priment.
const REPLI = [
 { id: 'epeire', famille: 'orbe', modes: ['contempler', 'chantier', 'ecouter', 'harpe'], accroche: 'La toile ronde, fil après fil, du premier pont à l’affût.', voyage: { mode: 'chantier', rosee: .6, vent: .18, nuit: 0, maintien: 96 } },
 { id: 'argiope', famille: 'orbe', modes: ['contempler', 'chantier', 'ecouter', 'harpe'], accroche: 'Un zigzag de soie blanche dans les hautes herbes.', voyage: { rosee: .25, vent: .35, nuit: 0 } },
 { id: 'zygielle', famille: 'orbe', modes: ['contempler', 'chantier', 'ecouter', 'harpe'], accroche: 'Une part manquante et un fil-signal, au coin de la fenêtre.', voyage: { rosee: .3, vent: .15, nuit: .55 } },
 { id: 'uloboride', famille: 'orbe', modes: ['contempler', 'chantier', 'harpe'], accroche: 'Une toile horizontale en laine, sans glu ni venin.', voyage: { rosee: .45, vent: .1, nuit: 0 } },
 { id: 'hyptiote', famille: 'orbe', modes: ['contempler'], accroche: 'Une toile triangulaire, tendue comme une fronde.', voyage: { rosee: .5, vent: .2, nuit: 0 } },
 { id: 'linyphie', famille: 'nappe', classe: () => G.NAPPES && NAPPES.Linyphie, modes: ['contempler'], accroche: 'Des nappes perlées dans la brume du matin.', voyage: { rosee: .95, vent: .1, nuit: 0 } },
 { id: 'agelene', famille: 'nappe', classe: () => G.NAPPES && NAPPES.Agelene, modes: ['contempler'], accroche: 'Une nappe, un entonnoir, une sortie éclair.', voyage: { rosee: .5, vent: .25, nuit: 0 } },
 { id: 'theridion', famille: 'nappe', classe: () => G.TERRIERS && TERRIERS.Theridion, modes: ['contempler'], accroche: 'Des fils à ressort qui hissent les fourmis.', voyage: { rosee: .1, vent: 0, nuit: 0 } },
 { id: 'atype', famille: 'nappe', classe: () => G.TERRIERS && TERRIERS.Atype, modes: ['contempler'], accroche: 'Une mygale de chez nous, dans sa chaussette de soie.', voyage: { rosee: .3, vent: .15, nuit: 0 } },
 { id: 'argyronete', famille: 'nappe', classe: () => G.TERRIERS && TERRIERS.Argyronete, modes: ['contempler'], accroche: 'Une cloche d’air sous l’eau de la mare.', voyage: { rosee: 0, vent: 0, nuit: 0 } },
 { id: 'bolas', famille: 'orbe', nuit: true, modes: ['contempler'], accroche: 'La nuit, une seule goutte au bout d’un fil.', voyage: { rosee: .2, vent: .1, nuit: 1 } },
 { id: 'deinopis', famille: 'orbe', nuit: true, modes: ['contempler'], accroche: 'Un filet tenu entre les pattes, et de très grands yeux.', voyage: { rosee: .2, vent: .05, nuit: 1 } },
 { id: 'songe', famille: 'songe', nuit: true, modes: ['songe'], accroche: 'Iris tisse des architectures impossibles.', voyage: { mode: 'songe', rosee: .5, vent: .1, nuit: 1, maintien: 150 } },
];
let SCENES = [];
function construireScenes() {
 const E = G.ESPECES && typeof ESPECES.get === 'function' ? ESPECES : null;
 SCENES = REPLI.map(s => {
  const f = G.FICHES ? FICHES.deScene(s.id) : null, e = E ? (() => { try { return E.get(s.id); } catch (x) { return null; } })() : null;
  const o = Object.assign({ nom: s.id, latin: '' }, f ? { nom: f.nom, latin: f.latin, famille_bio: f.famille } : {}, s);
  if (e) { if (e.nom) o.nom = e.nom; if (e.latin) o.latin = e.latin; if (e.accroche) o.accroche = e.accroche; if (Array.isArray(e.modes) && e.modes.length) o.modes = e.modes.filter(m => NOMS_MODES[m]); if (e.nuit != null) o.nuit = !!e.nuit; }
  return o;
 });
 // ordre du voyage proposé par E (s'il diffère), les autres gardent leur place
 if (E && Array.isArray(E.liste)) { const ordre = E.liste.map(x => (typeof x === 'string' ? x : x.id)); SCENES.sort((a, b) => { const ia = ordre.indexOf(a.id), ib = ordre.indexOf(b.id); return ia < 0 || ib < 0 ? 0 : ia - ib; }); }
}
const sceneDe = id => SCENES.find(s => s.id === id) || null;
function sceneDisponible(id) {
 const s = sceneDe(id); if (!s) return false;
 if (s.famille === 'nappe') return !!(s.classe && s.classe());
 if (s.famille === 'songe') return !!(G.SONGE || moteurPret());
 if (s.id === 'epeire') return moteurPret();
 return moteurPret() && !!((G.ESPECES && (ESPECES.ouvrir || (ESPECES.get && ESPECES.get(id)))) || (G.ORBE && ORBE.ESPECES && ORBE.ESPECES[id]) || (typeof MOTEUR.ouvrir === 'function'));
}
const moteurPret = () => !!(G.MOTEUR && typeof G.MOTEUR.demarrer === 'function');

// ═══════════ Petits outils d'interface ═══════════
let tToast = 0;
function toast(t, ms = 2600) { const el = $('ar-toast'); if (!el || !t) return; el.textContent = t; el.classList.add('visible'); clearTimeout(tToast); tToast = setTimeout(() => el.classList.remove('visible'), ms); }
let tLeg = 0, legTexte = '';
function legende(t, ms = 6000) { const el = $('ar-legende'); if (!el) return; if (!t) { el.classList.remove('visible'); return; } if (t !== legTexte) { el.textContent = t; legTexte = t; } el.classList.add('visible'); clearTimeout(tLeg); if (ms) tLeg = setTimeout(() => { el.classList.remove('visible'); legTexte = ''; }, ms); }
function bouton(html, titre, fn, cls) { const b = document.createElement('button'); b.innerHTML = html; if (titre) { b.title = titre; b.setAttribute('aria-label', titre); } if (cls) b.className = cls; b.onclick = fn; return b; }
const araigneesVisibles = () => !R.masquer;

// ═══════════ Feuille (atlas, fiches, réglages, à propos) ═══════════
let feuilleCle = '', focusAvant = null;
function panneau(titre, html, cle, sombre) {
 const f = $('ar-feuille'); if (!f) return null;
 if (!feuilleCle) focusAvant = document.activeElement;
 feuilleCle = cle || 'feuille';
 f.classList.toggle('sombre', !!sombre);
 $('ar-feuille-titre').textContent = titre;
 const c = $('ar-feuille-corps'); c.innerHTML = html; c.scrollTop = 0;
 f.classList.add('ouverte'); $('ar-cache-feuille').classList.add('visible');
 setTimeout(() => $('ar-feuille-fermer').focus({ preventScroll: true }), 60);
 return c;
}
function fermerPanneau() {
 if (!feuilleCle) return false; feuilleCle = '';
 $('ar-feuille').classList.remove('ouverte'); $('ar-cache-feuille').classList.remove('visible');
 if (focusAvant && focusAvant.focus) focusAvant.focus({ preventScroll: true }); return true;
}

// ═══════════ Hôte des scènes N (nappes et terriers) ═══════════
const HN = { scene: null, cv: null, ctx: null, w: 1, h: 1, dpr: 1, t: 0, raf: 0 };
function hnTaille() { if (!HN.cv) return; HN.w = innerWidth; HN.h = innerHeight; HN.dpr = Math.min(devicePixelRatio || 1, 2) * (QUALITE[R.qualite] < 1 ? .75 : 1); HN.cv.width = Math.round(HN.w * HN.dpr); HN.cv.height = Math.round(HN.h * HN.dpr); if (HN.scene) HN.scene.redim(HN.w, HN.h, HN.dpr); }
function hnBoucle(now) {
 HN.raf = requestAnimationFrame(hnBoucle); const dt = Math.max(0, Math.min(.25, (now - (HN.t || now)) / 1000)), nPas = Math.max(1, Math.ceil(dt / .05 - 1e-3)); HN.t = now; if (!HN.scene) return;
 try { for (let i = 0; i < nPas; i++) HN.scene.pas(dt / nPas); HN.scene.dessiner(HN.ctx); } catch (e) { console.error('[scène]', e); HN.scene = null; toast('Cette scène s’est interrompue.'); }
 if (HN.scene && mode === 'contempler' && HN.scene.statut) { const s = HN.scene.statut(); if (s) legende(s, 0); }
}
function hnOuvrir(s) {
 const C = s.classe && s.classe(); if (!C) return false;
 if (!HN.cv) {
  HN.cv = document.createElement('canvas'); HN.cv.id = 'ar-n'; Object.assign(HN.cv.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', touchAction: 'none' });
  $('ar-scene').append(HN.cv); HN.ctx = HN.cv.getContext('2d');
  const p = t => e => { if (!HN.scene) return; if (t === 'down') HN.cv.setPointerCapture(e.pointerId); HN.scene.pointeur(t, e.pointerId, e.clientX, e.clientY, e.timeStamp); reveil(); };
  HN.cv.addEventListener('pointerdown', p('down')); HN.cv.addEventListener('pointermove', p('move')); HN.cv.addEventListener('pointerup', p('up')); HN.cv.addEventListener('pointercancel', p('cancel'));
  HN.cv.addEventListener('wheel', e => { e.preventDefault(); if (HN.scene) HN.scene.roue(e.deltaY); }, { passive: false });
  addEventListener('resize', hnTaille);
 }
 hnFermer();
 const img = G.IMAGES_AR && G.IMAGES_AR.fonds ? G.IMAGES_AR.fonds[s.id] : null;
 HN.scene = new C({ fond: img || null, graine: 1234, reglages: { rosee: R.rosee, vent: R.vent, nuit: R.nuit > .5, masquer: R.masquer, qualite: QUALITE[R.qualite] } });
 HN.cv.style.display = 'block'; hnTaille(); HN.t = 0; if (!HN.raf) HN.raf = requestAnimationFrame(hnBoucle);
 moteurVisible(false); return true;
}
function hnFermer() { if (HN.scene) { try { HN.scene.detruire(); } catch (e) {} HN.scene = null; } if (HN.cv) HN.cv.style.display = 'none'; if (HN.raf) { cancelAnimationFrame(HN.raf); HN.raf = 0; } }
function moteurVisible(on) {
 for (const c of document.querySelectorAll('#ar-scene > canvas.ar-couche')) c.style.display = on ? 'block' : 'none';
 if (!moteurPret()) return;
 if (typeof MOTEUR.pause === 'function') MOTEUR.pause(!on); else MOTEUR.fige = !on;
}

// ═══════════ Ouverture d'une scène ═══════════
let scene = null, mode = 'contempler';
function appliquerReglages() {
 if (G.AR) { AR.reglages.rosee = R.rosee; AR.reglages.vent = R.vent; AR.reglages.nuit = R.nuit; AR.reglages.araigneesMasquees = R.masquer; AR.reglages.qualite = QUALITE[R.qualite]; }
 if (G.ROSEE && ROSEE.regler) try { ROSEE.regler({ quantite: R.rosee }); } catch (e) {}
 if (HN.scene) { const s = HN.scene; s.regler('rosee', R.rosee); s.regler('vent', R.vent); s.regler('nuit', R.nuit > .5); s.regler('masquer', R.masquer); s.regler('qualite', QUALITE[R.qualite]); }
 if (G.ESPECES && typeof ESPECES.regler === 'function') try { ESPECES.regler(Object.assign({}, R)); } catch (e) {}
 if (moteurPret() && typeof MOTEUR.regler === 'function') try { MOTEUR.regler({ rosee: R.rosee, vent: R.vent, heure: R.nuit, araignees: !R.masquer, qualite: R.qualite }); } catch (e) {}
}
function ouvrirScene(id, opts = {}) {
 const s = sceneDe(id) || sceneDe('epeire');
 if (!sceneDisponible(s.id)) { toast(s.nom + ' : cette scène arrive bientôt.'); return false; }
 quitterMode();
 const avant = scene; scene = s;
 try {
  if (s.famille === 'nappe') { hnOuvrir(s); }
  else {
   hnFermer(); moteurVisible(true);
   if (avant && avant.famille === 'songe' && s.famille !== 'songe' && G.SONGE && SONGE.quitter) SONGE.quitter();
   const fond = G.IMAGES_AR && G.IMAGES_AR.fonds ? G.IMAGES_AR.fonds[s.id] : null;
   if (typeof MOTEUR.ouvrir === 'function') MOTEUR.ouvrir(s.id, { fond });
   else if (s.famille === 'songe' && G.SONGE && SONGE.entrer) { /* entré par le mode songe */ }
   else if (G.ESPECES && typeof ESPECES.ouvrir === 'function') ESPECES.ouvrir(s.id, { fond });
   else { if (G.ORBE && ORBE.choisir && ORBE.ESPECES && ORBE.ESPECES[s.id]) ORBE.choisir(s.id); if (fond) MOTEUR.fond(fond); MOTEUR.reconstruire(opts.debut != null ? opts.debut : .9); }
   if (typeof MOTEUR.cadrer === 'function') MOTEUR.cadrer(true);
  }
 } catch (e) { console.error('[ouvrir]', s.id, e); toast('Impossible d’ouvrir ' + s.nom + ' pour l’instant.'); }
 if (!opts.garderNuit && !V.on) R.nuit = s.nuit ? 1 : (R.heureJour || 0);
 legende('');
 appliquerReglages(); majMedaillon(); construireDock();
 fermerPanneau(); fermerAccueil();
 mode = ''; changerMode(opts.mode && s.modes.includes(opts.mode) ? opts.mode : s.modes[0]);
 try { document.dispatchEvent(new CustomEvent('arachno:scene', { detail: { id: s.id } })); } catch (e) {}
 return true;
}
function majMedaillon() {
 if (!scene) return; $('ar-nom').textContent = scene.nom; $('ar-latin').textContent = scene.latin || '';
 const cv = $('ar-medaillon').querySelector('canvas'), f = G.FICHES && FICHES.deScene(scene.id);
 const p = G.IMAGES_AR && G.IMAGES_AR.portraits && G.IMAGES_AR.portraits[scene.id];
 if (p) { const im = new Image(); im.onload = () => { const c = cv.getContext('2d'); cv.width = cv.height = 76; c.drawImage(im, 0, 0, 76, 76); }; im.src = p; }
 else if (f) FICHES.planche(f, cv, 38, 38);
}

// ═══════════ Dock et modes ═══════════
function construireDock() {
 const d = $('ar-dock'); d.innerHTML = ''; if (!scene) return;
 const modes = scene.modes.filter(m => m === 'contempler' || m === 'chantier' || (m === 'ecouter' && G.ECOUTE) || (m === 'harpe' && G.HARPE) || m === 'songe');
 for (const m of [...modes, 'fiche']) {
  const b = bouton(ic(m) + '<span>' + NOMS_MODES[m] + '</span>', NOMS_MODES[m], () => { if (V.on) arreterVoyage(); m === 'fiche' ? ouvrirFiche() : changerMode(mode === m && m !== 'contempler' ? 'contempler' : m); });
  b.dataset.mode = m; d.append(b);
 }
}
function ouvrirFiche() { if (!G.FICHES) return; const f = FICHES.deScene(scene && scene.id); f ? FICHES.fiche(f.id) : FICHES.atlas(); }
function quitterMode() {
 const t = $('ar-tiroir');
 if (mode === 'harpe' && G.HARPE && HARPE.quitter) try { HARPE.quitter(); } catch (e) { console.error(e); }
 if (mode === 'ecouter' && G.ECOUTE && ECOUTE.quitter) try { ECOUTE.quitter(); } catch (e) { console.error(e); }
 if (mode === 'songe' && G.SONGE && SONGE.quitterMode) try { SONGE.quitterMode(); } catch (e) {}
 if (mode === 'chantier' && moteurPret()) { if (typeof MOTEUR.appuis === 'function') MOTEUR.appuis(false); }
 t.innerHTML = ''; chantierUI = null; $('ar-ui').classList.remove('tiroir-ouvert');
}
function changerMode(m) {
 if (!scene || m === mode) return;
 quitterMode(); mode = m;
 for (const b of $('ar-dock').querySelectorAll('button')) b.classList.toggle('on', b.dataset.mode === m);
 const t = $('ar-tiroir');
 if (m === 'contempler') tiroirContempler(t);
 else if (m === 'chantier') tiroirChantier(t);
 else if (m === 'harpe' && G.HARPE) { try { HARPE.entrer(t, { scene: scene.id }); } catch (e) { console.error('[harpe]', e); toast('La harpe ne peut pas s’ouvrir ici.'); } }
 else if (m === 'ecouter' && G.ECOUTE) { try { ECOUTE.entrer(t, { scene: scene.id }); } catch (e) { console.error('[écoute]', e); toast('L’écoute ne peut pas s’ouvrir ici.'); } }
 else if (m === 'songe') tiroirSonge(t);
 requestAnimationFrame(() => { const h = t.offsetHeight; $('ar-ui').style.setProperty('--h-tiroir', (t.innerHTML ? h + 8 : 0) + 'px'); $('ar-ui').classList.toggle('tiroir-ouvert', !!t.innerHTML); });
}
function rang(...els) { const r = document.createElement('div'); r.className = 'rang'; r.append(...els); return r; }
function tiroirContempler(t) {
 if (HN.scene) {
  const acts = (HN.scene.actions || []).map(a => { const b = bouton(esc(a.nom), a.nom, () => { HN.scene.action(a.id); maj(); }); b.dataset.act = a.id; return b; });
  const maj = () => acts.forEach(b => b.classList.toggle('on', HN.scene && HN.scene.mode === b.dataset.act));
  if (acts.length) { t.append(rang(...acts)); maj(); }
  return;
 }
 if (scene.famille === 'songe') return;
 if (!moteurPret()) return;
 const els = [];
 if (G.ESPECES && typeof ESPECES.actions === 'function') { try { for (const a of ESPECES.actions(scene.id) || []) els.push(bouton(esc(a.nom), a.nom, () => ESPECES.action(scene.id, a.id))); } catch (e) {} }
 const auto = (() => { try { const e = G.ESPECES && ESPECES.get(scene.id); return !!(e && e.moteur === 'autonome'); } catch (x) { return false; } })();
 if (auto) { if (els.length) t.append(rang(...els)); return; }
 els.push(bouton('Recadrer', 'Recadrer la toile', () => MOTEUR.cadrer && MOTEUR.cadrer()));
 if (G.world) els.push(bouton('Entrer dans la rosée', 'Plongée sur les perles', () => { const h = world.plan ? world.plan.hub : { x: 0, y: 0 }; MOTEUR.interaction = true; MOTEUR.viser(h.x + 60, h.y + 50, 0, 6); legende('Touche deux fois pour revenir à la toile entière.'); }));
 const suivi = bouton('Suivre l’araignée', 'La caméra suit l’araignée', () => { MOTEUR.suiviAraignee = !MOTEUR.suiviAraignee; suivi.classList.toggle('on', MOTEUR.suiviAraignee); if (!MOTEUR.suiviAraignee) MOTEUR.cadrer(); });
 suivi.classList.toggle('on', !!MOTEUR.suiviAraignee); if (!R.masquer) els.push(suivi);
 t.append(rang(...els));
}
// Chantier : frise rembobinable, nom de l'étape (toucher = sa fiche), lecture, vitesses, appuis.
let chantierUI = null;
function tiroirChantier(t) {
 if (!G.builder) { t.innerHTML = '<small>Le chantier n’est pas disponible ici.</small>'; return; }
 const nom = bouton('', 'Ouvrir la fiche de cette étape', () => G.FICHES && FICHES.etape(builder.stage), 'ar-etape-nom');
 const frise = document.createElement('div'); frise.className = 'ar-frise'; frise.setAttribute('role', 'slider'); frise.setAttribute('aria-label', 'Avancement du chantier'); frise.tabIndex = 0;
 const barre = document.createElement('i'); frise.append(barre);
 const stades = G.STAGES || [];
 const allerA = e => { const r = frise.getBoundingClientRect(); const f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); builder.jumpTo(f); if (G.spider) spider.snapToCue(builder.cue); };
 let glisse = false;
 frise.onpointerdown = e => { glisse = true; frise.setPointerCapture(e.pointerId); allerA(e); };
 frise.onpointermove = e => { if (glisse) allerA(e); };
 frise.onpointerup = frise.onpointercancel = () => { glisse = false; };
 frise.onkeydown = e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { builder.jumpTo(Math.min(1, Math.max(0, builder.progress + (e.key === 'ArrowRight' ? .02 : -.02)))); spider.snapToCue(builder.cue); e.preventDefault(); } };
 const lect = bouton('', 'Lecture / pause', () => { if (builder.done) { builder.jumpTo(0); spider.snapToCue(builder.cue); } builder.playing = !builder.playing; majChantier(true); }, 'rond');
 const debut = bouton(ic('debut'), 'Remonter au premier fil', () => { builder.jumpTo(0); builder.playing = true; spider.snapToCue(builder.cue); majChantier(true); }, 'rond');
 const vit = [.25, 1, 4, 14].map(v => { const b = bouton(String(v).replace('.', ',') + '×', 'Vitesse ' + v, () => { builder.speed = v; vit.forEach(x => x.classList.toggle('on', x === b)); }); b.classList.add('vit'); b.classList.toggle('on', Math.abs(builder.speed - v) < .01); return b; });
 const appuis = bouton('Appuis', 'Déplacer les appuis de la toile', () => { const on = !appuis.classList.contains('on'); appuis.classList.toggle('on', on); const r = MOTEUR.appuis ? MOTEUR.appuis(on) : null; if (on) toast(r && r.msg ? r.msg : 'Fais glisser les appuis dorés sur les tiges.', 3600); else MOTEUR.reconstruire(0); });
 nom.style.flex = '1'; nom.style.textAlign = 'left'; appuis.classList.add('petit');
 t.append(rang(nom, appuis), frise, rang(debut, lect, ...vit));
 // repères des étapes
 if (builder.stageStart && builder.actions && builder.actions.length) for (const i of builder.stageStart) { if (!(i > 0)) continue; const m = document.createElement('b'); m.style.left = (100 * i / builder.actions.length) + '%'; frise.append(m); }
 chantierUI = { nom, barre, lect, stades, dernier: -1, lecture: null };
 if (builder.done && !V.on) { builder.jumpTo(0); builder.playing = true; spider.snapToCue(builder.cue); }
 majChantier(true);
}
function majChantier(force) {
 const u = chantierUI; if (!u || !G.builder) return;
 u.barre.style.width = (100 * builder.progress).toFixed(2) + '%';
 if (force || u.dernier !== builder.stage) { u.dernier = builder.stage; const st = u.stades[builder.stage]; u.nom.textContent = st ? st.short || st.name : 'Étape ' + (builder.stage + 1); }
 const jouer = builder.playing && !builder.done; if (force || u.lecture !== jouer) { u.lecture = jouer; u.lect.innerHTML = ic(jouer ? 'pause' : 'lecture'); }
}
function tiroirSonge(t) {
 if (G.SONGE && typeof SONGE.entrer === 'function') { try { SONGE.entrer(t, { voyage: V.on }); return; } catch (e) { console.error('[songe]', e); } }
 t.innerHTML = '<small>Le songe d’Iris s’ouvre ici.</small>';
}

// ═══════════ Accueil (le menu unique) ═══════════
function ouvrirAccueil() {
 const a = $('ar-accueil'); if (V.on) arreterVoyage();
 const dureeV = Math.round(dureeVoyage() / 60);
 a.innerHTML = '<div class="tete"><div><div class="sous">Le métier de l’araignée</div><h1 id="ar-titre">Arachnofolies</h1>' +
  '<p class="intro">Treize tisseuses et leurs pièges de soie, à taille réelle. Regarde une toile se construire, fais-la vibrer, écoute ce que sent l’araignée, joue de la harpe de rosée, puis ouvre l’atlas.</p></div>' +
  (scene ? '<button class="rond fermer" id="ar-acc-fermer" aria-label="Revenir à la scène">' + ic('fermer') + '</button>' : '') + '</div>' +
  '<div class="actions"><button class="ar-cta" id="ar-acc-voyage">' + ic('voyage') + 'Voyage · ' + dureeV + ' min</button>' +
  '<button id="ar-acc-atlas">' + ic('fiche') + 'Atlas des tisseuses</button><button id="ar-acc-reglages">' + ic('reglages') + 'Réglages</button>' +
  '<button id="ar-acc-masquer" class="' + (R.masquer ? 'on' : '') + '" aria-pressed="' + R.masquer + '">' + ic('araignee') + 'Masquer les araignées</button>' +
  (G.REGIE && G.ETATS ? '<button id="ar-acc-regie">' + ic('regie') + 'Régie des scènes</button>' : '') +
  '<button id="ar-acc-apropos">' + ic('info') + 'À propos</button></div>' +
  '<h2>Les tisseuses</h2><div class="ar-cartes" id="ar-cartes"></div>';
 const cartes = $('ar-cartes');
 for (const s of SCENES) {
  const ok = sceneDisponible(s.id), b = document.createElement('button');
  b.className = (s.nuit ? 'nuit ' : '') + (ok ? '' : 'bientot');
  b.innerHTML = '<canvas aria-hidden="true"></canvas><b>' + esc(s.nom) + '</b><i>' + esc(s.latin) + (s.nuit ? ' · nuit' : '') + '</i><span>' + esc(ok ? s.accroche : 'Bientôt.') + '</span>';
  b.onclick = () => ok ? ouvrirScene(s.id) : (G.FICHES && FICHES.deScene(s.id) ? FICHES.fiche(FICHES.deScene(s.id).id) : toast('Bientôt.'));
  cartes.append(b);
  const p = G.IMAGES_AR && G.IMAGES_AR.portraits && G.IMAGES_AR.portraits[s.id];
  requestAnimationFrame(() => { const cv = b.querySelector('canvas'), w = cv.clientWidth || 168; if (p) { const im = new Image(); im.onload = () => { cv.width = w * 2; cv.height = w * 1.5; cv.getContext('2d').drawImage(im, 0, (im.naturalHeight - im.naturalWidth * .75) / 2, im.naturalWidth, im.naturalWidth * .75, 0, 0, cv.width, cv.height); }; im.src = p; } else { const f = G.FICHES && FICHES.deScene(s.id); if (f) FICHES.planche(f, cv, w, Math.round(w * .75)); } });
 }
 const on = (id, f) => { const e = $(id); if (e) e.onclick = f; };
 on('ar-acc-fermer', fermerAccueil); on('ar-acc-voyage', () => lancerVoyage()); on('ar-acc-atlas', () => G.FICHES && FICHES.atlas());
 on('ar-acc-reglages', ouvrirReglages); on('ar-acc-apropos', ouvrirAPropos); on('ar-acc-regie', ouvrirRegie);
 on('ar-acc-masquer', () => { R.masquer = !R.masquer; sauver(); appliquerReglages(); $('ar-acc-masquer').classList.toggle('on', R.masquer); $('ar-acc-masquer').setAttribute('aria-pressed', R.masquer); toast(R.masquer ? 'Araignées masquées : les toiles restent, un point de lumière les remplace.' : 'Araignées visibles, à taille réelle.'); });
 a.classList.remove('ferme', 'ar-cache'); a.scrollTop = 0;
 setTimeout(() => { const f = $('ar-acc-voyage'); if (f) f.focus({ preventScroll: true }); }, 50);
}
function fermerAccueil() { const a = $('ar-accueil'); if (a.classList.contains('ferme')) return false; a.classList.add('ferme'); return true; }
const accueilOuvert = () => !$('ar-accueil').classList.contains('ferme');

// ═══════════ Réglages ═══════════
function ouvrirReglages() {
 const c = panneau('Réglages',
  '<div class="ar-reglage"><label for="ar-r-rosee">Rosée <small id="ar-r-roseeV"></small></label><input id="ar-r-rosee" type="range" min="0" max="100" value="' + Math.round(R.rosee * 100) + '">' +
  '<div class="rang">' + [['Sèche', 0], ['Brume légère', .3], ['Aube', .6], ['Après l’averse', .95]].map(([n, v]) => '<button data-rosee="' + v + '">' + n + '</button>').join('') + '</div></div>' +
  '<div class="ar-reglage"><label for="ar-r-vent">Vent <small id="ar-r-ventV"></small></label><input id="ar-r-vent" type="range" min="0" max="100" value="' + Math.round(R.vent * 100) + '"></div>' +
  '<div class="ar-reglage"><label for="ar-r-nuit">Heure <small id="ar-r-nuitV"></small></label><input id="ar-r-nuit" type="range" min="0" max="100" value="' + Math.round(R.nuit * 100) + '"></div>' +
  '<label class="ar-bascule">Masquer les araignées <small>les toiles restent ; un point de lumière les remplace</small><input id="ar-r-masquer" type="checkbox"' + (R.masquer ? ' checked' : '') + '></label>' +
  '<label class="ar-bascule">Son <small>vent, grillons, soie pincée</small><input id="ar-r-son" type="checkbox"' + (R.son ? ' checked' : '') + '></label>' +
  '<label class="ar-bascule">Interface discrète <small>elle revient au toucher</small><input id="ar-r-discret" type="checkbox"' + (R.discret ? ' checked' : '') + '></label>' +
  '<div class="ar-reglage"><label>Qualité</label><div class="rang" id="ar-r-qualite">' + [['eco', 'Économie'], ['auto', 'Normale'], ['fin', 'Détail fin']].map(([k, n]) => '<button data-q="' + k + '" class="' + (R.qualite === k ? 'on' : '') + '">' + n + '</button>').join('') + '</div></div>' +
  '<div class="rang"><button id="ar-r-plein">' + ic('plein') + ' Plein écran</button></div>', 'reglages', true);
 const q = s => c.querySelector(s);
 const txt = () => { q('#ar-r-roseeV').textContent = R.rosee < .05 ? 'sèche' : R.rosee < .4 ? 'légère' : R.rosee < .8 ? 'aube' : 'lourde'; q('#ar-r-ventV').textContent = R.vent < .05 ? 'calme' : R.vent < .4 ? 'brise' : R.vent < .75 ? 'vent' : 'coup de vent'; q('#ar-r-nuitV').textContent = R.nuit < .15 ? 'aube' : R.nuit < .5 ? 'matin voilé' : R.nuit < .85 ? 'crépuscule' : 'nuit'; };
 const curseur = (id, cle) => { q(id).oninput = e => { R[cle] = +e.target.value / 100; txt(); appliquerReglages(); sauver(); }; };
 curseur('#ar-r-rosee', 'rosee'); curseur('#ar-r-vent', 'vent'); curseur('#ar-r-nuit', 'nuit'); q('#ar-r-nuit').addEventListener('input', () => { if (scene && !scene.nuit) R.heureJour = R.nuit; }); txt();
 c.querySelectorAll('[data-rosee]').forEach(b => b.onclick = () => { R.rosee = +b.dataset.rosee; q('#ar-r-rosee').value = Math.round(R.rosee * 100); txt(); appliquerReglages(); sauver(); });
 q('#ar-r-masquer').onchange = e => { R.masquer = e.target.checked; appliquerReglages(); sauver(); if (scene && mode === 'contempler') { const t = $('ar-tiroir'); t.innerHTML = ''; tiroirContempler(t); } };
 q('#ar-r-son').onchange = e => basculerSon(e.target.checked);
 q('#ar-r-discret').onchange = e => { R.discret = e.target.checked; $('ar-ui').classList.toggle('discret', R.discret); sauver(); };
 c.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { R.qualite = b.dataset.q; c.querySelectorAll('[data-q]').forEach(x => x.classList.toggle('on', x === b)); appliquerReglages(); hnTaille(); sauver(); });
 q('#ar-r-plein').onclick = pleinEcran;
}
const ecouteursSon = [];
function basculerSon(on) {
 R.son = on == null ? !R.son : !!on; sauver(); majBoutonsHaut();
 for (const f of ecouteursSon) try { f(R.son); } catch (e) { console.warn(e); }
 if (moteurPret() && MOTEUR.son && typeof MOTEUR.son.activer === 'function') try { MOTEUR.son.activer(R.son); } catch (e) {}
 toast(R.son ? 'Son activé' : 'Silence');
}
// Photo de la scène seule (sans l'interface) : les couches de #ar-scene empilées, enregistrées par le socle (SOCLE.exporter)
function photographier() {
 const racine = $('ar-scene'); if (!racine) return;
 let fait = false;
 const prendre = () => {
  if (fait) return; fait = true;
  try {
   const couches = [...racine.querySelectorAll('canvas')].filter(c => { const s = getComputedStyle(c); return c.width > 8 && c.height > 8 && s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0.01; });
   if (!couches.length) { toast('Pas encore prête : réessaie dans un instant'); return; }
   const base = couches[couches.length - 1], W = base.width, H = base.height, o = document.createElement('canvas'); o.width = W; o.height = H;
   const q = o.getContext('2d'); q.fillStyle = '#020807'; q.fillRect(0, 0, W, H);
   for (const c of couches) { q.globalAlpha = +getComputedStyle(c).opacity; q.drawImage(c, 0, 0, W, H); } q.globalAlpha = 1;
   const d = new Date(), z = n => String(n).padStart(2, '0');
   const nom = 'voyages-arachnofolies-' + (scene ? scene.id : 'scene') + '-' + d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + '-' + z(d.getHours()) + 'h' + z(d.getMinutes()) + '.png';
   o.toBlob(b => { if (!b) { toast('Impossible de créer l’image'); return; } if (window.SOCLE && SOCLE.exporter) SOCLE.exporter(b, nom, 'image/png'); else toast('Photo indisponible ici.'); }, 'image/png');
  } catch (e) { console.error(e); toast('Impossible de créer l’image'); }
 };
 if (moteurPret() && MOTEUR.apresRendu) { MOTEUR.apresRendu(prendre); setTimeout(prendre, 800); } else prendre();
}
async function pleinEcran() { try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch (e) { toast('Le plein écran n’est pas permis ici.'); } }

// ═══════════ À propos (guide, notes du naturaliste, crédits, licences) ═══════════
function ouvrirAPropos() {
 panneau('À propos', '<div class="ar-apropos">' +
  '<p>Arachnofolies te fait entrer dans le métier de l’araignée : treize tisseuses, leurs pièges de soie et les gestes qui les fabriquent. Les araignées sont montrées à leur taille réelle ; tu peux les masquer dans les réglages, les toiles restent.</p>' +
  '<h3>Les gestes</h3><p>Tire un fil pour le tendre, gratte la toile pour la faire vibrer, plie une tige, pince pour zoomer, touche deux fois pour revoir la toile entière. Dans le chantier, fais glisser la frise pour remonter le temps et touche le nom de l’étape pour ouvrir sa fiche.</p>' +
  '<details><summary>Clavier</summary><p>M : menu. A : atlas. R : réglages. V : voyage. S : son. I : interface discrète. F : plein écran. P : photo de la scène. 1 à 5 : modes de la scène. Échap : fermer.</p></details>' +
  '<h3>Notes du naturaliste</h3><p>Les formes des toiles, les soies et les comportements suivent la littérature citée dans l’atlas. Les durées sont souvent accélérées, les sons transposent des vibrations et les mesures de l’écoute ne sont pas étalonnées. La décision de l’araignée, dans « Écouter », est un modèle inventé qui ne reçoit que ce que sentent ses huit pattes. Iris et son songe sont imaginaires.</p>' +
  '<h3>Crédits</h3><p>Ce module est issu de duels arena.ai. Les décors des scènes et les planches des fiches sont des images générées pour l’atelier ; les toiles, la rosée, les araignées et les sons sont calculés en direct.</p>' +
  '<details><summary>Sources ouvertes et licences</summary><pre>verlet-js — Copyright 2013 Sub Protocol and other contributors — licence MIT (concepts réécrits en 3D).\npsrdnoise — Copyright (c) 2021 Stefan Gustavson and Ian McEwan — licence MIT.\nOne Euro Filter — Copyright 2012-2019 Géry Casiez, Nicolas Roussel, Daniel Vogel / Inria — licence BSD-3-Clause.\ngoertzeljs — Copyright (c) 2014-2018 Benjamin Titcomb — licence MIT.\nstring-pluck-js — Craig Johnson — licence MIT (profil de pincement, Karplus-Strong avec passe-tout fractionnaire de Jaffe et Smith).\nThe Synthesis ToolKit (STK) — Perry R. Cook et Gary P. Scavone — licence permissive de STK (délai fractionnaire DelayL, modèle Plucked).\n\nTexte de la licence MIT : Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED.</pre></details>' +
  '<details><summary>Repères scientifiques</summary><p>Foelix, Biology of Spiders (2011) · Eberhard, Spider Webs (2020) · Barth, A Spider’s World (2002) · Zschokke (1993) sur la spirale auxiliaire · Vollrath et Edmonds (1989) sur la glu · Morley et Robert (2018) sur le vol en ballon · et les références de chaque fiche de l’atlas.</p></details>' +
  '</div>', 'apropos', true);
}

// ═══════════ Voyage automatique (brique régie : ETATS.lireSuite) ═══════════
const V = { on: false, t: 0, tab: [], idx: -1, dernierTitre: -1, raf: 0, last: 0, pause: false };
// Écran de verrouillage : titre du tableau, pause, suivant (brique voyage/media.js)
const mediaV = window.VOYAGE_MEDIA ? VOYAGE_MEDIA.creer({ artiste: 'Arachnofolies', album: 'Voyage', pause: (v) => pauseVoyage(v), suivant: () => voyageSuivant(), arreter: () => arreterVoyage() }) : null;
const REGLES_V = { scene: 'bascule', mode: 'bascule', lumiere: 'niveau', rosee: 'nombre', vent: 'nombre', nuit: 'nombre' };
function tableauxVoyage() {
 return SCENES.filter(s => sceneDisponible(s.id)).map(s => {
  const v = s.voyage || {};
  return { id: s.id, nom: s.nom, fondu: 5, maintien: v.maintien || 66, style: 'noir',
   etat: { scene: s.id, mode: v.mode || s.modes[0], rosee: v.rosee ?? R.rosee, vent: v.vent ?? R.vent, nuit: v.nuit ?? 0, lumiere: 1 } };
 });
}
function dureeVoyage() { const t = tableauxVoyage(); return G.ETATS ? ETATS.dureeSuite(t) : t.reduce((s, q) => s + q.fondu + q.maintien, 0); }
// appliquer un état du voyage (ou d'un pad de la régie)
function appliquerEtat(e, info) {
 if (!e) return;
 const lum = Math.max(0, Math.min(1, (e.lumiere ?? 1) * (info && info.general != null ? info.general : 1) * (info && info.noir ? 0 : 1)));
 $('ar-voile').style.opacity = (1 - lum).toFixed(3);
 if (e.scene && (!scene || scene.id !== e.scene)) { /* en passage au noir, la scène suivante n'apparaît qu'après le milieu du fondu */ ouvrirScene(e.scene, { mode: e.mode, debut: e.mode === 'chantier' ? .5 : .92, garderNuit: true }); if (e.mode === 'chantier' && G.builder) { builder.playing = true; builder.speed = 3; } }
 if (e.mode && scene && scene.id === e.scene && mode !== e.mode && scene.modes.includes(e.mode) && lum < .5 && V.on) { changerMode(e.mode); if (e.mode === 'chantier' && G.builder) { builder.jumpTo(.45); builder.playing = true; builder.speed = 3; if (G.spider) spider.snapToCue(builder.cue); } }
 let change = false; for (const k of ['rosee', 'vent', 'nuit']) if (typeof e[k] === 'number' && Math.abs(R[k] - e[k]) > .004) { R[k] = e[k]; change = true; }
 if (change) appliquerReglages();
}
function lancerVoyage() {
 if (!G.ETATS) { toast('Le voyage a besoin de la brique régie.'); return; }
 V.tab = tableauxVoyage(); if (!V.tab.length) return;
 V.on = true; V.pause = false; V.t = 0; V.idx = -1; V.dernierTitre = -1; V.last = performance.now(); V.reglagesAvant = { rosee: R.rosee, vent: R.vent, nuit: R.nuit };
 document.body.classList.add('voyage'); fermerAccueil(); fermerPanneau(); $('ar-voyage').classList.remove('ar-cache'); $('ar-voyage-pause').textContent = 'Pause'; if (mediaV) mediaV.debut();
 if (!V.raf) V.raf = requestAnimationFrame(boucleVoyage);
 toast('Voyage : ' + V.tab.length + ' tableaux, ' + Math.round(ETATS.dureeSuite(V.tab) / 60) + ' minutes. Touche l’écran pour les commandes.', 4200);
}
function boucleVoyage(now) {
 V.raf = 0; if (!V.on) return; V.raf = requestAnimationFrame(boucleVoyage);
 const dt = Math.min(1, (now - V.last) / 1000); /* temps réel, même si l'image est lente */ V.last = now; if (document.hidden) return;
 if (!V.pause) V.t += dt; const total = ETATS.dureeSuite(V.tab);
 if (V.t >= total) V.t = 0; // le voyage reboucle
 const r = ETATS.lireSuite(V.tab, V.t, { regles: REGLES_V, depuisNoir: true });
 appliquerEtat(r.etat);
 if (r.index !== V.idx) V.idx = r.index;
 const q = V.tab[r.index];
 if (r.local > q.fondu * .6 && V.dernierTitre !== r.index) { V.dernierTitre = r.index; titreVoyage(q); }
 const restant = Math.max(0, Math.round(total - V.t)); $('ar-voyage-etat').textContent = 'Voyage · ' + (r.index + 1) + '/' + V.tab.length + ' · ' + Math.floor(restant / 60) + ' min ' + String(restant % 60).padStart(2, '0');
 if (mode === 'chantier') majChantier();
}
let tTitre = 0;
function titreVoyage(q) {
 const s = sceneDe(q.id), el = $('ar-titre-voyage'); if (!s) return;
 const f = G.FICHES && FICHES.deScene(s.id);
 el.innerHTML = '<b>' + esc(s.nom) + '</b><i>' + esc(s.latin) + '</i><span>' + esc(s.accroche || '') + '</span>';
 if (mediaV) mediaV.titre(s.nom, s.latin);
 el.classList.add('visible'); document.body.classList.add('titre-voyage'); clearTimeout(tTitre);
 tTitre = setTimeout(() => { el.classList.remove('visible'); tTitre = setTimeout(() => document.body.classList.remove('titre-voyage'), 1500); }, 7500); // la légende attend que le titre soit effacé
 void f;
}
function arreterVoyage() {
 if (!V.on) return; V.on = false; document.body.classList.remove('voyage'); $('ar-voyage').classList.add('ar-cache'); $('ar-titre-voyage').classList.remove('visible'); clearTimeout(tTitre); document.body.classList.remove('titre-voyage');
 $('ar-voile').style.opacity = '0'; if (mediaV) mediaV.fin();
 if (V.reglagesAvant) { Object.assign(R, V.reglagesAvant); appliquerReglages(); }
 toast('Voyage arrêté');
}
function pauseVoyage(v) { if (!V.on) return; V.pause = v === undefined ? !V.pause : !!v; $('ar-voyage-pause').textContent = V.pause ? 'Reprendre' : 'Pause'; if (mediaV) mediaV.etat(V.pause ? 'paused' : 'playing'); }
function voyageSuivant() { if (!V.on) return; let t = 0; for (let i = 0; i <= V.idx; i++) t += ETATS.dureeTableau(V.tab[i]); V.t = t + .01; }

// ═══════════ Régie en direct (brique REGIE) ═══════════
let regie = null;
function ouvrirRegie() {
 if (!G.REGIE) return; fermerAccueil(); if (V.on) arreterVoyage();
 let hote = $('ar-regie');
 if (hote && regie) { hote.classList.toggle('ar-cache'); regie.activer(!hote.classList.contains('ar-cache')); return; }
 hote = document.createElement('div'); hote.id = 'ar-regie'; document.body.append(hote);
 const fermer = bouton(ic('fermer') + ' Fermer la régie', 'Fermer la régie', () => { hote.classList.add('ar-cache'); regie.activer(false); $('ar-voile').style.opacity = '0'; });
 hote.append(fermer);
 const zone = document.createElement('div'); hote.append(zone);
 const couleurs = { orbe: '#ffd27a', nappe: '#9fe0b0', songe: '#c9a0ff' };
 regie = REGIE.creer({
  hote: zone, cle: 'arachnofolies', regles: REGLES_V, clavier: true, midi: true, horloge: 'propre',
  etats: () => [
   ...tableauxVoyage().map(q => ({ id: q.id, nom: q.nom, couleur: couleurs[(sceneDe(q.id) || {}).famille] || '#ffd27a', etat: q.etat })),
   { id: 'a-rosee', nom: 'Rosée lourde', couleur: '#bfe6ff', declencher: () => { R.rosee = .95; appliquerReglages(); } },
   { id: 'a-vent', nom: 'Coup de vent', couleur: '#d8e8c0', declencher: () => { const v = R.vent; R.vent = .95; appliquerReglages(); setTimeout(() => { R.vent = v; appliquerReglages(); }, 4000); } },
   { id: 'a-nuit', nom: 'Jour ou nuit', couleur: '#8fa0ff', declencher: () => { R.nuit = R.nuit > .5 ? 0 : 1; appliquerReglages(); } },
  ],
  capturer: () => ({ scene: scene ? scene.id : 'epeire', mode, rosee: R.rosee, vent: R.vent, nuit: R.nuit, lumiere: 1 }),
  appliquer: (e, info) => appliquerEtat(e, info),
 });
}

// ═══════════ Boutons du haut, interface discrète, clavier ═══════════
function majBoutonsHaut() {
 const h = $('ar-haut'); h.innerHTML = '';
 h.append(bouton(ic(R.son ? 'son' : 'muet'), R.son ? 'Couper le son' : 'Activer le son', () => basculerSon(), 'rond'));
 h.append(bouton(ic('reglages'), 'Réglages', ouvrirReglages, 'rond'));
 h.append(bouton(ic('photo'), 'Photo de la scène', photographier, 'rond'));
 h.append(bouton(ic('plein'), 'Plein écran', pleinEcran, 'rond'));
}
let tReveil = 0;
function reveil() {
 const ui = $('ar-ui'); ui.classList.add('reveil'); document.body.classList.add('reveil'); clearTimeout(tReveil);
 tReveil = setTimeout(() => { ui.classList.remove('reveil'); document.body.classList.remove('reveil'); }, 4200);
}
function clavier(e) {
 if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
 if (e.ctrlKey || e.metaKey || e.altKey) return;
 const k = e.key.toLowerCase();
 if (k === 'escape') { if (fermerPanneau() || (scene && fermerAccueil())) e.preventDefault(); else if (V.on) arreterVoyage(); return; }
 if (regie && $('ar-regie') && !$('ar-regie').classList.contains('ar-cache')) return; // la régie a son propre clavier
 const f = { m: () => accueilOuvert() && scene ? fermerAccueil() : ouvrirAccueil(), a: () => G.FICHES && FICHES.atlas(), r: ouvrirReglages, v: () => V.on ? arreterVoyage() : lancerVoyage(), s: () => basculerSon(), i: () => { R.discret = !R.discret; $('ar-ui').classList.toggle('discret', R.discret); sauver(); }, f: pleinEcran, p: photographier }[k];
 if (f) { e.preventDefault(); f(); return; }
 if (/^[1-6]$/.test(k) && scene) { const b = $('ar-dock').querySelectorAll('button')[+k - 1]; if (b) { e.preventDefault(); b.click(); } }
}

// ═══════════ Démarrage ═══════════
function demarrer() {
 construireScenes();
 if (G.FICHES) FICHES.chargerImages();
 $('ar-feuille-fermer').innerHTML = ic('fermer'); $('ar-feuille-fermer').onclick = fermerPanneau; $('ar-cache-feuille').onclick = fermerPanneau;
 $('ar-medaillon').onclick = ouvrirAccueil;
 $('ar-voyage-quitter').onclick = arreterVoyage; $('ar-voyage-suivant').onclick = voyageSuivant; $('ar-voyage-pause').onclick = () => pauseVoyage();
 majBoutonsHaut(); $('ar-ui').classList.toggle('discret', R.discret);
 addEventListener('keydown', clavier);
 addEventListener('pointerdown', reveil, { capture: true, passive: true });
 addEventListener('pointermove', e => { if (e.pointerType === 'mouse') reveil(); }, { passive: true });
 // le moteur : quatre couches dans #ar-scene, messages vers les toasts
 if (moteurPret()) {
  try {
   const fond = G.IMAGES_AR && G.IMAGES_AR.fonds ? G.IMAGES_AR.fonds.epeire : null;
   MOTEUR.demarrer($('ar-scene'), { fond, debut: .92 });
   if (MOTEUR.ecouteursMessage) MOTEUR.ecouteursMessage.push(t => toast(t));
   if (MOTEUR.crochets && MOTEUR.crochets.image) MOTEUR.crochets.image.push(() => { if (mode === 'chantier') majChantier(); });
  } catch (e) { console.error('[moteur]', e); }
 }
 appliquerReglages();
 const q = new URLSearchParams(location.search), id = q.get('scene');
 if (id && sceneDe(id)) ouvrirScene(id, { mode: q.get('mode') || undefined });
 else { scene = null; if (moteurPret() || SCENES.some(s => sceneDisponible(s.id))) { scene = sceneDe('epeire'); majMedaillon(); construireDock(); mode = ''; changerMode('contempler'); } ouvrirAccueil(); }
 if (q.get('voyage')) lancerVoyage();
 if (q.get('atlas')) FICHES.atlas(); if (q.get('fiche')) FICHES.fiche(q.get('fiche'));
 const voile = $('ar-voile'), lever = () => requestAnimationFrame(() => { voile.style.opacity = '0'; setTimeout(() => voile.classList.remove('boot'), 1700); });
 if (moteurPret() && MOTEUR.quandPret) MOTEUR.quandPret(lever); else lever(); // le voile attend que la toile soit posée
}

const api = {
 toast, legende, panneau, fermerPanneau, ouvrirScene, sceneDisponible, araigneesVisibles, ouvrirAccueil, fermerAccueil,
 changerMode, lancerVoyage, arreterVoyage, ouvrirReglages, ouvrirAPropos, ouvrirRegie, appliquerReglages, ic,
 surSon(f) { ecouteursSon.push(f); }, activerSon: on => basculerSon(on), get son() { return R.son; }, get reglages() { return Object.assign({}, R); },
 get scene() { return scene; }, get mode() { return mode; }, get scenes() { return SCENES.slice(); }, get voyage() { return V.on; },
 get hoteN() { return HN.scene; }, lumiere: null,
};
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else setTimeout(demarrer, 0);
return api;
})();
window.ARI_PRET = true;
