/* Voyages — états et transitions (brique générique, indépendante de tout module)
   Un « état » est un dictionnaire de paramètres sérialisable (nombres, teintes, couleurs, textes, booléens,
   objets imbriqués, collections d'objets à identifiant). Cette brique sait :
   - MÉLANGER deux états à une position k (0 = a, 1 = b) : les nombres s'interpolent, les teintes prennent le
     plus court chemin sur le cercle, les couleurs « #rrggbb » se mélangent, ce qui ne se mélange pas (texte,
     booléen, décor) bascule au milieu ; dans une collection, un objet qui CHANGE DE NATURE (ou apparaît, ou
     disparaît) passe en fondu croisé d'opacité ;
   - faire une TRANSITION dans l'un des six styles (Velours, Linéaire, Accéléré, Décéléré, Passage au noir,
     Coupe franche) ;
   - CHORÉGRAPHIER un état : des modulateurs indexés par la position de chaque objet (respiration, chenillard,
     prisme, éventail, orbites, croisement, marée) ;
   - lire une SUITE de tableaux (fondu puis maintien) à un instant donné.
   Écrit d'après le modèle « scènes + fondus » de Lumière (transitions.ts, score.ts), rendu générique.
   Interface complète et exemples : NOTES.md.

   ETATS.melanger(a, b, k, regles?)                    → état
   ETATS.transition(a, b, k, style, regles?)           → état (style : 'velours' | 'lineaire' | 'accelere' | 'decelere' | 'noir' | 'coupe')
   ETATS.assombrir(etat, f, regles?)                   → état (multiplie les niveaux et opacités par f)
   ETATS.moduler(nom, t, x, i, vitesse?)               → { niveau, teinte, pan, tilt }  (multiplicateur et décalages)
   ETATS.choregraphier(etat, nom, t, options?)         → état
   ETATS.lireSuite(tableaux, t, options?)              → { etat, index, k, local }
   ETATS.dureeTableau(tab)  ETATS.dureeSuite(tableaux)  ETATS.courbe(style)  ETATS.copier(etat)
   ETATS.STYLES  ETATS.CHOREGRAPHIES  ETATS.styleDe(idLumiere)  ETATS.choregraphieDe(idLumiere)
*/
(function () {
  'use strict';

  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;

  // ───── styles de transition ─────
  const COURBES = {
    velours: (k) => 0.5 - 0.5 * Math.cos(Math.PI * k),     // sinus entrée-sortie
    lineaire: (k) => k,
    accelere: (k) => k * k * k,                           // cubique entrante
    decelere: (k) => 1 - (1 - k) * (1 - k) * (1 - k),     // cubique sortante
    noir: (k) => k,
    coupe: (k) => (k > 0 ? 1 : 0),
  };
  const STYLES = [
    { id: 'velours', nom: 'Velours', note: 'lent au départ et à l’arrivée' },
    { id: 'lineaire', nom: 'Linéaire', note: 'à vitesse constante' },
    { id: 'accelere', nom: 'Accéléré', note: 'part doucement, arrive vite' },
    { id: 'decelere', nom: 'Décéléré', note: 'part vite, se pose' },
    { id: 'noir', nom: 'Passage au noir', note: 'descend au noir, remonte sur le nouvel état' },
    { id: 'coupe', nom: 'Coupe franche', note: 'sans fondu' },
  ];
  // identifiants de Lumière → identifiants de la brique
  const ALIAS_STYLES = { smooth: 'velours', linear: 'lineaire', rise: 'accelere', land: 'decelere', night: 'noir', cut: 'coupe' };
  const styleDe = (s) => (COURBES[s] ? s : ALIAS_STYLES[s] || 'velours');
  const courbe = (s) => COURBES[styleDe(s)];

  // ───── chemins pointés ('p.dim') ─────
  function lire(o, chemin) {
    if (o == null) return undefined;
    if (chemin.indexOf('.') < 0) return o[chemin];
    let v = o;
    for (const c of chemin.split('.')) { if (v == null) return undefined; v = v[c]; }
    return v;
  }
  // écrit sans modifier l'original : copie superficielle le long du chemin
  function ecrire(o, chemin, valeur) {
    const parts = chemin.split('.');
    const racine = Array.isArray(o) ? o.slice() : Object.assign({}, o);
    let cur = racine;
    for (let i = 0; i < parts.length - 1; i++) {
      const suiv = cur[parts[i]];
      cur[parts[i]] = suiv && typeof suiv === 'object' ? (Array.isArray(suiv) ? suiv.slice() : Object.assign({}, suiv)) : {};
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = valeur;
    return racine;
  }
  function copier(e) {
    if (e == null || typeof e !== 'object') return e;
    try { return typeof structuredClone === 'function' ? structuredClone(e) : JSON.parse(JSON.stringify(e)); }
    catch (err) { return JSON.parse(JSON.stringify(e)); }
  }

  // ───── couleurs ─────
  const RE_HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
  function hexVersRvb(h) {
    let s = h.slice(1);
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    const n = parseInt(s, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const hex2 = (x) => Math.round(clamp(x, 0, 255)).toString(16).padStart(2, '0');
  function melangerCouleur(a, b, k) {
    // mélange en lumière linéaire (gamma 2,2 approché) : pas de gris sale au milieu
    const A = hexVersRvb(a), B = hexVersRvb(b);
    const m = A.map((x, i) => Math.pow(lerp(Math.pow(x / 255, 2.2), Math.pow(B[i] / 255, 2.2), k), 1 / 2.2) * 255);
    return '#' + hex2(m[0]) + hex2(m[1]) + hex2(m[2]);
  }
  // teinte (degrés) par le plus court chemin
  function melangerTeinte(a, b, k, periode = 360) {
    const demi = periode / 2;
    const trajet = ((((b - a + demi) % periode) + periode) % periode) - demi;
    return (((a + trajet * k) % periode) + periode) % periode;
  }

  // ───── règles ─────
  // Une règle par nom de clé, valable à toute profondeur (un objet imbriqué hérite des règles de son parent) :
  //   'nombre' | 'niveau' | 'teinte' | 'couleur' | 'bascule' | 'fixe' (toujours b) | 'garde' (a jusqu'à la fin)
  //   { type: 'teinte', periode }   { type: 'objet', regles }   { type: 'collection', id, nature, opacite, regles }
  // Sans règle, le type est deviné : nombre → 'nombre', « #rrggbb » → 'couleur', tableau d'objets à `id` →
  // collection, objet → objet, le reste → 'bascule'.
  const REGLES_DEFAUT = { teinte: 'teinte', hue: 'teinte', niveau: 'niveau', opacite: 'niveau', level: 'niveau' };
  const typeDe = (r) => (r == null ? null : typeof r === 'string' ? r : r.type || 'objet');
  const sousRegles = (regles, r) => (r && typeof r === 'object' && r.regles ? Object.assign({}, regles, r.regles) : regles);

  function estCollection(v) {
    return Array.isArray(v) && v.length > 0 && v.every((x) => x && typeof x === 'object' && 'id' in x);
  }

  function melangerValeur(a, b, k, r, regles) {
    if (a === undefined) return b;
    if (b === undefined) return a;
    let t = typeDe(r);
    if (!t) {
      if (typeof a === 'number' && typeof b === 'number') t = 'nombre';
      else if (typeof a === 'string' && typeof b === 'string' && RE_HEX.test(a) && RE_HEX.test(b)) t = 'couleur';
      else if (Array.isArray(a) && Array.isArray(b)) {
        if ((estCollection(a) || !a.length) && (estCollection(b) || !b.length) && (a.length || b.length)) t = 'collection';
        else if (a.length === b.length && a.every((x) => typeof x === 'number') && b.every((x) => typeof x === 'number')) t = 'vecteur';
        else t = 'bascule';
      } else if (a && b && typeof a === 'object' && typeof b === 'object') t = 'objet';
      else t = 'bascule';
    }
    switch (t) {
      case 'nombre': case 'niveau':
        return typeof a === 'number' && typeof b === 'number' ? lerp(a, b, k) : k < 0.5 ? a : b;
      case 'teinte':
        return typeof a === 'number' && typeof b === 'number' ? melangerTeinte(a, b, k, (r && r.periode) || 360) : k < 0.5 ? a : b;
      case 'couleur':
        return RE_HEX.test(a) && RE_HEX.test(b) ? melangerCouleur(a, b, k) : k < 0.5 ? a : b;
      case 'vecteur':
        return a.map((x, i) => lerp(x, b[i], k));
      case 'fixe': return b;
      case 'garde': return k < 1 ? a : b;
      case 'collection': return melangerCollection(a, b, k, r && typeof r === 'object' ? r : {}, sousRegles(regles, r));
      case 'objet': return melangerObjet(a, b, k, sousRegles(regles, r));
      default: return k < 0.5 ? a : b;  // 'bascule'
    }
  }

  function melangerObjet(a, b, k, regles) {
    if (!a || typeof a !== 'object' || Array.isArray(a)) return k < 0.5 ? a : b;
    const sortie = {};
    for (const c in a) if (!(c in b)) sortie[c] = a[c];
    for (const c in b) sortie[c] = melangerValeur(a[c], b[c], k, regles[c], regles);
    return sortie;
  }

  function avecOpacite(obj, chemin, f) {
    const v = lire(obj, chemin);
    return ecrire(obj, chemin, (typeof v === 'number' ? v : 1) * f);
  }

  // Les objets de même identifiant et de même nature s'interpolent ; ceux qui changent de nature, apparaissent
  // ou disparaissent se croisent en opacité (l'ancien s'éteint pendant que le nouveau s'allume).
  function melangerCollection(A, B, k, r, regles) {
    const cleId = r.id || 'id', opacite = r.opacite || 'opacite', nature = r.nature || [];
    const sortants = new Map((A || []).map((x) => [x[cleId], x]));
    const sortie = [];
    for (const b of B || []) {
      const a = sortants.get(b[cleId]);
      if (!a || nature.some((n) => lire(a, n) !== lire(b, n))) {
        if (k > 0.001) sortie.push(avecOpacite(b, opacite, k));
        continue;
      }
      sortants.delete(b[cleId]);
      sortie.push(melangerObjet(a, b, k, regles));
    }
    if (k < 0.999) for (const a of sortants.values()) sortie.push(avecOpacite(a, opacite, 1 - k));
    return sortie;
  }

  function reglesCompletes(regles) { return Object.assign({}, REGLES_DEFAUT, regles || {}); }

  function melanger(a, b, k, regles) {
    if (!(k > 0)) return a;
    if (k >= 1) return b;
    return melangerValeur(a, b, k, null, reglesCompletes(regles));
  }

  // ───── assombrir : multiplie tout ce qui est « niveau » (et les opacités des collections) par f ─────
  function assombrirValeur(v, f, r, regles) {
    const t = typeDe(r);
    if (t === 'niveau') return typeof v === 'number' ? v * f : v;
    if (Array.isArray(v)) {
      if (t === 'collection' || (!t && estCollection(v))) {
        const rr = r && typeof r === 'object' ? r : {}, sr = sousRegles(regles, r), op = rr.opacite || 'opacite';
        return v.map((o) => {
          const x = assombrirObjet(o, f, sr);
          // l'opacité de la collection est un niveau, même sans règle (et même absente : elle vaut alors 1)
          const dejaFait = typeof lire(o, op) === 'number' && typeDe(sr[op.split('.').pop()]) === 'niveau';
          return dejaFait ? x : avecOpacite(x, op, f);
        });
      }
      return v;
    }
    if (v && typeof v === 'object' && (t === 'objet' || !t)) return assombrirObjet(v, f, sousRegles(regles, r));
    return v;
  }
  function assombrirObjet(o, f, regles) {
    const s = {};
    for (const c in o) s[c] = assombrirValeur(o[c], f, regles[c], regles);
    return s;
  }
  function assombrir(etat, f, regles) {
    if (f >= 1) return etat;
    return assombrirObjet(etat, clamp(f), reglesCompletes(regles));
  }

  function transition(a, b, k, style, regles) {
    const s = styleDe(style);
    if (!(k > 0)) return a;
    if (s === 'coupe' || k >= 1) return b;
    if (s === 'noir') return assombrir(k < 0.5 ? a : b, Math.abs(1 - 2 * k), regles);
    return melanger(a, b, COURBES[s](k), regles);
  }

  // ───── chorégraphies : des modulateurs indexés par la position ─────
  // t : temps (s) ; x : position de l'objet, −1 (gauche) à 1 (droite) ; i : rang de l'objet.
  // Rend un multiplicateur de niveau et des décalages : teinte (degrés), pan et tilt (±1 = toute l'amplitude).
  const CHOREGRAPHIES = [
    { id: 'original', nom: 'Original', note: 'l’état tel quel' },
    { id: 'respiration', nom: 'Respiration', note: 'tout respire ensemble' },
    { id: 'chenillard', nom: 'Chenillard', note: 'une vague de lumière court de gauche à droite' },
    { id: 'prisme', nom: 'Prisme', note: 'les teintes tournent, décalées d’un objet à l’autre' },
    { id: 'eventail', nom: 'Éventail', note: 'les faisceaux s’ouvrent et se referment' },
    { id: 'orbites', nom: 'Orbites', note: 'chaque faisceau décrit un cercle, en vague' },
    { id: 'croisement', nom: 'Croisement', note: 'un sur deux part à gauche, l’autre à droite' },
    { id: 'maree', nom: 'Marée', note: 'une houle de teinte et de niveau' },
  ];
  const ALIAS_CHORE = { none: 'original', pulse: 'respiration', chase: 'chenillard', rainbow: 'prisme', fan: 'eventail', orbit: 'orbites', cross: 'croisement', tide: 'maree' };
  const choregraphieDe = (c) => (CHOREGRAPHIES.some((x) => x.id === c) ? c : ALIAS_CHORE[c] || 'original');

  function moduler(nom, t, x, i, vitesse) {
    const v = vitesse == null ? 1 : vitesse;
    const phase = t * v * 1.32, a = phase - x * 3;
    const m = { niveau: 1, teinte: 0, pan: 0, tilt: 0 };
    switch (choregraphieDe(nom)) {
      case 'respiration': m.niveau = 0.55 + 0.45 * Math.sin(phase * 1.6); break;
      case 'chenillard': m.niveau = 0.09 + 0.91 * Math.pow(0.5 + 0.5 * Math.cos(a * 1.7), 3); break;
      case 'prisme': m.teinte = t * v * 32 + i * 18; break;
      case 'maree': m.teinte = 40 * Math.sin(a); m.niveau = 0.65 + 0.35 * Math.cos(a); break;
      case 'eventail': m.pan = x * 0.77 * Math.sin(phase); break;
      case 'orbites': m.pan = 0.49 * Math.sin(a); m.tilt = 0.32 * Math.cos(a); break;
      case 'croisement': m.pan = 0.7 * Math.sin(phase) * (i % 2 ? 1 : -1); break;
    }
    return m;
  }

  // Applique une chorégraphie aux objets d'une collection de l'état.
  // options : { collection: 'objets', position(obj, i, n) → −1..1, vitesse,
  //             cles: { niveau, teinte, pan, tilt } (chemins ; absent = non modulé), bouge(obj) → bool }
  function choregraphier(etat, nom, t, options) {
    const o = options || {};
    if (choregraphieDe(nom) === 'original' || !etat) return etat;
    const cle = o.collection || 'objets', liste = lire(etat, cle);
    if (!Array.isArray(liste)) return etat;
    const cles = Object.assign({ niveau: 'niveau', teinte: 'teinte', pan: null, tilt: null }, o.cles || {});
    const n = liste.length;
    const pos = o.position || ((obj, i) => (typeof obj.x === 'number' ? obj.x : n > 1 ? (i / (n - 1)) * 2 - 1 : 0));
    const neuve = liste.map((obj, i) => {
      const m = moduler(nom, t, pos(obj, i, n), i, o.vitesse);
      let s = obj;
      const v = (c) => lire(s, c);
      if (cles.niveau && m.niveau !== 1 && typeof v(cles.niveau) === 'number') s = ecrire(s, cles.niveau, v(cles.niveau) * m.niveau);
      if (cles.teinte && m.teinte && typeof v(cles.teinte) === 'number') s = ecrire(s, cles.teinte, (((v(cles.teinte) + m.teinte) % 360) + 360) % 360);
      if (!o.bouge || o.bouge(obj)) {
        if (cles.pan && m.pan && typeof v(cles.pan) === 'number') s = ecrire(s, cles.pan, v(cles.pan) + m.pan);
        if (cles.tilt && m.tilt && typeof v(cles.tilt) === 'number') s = ecrire(s, cles.tilt, v(cles.tilt) + m.tilt);
      }
      return s;
    });
    return ecrire(etat, cle, neuve);
  }

  // ───── suite de tableaux : chaque tableau entre par un fondu puis se maintient ─────
  // tableau : { etat, fondu (s), maintien (s), style, choregraphie, vitesse }
  // options : { regles, transformer(etat, tableau, tLocal) → etat (chorégraphie, niveau…), depuisNoir: true }
  const dureeTableau = (q) => (styleDe(q.style) === 'coupe' ? 0 : q.fondu || 0) + (q.maintien || 0);
  const dureeSuite = (liste) => liste.reduce((s, q) => s + dureeTableau(q), 0);

  function lireSuite(liste, t, options) {
    const o = options || {};
    if (!liste || !liste.length) return { etat: null, index: -1, k: 1, local: t };
    let i = 0, local = Math.max(0, t);
    while (i < liste.length - 1 && local >= dureeTableau(liste[i])) local -= dureeTableau(liste[i++]);
    const q = liste[i];
    const forme = (tab, tl) => (o.transformer ? o.transformer(tab.etat, tab, tl) : tab.etat);
    let etat = forme(q, local);
    const fondu = styleDe(q.style) === 'coupe' ? 0 : q.fondu || 0;
    let k = 1;
    if (fondu > local) {
      k = local / fondu;
      const p = liste[i - 1];
      if (p) etat = transition(forme(p, dureeTableau(p) + local), etat, k, q.style, o.regles);
      else if (o.depuisNoir !== false) etat = assombrir(etat, courbe(q.style)(k), o.regles);
    }
    return { etat, index: i, k, local };
  }

  const ETATS = {
    melanger, transition, assombrir, moduler, choregraphier, lireSuite, dureeTableau, dureeSuite,
    courbe, copier, lire, ecrire, styleDe, choregraphieDe, melangerTeinte, melangerCouleur,
    STYLES, CHOREGRAPHIES, REGLES_DEFAUT,
  };
  if (typeof window !== 'undefined') window.ETATS = ETATS;
  if (typeof module !== 'undefined' && module.exports) module.exports = ETATS;
})();
