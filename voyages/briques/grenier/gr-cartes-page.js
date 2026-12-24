/* La Compagnie du Grenier · gr-cartes-page.js : poser les cartes au doigt, en dessins.
 *  Se branche tout seul dès que la page est ouverte (GR.page.ouvert) : rien à ajouter à la coquille.
 *  GR.cartesPage.etage(1|2|3) · .ouvrirCarte(id) · .poser() · .etagere() · .departs() · .C (le moteur)
 *  Étage 1 : rien d'encombrant (seulement les badges des pièces qui obéissent ; appui long = proposition).
 */
(function (G) {
'use strict';
const GR = G.GR = G.GR || {}, d = G.document;
if (!d) return;
const X = GR.cartesPage = {};
const $ = (id) => d.getElementById(id);
const el = (t, cl, html, pere) => { const e = d.createElement(t); if (cl) e.className = cl; if (html) e.innerHTML = html; if (pere) pere.appendChild(e); return e; };
const TEINTES = ['#e4483b', '#1f9e8f', '#e8a12a', '#6c5bd0', '#d8558f', '#3b82c4'];
let M, R, V, C, P, etage = 1, couche, fils, badges, panneau, voile, pose = null, ouverte = null;

/* ───────── les dessins (48 × 48, traits francs) ───────── */
const F = (c) => ' fill="' + c + '"', J = F('#ffd23c'), RO = F('#e4483b'), BL = F('#8fd0f0'), VE = F('#7cc47a'), CR = F('#fff4da'), NU = F('#2a1c2e');
const roue = (x, y, r) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"' + CR + '/><circle cx="' + x + '" cy="' + y + '" r="2"' + NU + '/>';
const loco = '<path d="M8 32V16h14v8h14l4 8z"' + RO + '/><path d="M28 24v-9h6v9"' + J + '/>' + roue(15, 34, 5) + roue(32, 34, 5);
const fleche = (p) => '<path d="' + p + '" fill="none" stroke-width="4"/>';
const D = {
  passe: '<path d="M6 40h36"/>' + roue(24, 24, 13) + '<path d="M16 40l4-5h8l4 5"' + J + '/>', arrive: loco + '<path d="M2 43h44v-4H2z"' + J + '/><path d="M3 10h10l-4-4m4 4-4 4" fill="none"/>',
  repart: '<path d="M14 44V6"/><path d="M14 8h26l-7 8 7 8H14z"' + VE + '/>', touche: '<path d="M19 26V10a4 4 0 0 1 8 0v12l11 3c3 1 4 3 3 7l-3 11H23L11 30c-2-4 3-7 8-3z"' + CR + '/>',
  siffle: '<path d="M8 20h24v10H8z"' + J + '/><circle cx="30" cy="31" r="9"' + J + '/><path d="M10 12l-3-6m10 6V5m7 7 3-6" fill="none"/>',
  nuit: '<path d="M30 6a18 18 0 1 0 12 28A17 17 0 0 1 30 6z"' + J + '/>', jour: '<circle cx="24" cy="24" r="10"' + J + '/><path d="M24 4v6m0 28v6M4 24h6m28 0h6M10 10l4 4m20 20 4 4M38 10l-4 4M14 34l-4 4" fill="none"/>',
  deraille: roue(14, 30, 8) + roue(34, 16, 8) + '<path d="M6 44h30M24 8l-4-4m24 28 2 5" fill="none"/>', choc: '<path d="M24 4l5 12 13-5-7 12 9 9-14 1-2 12-7-10-11 7 3-13L4 22l13-3-4-13 11 8z"' + J + '/>',
  envol: '<path d="M24 26C14 8 4 14 6 22c6 0 8 3 8 6 4-2 7 0 10 4 3-4 6-6 10-4 0-3 2-6 8-6 2-8-8-14-18 4z"' + CR + '/>', atterrit: '<path d="M6 30q18-10 36 0v10H6z"' + RO + '/>' + fleche('M24 5v17m-6-6 6 6 6-6'),
  bille: '<circle cx="24" cy="26" r="13"' + BL + '/><path d="M18 22q2-4 6-4" fill="none"/>', chat: '<ellipse cx="24" cy="32" rx="11" ry="9"' + J + '/><circle cx="11" cy="21" r="5"' + J + '/><circle cx="20" cy="12" r="5"' + J + '/><circle cx="31" cy="12" r="5"' + J + '/><circle cx="39" cy="21" r="5"' + J + '/>',
  pluie: '<path d="M24 5c8 12 13 18 13 25a13 13 0 0 1-26 0c0-7 5-13 13-25z"' + BL + '/>', vitesse: roue(31, 26, 11) + '<path d="M3 18h13M3 27h10M6 36h11" fill="none"/>',
  poids: '<path d="M14 16h20l8 28H6z"' + F('#9aa4ad') + '/><circle cx="24" cy="10" r="6" fill="none"/>', compte: '<path d="M6 8h36v32H6z"' + CR + '/><path d="M6 18h36M6 30h36" fill="none"/><circle cx="16" cy="18" r="4"' + RO + '/><circle cx="26" cy="18" r="4"' + RO + '/><circle cx="32" cy="30" r="4"' + BL + '/>',
  heure: '<circle cx="24" cy="24" r="18"' + CR + '/><path d="M24 12v12l9 6" fill="none"/>', plein: '<path d="M12 6h24v36H12z"' + CR + '/><path d="M12 20h24v22H12z"' + VE + '/>', saison: '<path d="M10 38C8 18 22 8 40 8c2 20-10 32-30 30z"' + J + '/><path d="M8 42 30 18" fill="none"/>', aiguille: '<path d="M8 40h32v-8H8z"' + F('#9aa4ad') + '/><path d="M22 32 32 9"/><circle cx="33" cy="8" r="6"' + RO + '/>',
  arrete: '<path d="M16 5h16l11 11v16L32 43H16L5 32V16z"' + RO + '/><path d="M14 24h20" stroke="#fff4da" stroke-width="6"/>', ralentit: '<circle cx="28" cy="24" r="12"' + VE + '/><circle cx="28" cy="24" r="5" fill="none"/><path d="M6 38h34M12 38c-6-2-4-14-3-18m-3-1 3 1 3-3" fill="none"/>',
  accelere: '<path d="M28 3 10 27h11l-3 18 20-27H26z"' + J + '/>', 'demi-tour': fleche('M14 42V20a10 10 0 0 1 20 0v12m-8-7 8 9 8-9'), lumiere: '<circle cx="24" cy="19" r="13"' + J + '/><path d="M18 31h12v11H18z"' + CR + '/>',
  musique: '<path d="M18 36V10l22-5v26" fill="none"/><ellipse cx="12" cy="37" rx="7" ry="5"' + NU + '/><ellipse cx="34" cy="32" rx="7" ry="5"' + NU + '/>', barriere: '<path d="M6 42V22h8v20z"' + NU + '/><path d="M10 26 44 16" stroke="#e4483b" stroke-width="6"/><path d="M10 26 44 16" stroke="#fff4da" stroke-width="6" stroke-dasharray="7 7"/>',
  cloche: '<path d="M10 34c6-4 4-20 14-22 10 2 8 18 14 22z"' + J + '/><circle cx="24" cy="39" r="4"' + NU + '/>', lever: '<path d="M4 40h12v-8H4zm28 0h12v-8H32z"' + F('#9aa4ad') + '/><path d="M16 32 34 8" stroke-width="6"/>' + fleche('M36 26V16m-5 4 5-5 5 5'), baisser: '<path d="M4 34h12v-8H4zm28 0h12v-8H32z"' + F('#9aa4ad') + '/><path d="M16 29h16" stroke-width="6"/>' + fleche('M24 6v14m-5-5 5 5 5-5'),
  monter: fleche('M24 43V7M10 21 24 6l14 15'), descendre: fleche('M24 5v36M10 27l14 15 14-15'), tirer: '<path d="M6 30 34 12l8 11-28 16z"' + NU + '/>' + roue(18, 37, 8), lache: '<path d="M12 8v14m8-16v16m8-16v16m8-12v14M12 22h24l-4 8H16z"' + CR + '/><circle cx="24" cy="40" r="5"' + RO + '/>',
  tomber: '<path d="M6 42h36M10 16h8v26h-8z"' + CR + '/><path d="M22 18l8-3 7 24-8 3z"' + CR + '/>', eau: '<path d="M4 18q10-10 20 0t20 0v8q-10 10-20 0t-20 0z"' + BL + '/><path d="M4 34q10-10 20 0t20 0" fill="none"/>', neige: '<path d="M24 4v40M7 14l34 20M41 14 7 34M18 7l6 6 6-6M18 41l6-6 6 6" fill="none"/>',
  fumee: '<circle cx="15" cy="32" r="9"' + CR + '/><circle cx="27" cy="22" r="11"' + CR + '/><circle cx="36" cy="10" r="7"' + CR + '/>', 'feu-artifice': '<path d="M24 24V5m0 19L8 14m16 10 16-10M24 24 9 36m15-12 15 12M24 24v19" fill="none"/><circle cx="24" cy="24" r="6"' + J + '/><circle cx="8" cy="14" r="3"' + RO + '/><circle cx="40" cy="14" r="3"' + BL + '/><circle cx="24" cy="5" r="3"' + VE + '/>',
  photo: '<path d="M5 15h10l4-6h10l4 6h10v25H5z"' + CR + '/><circle cx="24" cy="27" r="8"' + BL + '/>', 'appelle-grue': '<path d="M10 44V6h30M10 16l10-10M34 6v16" fill="none"/><path d="M26 22h16v10H26z"' + J + '/>', charge: '<path d="M6 22h24v20H6z"' + J + '/><path d="M36 8v16m-8-8h16" stroke-width="5"/>', decharge: '<path d="M6 22h24v20H6z"' + J + '/><path d="M28 14h16" stroke-width="5"/>',
  decroche: '<rect x="3" y="18" width="16" height="12" rx="6"' + CR + '/><rect x="29" y="18" width="16" height="12" rx="6"' + CR + '/><path d="M24 8v6m0 20v6" fill="none"/>', attelle: '<rect x="6" y="18" width="21" height="12" rx="6"' + CR + '/><rect x="21" y="18" width="21" height="12" rx="6" fill="none"/>', tourner: fleche('M38 18A16 16 0 1 0 40 26M40 7v12H28'),
  souffler: '<path d="M4 16h26c8 0 8-10 0-9M4 26h34c9 0 9 12 0 11M4 36h18" fill="none"/>', relais: '<circle cx="8" cy="36" r="6"' + RO + '/><circle cx="40" cy="12" r="6"' + VE + '/><path d="M10 31q8 14 18-4t10-10" fill="none"/>', hasard: '<rect x="8" y="8" width="32" height="32" rx="7"' + CR + '/><circle cx="17" cy="17" r="3"' + NU + '/><circle cx="24" cy="24" r="3"' + NU + '/><circle cx="31" cy="31" r="3"' + NU + '/>',
  remise: '<ellipse cx="24" cy="24" rx="12" ry="17"' + CR + '/><path d="M14 36 34 12" fill="none"/>', demarrer: '<path d="M12 5h24M12 43h24M15 5c0 12 8 14 9 19-1 5-9 7-9 19h18c0-12-8-14-9-19 1-5 9-7 9-19z"' + J + '/>', cocher: '<path d="M7 7h34v34H7z"' + CR + '/><path d="M13 25l8 9 15-19" fill="none" stroke="#2f8a3d" stroke-width="6"/>', decocher: '<path d="M7 7h34v34H7z"' + CR + '/>',
  'train-est': loco, 'wagon-est': '<path d="M5 14h38v18H5z"' + BL + '/>' + roue(14, 35, 5) + roue(34, 35, 5), vide: '<path d="M8 18h32v22H8z" fill="none"/><path d="M8 18l6-8h20l6 8" fill="none"/>', memoire: '<path d="M6 8h36v30H6z"' + F('#4b5563') + '/><path d="M14 24l7 7 13-14" stroke="#fff4da" fill="none"/>', 'voie-libre': '<path d="M14 44 20 4m14 40L28 4M17 34h14M19 22h10M20 12h8" fill="none"/>', 'chat-dort': '<path d="M8 40c-4-22 26-30 34-12 4 10-4 12-8 12z"' + J + '/><path d="M26 8h9l-9 9h9" fill="none"/>', quelque: '<path d="M10 10h28v28H10z"' + CR + '/><path d="M24 17v14m-7-7h14" stroke-width="5"/>',
};
const ALIAS = { jour: 'jour', nuit: 'nuit', charge: 'charge', compteur: 'compte', 'aiguille-a': 'aiguille', 'une-fois-sur': 'hasard', 'au-plus': 'bille', apres: 'demarrer' };
const svg = (id, n) => '<svg class="gc-d" viewBox="0 0 48 48" width="' + (n || 36) + '" height="' + (n || 36) + '">' + (D[id] || D[ALIAS[id]] || D.quelque) + '</svg>';
X.dessin = svg;

const CSS = `
.gc-d{stroke:#2a1c2e;stroke-width:2.6;stroke-linejoin:round;stroke-linecap:round;fill:none;flex:none;width:auto;height:auto}
svg.gc-d{width:36px;height:36px}
#gc-fils{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:3}
#gc-badges{position:fixed;inset:0;pointer-events:none;z-index:4}
.gc-badge{position:absolute;transform:translate(-50%,-100%);pointer-events:auto;min-width:44px;min-height:44px;background:none;border:0;box-shadow:none;cursor:pointer;display:flex;align-items:flex-end;justify-content:center;padding:0}
.gc-badge span{display:block;background:#fff4da;border:2.5px solid #2a1c2e;border-radius:12px 12px 12px 3px;padding:1px 5px;font:800 13px/1.3 system-ui}
#gc-voile{position:fixed;inset:0;z-index:4;display:none;touch-action:none}
#gc-panneau{position:fixed;left:50%;transform:translateX(-50%);bottom:max(10px,env(safe-area-inset-bottom));z-index:8;display:none;flex-direction:column;gap:6px;background:#fff4daf5;border:3px solid #2a1c2e;border-radius:20px;padding:8px 12px 10px;max-width:min(760px,calc(100vw - 24px));max-height:min(58vh,440px);overflow:auto;touch-action:pan-y;color:#2a1c2e;font:700 14px/1.25 "Nunito","Trebuchet MS",system-ui,sans-serif}
#gc-panneau.vu{display:flex}
.gc-rang{display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:center}
.gc-titre{position:sticky;top:-8px;background:#fff4da;z-index:1;flex:none;display:flex;align-items:center;gap:8px;font-size:15px}
.gc-titre b{flex:1;text-align:center}
#gc-panneau button{min-height:44px;min-width:44px}
.gc-choix{flex-direction:column;gap:0!important;padding:3px 6px;min-width:74px!important;max-width:104px;font-size:11.5px;line-height:1.1}
.gc-phrase{font-size:15px;text-align:center}
.gc-manque{color:#a8322a;text-align:center;font-size:13px}
.gc-ex{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:6px;width:min(720px,calc(100vw - 56px))}
.gc-ex button{flex-direction:column;gap:2px!important;padding:5px}
.gc-ex small{font-weight:600;font-size:11px;line-height:1.15}
body.gc-pose #bas,body.gc-pose #brosses,body.gc-pose #caisse,body.gc-pose #lieux,body.gc-pose #selection{display:none!important}
.gc-bouton{width:auto!important;padding:0 10px 0 6px;gap:3px}
@media (max-height:460px){#gc-panneau{max-height:64vh;padding:5px 8px}.gc-choix{min-width:64px!important;font-size:10.5px}svg.gc-d{width:30px;height:30px}.gc-bouton span{display:none}}
`;

/* ───────── le monde en mots et en points ───────── */
const catal = () => GR.catalogue;
const info = (liste, id) => (catal()[liste].find(q => q.id === id) || { nom: id });
let parId = null;
const piece = (m) => { if (!parId) { parId = {}; for (const p of catal().pieces) parId[p.id] = p; } return parId[m]; };
const ROLE_NOM = { rue: 'toutes les fenêtres', train: 'le train', pedale: 'une pédale', aiguillage: 'un aiguillage', barriere: 'la barrière', cloche: 'la cloche', phare: 'le phare', mortier: 'le mortier', fanfare: 'la fanfare', gare: 'la gare', elan: 'le rail à élan', quai: 'le quai', pont: 'le pont', plume: 'la plume', theiere: 'la théière', mairie: 'la mairie', compteur: 'le compteur', minuteur: 'le minuteur', depot: 'le dépôt' };
function nom(ou) {
  if (ou === null || ou === undefined) return '';
  if (M.objets[ou]) return (piece(M.objets[ou].modele) || { nom: 'la pièce' }).nom;
  if (M.noeuds[ou]) return 'l’aiguillage';
  if (M.voies[ou]) return (piece(M.voies[ou].genre) || { nom: 'la voie' }).nom;
  if (M.trains[ou]) return M.trains[ou].nom || 'ce train';
  return ROLE_NOM[ou] || (piece(ou) || { nom: 'une pièce enlevée' }).nom;
}
function point(ou) {
  if (ou === null || ou === undefined || ou === 'rue' || ou === 'train') return null;
  const k = GR.cartes.cibles(M, ou)[0]; if (!k) return null;
  const o = M.objets[k]; if (o) { const p = piece(o.modele); return { x: o.x, y: o.y + Math.min(16, p ? p.taille[2] : 8), z: o.z }; }
  const n = M.noeuds[k]; if (n && n.position) return { x: n.position[0], y: n.position[1] + 4, z: n.position[2] };
  if (M.voies[k]) { const c = GR.voies.courbe(M, k), q = c.en(c.longueur / 2, {}); return { x: q.x, y: q.y + 8, z: q.z }; }
  const t = R.trains[k]; if (t && t.vehicules[0] && t.vehicules[0].etat !== 'range') { const v = t.vehicules[0]; return { x: v.x, y: v.y + 9, z: v.z }; }
  return null;
}
const ecran = (p) => { if (!p) return null; const q = V.projeter(p.x, p.y, p.z); if (!q) return null; const r = $('gr-toile').getBoundingClientRect(); return { x: q.x + r.left, y: q.y + r.top }; };
const phrase = (c) => {
  const q = c.quand, a = c.alors.map(x => info('actions', x.t).nom + (x.ou && x.ou !== 'train' ? ' (' + nom(x.ou) + ')' : x.ou === 'train' ? ' (le train)' : '') + (x.delai ? ' après ' + Math.round(x.delai) + ' s' : ''));
  const si = (c.si || []).map(s => info('conditions', s.t).nom);
  return 'Quand ' + info('declencheurs', q.t).nom + (q.ou ? ' (' + nom(q.ou) + ')' : '') + (si.length ? ', ' + si.join(' et ') : '') + ' : ' + a.join(', puis ') + '.';
};

/* ───────── le panneau ───────── */
function ouvrir(titre, retour) {
  panneau.innerHTML = ''; panneau.classList.add('vu');
  const t = el('div', 'gc-titre', '', panneau);
  if (retour) el('button', 'rond', '‹', t).onclick = retour;
  el('b', '', titre, t);
  el('button', 'rond', '✕', t).onclick = fermer;
  return panneau;
}
function fermer() { panneau.classList.remove('vu'); pose = null; ouverte = null; voile.style.display = 'none'; d.body.classList.remove('gc-pose'); if (V.surligner) V.surligner(null); }
X.fermer = fermer;
const rang = (p) => el('div', 'gc-rang', '', p || panneau);
function choix(r, dessin, texte, f, actif) { const b = el('button', 'gros gc-choix' + (actif ? ' actif' : ''), svg(dessin) + '<span>' + texte + '</span>', r); b.onclick = f; return b; }
const bouton = (r, texte, f) => { const b = el('button', 'gros', texte, r); b.onclick = f; return b; };

/* ───────── poser une carte : le déclencheur, son « Quand », la cible, l'action, essayer ───────── */
const QUAND_TRAIN = ['siffle', 'deraille', 'choc', 'envol', 'atterrit'], FAIT_TRAIN = ['arrete', 'repart', 'ralentit', 'accelere', 'demi-tour', 'siffle', 'fumee', 'charge', 'decharge', 'decroche', 'attelle'];
const SANS_PIECE = ['nuit', 'jour', 'siffle', 'deraille', 'choc', 'pluie', 'heure', 'saison', 'chat'];
const visible = (liste, ids) => ids.filter(id => info(liste, id).etage <= etage);
function viser(x, y) { // ce qui est sous le doigt, avec de la marge
  let m = null; const voir = (id, p, bonus) => { const e = ecran(p); if (!e) return; const di = Math.hypot(e.x - x, e.y - y) - (bonus || 0); if (di < 56 && (!m || di < m.d)) m = { id, d: di }; };
  for (const k in M.objets) { const o = M.objets[k], p = piece(o.modele); if (!p) continue; voir(k, { x: o.x, y: o.y + p.taille[2] * .4, z: o.z }, p.quand.length || p.actions.length ? 14 : -20); }
  for (const k in M.noeuds) if (M.noeuds[k].genre === 'aiguille') voir(k, point(k), 10);
  for (const k in M.voies) if (piece(M.voies[k].genre)) voir(k, point(k), 0);
  for (const k in R.trains) voir(k, point(k), 6);
  return m && m.id;
}
const quandDe = (id) => { if (M.noeuds[id]) return ['aiguille', 'touche']; if (M.trains[id]) return QUAND_TRAIN; const p = piece((M.objets[id] || M.voies[id] || {}).modele || (M.voies[id] || {}).genre); const l = p ? p.quand.slice() : []; if (M.objets[id] && l.indexOf('passe') < 0) l.push('passe'); if (l.indexOf('touche') < 0) l.push('touche'); return l; };
const faitDe = (id) => { if (M.noeuds[id]) return ['aiguille', 'hasard']; if (M.trains[id]) return FAIT_TRAIN; const p = piece((M.objets[id] || {}).modele || (M.voies[id] || {}).genre); return p ? p.actions : []; };
function occuper(titre, retour) { d.body.classList.add('gc-pose'); voile.style.display = 'block'; return ouvrir(titre, retour); }
function etapeDeclencheur(ajout) {
  pose = { etape: 'quoi', ajout }; occuper('1. Touche ce qui va déclencher');
  const r = rang(); el('span', '', 'ou bien :', r);
  for (const t of visible('declencheurs', SANS_PIECE)) choix(r, t, info('declencheurs', t).nom, () => { pose.quand = { t, ou: null }; if (t === 'heure') pose.quand.v = 18; etapeCible(); });
}
function etapeQuand(id) {
  pose = Object.assign(pose || {}, { etape: 'quand', de: id }); if (V.surligner) V.surligner(M.objets[id] ? id : null);
  occuper('2. ' + nom(id) + ' : quand ?', () => etapeDeclencheur()); const r = rang();
  for (const t of visible('declencheurs', quandDe(id))) choix(r, t, info('declencheurs', t).nom, () => { pose.quand = { t, ou: id }; if (t === 'compte') pose.quand.v = 3; if (t === 'heure') pose.quand.v = 18; etapeCible(); });
}
function etapeCible() {
  pose.etape = 'cible'; const ajout = pose.ajout; occuper('3. Touche ce qui va obéir', () => ajout ? ouvrirCarte(ajout) : etapeDeclencheur());
  const r = rang(); el('span', '', 'ou bien :', r);
  choix(r, 'arrive', 'le train', () => etapeAction('train')); choix(r, 'lumiere', 'les fenêtres', () => etapeAction('rue'));
  choix(r, 'nuit', 'le ciel', () => etapeAction('ciel'));
}
function etapeAction(ou) {
  pose.etape = 'action'; pose.vers = ou; occuper('4. ' + (ou === 'ciel' ? 'Le ciel' : nom(ou)) + ' : que faire ?', etapeCible);
  const l = ou === 'train' ? FAIT_TRAIN : ou === 'rue' ? ['lumiere'] : ou === 'ciel' ? ['nuit', 'jour'] : faitDe(ou), bons = ou === 'ciel' ? l : visible('actions', l);
  if (!bons.length) el('div', 'gc-manque', etage < 3 && l.length ? 'Cela se commande à l’étage « Je dirige ».' : 'Cette pièce ne sait rien faire : touche-en une autre.', panneau);
  const r = rang();
  for (const t of bons) choix(r, t, info('actions', t).nom, () => {
    const a = { t, ou: ou === 'ciel' ? null : ou }; if (t === 'aiguille') a.v = 'alterner';
    if (pose.ajout) { const c = M.cartes.find(k => k.id === pose.ajout); if (c && c.alors.length < 6) M.faire({ op: 'carte=', id: c.id, champs: { alors: c.alors.concat([Object.assign(a, { delai: 1 })]) } }); const id = pose.ajout; fermer(); return ouvrirCarte(id); }
    const res = M.faire({ op: 'carte+', carte: { nom: 'Ta carte : ' + info('actions', a.t).nom, quand: pose.quand, si: [], alors: [a], etage } }); fermer(); ouvrirCarte(res.id); if (P.jouer) P.jouer('pose');
  });
}
function choisirPiece(id) {
  if (!pose) return;
  if (pose.etape === 'quoi' || pose.etape === 'quand') { etapeQuand(id); return; }
  etapeAction(id);
}

/* ───────── une carte ouverte ───────── */
function ouvrirCarte(id) {
  const c = M.cartes.find(k => k.id === id); if (!c) return fermer();
  d.body.classList.remove('gc-pose'); voile.style.display = 'none'; pose = null; ouverte = id;
  ouvrir(c.nom || 'Ta carte', M.cartes.length > 1 ? liste : null);
  const maj = (champs) => { M.faire({ op: 'carte=', id, champs }); ouvrirCarte(id); };
  const l = rang(); choix(l, c.quand.t, (c.quand.ou ? nom(c.quand.ou) : info('declencheurs', c.quand.t).nom) + (c.quand.v !== undefined ? ' ' + c.quand.v : ''), () => {
    if (c.quand.v === undefined || etage < 2) return; const v = c.quand.t === 'heure' ? (c.quand.v + 3) % 24 : c.quand.t === 'compte' ? c.quand.v % 9 + 1 : c.quand.v; maj({ quand: Object.assign({}, c.quand, { v }) });
  });
  for (const s of c.si || []) { el('span', '', 'si', l); choix(l, s.t, info('conditions', s.t).nom, () => { if (etage === 3) maj({ si: c.si.filter(x => x !== s) }); }); }
  el('span', '', '→', l);
  c.alors.forEach((a, i) => {
    const b = el('div', 'gc-rang', '', l); b.style.flexDirection = 'column';
    choix(b, a.t, a.ou ? nom(a.ou) : info('actions', a.t).nom, () => { if (etage === 3 && c.alors.length > 1) maj({ alors: c.alors.filter((x, j) => j !== i) }); });
    if (etage === 3) { const s = el('input', '', null, b); s.type = 'range'; s.min = 0; s.max = 20; s.step = 1; s.value = a.delai || 0; s.style.width = '96px'; s.style.height = '44px'; s.setAttribute('aria-label', 'Le sablier'); const t = el('small', '', svg('demarrer', 18) + (a.delai || 0) + ' s', b);
      s.oninput = () => { t.innerHTML = svg('demarrer', 18) + s.value + ' s'; }; s.onchange = () => maj({ alors: c.alors.map((x, j) => j === i ? Object.assign({}, x, { delai: +s.value }) : x) }); }
  });
  el('div', 'gc-phrase', phrase(c), panneau);
  const E = C.etats[id]; if (E && E.manque) el('div', 'gc-manque', E.manque, panneau); else if (E && E.attend) el('div', 'gc-manque', 'J’attends que la voie soit libre…', panneau);
  const r = rang();
  bouton(r, '▶ Essayer', () => { C.essayer(id); if (P.jouer) P.jouer('clic'); setTimeout(() => { if (ouverte === id) ouvrirCarte(id); }, 900); });
  bouton(r, 'Retirer la carte', () => { M.faire({ op: 'carte-', id }); fermer(); });
  if (etage === 3) {
    if ((c.si || []).length < 3) bouton(r, '+ Seulement si', () => conditions(id));
    if (c.alors.length < 6) bouton(r, '+ et alors', () => { pose = { etape: 'cible', ajout: id, quand: c.quand }; etapeCible(); });
  }
  if (etage >= 2) bouton(r, '+ Nouvelle carte', () => etapeDeclencheur());
  X.ouverte = id;
}
X.ouvrirCarte = ouvrirCarte;
function conditions(id) {
  const c = M.cartes.find(k => k.id === id); ouvrir('Seulement si…', () => ouvrirCarte(id)); const r = rang();
  const t0 = Object.keys(M.trains)[0], defaut = { 'train-est': { v: t0 }, 'wagon-est': { v: 'voyageurs' }, compteur: { ou: 'compteur', v: 3 }, 'aiguille-a': { v: 1 }, memoire: { ou: 'ardoise' }, 'voie-libre': { ou: c.alors[0].ou }, 'chat-dort': { v: true }, 'une-fois-sur': { v: 3 }, 'au-plus': { v: 3 }, apres: { v: 10 } };
  for (const q of catal().conditions) choix(r, q.id, q.nom, () => { M.faire({ op: 'carte=', id, champs: { si: (c.si || []).concat([Object.assign({ t: q.id }, defaut[q.id])]) } }); ouvrirCarte(id); });
}
function liste() {
  ouverte = null; ouvrir('Mes cartes');
  const r = rang(); bouton(r, '+ Nouvelle carte', () => etapeDeclencheur()); bouton(r, 'Des idées toutes prêtes', etagere); if (etage === 3) bouton(r, 'Tableau des départs', departs);
  if (!M.cartes.length) el('div', 'gc-phrase', 'Aucune carte : tout marche déjà tout seul.', panneau);
  M.cartes.forEach((c) => { const b = el('button', 'gros', svg(c.quand.t, 28) + '→' + c.alors.map(a => svg(a.t, 28)).join('') + '<span>' + (c.nom || phrase(c)) + '</span>', panneau); b.style.justifyContent = 'flex-start'; b.onclick = () => ouvrirCarte(c.id); });
}
X.liste = liste;

/* ───────── l'étagère des douze exemples ───────── */
function poserExemple(e) {
  const liens = {}; let voie = null;
  for (const id in M.voies) { const c = GR.voies.courbe(M, id); if (c && (!voie || c.longueur > voie.L)) voie = { id, c, L: c.longueur }; }
  let k = 0;
  for (const r of GR.cartes.roles(e)) {
    const l = GR.cartes.cibles(M, r); if (l.length) { liens[r] = l.find(q => R.points[q]) || l[0]; continue; }
    if (r === 'aiguillage') return P.toast('Il faut d’abord un aiguillage : dessine une voie qui part d’une autre.');
    if (r === 'compteur' || r === 'minuteur') continue;
    const modele = (GR.cartes.ROLES[r] || [r])[0];
    if (!voie) return P.toast('Pose d’abord une voie.');
    const q = voie.c.en(voie.L * (.18 + .21 * k++) % voie.L, {}), surVoie = /^(pedale|passage|gare|elan|pont-levis|plume)$/.test(modele), x = surVoie ? q.x : q.x - q.tz * 14, z = surVoie ? q.z : q.z + q.tx * 14;
    const sup = GR.supportSous(M, x, q.y + 2, z, 2), res = M.faire({ op: 'objet+', objet: { modele, support: sup ? sup.id : 'table', x, y: sup ? GR.hauteurSol(M, sup.id, x, z) : q.y, z, ry: Math.atan2(-q.tz, q.tx), ech: 1 } });
    if (res.ok) liens[r] = res.id;
  }
  const res = M.faire({ op: 'carte+', carte: GR.cartes.depuis(e, liens) }); if (res.ok) { if (P.jouer) P.jouer('pose'); ouvrirCarte(res.id); }
}
function etagere() {
  ouverte = null; ouvrir('Des idées toutes prêtes', liste); const g = el('div', 'gc-ex', '', panneau);
  for (const e of catal().cartesExemples) { const b = el('button', 'gros', '<div>' + svg(e.quand.t, 30) + ' → ' + e.alors.slice(0, 3).map(a => svg(a.t, 30)).join('') + '</div><b>' + e.nom + '</b><small>' + e.texte + '</small>', g); b.onclick = () => poserExemple(e); }
}
X.etagere = etagere;

/* ───────── le tableau des départs (étage 3) ───────── */
function departs() {
  ouverte = null; ouvrir('Tableau des départs', liste);
  const gares = GR.cartes.cibles(M, 'gare');
  if (!gares.length) return el('div', 'gc-phrase', 'Pose d’abord un quai de gare.', panneau);
  for (const t in M.trains) {
    const r = rang(), de = (genre) => M.cartes.find(c => c.tableau === t + ':' + genre);
    const a = de('attente'), h = de('heure'), ig = a ? Math.max(0, gares.indexOf(a.quand.ou)) : 0, att = a ? a.alors[0].v : 0, hv = h ? h.quand.v : null;
    el('b', '', svg('train-est', 30) + (M.trains[t].nom || 'Train'), r);
    const ecrire = (genre, carte) => { const v = de(genre); if (v) M.faire({ op: 'carte-', id: v.id }); if (carte) M.faire({ op: 'carte+', carte: Object.assign(carte, { tableau: t + ':' + genre, etage: 3, nom: (M.trains[t].nom || 'Train') + (genre === 'heure' ? ', départ' : ', arrêt') }) }); departs(); };
    const attendre = (g, s) => ecrire('attente', s ? { quand: { t: 'arrive', ou: gares[g] }, si: [{ t: 'train-est', v: t }], alors: [{ t: 'arrete', ou: t, v: s }] } : null);
    bouton(r, svg('arrive', 24) + 'Gare ' + (ig + 1), () => attendre((ig + 1) % gares.length, att || 6));
    bouton(r, svg('demarrer', 24) + (att ? att + ' s' : 'comme d’habitude'), () => attendre(ig, att === 0 ? 6 : att === 6 ? 15 : att === 15 ? 40 : 0));
    bouton(r, svg('heure', 24) + (hv === null ? 'sans horaire' : 'part à ' + hv + ' h'), () => { const n = hv === null ? 8 : hv === 8 ? 12 : hv === 12 ? 18 : null; ecrire('heure', n === null ? null : { quand: { t: 'heure', ou: null, v: n }, si: [], alors: [{ t: 'repart', ou: t }, { t: 'siffle', ou: t }] }); });
  }
}
X.departs = departs;

/* ───────── les trois étages ───────── */
function crans() {
  const E = $('etages'); if (!E) return;
  [...E.children].forEach((b, i) => { b.classList.toggle('actif', i + 1 === etage); b.classList.remove('gris'); const s = b.querySelector('i'); if (s) s.remove(); b.onclick = () => X.etage(i + 1); });
}
X.etage = (n) => {
  etage = n; try { G.localStorage.setItem('voyages.grenier.etage', n); } catch (e) { /* */ }
  crans(); const b = $('gc-carte'); if (b) b.style.display = n > 1 ? '' : 'none';
  if (n === 1 && !ouverte) fermer(); else if (ouverte) ouvrirCarte(ouverte);
};
X.poser = () => etapeDeclencheur();

/* ───────── badges et ficelles, suivis à l'image ───────── */
const marques = new Map(); let dernier = 0;
function suivre(t) {
  G.requestAnimationFrame(suivre);
  if (t - dernier < 33) return; dernier = t;
  const vus = new Set();
  if (!d.body.classList.contains('gc-pose') && !($('depot') && $('depot').classList.contains('vu'))) for (const k of C.obeissants()) {
    const p = ecran(point(k)); if (!p) continue; vus.add(k);
    let b = marques.get(k); if (!b) { b = el('button', 'gc-badge', '<span></span>', badges); b.onclick = () => { const l = C.cartesDe(k); if (l.length) ouvrirCarte(l[0].id); }; marques.set(k, b); }
    b.style.left = p.x + 'px'; b.style.top = p.y + 'px';
    const o = M.objets[k], txt = o && o.modele === 'compteur' ? '<b>' + C.compteur(k) + '</b>' : '✦'; if (b.dataset.t !== txt) { b.dataset.t = txt; b.firstChild.innerHTML = txt; }
  }
  for (const [k, b] of marques) if (!vus.has(k)) { b.remove(); marques.delete(k); }
  let s = '';
  const fil = (de, vers, teinte) => { const a = ecran(de), b = ecran(vers); if (!a || !b) return; const creux = Math.min(90, 24 + Math.hypot(b.x - a.x, b.y - a.y) * .18), chemin = 'M' + a.x.toFixed(0) + ' ' + a.y.toFixed(0) + 'Q' + ((a.x + b.x) / 2).toFixed(0) + ' ' + (Math.max(a.y, b.y) + creux).toFixed(0) + ' ' + b.x.toFixed(0) + ' ' + b.y.toFixed(0);
    s += '<path d="' + chemin + '" stroke="#2a1c2e" stroke-width="7"/><path d="' + chemin + '" stroke="' + teinte + '" stroke-width="4"/><circle cx="' + a.x.toFixed(0) + '" cy="' + a.y.toFixed(0) + '" r="7" fill="' + teinte + '" stroke="#2a1c2e" stroke-width="2.5"/><circle cx="' + b.x.toFixed(0) + '" cy="' + b.y.toFixed(0) + '" r="10" fill="#fff4da" stroke="' + teinte + '" stroke-width="5"/>'; };
  const c = ouverte && M.cartes.find(k => k.id === ouverte);
  if (c) { const i = M.cartes.indexOf(c); c.alors.forEach((a, j) => fil(point(c.quand.ou), point(a.ou), TEINTES[(i + j) % TEINTES.length])); }
  else if (pose && pose.quand && pose.vers) fil(point(pose.quand.ou), point(pose.vers), TEINTES[M.cartes.length % TEINTES.length]);
  else if (pose && pose.quand && pose.quand.ou) { const a = ecran(point(pose.quand.ou)); if (a) s += '<circle cx="' + a.x + '" cy="' + a.y + '" r="24" stroke="#ffd23c" stroke-width="6" fill="none"/>'; }
  if (fils.dataset.s !== s) { fils.dataset.s = s; fils.innerHTML = s; }
}

/* ───────── les gestes ───────── */
function gestes() {
  const doigts = new Map(); let depart = null, ecart = 0;
  voile.addEventListener('pointerdown', (e) => { doigts.set(e.pointerId, { x: e.clientX, y: e.clientY }); depart = doigts.size === 1 ? { x: e.clientX, y: e.clientY, bouge: false } : null; ecart = 0; try { voile.setPointerCapture(e.pointerId); } catch (x) { /* */ } });
  voile.addEventListener('pointermove', (e) => {
    const q = doigts.get(e.pointerId); if (!q) return; const dx = e.clientX - q.x, dy = e.clientY - q.y; q.x = e.clientX; q.y = e.clientY;
    if (doigts.size === 2) { const [a, b] = [...doigts.values()], n = Math.hypot(a.x - b.x, a.y - b.y); if (ecart) V.camera.pincer(n / ecart, (a.x + b.x) / 2, (a.y + b.y) / 2); ecart = n; return; }
    if (depart && (depart.bouge || Math.hypot(e.clientX - depart.x, e.clientY - depart.y) > 10)) { depart.bouge = true; V.camera.tourner(dx, dy); }
  });
  const fin = (e) => { doigts.delete(e.pointerId); if (depart && !depart.bouge && e.type === 'pointerup') { const id = viser(e.clientX, e.clientY); if (id) choisirPiece(id); } depart = null; };
  voile.addEventListener('pointerup', fin); voile.addEventListener('pointercancel', fin);
  /* appui long sur une pièce, à n'importe quel étage : on propose, sans rien bloquer */
  let long = null; const annuler = () => { if (long) clearTimeout(long.t); long = null; };
  $('gr-toile').addEventListener('pointerdown', (e) => {
    annuler(); if (!e.isPrimary || pose || (GR.atelier && GR.atelier.outil !== 'main')) return;
    const x = e.clientX, y = e.clientY;
    long = { x, y, t: setTimeout(() => { long = null; const id = viser(x, y); if (id && !M.trains[id]) proposer(id); }, 650) };
  }, true);
  G.addEventListener('pointermove', (e) => { if (long && Math.hypot(e.clientX - long.x, e.clientY - long.y) > 10) annuler(); }, true);
  G.addEventListener('pointerdown', (e) => { if (!e.isPrimary) annuler(); }, true);
  G.addEventListener('pointerup', annuler, true); G.addEventListener('pointercancel', annuler, true);
  /* toucher une pièce déclenche ses cartes « je touche » */
  let tape = null;
  $('gr-toile').addEventListener('pointerdown', (e) => { tape = e.isPrimary && (!GR.atelier || GR.atelier.outil === 'main') ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; }, true);
  $('gr-toile').addEventListener('pointerup', (e) => { if (!tape || pose || performance.now() - tape.t > 400 || Math.hypot(e.clientX - tape.x, e.clientY - tape.y) > 10) return; const id = viser(e.clientX, e.clientY); if (id && M.cartes.some(c => c.quand.t === 'touche')) C.toucher(id); }, true);
}
function proposer(id) {
  const l = C.cartesDe(id); if (l.length) return ouvrirCarte(l[0].id);
  ouverte = null; ouvrir(nom(id)); d.body.classList.add('gc-pose'); el('div', 'gc-phrase', 'Tu veux que ça déclenche quelque chose ?', panneau); const r = rang();
  bouton(r, 'Oui, montre-moi', () => { if (etage < 2) X.etage(2); pose = {}; etapeQuand(id); });
  bouton(r, 'Non merci', fermer);
}
X.proposer = proposer;

/* ───────── branchement ───────── */
X.brancher = function (o) {
  if (X.C) return X.C;
  P = o.page || GR.page; M = o.M || P.M; R = o.R || P.R; V = o.V || P.V;
  C = X.C = GR.cartes(M, R, { sons: o.S || P.S || null, effets: o.effets || V.effets || null });
  el('style', '', CSS, d.head);
  couche = d.body;
  fils = d.createElementNS('http://www.w3.org/2000/svg', 'svg'); fils.id = 'gc-fils'; fils.setAttribute('fill', 'none'); fils.setAttribute('stroke-linecap', 'round'); couche.appendChild(fils);
  badges = el('div', '', '', couche); badges.id = 'gc-badges';
  voile = el('div', '', '', couche); voile.id = 'gc-voile';
  panneau = el('div', '', '', couche); panneau.id = 'gc-panneau';
  const haut = $('haut');
  if (haut) { const b = el('button', 'gc-bouton', svg('relais', 28) + '<span>Cartes</span>'); b.id = 'gc-carte'; b.setAttribute('aria-label', 'Les cartes'); b.onclick = () => panneau.classList.contains('vu') ? fermer() : M.cartes.length ? liste() : etapeDeclencheur(); haut.insertBefore(b, $('annuler')); b.style.width = 'auto'; }
  gestes();
  let n = 1; try { n = +G.localStorage.getItem('voyages.grenier.etage') || 1; } catch (e) { /* */ }
  X.etage(n); G.requestAnimationFrame(suivre);
  if (G.SOCLE && G.SOCLE.retour) G.SOCLE.retour.ajouter(() => { if (!panneau.classList.contains('vu')) return false; fermer(); return true; });
  return C;
};
const guette = setInterval(() => { const p = GR.page; if (p && p.ouvert && p.M && p.R && p.V && GR.cartes && GR.catalogue) { clearInterval(guette); try { X.brancher({ page: p }); } catch (e) { console.error(e); X.erreur = e; } } }, 300);
})(typeof window !== 'undefined' ? window : globalThis);
