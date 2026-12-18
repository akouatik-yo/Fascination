// Liste les déclarations de premier niveau de chaque script, dans l'ordre de index.html (pour la section « Globales » de NOTES.md).
// Analyse syntaxique exacte avec acorn (installation locale, sinon /opt/node-tools ou PLAYWRIGHT_DIR).
// Usage : node banc/globales.mjs
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { listes } from '../construire.mjs';
const require = createRequire(import.meta.url);
function acorn() {
  for (const base of [null, process.env.PLAYWRIGHT_DIR, '/opt/node-tools/node_modules']) {
    try { return base ? createRequire(base.replace(/\/?$/, '/'))('acorn') : require('acorn'); } catch (e) { /* suivant */ }
  }
  throw new Error('acorn introuvable');
}
const { parse } = acorn();
const D = new URL('..', import.meta.url).pathname;
const noms = (p, sortie) => {
  if (!p) return;
  if (p.type === 'Identifier') sortie.push(p.name);
  else if (p.type === 'ObjectPattern') p.properties.forEach((x) => noms(x.value || x.argument, sortie));
  else if (p.type === 'ArrayPattern') p.elements.forEach((x) => noms(x, sortie));
  else if (p.type === 'AssignmentPattern') noms(p.left, sortie);
  else if (p.type === 'RestElement') noms(p.argument, sortie);
};
for (const f of listes().scripts) {
  const prog = parse(readFileSync(D + f, 'utf8'), { ecmaVersion: 2022, sourceType: 'script' });
  const out = [];
  for (const n of prog.body) {
    if (n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') out.push(n.id.name);
    else if (n.type === 'VariableDeclaration') n.declarations.forEach((d) => noms(d.id, out));
  }
  console.log(`- \`${f}\` : ${out.join(' ')}`);
}
