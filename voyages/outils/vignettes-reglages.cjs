/* Réglages des captures (voir vignettes.cjs), par « module » puis « module/scène » :
   attente (ms avant la capture), entree (ms après l'ouverture), neuf (rouvrir la page), aller (autre identifiant, ou false),
   js (code dans la page), oeil (false : garder les panneaux), gestes (avant l'attente), pendant (juste avant la capture), css, cadre ([x, y, largeur] en 16:10), avantPage. */
const R = module.exports = {};
/* les défis du grenier rechargent la page */
for (let i = 1; i <= 20; i++) R['grenier/d' + String(i).padStart(2, '0')] = { neuf: true, recharge: 2500 };

const trait = (x1, y1, x2, y2) => ['glisse', x1, y1, x2, y2];
const cliquer = (texte, sauf) => ['js', `[...document.querySelectorAll('button')].filter((b) => b.textContent.includes(${JSON.stringify(texte)})).slice(0, 1).forEach((b) => b.click())`];
const zoom = (f) => `window.MENU.courant.cfg.vue.zoom && (window.MENU.courant.cfg.vue.zoom.faire || window.MENU.courant.cfg.vue.zoom)(${f})`;

/* les informations que l'œil laisse en place */
R['arachnofolies'] = { css: '#ar-ui,#ar-tiroir,#ar-toast{display:none!important}' };
R['badaboum'] = { css: '.bf-main,.bf-bulle{display:none!important}' };
R['cymatique'] = { css: '.cy-bulle{display:none!important}' };
R['fourmiliere'] = { css: '#fo-ui{display:none!important}', js: zoom(2.2), attente: 9000 };

/* le phare : les lampes éteintes. Aucune ombre de la sculpture (surprise) */
R['phare/lanterne'] = { js: 'const e = window.PH.vues.lanterne.etat; e.eteinte = [true, true, true]; e.sale = true;', attente: 7000 };

/* le son : on répond au carton du micro, on lance l'écoute */
for (const id of ['atelier', 'clavier', 'observatoire', 'regie', 'salle']) R['resonance/' + id] = { neuf: true, pendant: [cliquer('Jouer sans'), ['attendre', 5000]] };

/* l'aquarelle : des feuilles blanches ne disent rien, on y peint (un geste différent par feuille) */
const rond = (cx, cy, r) => { const p = []; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, b = (i + 1) / 12 * 6.283; p.push(trait(cx + r * Math.cos(a), cy + r * 1.5 * Math.sin(a), cx + r * Math.cos(b), cy + r * 1.5 * Math.sin(b))); } return p; };
R['aquareve/blank'] = { neuf: true, gestes: [...rond(0.5, 0.5, 0.16), trait(0.5, 0.5, 0.52, 0.52)], attente: 3000 };
R['aquareve/sky'] = { neuf: true, gestes: [trait(0.1, 0.15, 0.9, 0.18), trait(0.9, 0.24, 0.1, 0.28), trait(0.1, 0.34, 0.9, 0.36)], attente: 3000 };
R['aquareve/isle'] = { neuf: true, gestes: [trait(0.25, 0.72, 0.75, 0.74), trait(0.35, 0.66, 0.65, 0.65), trait(0.42, 0.58, 0.56, 0.56)], attente: 3000 };
R['aquareve/contempler'] = { neuf: true, gestes: [trait(0.15, 0.8, 0.45, 0.25), trait(0.45, 0.25, 0.65, 0.65), trait(0.65, 0.65, 0.85, 0.35)], attente: 3000 };
R['aquareve/chutes'] = { neuf: true, attente: 4000, gestes: [['attendre', 1500], trait(0.15, 0.4, 0.3, 0.75), trait(0.43, 0.4, 0.58, 0.75), trait(0.72, 0.4, 0.87, 0.75)] };

/* le bassin en coupe, de plus loin : on voit le fond qui change d'une scène à l'autre */
for (const id of ['barre', 'digue', 'marche', 'pente-20', 'pente-5', 'pente-50', 'plat', 'plongeante']) R['eau/bassin-' + id] = { neuf: true, js: zoom(0.45), attente: 11000 };

/* l'orage : on touche le ciel et le sol, on prend l'éclair */
const eclairs = { attente: 16000, rafale: [[0.3, 0.3], [0.62, 0.78], [0.72, 0.25], [0.4, 0.8]] };
for (const id of ['a0-0', 'a1-0', 'a3-0', 'a3-1', 'a3-2', 'a6-0', 'a6-1', 'a6-2', 'a6-3', 'a6-4', 'a6-5']) R['egide/' + id] = eclairs;
for (const id of ['a6-1', 'a6-3', 'a6-4', 'a6-5']) R['nimbus/' + id] = eclairs;

/* ce qui demande du temps */
for (const id of ['graveur/bal', 'graveur/pendules', 'mycelium/colonisation', 'mycelium/combat']) R[id] = { attente: 40000 };
for (const id of ['lucioles/arbre', 'lucioles/chemin']) R[id] = { attente: 30000 };
R['chaos/turing'] = { attente: 30000 };
R['refuge/desert'] = R['refuge/foret'] = { neuf: true, attente: 20000 };

R['auberge/bal'] = { neuf: true, pendant: [['attendre', 1500], ['js', "const b = [...document.querySelectorAll('button')].find((x) => x.textContent === 'Commencer le bal'); b && b.click()"], ['attendre', 12000]] };
R['resonance/spectacle'] = { cadre: [0.04, 0.22, 0.46] };
R['bulles/geantes'] = { neuf: true, gestes: [trait(0.25, 0.45, 0.75, 0.4)], attente: 1200 };
R['lumiere/console'] = { neuf: true, oeil: false };
R['herbier/jeux'] = { pendant: [cliquer('La branche qui manque'), ['attendre', 5000]] };
for (const id of ['chou', 'flamme', 'fougere', 'papier']) R['herbier/' + id] = { cadre: [0.08, 0, 0.84], attente: 8000 };

R['sillage'] = { neuf: true, gestes: [['tap', 0.5, 0.397]], attente: 9000, cadre: [0.224, 0.122, 0.552] };
R['fourmiliere/pont'] = { js: '', attente: 12000 };
R['egide/a1-0'] = { attente: 8000, rafale: null, css: '' };
R['arachnofolies/harpe'] = R['arachnofolies/ecoute'] = { oeil: false, css: '#ar-legende,#ar-toast{display:none!important}' };
R['resonance/observatoire'] = { neuf: true, cadre: [0, 0, 0.66], pendant: [cliquer('Jouer sans'), ['attendre', 5000]] };
R['graveur/pendules'] = { attente: 40000, cadre: [0.22, 0.2, 0.52] };
R['graveur/bal'] = { neuf: true, attente: 2500 };
R['refuge/desert'] = R['refuge/foret'] = { neuf: true, pendant: [['attendre', 3000], ['js', "const b = document.querySelector('#rf-voile [data-n=\\\"18\\\"]'); b && b.click()"], ['attendre', 30000]] };
