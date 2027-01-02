/* echecs · dans le worker : l'adversaire. Suit vendor/garbochess.js et ec-dames.js dans la même source.
   Reçoit { jeu, niveau, id, ... } ; rend { id, coup }. */
/* une table de hachage mesurée : la tablette n'a pas à réserver quatre millions de cases à chaque coup */
g_hashSize = 1 << 18; g_hashMask = g_hashSize - 1;
self.onmessage = function (ev) {
  var m = ev.data;
  if (m.jeu === 'dames') { self.postMessage({ id: m.id, coup: self.EC.dames.choisir(m.etat, m.niveau) }); return; }
  var legaux = m.legaux;
  function rendre(c) { self.postMessage({ id: m.id, coup: c }); }
  var hasard = [0, 0.4, 0.1, 0, 0][m.niveau];
  if (Math.random() < hasard) {
    var prises = legaux.filter(function (c) { return c.prise; });
    var l = prises.length && Math.random() < 0.5 ? prises : legaux;
    rendre(l[Math.random() * l.length | 0].uci); return;
  }
  ResetGame(); InitializeFromFen(m.fen0);
  for (var i = 0; i < m.coups.length; i++) { var t = GenerateValidMoves(); for (var j = 0; j < t.length; j++) if (FormatMove(t[j]) === m.coups[i]) { MakeMove(t[j]); break; } }
  g_timeout = [0, 500, 900, 450, 1800][m.niveau];
  var trouve = null;
  Search(function (best) { if (best) trouve = FormatMove(best); }, [0, 1, 3, 99, 99][m.niveau], null);
  var ok = legaux.some(function (c) { return c.uci === trouve; });
  rendre(ok ? trouve : legaux[Math.random() * legaux.length | 0].uci);
};
