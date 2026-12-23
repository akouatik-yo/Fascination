/* Fracas · les mécanismes : ce que le moteur de matières ne savait pas encore faire, et qui sert à plusieurs niveaux. Sans DOM, sans three.
   Se charge JUSTE APRÈS fc-moteur.js : il enveloppe des méthodes du monde. Tout l'état est dans m.e.mec et dans les objets : photo / restaurer restent identiques.
   Ce sont des règles universelles : aucune ne regarde l'identité d'un niveau. */
(function () {
  'use strict';
  var FC = globalThis.FC, O = FC._O, M = FC.Monde.prototype, DT = O.DT, borne = O.borne;
  function V(x, y, z) { return { x: x, y: y, z: z }; }
  function liste(v) { return v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]; }
  function enveloppe(nom, f) { var avant = M[nom]; if (!avant) throw new Error('Fracas : le moteur n’a plus de méthode ' + nom); M[nom] = function () { return f.apply(this, [avant].concat(Array.prototype.slice.call(arguments))); }; }
  function regle(id, nom, si, alors, phrase, matieres) { if (FC.regle[id]) return; var r = { id: id, nom: nom, si: si, alors: alors, phrase: phrase, matieres: matieres }; FC.regles.push(r); FC.regle[id] = r; }
  var MEC = FC._MEC = { pas: [], dixieme: [], creer: [], buts: {}, epargner: [], enveloppe: enveloppe, regle: regle, V: V, liste: liste };

  /* ───────── champs propres à ces mécanismes, recopiés du niveau vers l'objet ───────── */
  var CHAMPS = MEC.champs = ['dedans', 'ardeur', 'prison', 'oeil', 'bouche', 'chaude', 'conduitChaleur', 'cloche', 'perce', 'montre', 'feutre', 'boitKg', 'mesure', 'calmant'];
  enveloppe('_creer', function (avant, def) { var o = avant.call(this, def), f = def, t = FC.types[def.type] || {}, i, k; for (i = 0; i < CHAMPS.length; i++) { k = CHAMPS[i]; if (f[k] !== undefined) o[k] = O.copie(f[k]); else if (t[k] !== undefined) o[k] = O.copie(t[k]); } for (i = 0; i < MEC.creer.length; i++) MEC.creer[i].call(this, o, def); return o; });
  enveloppe('_avance', function (avant, calage) { var e = this.e, i; if (!e.mec) { e.mec = { perte: {}, temps0: 0, bruit: 0 }; if (this.niveau.minuteur) e.mec.reste = this.niveau.minuteur; } var n = e.n; avant.call(this, calage); if (!this.w) return; for (i = 0; i < MEC.pas.length; i++) MEC.pas[i].call(this, calage); if (n % 6 === 4) for (i = 0; i < MEC.dixieme.length; i++) MEC.dixieme[i].call(this, .1, calage); });
  M._perdre = function (raison, o, id) { var e = this.e, b = this.but; if (e.fini || e.calage) return; b.rate = true; b.raison = raison; b.objet = id || (o && o.id) || null; e.fini = 'perdu'; this._ev('perdu', o ? o.x : 0, o ? o.y : 1, o ? o.z : 0, 1, { raison: raison, id: b.objet }); };

  /* ───────── le nombre de tirs peut être limité, quel que soit le stock ───────── */
  enveloppe('tirer', function (avant, r) { if (this.strict && this.niveau.tirs && this.e.tirs >= this.niveau.tirs) return null; return avant.call(this, r); });
  /* ───────── le minuteur : tout doit être fait avant, ou tenir jusque-là (voir le champ `fin` du niveau) ───────── */
  MEC.pas.push(function (calage) { var k = this.e.mec; if (calage || k.reste === undefined || this.e.fini) return; k.reste = Math.max(0, k.reste - DT); this.minuteur = k.reste; if (Math.ceil(k.reste) !== Math.ceil(k.reste + DT)) this._ev('tic', 0, 1, 0, k.reste < 10 ? 1 : .3, { reste: Math.ceil(k.reste) }); });

  /* ───────── buts nouveaux ───────── */
  enveloppe('_progres', function (avant, b, i) { var f = MEC.buts[b.type]; return f ? f.call(this, b, this.e.buts[i] || (this.e.buts[i] = { tenu: 0 })) : avant.call(this, b, i); });
  enveloppe('_juger', function (avant, dt) {
    var E = this.niveau.epargner || [], i, e = this.e, k = e.mec; if (!e.fini && k && dt) for (i = 0; i < E.length; i++) if (typeof E[i] === 'object') for (var q = 0; q < MEC.epargner.length; q++) MEC.epargner[q].call(this, E[i], i, dt);
    avant.call(this, dt);
    if (e.fini || !k || !dt) return;
    if (this.niveau.tirs && e.tirs >= this.niveau.tirs && this.calme) { k.sec = (k.sec || 0) + dt; if (k.sec > .6) this._perdre('munitions'); } else k.sec = 0;
    if (k.reste === 0 && !this.niveau.tenirJusquau) this._perdre('temps');
  });
  /* ne pas décompter le temps d'un niveau minuté comme un « stock vide » : le temps tranche */
  enveloppe('_repos', function (avant) { avant.call(this); for (var i = 0; i < this.objets.length && this.calme; i++) { var o = this.objets[i]; if (o.role === 'coffre' && o.ouvert <= 0 && (o.leger > 0 || o.tasse > 0) || o.attend > 0) { this.calme = false; this.e.bouge = 0; } } if (this.calme && this.e.mec && this.e.mec.vif > 0 && this.e.t - this.e.dernierTir < 40) { this.calme = false; this.e.bouge = 0; } if (this.e.mec && this.e.mec.reste > 0 && this.niveau.minuteur && this.niveau.tenirJusquau) this.calme = false; });

  /* épargner {objets, faut} : il en faut au moins tant ; `champ:'dedans'` regarde ce que l'objet contient */
  MEC.epargner.push(function (x) { if (!x.objets) return; var L = x.objets, n = 0, dernier = null, i; for (i = 0; i < L.length; i++) { var o = this._etat(L[i]); if (o && (!x.champ || (o[x.champ] && o[x.champ].vie > 0)) && (x.champ || o.vie > 0)) n++; else dernier = L[i]; } if (n < (x.faut || L.length)) this._perdre('casse', this._etat(dernier), dernier); });
  /* épargner {objet, au_sec:s} : une bête qui nage tient tant de secondes sans eau ; une flaque, une cuve ou la glace lui suffisent */
  MEC.epargner.push(function (x, i, dt) { if (x.au_sec === undefined) return; var o = this._etat(x.objet), k = this.e.mec.perte; if (!o) return; var c = o.dans ? this.parNum.get(o.dans) : null, bien = (c && c.contenu && c.niveau > .06) || o.gele > .3 || this._pris(o) || (o.pieds || 0) > .15 || (o.y - o.ey < .12 && this._eauPres(o.x, o.z, .6)); k[i] = bien ? 0 : (k[i] || 0) + dt; o.soif = borne(k[i] / x.au_sec, 0, 1); if (k[i] > x.au_sec) this._perdre('sec', o); });
  M._pris = function (o) { for (var i = 0; i < this.liens.length; i++) { var l = this.liens[i]; if (!l.coupe && l.type === 'prise' && (l.na === o.num || l.nb === o.num)) return true; } return false; };
  M._eauPres = function (x, z, r) { var n = 0; this._parCases(x, z, r, function (j, N) { if (N.eau[j] > .15 && N.gel[j] < .5) n++; }); return n > 0; };

  /* ───────── un carton peut être plein de vaisselle : elle craint les chocs, pas l'affaissement ───────── */
  enveloppe('_recoit', function (avant, o, par, J, vr, x, y, z) { if (o.dedans && o.dedans.vie > 0 && !(par && par.feutre) && vr > 1 && J * (par && par.projectile && FC.munition(par.projectile).verse ? .35 : 1) > (o.dedans.solidite || 8) * (1 + 3 * o.affaisse)) { o.dedans.vie = 0; this._ev('casse', x, y, z, .8, { id: o.id + ':dedans', dans: o.id, quoi: o.dedans.type, matiere: 'ceramique', genre: 'eclats', taille: [.4, .3, .4], px: x, py: y, pz: z, vx: 0, vy: 0, vz: 0, qx: 0, qy: 0, qz: 0, qw: 1 }); } return avant.call(this, o, par, J, vr, x, y, z); });
  /* ───────── un grand feu ne s'éteint pas pour trois gouttes : `ardeur` (1 : feu ordinaire) et il se ranime ───────── */
  enveloppe('_mouiller', function (avant, o, d, x, y, z) { if (!(o.ardeur > 1) || o.feu <= 0) return avant.call(this, o, d, x, y, z); var f = o.feu; o.sursis = 1; avant.call(this, o, d, x, y, z); o.sursis = 0; var g = f - d * 3.2 / o.ardeur; if (g > .06) { o.feu = g; o.temp = Math.max(o.temp, 380); } else { o.feu = Math.max(.01, g); this._eteindre(o, 'eau-eteint'); } });
  enveloppe('_eteindre', function (avant, o, r) { if (o.sursis) return; return avant.call(this, o, r); });
  MEC.dixieme.push(function (dt, calage) { if (calage) return; for (var i = 0; i < this.objets.length; i++) { var o = this.objets[i]; if (o.role !== 'foyer' || !(o.feu > .06)) continue; if (o.tirage === undefined) o.tirage = o.feu > .5 ? 1 : .34; if (o.feu > o.tirage + .03) o.tirage = 1; // allumé d'une braise, il couve ; un coup de vent, et il ronfle
    if (o.combustible === Infinity && o.feu < o.tirage) o.feu = Math.min(o.tirage, o.feu + dt * .03); else if (o.tirage < 1 && o.feu > o.tirage) o.feu = o.tirage;
    var L = this._surDessus(o); for (var k = 0; k < L.length; k++) if (L[k].matiere === 'glace' && L[k].masse > 6) { o.feu -= dt * .6; if (o.feu <= .08) { this._eteindre(o, 'froid-eteint'); break; } } } }); // un gros glaçon posé dessus l'étouffe
  /* ───────── le coffre à ressort : il s'ouvre dès qu'on l'écrase avec moins de `ressort` kg ───────── */
  regle('coffre-ressort', 'Le coffre à ressort', 'plus rien de lourd sur le couvercle', 'il s’ouvre tout seul', 'Il n’attendait que ça. Depuis 1911.', ['meca']);
  /* la charge posée sur un objet, en kg ; elle garde sa valeur quand ce qui pèse s'est endormi (le moteur n'entend plus de contact) */
  M._surDessus = function (o) { var L = this.objets, R = [], i; for (i = 0; i < L.length; i++) { var a = L[i]; if (a === o || a.mort || a.fixe || a.debris) continue; if (Math.abs(a.x - o.x) < a.ex + o.ex - .03 && Math.abs(a.z - o.z) < a.ez + o.ez - .03 && a.y > o.y && Math.abs((a.y - a.ey) - (o.y + o.ey)) < .14) R.push(a); } return R; };
  M._reveilDessus = function (o) { var L = this._surDessus(o), i, b; for (i = 0; i < L.length; i++) { b = this.corps.get(L[i].num); if (b && b.isSleeping()) b.wakeUp(); L[i].dort = false; } };
  M._charge = function (o) { var L = this._surDessus(o), i, vif = !L.length; for (i = 0; i < L.length; i++) if (!L[i].dort) vif = true; if (vif || o.poids === undefined) o.poids = L.length ? Math.max(0, o.fixe ? o.repos * 60 / 9.81 : (o.repos * 60 / 9.81 - o.masse) / (o.y - o.ey < .05 ? 2 : 1)) : 0; return o.poids; };
  MEC.dixieme.push(function (dt, calage) { for (var i = 0; i < this.objets.length; i++) { var o = this.objets[i]; if (o.role !== 'coffre' || o.ressort === undefined || o.ouvert > 0) continue; var p = this._charge(o); if (calage || this.e.t < .6) continue; var S0 = this._surDessus(o); for (var u = 0; u < S0.length; u++) if (S0[u].affaisse > .28) p -= S0[u].masse; // le couvercle passe à travers un carton mou
    o.poids = p = Math.max(0, p); var L0 = this._surDessus(o), mou = false; for (var q = 0; q < L0.length; q++) if (L0[q].affaisse !== L0[q].affVu) { L0[q].affVu = L0[q].affaisse; o.tasse = .8; } if (o.tasse > 0) { o.tasse -= dt; mou = true; } // ce qui s'affaisse flotte un instant : ce n'est pas une charge en moins
    if (p < o.ressort && !mou) { o.leger = (o.leger || 0) + dt; if (o.leger < 1) this._reveilDessus(o); // endormi, un poids ne se sent plus : on le réveille pour le peser
      if (o.leger > 1.2 && o.commande !== 1) { o.commande = 1; this.regle('coffre-ressort', o.x, o.y, o.z, [o.id]);
    // le couvercle est poussé par un ressort : ce qu'il portait bascule derrière
    var L = this._surDessus(o); for (var k = 0; k < L.length; k++) { var a = L[k], b = this.corps.get(a.num); b.applyImpulse(V(0, a.masse * 2.2, -a.masse * 1.7), true); } } } else o.leger = 0; } });

  /* ───────── qui voit quoi : un œil (objet avec `oeil`, ou un point) voit un objet si un rayon au moins l'atteint. Couvert de mousse, tombé ou dans le noir, il ne voit rien ───────── */
  regle('temoin-aveugle', 'Pas vu, pas pris', 'un témoin couvert de mousse ou le nez par terre', 'il ne voit plus rien', 'Il n’a rien vu. Il le jurera.', ['mousse']);
  M._aveugle = function (o) { var d = this.e.depart[o.id]; return o.savon > .3 || o.mousse > .5 || this._penche(o) < .7 || o.feu > 0 || (d && Math.hypot(o.x - d[0], o.y - d[1], o.z - d[2]) > .6) ? true : false; };
  M._voit = function (oeil, o, part) {
    var x, y, z, qui = null, n = 0, i, j, tot = 0; if (Array.isArray(oeil)) { x = oeil[0]; y = oeil[1]; z = oeil[2]; } else { qui = typeof oeil === 'string' ? this._etat(oeil) : oeil; if (!qui || this._aveugle(qui)) return false; var e = qui.oeil || [0, .3, .5], v = O.versMonde(qui, e[0] * qui.taille[0], e[1] * qui.taille[1], e[2] * qui.taille[2]); x = v[0]; y = v[1]; z = v[2]; }
    if (this.e.mec.noir && !(o.feu > .1)) return false;
    for (i = -1; i <= 1; i++) for (j = -1; j <= 1; j++) { tot++; if (!this._obstacle(x, y, z, o.x + i * o.ex * .7, o.y + j * o.ey * .7, o.z, qui, o)) n++; } return n / tot >= (part || .2); };
  MEC.dixieme.push(function (dt, calage) { if (calage) return; for (var i = 0; i < this.objets.length; i++) { var o = this.objets[i]; if (!o.oeil) continue; var a = this._aveugle(o); if (a && !o.aveugle) { o.aveugle = true; this._ev('aveugle', o.x, o.y, o.z, .7, { id: o.id }); this.regle('temoin-aveugle', o.x, o.y, o.z, [o.id]); } } });
  /* épargner {objet, sansToucher:true, temoin} : perdu si une boule le touche sous les yeux du témoin */
  enveloppe('_recoit', function (avant, o, par, J, vr, x, y, z) { if (par && par.projectile && !this.e.calage && !this.e.fini) { var E = this.niveau.epargner; if (E) for (var i = 0; i < E.length; i++) if (E[i].sansToucher && E[i].objet === o.id && (!E[i].temoin || this._voit(E[i].temoin, o))) { this._perdre('vu', o); break; } } return avant.call(this, o, par, J, vr, x, y, z); });

  /* ───────── ce qui coulisse (monte-charge, oiseau de coucou) avance à chaque pas, pas dix fois par seconde : il pousse au lieu de cogner ───────── */
  enveloppe('_ouvrir', function (avant, o, dt) { if (!o.ouvre) return avant.call(this, o, dt); if (o.ouvert === 0) avant.call(this, o, 1e-6); o.elanOuvre = .11; });
  MEC.pas.push(function () { for (var i = 0; i < this.objets.length; i++) { var o = this.objets[i]; if (o.elanOuvre > 0) { o.elanOuvre -= DT; o.ouvert = Math.min(1, o.ouvert + DT / (o.duree || 1)); } } });
  /* ───────── un carton qui s'affaisse penche : ce qui est haut et étroit dessus penche avec lui ───────── */
  MEC.dixieme.push(function (dt, calage) { if (calage) return; for (var i = 0; i < this.objets.length; i++) { var o = this.objets[i]; if (!o.affaisse || o.affaisse === o.affAvant) continue; o.affAvant = o.affaisse; var L = this._surDessus(o); for (var k = 0; k < L.length; k++) { var a = L[k]; if (a.ey < a.ex * 1.25) continue; var b = this.corps.get(a.num), dx = a.x - o.x, dz = a.z - o.z, l = Math.hypot(dx, dz), f = a.masse * a.hy * .62; if (l < .08) { dx = o.penche.x; dz = o.penche.z; l = Math.hypot(dx, dz) || 1; } b.applyTorqueImpulse(V(dz / l * f, 0, -dx / l * f), true); } } });

  /* ───────── le verre plein : tout choc franc le fêle (au-delà de 22 % de sa solidité), la fente descend, il fuit presque jusqu'au fond ; `feutre` : ce qui est posé dessus ne sent pas les secousses ───────── */
  enveloppe('_recoit', function (avant, o, par, J, vr, x, y, z) { if (par && par.feutre) J *= .05; var r = avant.call(this, o, par, J, vr, x, y, z); if (!o.mort && !o.fele && !this.e.calage && o.forme === 'bac' && o.matiere === 'verre' && o.niveau > .05 && vr > .6 && J > .22 * this._fragilite(o)) this._feler(o, x, y, z, J / o.solidite); return r; });
  enveloppe('_feler', function (avant, o, x, y, z, k) { avant.call(this, o, x, y, z, k); if (o.fuite && o.forme === 'bac') o.fuite.y = Math.min(o.fuite.y, -o.hy * .55); });

  /* ───────── étoiles nouvelles : {pleins:[ids]} vaisselle intacte · {dans:[objet, cuve]} · {bruitMax} · {reste:s} au minuteur · {pose:{objet, zone}} · {sansTomber:[ids]} · {avant:[a, b]} (événement a avant b) ───────── */
  var CONDITIONS = MEC.conditions = {
    pleins: function (v) { var s = this; return liste(v).every(function (id) { var o = s._etat(id); return o && o.dedans && o.dedans.vie > 0; }); },
    dans: function (v) { var o = this._etat(v[0]), c = this._etat(v[1]); return !!(o && c && o.dans === c.num); },
    bruitMax: function (v) { return (this.e.mec.bruitTotal || 0) <= v; },
    reste: function (v) { return (this.e.mec.reste || 0) >= v; },
    sansTomber: function (v) { var s = this; return liste(v).every(function (id) { return !!s._etat(id); }); },
    eteints: function (v) { var s = this; return liste(v).every(function (id) { var o = s._etat(id); return !o || o.feu <= 0; }); }
  };
  enveloppe('_etoiles', function (avant) { var L = this.niveau.etoiles || [], n = avant.call(this), s = this; L.forEach(function (c) { for (var k in CONDITIONS) if (c[k] !== undefined && !CONDITIONS[k].call(s, c[k])) { n--; return; } }); return Math.max(1, n); });

  /* ───────── pris dans la glace : `prison:{type, id, libre}` ; la glace fondue le rend entier, la glace brisée le brise ───────── */
  regle('prison-glace', 'Il était dedans', 'un glaçon habité qui fond', 'son locataire sort', 'Il demande une serviette. Et des explications.', ['glace', 'feu']);
  MEC.dixieme.push(function (dt, calage) { if (calage) return; for (var i = 0; i < this.objets.length; i++) { var o = this.objets[i]; if (!o.prison || !o.prison.type) continue; if (o.fond < (o.prison.libre || .5)) this._delivrer(o, 'fondu'); } });
  enveloppe('_retirer', function (avant, o, raison) { if (o.prison && o.prison.type && !o.mort) this._delivrer(o, raison); return avant.call(this, o, raison); });
  M._delivrer = function (o, raison) { var p = o.prison; o.prison = { vide: true }; if (raison !== 'fondu' && raison !== 'fonte') { this.e.finis[p.id] = raison === 'tombe' ? 'tombe' : 'casse'; this._ev('casse', o.x, o.y, o.z, 1, { id: p.id, quoi: p.type, matiere: 'plastique', genre: 'eclats', taille: [.5, .5, .5], gele: true, px: o.x, py: o.y, pz: o.z, vx: 0, vy: 0, vz: 0, qx: 0, qy: 0, qz: 0, qw: 1 }); return; }
    var c = this._creer({ id: p.id, type: p.type, x: o.x, y: Math.max(o.y - o.hy + .02, .02), z: o.z, mouille: .5 }); c.delivre = 1; this.corps.get(c.num).setLinvel(V(o.vx, .6, o.vz), true); this.e.depart[c.id] = [c.x, c.y, c.z]; if (o.fond < .6 && !o.mort) { o.fond = .2; } this._ev('libere', c.x, c.y, c.z, 1, { id: c.id }); this.regle('prison-glace', c.x, c.y, c.z, [c.id]); this._solides(); };
  /* ───────── une eau chaude (`chaude` : °C) réchauffe ce qui y trempe ───────── */
  regle('bain-chaud', 'Le bain chaud', 'de la glace dans l’eau chaude', 'elle fond en douceur', 'Il ne manquait que les bougies parfumées.', ['eau', 'glace']);
  MEC.dixieme.push(function (dt, calage) { if (calage) return; for (var i = 0; i < this.objets.length; i++) { var o = this.objets[i]; if (!o.dans || o.fixe) continue; var c = this.parNum.get(o.dans); if (!c || !c.chaude || !(c.contenu && c.contenu.eau > .1) || c.glace) continue; if (FC.matieres[o.matiere].fond) { this._chauffe(o, 150 * dt); o.pres = 1; this.regle('bain-chaud', o.x, o.y, o.z, [o.id, c.id]); } else if (o.temp < c.chaude) o.temp += (c.chaude - o.temp) * dt * .5; if (o.gele > 0) o.gele = Math.max(0, o.gele - dt * .4); } });

  /* ───────── une forme qui change est REFAITE : Rapier garde sinon les anciens points de contact, et un glaçon qui fond reste suspendu à son ancienne hauteur ───────── */
  enveloppe('_redimensionner', function (avant, o, l, h, p) {
    avant.call(this, o, l, h, p); if (o.forme === 'bac' || o.forme === 'compose' || o.mort) return; var RA = globalThis.RAPIER, b = this.corps.get(o.num); if (!b || o.hc.length !== 1) return;
    var c0 = this.w.getCollider(o.hc[0]), fr = c0.friction(), re = c0.restitution(), rf = c0.frictionCombineRule(), rr = c0.restitutionCombineRule(), actif = c0.isEnabled(); this.parCol.delete(o.hc[0]); this.w.removeCollider(c0, false);
    var L = this._formes(o), c = L[0].d; c.setMass(Math.max(.02, o.masse)).setFriction(fr).setRestitution(re).setFrictionCombineRule(rf).setRestitutionCombineRule(rr).setActiveEvents(RA.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(12);
    var col = this.w.createCollider(c, b); if (!actif) col.setEnabled(false); o.hc = [col.handle]; this.parCol.set(col.handle, o); b.wakeUp(); });

  /* ───────── un foyer qu'on vient de mouiller couve encore : un coup de vent le réveille ───────── */
  regle('vent-braises', 'Le vent réveille les braises', 'du vent sur un foyer à peine éteint', 'il repart de plus belle', 'Il faisait semblant de dormir.', ['vent', 'feu']);
  MEC.dixieme.push(function (dt, calage) { if (calage) return; for (var i = 0; i < this.objets.length; i++) { var o = this.objets[i]; if (o.role === 'foyer' && o.feu <= 0 && o.temp > 42 && Math.abs(o.ventx || 0) + Math.abs(o.ventz || 0) > .15) { o.mouille = 0; o.temp = 400; o.feu = .7; o.tirage = 1; this._ev('feu', o.x, o.y + o.ey, o.z, .8, { id: o.id }); this.regle('vent-braises', o.x, o.y, o.z, [o.id]); } } });

  /* ───────── une braise posée sur la glace fait son trou, et l'eau de son trou l'éteint ───────── */
  MEC.dixieme.push(function (dt, calage) { if (calage) return; var L = this.objets, i, k; for (i = 0; i < L.length; i++) { var o = L[i]; if (!o.projectile || !(o.feu > 0) || o.soleil) continue; var cu = null; for (k = 0; k < L.length; k++) if (L[k].perce && Math.abs(L[k].x - o.x) < L[k].ex && Math.abs(L[k].z - o.z) < L[k].ez && o.y > L[k].y - L[k].ey && o.y < L[k].y + L[k].ey + 1) cu = L[k]; if (cu) continue; // dans une passoire, l'eau s'en va
    for (k = 0; k < L.length; k++) { var a = L[k]; if (a.matiere !== 'glace' || a.mort || a.fond > .94) continue; if (this._distBoite(a, o.x, o.y, o.z) < o.hx + .12) { this._eteindre(o, 'eau-eteint'); break; } } } });
  /* ───────── tant qu'une chose se réchauffe ou fond, ce n'est pas fini ───────── */
  MEC.dixieme.push(function (dt, calage) { if (calage) return; var L = this.objets, i, vif = false; for (i = 0; i < L.length; i++) { var o = L[i]; if (o.matiere === 'glace' && o.temp > 45) o.temp = 45; // la glace ne chauffe pas : elle fond
    if (o.debris || o.projectile || (o.fixe && o.role !== 'foyer')) continue; if ((o.tempAv !== undefined && o.temp > o.tempAv + .25 && o.temp < 260) || (o.fondAv !== undefined && o.fond < o.fondAv - 1e-4)) vif = true; o.tempAv = o.temp; o.fondAv = o.fond; } if (vif) this.e.mec.vif = 1.2; else if (this.e.mec.vif > 0) this.e.mec.vif -= dt; });

  /* ───────── peser : `boitKg` = ce qu'une éponge pleine pèse en plus ; `mesure:'angle'` tient à jour o.angle (degrés d'inclinaison, côté droit bas : positif) ───────── */
  MEC.dixieme.push(function () { for (var i = 0; i < this.objets.length; i++) { var o = this.objets[i]; if (o.boitKg) { var k = o.boitKg * Math.min(1, o.mouille); if (Math.abs(k - (o.surpoids || 0)) > .05) { o.surpoids = k; this._poids(o, true); this._reveil(o); } } if (o.mesure === 'angle') { var a = -Math.asin(borne(2 * (o.qx * o.qy + o.qw * o.qz), -1, 1)) * 57.2958; o.angle = a; o.ecart = Math.abs(a); } } });
  /* `calmant` : ce qui pend s'arrête de se balancer (frottement des anneaux) */
  MEC.creer.push(function (o) { if (o.calmant) { var b = this.corps.get(o.num); b.setAngularDamping(o.calmant); b.setLinearDamping(o.calmant * .3); } });
  /* dans un même plat sec, ce qui brûle chauffe ses voisins (le moteur ne chauffe pas l'intérieur des cuves) */
  MEC.dixieme.push(function (dt, calage) { if (calage) return; var L = this.objets, i, k; for (i = 0; i < L.length; i++) { var o = L[i]; if (!(o.feu > .2)) continue; for (k = 0; k < L.length; k++) { var c = L[k]; if ((c.forme !== 'bac' && !c.perce) || (c.fixe && !c.perce) || c.niveau > .1 || Math.abs(o.x - c.x) > c.ex || Math.abs(o.z - c.z) > c.ez || o.y < c.y - c.ey || o.y > c.y + c.ey + .6) continue; for (var q = 0; q < L.length; q++) { var a = L[q]; if (a === o || a === c || a.mort || Math.abs(a.x - c.x) > c.ex || Math.abs(a.z - c.z) > c.ez || a.y < c.y - c.ey || a.y > c.y + c.ey + 1) continue; if (this._distBoite(a, o.x, o.y, o.z) < o.hx + .8) { this._chauffe(a, 130 * dt); a.pres = 1; } } } } });
})();
