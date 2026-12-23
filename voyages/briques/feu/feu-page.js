/* Voyages — briques/feu · la page autonome (index.html) : scènes, outils, réglages, son, micro, immersion */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const memo = (() => { try { return JSON.parse(localStorage.getItem('voyages-feu') || '{}') || {}; } catch (e) { return {}; } })();
  const garder = () => { try { localStorage.setItem('voyages-feu', JSON.stringify(memo)); } catch (e) { /* rien */ } };
  const prm = new URLSearchParams(location.search);
  const r = Object.assign({ scene: 'foyer', outil: 'souffle', sel: 'cu', intensite: 0.65, tirage: 0.06, auto: true, gravite: 1, oxygene: 21, halo: 1, fumee: true, etincelles: true, qualite: 'auto' }, memo);
  if (prm.get('scene')) r.scene = prm.get('scene');
  if (prm.get('q')) r.qualite = prm.get('q');
  if (prm.has('banc')) r.banc = true;

  const SCENES = {
    foyer: { titre: 'Le Foyer', sous: 'bûches, braises et pierre', voir: 'Un feu de bois dans une cheminée de pierre, des bûches sur un lit de braises', note: 'Glisse une bûche pour découvrir les braises qui couvaient dessous, touche-la pour la retourner, ajoute du bois frais : il fume, sèche, puis s’enflamme au contact des autres.' },
    front: { titre: 'Front de feu', sous: 'dans l’herbe sèche, la nuit', voir: 'Un front de flammes qui court d’un bord à l’autre dans l’herbe sèche, devant une lisière, la nuit', note: 'Sept foyers mobiles s’intensifient, se creusent et fusionnent d’un bord à l’autre. Chaque outil agit à l’endroit visé.' },
    boule: { titre: 'Boule de feu', sous: 'une coquille de flammes en volume', voir: 'Une boule de feu qui bout et lance des flammes dans toutes les directions, sur fond noir', note: 'Sans pesanteur : l’air chaud fuit le cœur dans toutes les directions. Chaque réaction part dans la direction locale des flammes, même sous la boule.' },
  };
  const OUT = {
    souffle: 'Souffler · glisse sur le feu pour l’attiser et le coucher',
    eau: 'Eau · vise puis lâche : la flamme recule, la vapeur monte',
    essence: 'Essence · vise puis lâche : une flambée brève qui court',
    petard: 'Pétard · la mèche grésille, puis il éclate',
    sels: 'Sels · chaque élément colore la flamme de ses raies',
    lycopode: 'Lycopode · un nuage de spores qui s’embrase en anneau',
    comete: 'Comète · un cœur de magnésium blanc qui sème des étincelles',
    buches: 'Bûches · glisse pour déplacer, touche pour retourner',
  };
  if (!SCENES[r.scene]) r.scene = 'foyer';

  /* le moteur */
  const son = window.FEU_SON ? window.FEU_SON.creer() : null;
  const m = window.FEU.creer($('scene'), Object.assign({}, r, { son, quandMicro: (on, msg) => { micActif = on; montrerCtx(); if (msg) dire(msg); } }));
  window.__feu = m; // pour les essais
  setTimeout(() => { $('attente').style.opacity = 0; }, 300);

  let micActif = false, bulleT = 0;
  function dire(t, ms) { const b = $('bulle'); b.textContent = t; b.style.opacity = 1; clearTimeout(bulleT); bulleT = setTimeout(() => { b.style.opacity = 0; }, ms || 3800); }

  function regler(o) { Object.assign(r, o); Object.assign(memo, o); garder(); m.regler(o); montrer(); }

  /* la rangée de contexte : sels, micro, bûches */
  const SP = window.FEU_SPECTRE;
  function montrerCtx() {
    const c = $('ctx'); c.innerHTML = '';
    const ajout = (el) => c.appendChild(el);
    if (r.outil === 'sels') {
      for (const k of SP.ORDRE.concat(['tous'])) {
        const s = SP.SELS[k], b = document.createElement('button');
        b.className = 'pastille'; b.dataset.v = k;
        if (s) { b.textContent = s.sym; b.style.background = `radial-gradient(circle at 35% 30%, #fff 0%, ${s.css} 45%, ${s.css} 100%)`; b.title = s.nom + ' — ' + s.raie; b.setAttribute('aria-label', s.nom); }
        else { b.textContent = '★'; b.style.background = 'conic-gradient(' + SP.ORDRE.map((q) => SP.SELS[q].css).join(',') + ',' + SP.SELS.cu.css + ')'; b.title = 'Tous les sels : un éventail de couleurs'; b.setAttribute('aria-label', 'Tous les sels'); }
        b.setAttribute('aria-pressed', String(r.sel === k));
        b.onclick = () => { regler({ sel: k }); dire(s ? s.nom[0].toUpperCase() + s.nom.slice(1) + ' (' + s.formule + ') : ' + s.raie : 'Tous les sels à la fois : un éventail de couleurs', 2600); };
        ajout(b);
      }
    } else if (r.outil === 'souffle') {
      const b = document.createElement('button');
      b.className = 'bouton'; b.setAttribute('aria-pressed', String(micActif));
      b.innerHTML = '<svg viewBox="0 0 24 24"><rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v3"/></svg>' + (micActif ? 'Micro actif' : 'Souffler au micro');
      b.title = 'Souffle vers l’appareil : la flamme se couche. Le navigateur te demande d’abord l’autorisation du micro.';
      b.onclick = async () => {
        if (micActif) { await m.souffleMicro(false); micActif = false; montrerCtx(); return; }
        b.disabled = true;
        const res = await m.souffleMicro(true, window.FEU_SON && window.FEU_SON.Souffle);
        b.disabled = false;
        micActif = !!res.actif; montrerCtx();
        if (!res.actif && res.erreur) dire(res.erreur, 4500); else if (res.actif) dire('Souffle doucement vers l’appareil.', 2500);
      };
      ajout(b);
    } else if (r.outil === 'buches' && r.scene === 'foyer') {
      const b1 = document.createElement('button'); b1.className = 'bouton';
      b1.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>Bûche';
      b1.title = 'Ajouter une bûche fraîche'; b1.onclick = () => { m.ajouterBuche(); };
      const b2 = document.createElement('button'); b2.className = 'bouton';
      b2.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v4h4"/></svg>Réinitialiser';
      b2.title = 'Revenir aux trois bûches du début'; b2.onclick = () => { m.reinitBuches(); };
      ajout(b1); ajout(b2);
    }
  }

  function montrer() {
    const S = SCENES[r.scene];
    $('scenes').querySelectorAll('button').forEach((b) => { const on = b.dataset.v === r.scene; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
    $('tTitre').textContent = S.titre; $('tSous').textContent = S.sous;
    $('scene').setAttribute('aria-label', S.voir);
    $('nScene').textContent = S.note;
    if (r.outil === 'buches' && r.scene !== 'foyer') { r.outil = 'souffle'; }
    $('outils').querySelectorAll('button').forEach((b) => { b.setAttribute('aria-pressed', String(b.dataset.v === r.outil)); b.hidden = b.dataset.v === 'buches' && r.scene !== 'foyer'; });
    $('aide').textContent = OUT[r.outil] || '';
    document.querySelectorAll('[data-pour]').forEach((el) => { el.hidden = el.dataset.pour !== r.scene; });
    document.querySelectorAll('[data-sauf]').forEach((el) => { el.hidden = el.dataset.sauf === r.scene; });
    $('iInt').value = r.intensite; $('oInt').textContent = r.intensite < 0.3 ? 'braise' : r.intensite < 0.55 ? 'calme' : r.intensite < 0.8 ? 'vif' : 'flambée';
    $('iTir').value = r.tirage; const a = Math.abs(r.tirage); $('oTir').textContent = (a < 0.12 ? 'calme' : a < 0.4 ? 'brise' : a < 0.75 ? 'vent' : 'tempête') + (a < 0.12 ? '' : r.tirage < 0 ? ' ←' : ' →');
    $('iAuto').checked = r.auto; $('iFumee').checked = r.fumee; $('iEtin').checked = r.etincelles;
    $('iGrav').value = r.gravite; const g = +r.gravite; $('oGrav').textContent = g < 0.03 ? 'apesanteur' : Math.abs(g - 1) < 0.03 ? '1 g' : Math.abs(g - 0.17) < 0.03 ? 'Lune' : Math.abs(g - 0.38) < 0.03 ? 'Mars' : g.toFixed(2).replace('.', ',') + ' g';
    $('iO2').value = r.oxygene; $('oO2').textContent = String(r.oxygene).replace('.', ',') + ' %' + (Math.abs(r.oxygene - 21) < 0.3 ? ' air' : r.oxygene < 15 ? ' étouffé' : r.oxygene > 28 ? ' riche' : '');
    $('iHalo').value = r.halo; $('oHalo').textContent = Math.round(r.halo * 100) + ' %';
    $('segQ').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === (m.etat.qualiteAuto ? 'auto' : (m.etat.qualite || r.qualite)))));
    montrerCtx();
  }

  $('scenes').querySelectorAll('button').forEach((b) => { b.onclick = () => regler({ scene: b.dataset.v }); });
  $('outils').querySelectorAll('button').forEach((b) => { b.onclick = () => regler({ outil: b.dataset.v }); });
  $('segQ').querySelectorAll('button').forEach((b) => { b.onclick = () => regler({ qualite: b.dataset.v }); });
  $('iInt').oninput = (e) => regler({ intensite: +e.target.value });
  $('iTir').oninput = (e) => regler({ tirage: +e.target.value });
  $('iAuto').onchange = (e) => regler({ auto: e.target.checked });
  $('iFumee').onchange = (e) => regler({ fumee: e.target.checked });
  $('iEtin').onchange = (e) => regler({ etincelles: e.target.checked });
  $('iGrav').oninput = (e) => regler({ gravite: +e.target.value });
  $('iO2').oninput = (e) => regler({ oxygene: +e.target.value });
  $('iHalo').oninput = (e) => regler({ halo: +e.target.value });
  $('iSon').onchange = (e) => { if (son) son.allumer(e.target.checked); };
  $('bRecom').onclick = () => { m.regler({ scene: r.scene === 'foyer' ? 'front' : 'foyer' }); m.regler({ scene: r.scene }); };
  let enPause = false;
  const pause = () => { enPause = !enPause; m.regler({ pause: enPause }); $('bPause').textContent = enPause ? 'Reprendre' : 'Pause'; };
  $('bPause').onclick = pause;
  const plein = () => { const d = document; try { if (d.fullscreenElement) d.exitFullscreen(); else if (d.documentElement.requestFullscreen) d.documentElement.requestFullscreen().catch(() => {}); } catch (e) { /* rien */ } };
  $('bPlein').onclick = plein;
  // [Lot 5] photo de la scène seule (sans les commandes), PNG nommé d'après la scène, la date et l'heure de l'appareil
  async function photographier() {
    try {
      const c = await m.photo(); if (!c) { dire('Pas encore prête : réessaie dans un instant'); return; }
      const d = new Date(), z = (n) => String(n).padStart(2, '0');
      const nom = 'voyages-feu-' + r.scene + '-' + d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + '-' + z(d.getHours()) + 'h' + z(d.getMinutes()) + '.png';
      c.toBlob((b) => {
        if (!b) { dire('Impossible de créer l’image'); return; }
        SOCLE.exporter(b, nom, 'image/png', { message: false }).then((ok) => { if (ok) dire('Image enregistrée', 2600); });
      }, 'image/png');
    } catch (e) { dire('Impossible de créer l’image'); }
  }
  $('bPhoto').onclick = photographier;
  $('bReglages').onclick = () => { const p = $('panneau'); p.hidden = !p.hidden; $('bReglages').setAttribute('aria-expanded', String(!p.hidden)); };
  montrer();

  /* le doigt sur le feu */
  const sc = $('scene');
  const pos = (e) => { const b = sc.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  let actif = null;
  sc.addEventListener('pointerdown', (e) => {
    if (actif !== null && actif !== e.pointerId) return;   // un seul doigt à la fois
    actif = e.pointerId;
    try { sc.setPointerCapture(e.pointerId); } catch (err) { /* rien */ }
    if (!$('panneau').hidden) { $('panneau').hidden = true; $('bReglages').setAttribute('aria-expanded', 'false'); }
    const [x, y] = pos(e); m.pointeur('bas', x, y, e.timeStamp);
    veiller();
  });
  sc.addEventListener('pointermove', (e) => { if (e.pointerId !== actif) return; const [x, y] = pos(e); m.pointeur('bouge', x, y); });
  const fin = (type) => (e) => { if (e.pointerId !== actif) return; actif = null; const [x, y] = pos(e); m.pointeur(type, x, y, e.timeStamp); };
  sc.addEventListener('pointerup', fin('haut'));
  sc.addEventListener('pointercancel', fin('annule'));

  /* immersion : les commandes s'effacent après un moment sans geste sur elles */
  let calme = 0;
  const reveil = () => { document.body.classList.remove('calme'); clearTimeout(calme); calme = setTimeout(() => { if ($('panneau').hidden) document.body.classList.add('calme'); }, 6000); };
  ['pointermove', 'pointerdown', 'keydown'].forEach((t) => window.addEventListener(t, reveil, { passive: true }));
  reveil();

  /* l'écran reste allumé pendant la contemplation (si le navigateur le permet) */
  let verrou = null;
  async function veiller() { try { if (!verrou && navigator.wakeLock && !document.hidden) { verrou = await navigator.wakeLock.request('screen'); verrou.addEventListener('release', () => { verrou = null; }); } } catch (e) { verrou = null; } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && verrou === null && memo.vu) veiller(); if (document.hidden && micActif) { micActif = false; montrerCtx(); } });
  memo.vu = 1;

  window.addEventListener('keydown', (e) => {
    if (e.target && e.target.tagName === 'INPUT') return;
    if (e.key === ' ') { e.preventDefault(); pause(); }
    else if ((e.key === 'p' || e.key === 'P') && !e.ctrlKey && !e.metaKey) photographier();
    else if (e.key === 'f' || e.key === 'F') plein();
    else if (e.key === 'm' || e.key === 'M') { $('iSon').checked = !$('iSon').checked; if (son) son.allumer($('iSon').checked); }
    else if (e.key === 'Escape') { $('panneau').hidden = true; $('bReglages').setAttribute('aria-expanded', 'false'); }
    else if (/^[1-3]$/.test(e.key)) regler({ scene: ['foyer', 'front', 'boule'][+e.key - 1] });
    else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && document.activeElement && document.activeElement.closest && document.activeElement.closest('#scenes')) {
      const ids = ['foyer', 'front', 'boule'], i = (ids.indexOf(r.scene) + (e.key === 'ArrowRight' ? 1 : 2)) % 3;
      regler({ scene: ids[i] }); $('scenes').querySelector('[data-v="' + ids[i] + '"]').focus();
    }
  });
  // le retour (Android, languette de la boutique) ferme d'abord le panneau ouvert
  SOCLE.retour.ajouter(() => { const p = $('panneau'); if (p && !p.hidden) { p.hidden = true; $('bReglages').setAttribute('aria-expanded', 'false'); return true; } return false; });
})();
