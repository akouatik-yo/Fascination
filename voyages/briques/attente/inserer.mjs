/* Voyages · attente : pose l'écran d'attente en tête d'une page déjà assemblée.
     inserer(html, fiche, { src | code, poids })  → page avec l'écran, les scripts du module mis de côté (ils partent après la première image)
     retirer(html)                               → la page d'origine
     fiche(module, adresse)                      → AT_FICHE d'un module (adresse(chemin relatif à briques/attente) → URL), ou null
   Employé par outils/app/assembler-app.mjs (l'application) et autonomes.mjs (les fichiers autonomes). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ICI = path.dirname(fileURLToPath(import.meta.url));
const lire = (f) => fs.readFileSync(path.join(ICI, f), 'utf8');
const existe = (f) => fs.existsSync(path.join(ICI, f));
export const PISTES = () => JSON.parse(lire('pistes.json'));

/* la porte d'un module (portes.json), ou null : ancien écran (mode « image ») ou module sans écran */
export function porte(module) {
  if (!existe('portes.json') || !existe('portes/fiches.json')) return null;
  const J = JSON.parse(lire('portes.json')), G = JSON.parse(lire('portes/fiches.json'));
  if (J.mode !== 'porte' || (J.images || []).includes(module) || (!J.modules[module] && !PISTES().modules[module])) return null;
  const id = [...(J.modules[module] || []), ...J.defaut].find((i) => G[i] && existe(`portes/${i}/fermee.webp`) && existe(`portes/${i}/lueur.webp`));
  return id ? { id, ...G[id] } : null;
}
export function choix(module) {
  const P = porte(module); if (P) return { M: PISTES().modules[module] || {}, porte: P };
  const J = PISTES(), M = J.modules[module]; if (!M) return null;
  const tailles = JSON.parse(lire('coureurs.json')), r = M.remplacant;
  /* le sien dès qu'il existe (piste relevée et image là), sinon celui du remplaçant */
  const decor = J.decors[M.decor] && existe(`images/at-${M.decor}.webp`) ? M.decor : r && r.decor;
  const coureur = tailles[M.coureur] ? M.coureur : r && r.coureur;
  if (!decor || !J.decors[decor] || !tailles[coureur]) return null;
  return { M, D: J.decors[decor], decor, coureur, taille: tailles[coureur] };
}
export function fiche(module, adresse) {
  const c = choix(module); if (!c) return null;
  const css = lire('attente.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n+/g, '\n');
  if (c.porte) {
    const { a_fermee, a_lueur, a_ouvre, a_monde, ...P } = c.porte, f = (n) => (existe(`portes/${P.id}/${n}.webp`) ? adresse(`portes/${P.id}/${n}.webp`) : null);
    return { module, porte: { ...P, fermee: f('fermee'), lueur: f('lueur'), ouvre: f('ouvre'), monde: f('monde') }, scenes: !!c.M.scenes, css };
  }
  return { module, petit: adresse(`images/petit/at-${c.decor}.webp`), image: adresse(`images/at-${c.decor}.webp`),
    co: { src: adresse(`images/co/${c.coureur}.webp`), w: c.taille[0], h: c.taille[1] },
    h: c.M.h, mode: c.M.mode, baille: c.M.baille, scenes: !!c.M.scenes, ...c.D, css };
}

/* les commentaires sont sautés ; « </script » est échappé dans tout contenu en ligne */
const BALISE = /<!--[\s\S]*?-->|<script\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/script\s*>/gi;
const attribut = (a, n) => { const m = new RegExp('(?:^|\\s)' + n + '\\s*=\\s*("([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i').exec(a); return m ? m[2] ?? m[3] ?? m[4] : null; };
const sansAttribut = (a, n) => a.replace(new RegExp('(^|\\s)' + n + '(\\s*=\\s*("[^"]*"|\'[^\']*\'|[^\\s>]+))?(?=\\s|$)', 'gi'), '$1');
const net = (a) => a.replace(/\s+/g, ' ').trim();
const DEBUT = '<!--voyages-attente-->', FIN = '<!--/voyages-attente-->';

export function retirer(html) {
  const i = html.indexOf(DEBUT), j = html.indexOf(FIN);
  if (i >= 0 && j > i) html = html.slice(0, i) + html.slice(j + FIN.length);
  return html.replace(BALISE, (tout, a, corps) => {
    if (a === undefined || attribut(a, 'type') !== 'voyages/apres') return tout;
    const src = attribut(a, 'data-src'), type = attribut(a, 'data-type');
    let r = a; for (const n of ['type', 'data-src', 'data-type', 'data-poids']) r = sansAttribut(r, n);
    r = [type ? `type="${type}"` : '', src !== null ? `src="${src}"` : '', net(r)].filter(Boolean).join(' ');
    return `<script${r ? ' ' + r : ''}>${corps}</script>`;
  });
}

export function inserer(html, f, { src = null, code = null, poids = () => 0 } = {}) {
  html = retirer(html).replace(BALISE, (tout, a, corps) => {
    if (a === undefined) return tout;
    const type = (attribut(a, 'type') || '').toLowerCase();
    if (type && type !== 'module' && !/^(text|application)\/(x-)?(java|ecma)script$/.test(type)) return tout;
    const source = attribut(a, 'src');
    let r = a; for (const n of ['type', 'src', 'defer', 'async']) r = sansAttribut(r, n);
    const p = Math.max(1, Math.round(source !== null ? poids(source) || 1000 : corps.length));
    r = ['type="voyages/apres"', type === 'module' ? 'data-type="module"' : '', source !== null ? `data-src="${source}"` : '', `data-poids="${p}"`, net(r)].filter(Boolean).join(' ');
    return `<script ${r}>${corps}</script>`;
  });
  const donnees = JSON.stringify(f).replace(/</g, '\\u003c');
  const brique = src ? `<script src="${src}"></script>` : `<script>\n${code.replace(/<\/script/gi, '<\\/script')}\n</script>`;
  /* les fichiers du module sont lus pendant que la première image se peint : rien n'est exécuté avant. La porte passe devant eux. */
  const porte_ = src && f.porte ? [f.porte.fermee, f.porte.lueur].map((x) => `<link rel="preload" as="image" fetchpriority="high" href="${x}">`).join('') : '';
  const avance = src ? [...html.matchAll(/<script type="voyages\/apres"(?![^>]*data-type)[^>]*? data-src="([^"]+)"/g)].map((x) => `<link rel="preload" as="script" href="${x[1]}">`).join('') : '';
  const bloc = `${DEBUT}<script>window.AT_FICHE=${donnees};</script>${porte_}${brique}${avance}${FIN}`;
  /* après la déclaration du jeu de caractères (qui doit rester dans le premier kilo-octet), avant tout le reste */
  const m = /<meta\b[^>]*charset[^>]*>/i.exec(html) || /<head[^>]*>/i.exec(html) || /<html[^>]*>/i.exec(html) || /<!doctype[^>]*>/i.exec(html);
  const i = m ? m.index + m[0].length : 0;
  return html.slice(0, i) + bloc + html.slice(i);
}
