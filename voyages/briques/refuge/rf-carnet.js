/* Le refuge vivant — rf-carnet.js
   Le carnet du village : chronique illustrée (une ligne par évènement, jour, pictogramme, pastilles des créatures),
   arbre des fusions et des naissances (une tresse par famille : les fils de ceux qui se sont fondus entrent, le fusionné
   au milieu, les fils de ses petits sortent), coutumes (règles et rites avec leur histoire), découvertes.
   Le carnet raconte les ÉVÈNEMENTS, jamais les mots : aucune traduction de la langue des créatures.
   La chronique s'écrit ici, à l'écoute du bus (RF.on) ; elle est gardée dans monde.chronique (200 lignes au plus).
   RF.carnet = { ouvrir(onglet?), fermer(), estOuvert(), noter(evt) }
*/
(function () {
  'use strict';
  const RF = window.RF;
  const MAX = 200;

  // ---------------------------------------------------------------- phrases de la chronique (récit simple, au passé composé)
  const N = (id) => (RF.ui ? RF.ui.nom(id) : id);
  const liste = (ids) => {
    const n = (ids || []).map(N);
    return n.length <= 1 ? (n[0] || '') : n.slice(0, -1).join(', ') + ' et ' + n[n.length - 1];
  };
  const VILLAGE = { desert: 'le désert', foret: 'la forêt', refuge: 'le refuge' };
  const DECOUVERTES = {
    empiler: ['Empiler pour attraper', 'colonne'], boucher: ["Boucher l'entrée", 'pluie'], 'pierre-chante': ['La pierre qui chante', 'chant'], 'rebond-haut': ['Rebondir très haut', 'rebond'],
    luge: ['La luge', 'danseur'], tourbillon: ['Le tourbillon', 'curieux'], fumee: ['La boule qui fume', 'vent'], plongeon: ['Le plongeon', 'joueur'], 'pont-arche': ['Le pont', 'village'],
    ombre: ["L'ombre fraîche", 'calme'], planer: ['Planer comme un écureuil', 'vent'], catapulte: ['La catapulte', 'rebond'], train: ['Le train du toboggan', 'danseur'],
    'pierre-qui-chante': ['La pierre qui chante', 'etoile'], echo: ["L'écho de la cheminée", 'chant'], 'pierre-chaude': ['La pierre qui garde la chaleur', 'soleil'],
    'feuille-luge': ['La feuille qui glisse', 'danseur'], 'galets-empiles': ['Empiler des galets', 'colonne'], 'secouer-arbre': ["Secouer l'arbre", 'fruit'],
    'champignon-rebond': ['Le champignon qui fait rebondir', 'rebond'], 'vesse-de-loup': ['La vesse-de-loup qui fume', 'vent'], lucioles: ['Les lucioles qui suivent le chant', 'etoile'],
    'porter-coupe': ['Porter les fruits en coupe', 'bauge'], 'creuser-chambre': ['Creuser une chambre', 'creuseur'], 'boucher-entree': ["Boucher l'entrée quand il pleut", 'pluie'],
  };
  const RITES = { naissance: ["Le chant d'arrivée d'un petit", 'naissance'], pluie: ['La fête de la première pluie', 'pluie'], lune: ['La danse de la pleine lune', 'lune'], 'ouverture-festin': ['Le rite du festin', 'festin'], 'salut-du-soir': ['Le salut du soir', 'nuit'], 'chant-naissance': ["Le chant d'arrivée d'un petit", 'naissance'], 'premiere-pluie': ['La fête de la première pluie', 'pluie'], 'pleine-lune': ['La danse de la pleine lune', 'lune'], reconciliation: ['Le rite du pardon', 'amitie'], conte: ['Le conte des anciens', 'conteur'] };
  const REGLES = {
    'ordre-bauge': ['Qui passe à la bauge', 'bauge'], 'petits-dabord': ['Les petits d’abord dans la bauge', 'juvenile'], 'nuit-calme': ['La nuit, on se repose', 'nuit'],
    salut: ['On se salue quand on se croise', 'salut'], 'qui-cueille': ['Qui rapporte les fruits', 'cueilleur'], partage: ['On partage les fruits', 'partage'], apport: ['Qui rapporte les fruits', 'cueilleur'],
  };
  const ORDRES = {
    'anciens-dabord': 'les anciens d’abord', 'par-famille': 'chaque famille à son tour', apporteurs: 'ceux qui ont apporté le plus de fruits',
    couples: 'les amoureux ensemble', 'petits-adultes': 'les plus petits des grands d’abord', 'tous-ensemble': 'tout le monde ensemble, après le rite',
  };
  const PAS_RITE = { ronde: 'ronde', etoile: 'rite', rebond: 'rebond', rebonds: 'rebond', chant: 'chant', cercle: 'cercle', galette: 'galette', colonne: 'colonne', coeur: 'coeur', vague: 'calme', canon: 'chant', danse: 'danseur', salut: 'salut' };
  const SPE = { cueilleur: 'cueilleur', guetteur: 'guetteur', creuseur: 'creuseur', soigneur: 'soigneur', conteur: 'conteur', eclaireur: 'éclaireur', passeur: 'passeur', danseur: 'danseur' };
  const nomRite = (cle) => (RITES[cle] ? RITES[cle][0] : String(cle || 'un rite').replace(/-/g, ' '));
  const nomDecouverte = (e) => e.nom || (DECOUVERTES[e.cle] ? DECOUVERTES[e.cle][0] : String(e.cle || 'quelque chose').replace(/-/g, ' '));
  const minuscule = (t) => t.charAt(0).toLowerCase() + t.slice(1);
  function valeurRegle(cle, v) {
    if (cle === 'ordre-bauge') return ORDRES[v] || String(v);
    if (typeof v === 'boolean') return v ? 'oui' : 'plus maintenant';
    if (Array.isArray(v)) return v.join(', ');
    return String(v);
  }

  const PHRASES = {
    'bauge:pleine': () => ['festin', 'La bauge est pleine de fruits !'],
    'festin:debut': () => ['festin', 'Tout le village s’est réuni pour le festin. Les petits sautent dans la bauge.'],
    'festin:fin': () => ['bauge', 'Le festin est fini : tout le monde a la peau bien nourrie.'],
    'fusion:debut': (e) => ['coeur', `${liste(e.acteurs)} s’aiment et commencent à se fondre l’un dans l’autre.`],
    fusion: (e) => ['fusion', `${e.noms ? e.noms.join(' et ') : liste(e.acteurs)} se sont fondus en un seul : ${N(e.resultat)}.`],
    naissance: (e) => ['naissance', `${N(e.acteurs && e.acteurs[0])} s’est partagé : ${(e.petits || []).length > 1 ? 'des petits sont nés' : 'un petit est né'}, ${liste(e.petits)} !`],
    rite: (e) => ['rite', `Le village a fait ${minuscule(nomRite(e.cle))}.`],
    'coutume:change': (e) => ['coutume', REGLES[e.cle] ? `Nouvelle coutume : ${minuscule(REGLES[e.cle][0])}, ${valeurRegle(e.cle, e.valeur)}.` : `${nomRite(e.cle)} a changé.`],
    decouverte: (e) => ['etoile', `${liste(e.acteurs)} a découvert : ${minuscule(nomDecouverte(e))}.`],
    farce: (e) => ['farce', `${N(e.acteurs && e.acteurs[0])} a fait une farce${e.acteurs && e.acteurs[1] ? ' à ' + N(e.acteurs[1]) : ''}.`],
    reconciliation: (e) => ['amitie', `${liste(e.acteurs)} se sont réconciliés.`],
    amitie: (e) => ['amitie', `${liste(e.acteurs)} sont devenus amis.`],
    amour: (e) => ['coeur', `${liste(e.acteurs)} sont amoureux.`],
    specialite: (e) => ['badge', `${N(e.acteurs && e.acteurs[0])} est devenu ${SPE[e.specialite] || e.specialite} du village.`],
    'voyage:depart': (e) => ['voyage', `${liste(e.acteurs)} est parti en voyage${e.vers ? ' vers ' + (VILLAGE[e.vers] || e.vers) : ''}.`],
    'voyage:arrivee': (e) => ['voyage', `${liste(e.acteurs)} est arrivé${e.depuis ? ' depuis ' + (VILLAGE[e.depuis] || e.depuis) : ''}. Bienvenue !`],
    meteo: (e) => e.genre === 'pluie' ? ['pluie', 'Il pleut : tout le monde rentre au nid.'] : e.genre === 'arcenciel' ? ['arcenciel', 'Un arc-en-ciel !'] : e.genre === 'vent' ? ['vent', 'Le vent souffle fort.'] : null,
    langue: (e) => e.quoi === 'norme' ? ['chant', 'Au village, une façon de dire a changé. Écoute bien !'] : null,
    'enfant:fruit': (e) => ['fruit', `Tu as donné un fruit à ${N(e.acteurs && e.acteurs[0])}.`],
  };

  // pictogramme des évènements racontés par la société sans phrase type ici (elle fournit le texte)
  const PICTO_TYPE = { grandit: 'adulte', range: 'regle', gronde: 'colonne', conseil: 'ancien', oubli: 'souvenir', debut: 'village', alerte: 'vent', rite: 'rite', veillee: 'nuit', chronique: 'chronique', creuse: 'creuseur', agres: 'joueur', regle: 'regle', coutume: 'coutume', fusionne: 'fusion', mitose: 'naissance' };
  function noter(e) {
    const m = RF.monde; if (!m) return;
    const f = PHRASES[e.type]; if (!f && !e.texte) return;
    const r = f ? f(e) : null; if (!r && !e.texte) return;
    // on évite de répéter la même ligne (ex. « bauge:pleine » suivi de « festin:debut »)
    const derniere = m.chronique[m.chronique.length - 1];
    const texte = e.texte || r[1];
    if (derniere && derniere.texte === texte && derniere.jour === Math.floor(m.temps.jour)) return;
    if (e.type === 'enfant:fruit' && derniere && derniere.type === 'enfant:fruit' && derniere.jour === Math.floor(m.temps.jour)) return;
    const acteurs = [...(e.acteurs || []), ...(e.resultat ? [e.resultat] : []), ...(e.petits || [])].filter((x, i, a) => typeof x === 'string' && a.indexOf(x) === i).slice(0, 8);
    m.chronique.push({ jour: Math.floor(m.temps.jour), heure: Math.round(m.temps.heure * 100) / 100, type: e.type, picto: (r && r[0]) || PICTO_TYPE[e.type] || 'point', acteurs, texte });
    if (m.chronique.length > MAX) m.chronique.splice(0, m.chronique.length - MAX);
    if (e.type === 'decouverte' && e.cle && !m.decouvertes.some((d) => d.cle === e.cle)) m.decouvertes.push({ id: 'd' + (m.decouvertes.length + 1), cle: e.cle, nom: e.nom || null, jour: Math.floor(m.temps.jour), par: (e.acteurs || [])[0] || null });
    if (ouvert && onglet === 'chronique') rendre();
  }
  RF.on('*', noter);

  // ---------------------------------------------------------------- l'écran du carnet
  let ouvert = false, onglet = 'chronique';
  const ONGLETS = [['chronique', 'chronique', 'Histoire'], ['familles', 'arbre', 'Familles'], ['coutumes', 'coutume', 'Coutumes'], ['decouvertes', 'etoile', 'Trouvailles']];
  function ouvrir(o) {
    if (!RF.monde) return;
    onglet = o || onglet;
    ouvert = true;
    const ui = RF.ui, s = document.getElementById('rf-carnet');
    s.innerHTML = `<div class="carnet-tete">${ui.picto('carnet')}<h2>Le carnet</h2><button class="rond" id="rf-carnet-fermer" aria-label="Fermer le carnet">${ui.picto('fermer')}</button></div>
<div class="onglets" role="tablist">${ONGLETS.map(([id, p, l]) => `<button class="gros" role="tab" data-onglet="${id}" aria-selected="${id === onglet}">${ui.picto(p)}<span class="etiquette">${l}</span></button>`).join('')}</div>
<div class="carnet-corps" id="rf-carnet-corps"></div>`;
    s.hidden = false;
    s.querySelector('#rf-carnet-fermer').addEventListener('click', () => { ui.clic('fermer'); fermer(); });
    s.querySelectorAll('[data-onglet]').forEach((b) => b.addEventListener('click', () => {
      ui.clic(); onglet = b.dataset.onglet;
      s.querySelectorAll('[data-onglet]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
      rendre();
    }));
    rendre();
  }
  function fermer() { ouvert = false; const s = document.getElementById('rf-carnet'); if (s) s.hidden = true; }

  function rendre() {
    const corps = document.getElementById('rf-carnet-corps'); if (!corps) return;
    const m = RF.monde; if (!m) return;
    corps.innerHTML = { chronique, familles, coutumes, decouvertes }[onglet](m);
    corps.querySelectorAll('[data-creature]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.creature;
      if (!RF.etat.creature(id)) return;
      RF.ui.clic(); fermer(); RF.ui.changerVue('suivre', { cible: id }); RF.ui.selectionner(id);
    }));
  }
  const vide = (p, t) => `<div class="vide">${RF.ui.picto(p)}${t}</div>`;
  function pastilleBouton(id, m) {
    const c = RF.ui.trouver(id, m); if (!c) return '';
    const vivant = m.creatures.some((x) => x.id === id);
    return vivant ? `<button data-creature="${id}" aria-label="${RF.ui.echapper(c.nom)}">${RF.ui.pastille(c)}</button>` : RF.ui.pastille(c, '', c.nom);
  }

  // pictogramme d'une ligne écrite sans lui (par la société pour un monde non affiché, ou avant cette version)
  function pictoDe(l) {
    if (l.type === 'souvenir') return 'souvenir';
    if (PICTO_TYPE[l.type]) return PICTO_TYPE[l.type];
    try { const r = PHRASES[l.type] && PHRASES[l.type](Object.assign({ acteurs: l.acteurs || [] }, l)); if (r && r[0]) return r[0]; } catch (e) { /* rien */ }
    return 'point';
  }
  function chronique(m) {
    if (!m.chronique.length) return vide('chronique', 'Rien encore… Regarde vivre le village !');
    const ui = RF.ui;
    return m.chronique.slice().reverse().slice(0, 150).map((l) => `<div class="ligne${l.type === 'souvenir' ? ' souvenir' : ''}">
<span class="jour">${ui.picto(l.heure > .86 || l.heure < .22 ? 'lune' : 'soleil')}${l.jour || ''}</span>
<span class="picto">${ui.picto(l.picto && l.picto !== 'point' ? l.picto : pictoDe(l))}</span>
<span class="texte">${ui.echapper(l.texte)}${l.acteurs && l.acteurs.length ? `<span class="qui">${l.acteurs.map((id) => pastilleBouton(id, m)).join('')}</span>` : ''}</span></div>`).join('');
  }

  // Tresse d'une famille : en haut les fils de ceux qui se sont fondus (leurs couleurs), au milieu le fusionné, en bas ses petits.
  function tresse(f, m) {
    const ui = RF.ui;
    const W = 320, H = 190, cx = W / 2, cy = 92;
    const haut = (f.fusion ? f.fusion.membres : []).map((id) => ui.trouver(id, m) || { id, nom: 'un ancêtre', profil: { root: '#8a7a64', mid: '#b7a68a', tip: '#e6dccb' } });
    const bas = m.creatures.filter((x) => x.parent === f.id);
    let s = `<svg class="tresse" viewBox="0 0 ${W} ${H}" aria-hidden="true">`;
    const fil = (x1, y1, x2, y2, coul) => `<path d="M${x1} ${y1} C${x1} ${(y1 + y2) / 2} ${x2} ${(y1 + y2) / 2} ${x2} ${y2}" stroke="${coul}" stroke-width="7" fill="none" stroke-linecap="round" opacity=".85"/>`;
    haut.forEach((a, i) => { const x = haut.length === 1 ? cx : 40 + i * (W - 80) / (haut.length - 1); s += fil(x, 22, cx, cy, (a.profil && a.profil.mid) || '#a08060'); });
    bas.forEach((p, i) => { const x = bas.length === 1 ? cx : 40 + i * (W - 80) / (bas.length - 1); s += fil(cx, cy, x, H - 22, (p.profil && p.profil.mid) || '#a08060'); });
    const rond = (x, y, r, c) => { const p = (c && c.profil) || {}; const gid = 'tg' + Math.random().toString(36).slice(2, 8); return `<defs><radialGradient id="${gid}" cx=".35" cy=".3"><stop offset="0" stop-color="${p.tip || '#eee'}"/><stop offset=".55" stop-color="${p.mid || '#aaa'}"/><stop offset="1" stop-color="${p.root || '#666'}"/></radialGradient></defs><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${gid})"/>`; };
    haut.forEach((a, i) => { const x = haut.length === 1 ? cx : 40 + i * (W - 80) / (haut.length - 1); s += rond(x, 22, 14, a); });
    s += `<circle cx="${cx}" cy="${cy}" r="33" fill="none" stroke="#8a5a2a" stroke-width="2.5" stroke-dasharray="4 4"/>` + rond(cx, cy, 28, f);
    bas.forEach((p, i) => { const x = bas.length === 1 ? cx : 40 + i * (W - 80) / (bas.length - 1); s += rond(x, H - 22, p.stade === 'juvenile' ? 11 : 15, p); });
    s += '</svg>';
    const noms = (l) => l.map((c) => (m.creatures.some((x) => x.id === c.id) ? `<button data-creature="${c.id}">${ui.echapper(c.nom)}</button>` : `<span style="opacity:.6">${ui.echapper(c.nom)}</span>`)).join(' · ');
    return `<div class="famille">${haut.length ? `<div class="noms">${noms(haut)}</div>` : ''}${s}<div class="noms" style="font-size:19px">${ui.picto('fusion')} ${noms([f])}</div>${bas.length ? `<div class="noms">${ui.picto('naissance')} ${noms(bas)}</div>` : ''}</div>`;
  }
  function familles(m) {
    const fusionnes = m.creatures.filter((c) => c.fusion).sort((a, b) => b.age - a.age);
    if (!fusionnes.length) {
      if (m.village === 'refuge') return vide('arbre', 'Ici, tout le monde est de la même famille. Quand deux créatures s’aiment, elles se fondent en une seule, puis des petits naissent.');
      return vide('arbre', 'Pas encore de fusion. Quand deux créatures s’aiment, elles se fondent en une seule, puis des petits naissent.');
    }
    const seuls = m.creatures.filter((c) => !c.fusion && !c.parent);
    let h = fusionnes.map((f) => tresse(f, m)).join('');
    if (seuls.length) h += `<div class="famille"><div class="noms">${RF.ui.picto('famille')} Sans famille pour l’instant</div><div class="noms" style="gap:8px;margin-top:8px">${seuls.map((c) => pastilleBouton(c.id, m)).join('')}</div></div>`;
    return h;
  }

  function force(f) { const n = Math.max(1, Math.round((+f || 0) * 5)); return `<span class="force">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= n ? 'plein' : ''}"></i>`).join('')}</span>`; }
  const ACTION_PICTO = { ronde: 'ronde', rebond: 'rebond', tourne: 'curieux', balance: 'calme', silence: 'moins', chant: 'chant', souffle: 'vent', frotte: 'famille', sautille: 'joueur' };
  const FORME_PICTO = { etoile: 'rite', coeur: 'coeur', colonne: 'colonne', vague: 'calme', galette: 'galette', boule: 'boule', arche: 'village' };
  function pasRite(v, petit) {
    const ui = RF.ui;
    const pas = Array.isArray(v) ? v : [];
    const fleche = ui.picto('retour').replace('class="pi', 'style="width:14px;height:14px;transform:scaleX(-1);opacity:.5" class="pi');
    return `<div class="pas-rite${petit ? ' petites' : ''}">${pas.map((p) => {
      if (p && typeof p === 'object' && p.a) { // pas de rf-culture : { a: action, n: répétitions, f: forme }
        const n = Math.max(1, p.n | 0);
        return `<span title="${ui.echapper(p.a)}">${ui.picto(ACTION_PICTO[p.a] || 'point')}</span>${n > 1 ? `<b style="font-size:14px">×${n}</b>` : ''}${p.f && FORME_PICTO[p.f] ? `<span style="background:#ecdcb8">${ui.picto(FORME_PICTO[p.f])}</span>` : ''}`;
      }
      const cle = typeof p === 'string' ? p : (p && (p.action || p.forme || p[0])) || 'point';
      return `<span title="${ui.echapper(cle)}">${ui.picto(PAS_RITE[cle] || (ui.existe(cle) ? cle : 'point'))}</span>`;
    }).join(fleche)}</div>`;
  }
  // Coutumes en images (pour les plus petits) : un grand pictogramme, un titre de deux ou trois mots, la règle dessinée
  // en tuiles (qui passe avant qui, oui ou non), les pas du rite, sa force en points, et ses versions d'avant en petit.
  // La phrase complète reste dans l'info-bulle et pour les lecteurs d'écran.
  const COURT = {
    'ordre-bauge': 'Qui passe d’abord', 'petits-dabord': 'Les petits d’abord', 'nuit-calme': 'La nuit, on dort', salut: 'On se salue', 'qui-cueille': 'Qui cueille', partage: 'On partage',
    'ouverture-festin': 'Le rite du festin', 'salut-du-soir': 'Le salut du soir', naissance: 'Le chant du petit', 'chant-naissance': 'Le chant du petit',
    pluie: 'La fête de la pluie', 'premiere-pluie': 'La fête de la pluie', lune: 'La danse de la lune', 'pleine-lune': 'La danse de la lune', reconciliation: 'Le pardon', conte: 'Le conte',
  };
  function imageRegle(cle, v) {
    const O = { 'anciens-dabord': ['ancien', '>', 'adulte'], 'par-famille': ['famille', '>', 'famille', '>', 'famille'], apport: ['cueilleur', '>', 'adulte'], apporteurs: ['cueilleur', '>', 'adulte'],
      couples: ['coeur', '>', 'adulte'], 'petits-adultes': ['adulte', '>', 'ancien'], 'tous-ensemble': ['rite', '>', 'famille'] };
    if (cle === 'ordre-bauge') return O[v] || ['bauge'];
    if (cle === 'petits-dabord') return v ? ['juvenile', '>', 'adulte'] : ['juvenile', '+', 'adulte'];
    if (cle === 'nuit-calme') return v ? ['nuit', 'dodo'] : ['nuit', 'joueur'];
    if (cle === 'salut') return v ? ['salut'] : ['salut', 'non'];
    if (cle === 'qui-cueille') return v === 'les-cueilleurs' ? ['cueilleur', 'fruit'] : ['famille', 'fruit'];
    if (typeof v === 'boolean') return v ? ['regle'] : ['regle', 'non'];
    return ['regle'];
  }
  function tuiles(l, petit) {
    const ui = RF.ui;
    return `<div class="tuiles${petit ? ' petites' : ''}">${l.map((x) => x === '>' ? `<i class="sep">${ui.picto('retour').replace('class="pi', 'style="transform:scaleX(-1)" class="pi')}</i>` : x === '+' ? `<i class="sep">${ui.picto('plus')}</i>` : x === 'non' ? '<span class="non" aria-label="non"></span>' : `<span>${ui.picto(x)}</span>`).join('')}</div>`;
  }
  function coutumes(m) {
    if (!m.coutumes.length || m.village === 'refuge') return vide('coutume', m.village === 'refuge' ? 'Au refuge, pas de règles : c’est la maison.' : 'Le village n’a pas encore de coutumes.');
    const ui = RF.ui;
    const phrase = (c, v) => {
      if (c.genre === 'rite') return (RF.culture && typeof RF.culture.decrire === 'function' && !RF.culture._bouchon) ? RF.culture.decrire(v) : '';
      return (RF.societe && typeof RF.societe.texteRegle === 'function' && !RF.societe._bouchon) ? RF.societe.texteRegle(c.cle, v) : valeurRegle(c.cle, v);
    };
    return m.coutumes.map((c) => {
      const rite = c.genre === 'rite';
      const info = rite ? RITES[c.cle] : REGLES[c.cle];
      const titre = COURT[c.cle] || (info ? info[0] : (c.nom || String(c.cle).replace(/-/g, ' ')));
      const picto = info ? info[1] : (rite ? 'rite' : 'regle');
      const dessin = rite ? pasRite(c.valeur) : tuiles(imageRegle(c.cle, c.valeur));
      const hist = (c.histoire || []).slice(0, -1).slice(-3);
      const avant = hist.length ? `<div class="avant" title="${ui.echapper(hist.map((h) => h.texte || '').join(' '))}">${ui.picto('souvenir')}${hist.map((h, i) => `<div class="version"><b>${h.generation != null ? 'G' + (h.generation + 1) : 'J' + (h.jour || 1)}</b>${rite ? pasRite(h.valeur, true) : tuiles(imageRegle(c.cle, h.valeur), true)}</div>`).join('')}</div>` : '';
      const p = phrase(c, c.valeur);
      return `<div class="coutume" title="${ui.echapper(p)}" aria-label="${ui.echapper(titre + '. ' + p)}"><div class="coutume-tete"><span class="picto">${ui.picto(picto)}</span><h3>${ui.echapper(titre)}</h3>${force(c.force)}</div>${dessin}${avant}</div>`;
    }).join('');
  }
  function decouvertes(m) {
    const ui = RF.ui;
    const total = (RF.culture && typeof RF.culture.nombreDecouvertes === 'function' && !RF.culture._bouchon) ? RF.culture.nombreDecouvertes(m.village) : 12;
    const faites = m.decouvertes.map((d) => {
      const info = DECOUVERTES[d.cle];
      const qui = d.par ? ui.trouver(d.par, m) : null;
      return `<div class="decouverte">${ui.picto(info ? info[1] : 'etoile')}<b>${ui.echapper(d.nom || (info ? info[0] : String(d.cle).replace(/-/g, ' ')))}</b><small>${qui ? ui.pastille(qui) + ui.echapper(qui.nom) + ' · ' : ''}jour ${d.jour || 1}</small></div>`;
    });
    const reste = Math.max(0, total - faites.length);
    for (let i = 0; i < Math.min(reste, 12); i++) faites.push(`<div class="decouverte cachee">${ui.picto('question')}<b>?</b><small>à trouver</small></div>`);
    if (!m.decouvertes.length && m.village === 'refuge') return vide('etoile', 'Les trouvailles se font dans les villages.');
    return `<div class="grille-dec">${faites.join('')}</div>`;
  }

  RF.carnet = { ouvrir, fermer, estOuvert: () => ouvert, noter, rendre };
})();
