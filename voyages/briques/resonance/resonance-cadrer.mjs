// Circonscrit une feuille de style globale sous un conteneur : chaque sélecteur est préfixé par `portee`
// (html, body, :root et :host deviennent le conteneur lui-même). Les @media, @supports, @layer, @container sont
// parcourus ; @keyframes, @font-face, @property restent tels quels. Une feuille déjà circonscrite n'est pas touchée deux fois.
// Usage : node resonance-cadrer.mjs feuille.css ".lumiere-racine"   (réécrit le fichier sur place)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// découpe une liste de sélecteurs sur les virgules de premier niveau (hors parenthèses et crochets)
function decouper(liste) {
  const res = [];
  let prof = 0, debut = 0;
  for (let i = 0; i < liste.length; i++) {
    const c = liste[i];
    if (c === '(' || c === '[') prof++;
    else if (c === ')' || c === ']') prof--;
    else if (c === ',' && prof === 0) { res.push(liste.slice(debut, i)); debut = i + 1; }
  }
  res.push(liste.slice(debut));
  return res.map((s) => s.trim()).filter(Boolean);
}

function prefixer(sel, portee) {
  if (sel.startsWith(portee)) return sel;
  // racines du document → le conteneur
  const r = sel.replace(/^(:root|:host|html|body)(?![\w-])\s*/, (m, racine) => '\u0000');
  if (r.startsWith('\u0000')) {
    let reste = r.slice(1);
    reste = reste.replace(/^(body|#root)(?![\w-])\s*/, ''); // « html body » ou « body #root »
    if (!reste) return portee;
    if (/^[:.[#]/.test(reste) && !/^:(where|is|not)/.test(reste)) return portee + reste; // :root.classe → .portee.classe
    return portee + ' ' + reste;
  }
  if (/^(::?[\w-]+)/.test(sel) && /^::?(before|after|backdrop|selection|placeholder|-webkit-scrollbar)/.test(sel)) return portee + ' ' + sel;
  return portee + ' ' + sel;
}

export function cadrer(css, portee) {
  let out = '', i = 0;
  const n = css.length;
  const pile = []; // pour chaque bloc ouvert : 'regles' (sélecteurs à préfixer) ou 'brut'
  let tampon = '';
  const brut = () => pile.includes('brut');
  while (i < n) {
    const c = css[i];
    if (c === '/' && css[i + 1] === '*') { const f = css.indexOf('*/', i + 2); const fin = f < 0 ? n : f + 2; tampon += css.slice(i, fin); i = fin; continue; }
    if (c === '"' || c === "'") { let j = i + 1; while (j < n && css[j] !== c) { if (css[j] === '\\') j++; j++; } tampon += css.slice(i, j + 1); i = j + 1; continue; }
    if (c === '{') {
      const tete = tampon;
      const t = tete.replace(/\/\*[^]*?\*\//g, '').trim();
      if (brut() || pile.at(-1) === 'decl') { out += tete + '{'; pile.push(pile.at(-1) === 'decl' ? 'decl' : 'brut'); }
      else if (t.startsWith('@')) {
        const nom = t.slice(1).split(/[\s({]/)[0];
        out += tete + '{';
        pile.push(['media', 'supports', 'layer', 'container', 'document', 'scope', 'starting-style'].includes(nom) ? 'groupe' : 'brut');
      } else {
        // un bloc de règles : préfixer chaque sélecteur
        const espace = tete.match(/^\s*/)[0];
        const commentaires = (tete.match(/\/\*[^]*?\*\//g) || []).join('');
        out += espace + (commentaires ? commentaires + "\n" : "") + decouper(t).map((s) => prefixer(s, portee)).join(',\n') + ' {';
        pile.push('decl');
      }
      tampon = ''; i++; continue;
    }
    if (c === '}') { out += tampon + '}'; tampon = ''; pile.pop(); i++; continue; }
    if (c === ';' && pile.at(-1) !== 'decl' && !brut()) { out += tampon + ';'; tampon = ''; i++; continue; } // @layer a, b;  @import…
    tampon += c; i++;
  }
  return out + tampon;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , fichier, portee] = process.argv;
  if (!fichier || !portee) { console.error('usage : node resonance-cadrer.mjs feuille.css ".portee"'); process.exit(1); }
  const css = readFileSync(fichier, 'utf8');
  writeFileSync(fichier, cadrer(css, portee));
  console.log(fichier, 'circonscrite sous', portee);
}
