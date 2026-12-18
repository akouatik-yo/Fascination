// Liste les déclarations de premier niveau de chaque script, dans l'ordre de index.html (pour la section « Globales » de NOTES.md).
// Usage : node banc/globales.mjs
import { readFileSync } from 'node:fs';
import { listes } from '../construire.mjs';
const D = new URL('..', import.meta.url).pathname;
for (const f of listes().scripts) {
  if (/images-/.test(f)) { console.log(`- \`${f}\` : ${[...readFileSync(D + f, 'utf8').matchAll(/^(?:const|let)\s+([A-Z_]+)\b/gm)].map((m) => m[1]).join(' ')}`); continue; }
  const s = readFileSync(D + f, 'utf8'), noms = [];
  for (const m of s.matchAll(/^(?:async\s+)?(?:function\*?|class)\s+([\w$]+)/gm)) noms.push(m[1]);
  for (const m of s.matchAll(/^(const|let|var)\s+([^;\n]*)/gm)) {
    // premier niveau seulement : on découpe la déclaration sur les virgules hors parenthèses, crochets, accolades, chaînes
    let prof = 0, tete = true, nom = '', q = '';
    const t = m[2];
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (q) { if (c === q && t[i - 1] !== '\\') q = ''; continue; }
      if ('\'"`'.includes(c)) { q = c; continue; }
      if ('([{'.includes(c)) prof++; else if (')]}'.includes(c)) prof--;
      if (prof === 0 && c === '=') tete = false;
      else if (prof === 0 && c === ',') { if (nom.trim()) noms.push(nom.trim()); nom = ''; tete = true; }
      else if (tete && prof === 0) nom += c;
      else if (tete && prof > 0 && /[[{]/.test(t[i - 1] || '') === false) nom += c;
    }
    if (nom.trim()) noms.push(nom.trim());
  }
  console.log(`- \`${f}\` : ${[...new Set(noms.map((n) => n.replace(/[\[\]{}\s]/g, ' ').trim().split(/\s+/)).flat().filter((n) => /^[A-Za-z_$][\w$]*$/.test(n)))].join(' ')}`);
}
