/* Voyages — fait d'une page de démonstration de brique une page autonome (un seul fichier, hors ligne, ouvrable en file://).
   Les <script src> et <link rel="stylesheet"> locaux sont recopiés dans la page ; les polices du socle passent en data URI.
   node voyages/briques/gl/assembler-demo.mjs voyages/briques/ondes/ondes-demo.html [...]  → ondes/ondes-demo-autonome.html
   Sans argument : les sept démonstrations des briques communes de la vague 1. */
import fs from 'node:fs';
import path from 'node:path';
import { cssInline } from '../socle/fabriquer-inline.mjs';

const ICI = path.dirname(new URL(import.meta.url).pathname);
const BRIQUES = path.resolve(ICI, '..');
const DEFAUT = ['gl/gl-banc.html', 'tirage/tirage-essai.html', 'qualite/qualite-banc.html', 'ciel/ciel-demo.html', 'capteurs/capteurs-banc.html', 'ondes/ondes-demo.html', 'goutte/goutte-demo.html'].map((p) => path.join(BRIQUES, p));

function assembler(fichier) {
  const dir = path.dirname(fichier);
  let html = fs.readFileSync(fichier, 'utf8');
  const attendus = (html.match(/<script src="[^"]+"><\/script>|<link rel="stylesheet" href="[^"]+">/g) || []).length;
  let faits = 0;
  html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (m, href) => {
    if (/^(https?:)?\/\//.test(href)) throw new Error('feuille distante interdite : ' + href);
    const p = path.resolve(dir, href);
    const css = path.basename(p) === 'polices.css' && path.basename(path.dirname(p)) === 'socle' ? cssInline() : fs.readFileSync(p, 'utf8');
    faits++;
    return '<style>\n' + css + '\n</style>';
  });
  html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, src) => {
    if (/^(https?:)?\/\//.test(src)) throw new Error('script distant interdit : ' + src);
    const js = fs.readFileSync(path.resolve(dir, src), 'utf8').replace(/<\/script/gi, '<\\/script');
    faits++;
    return '<script>\n/* ' + src.replace(/\*\//g, '') + ' */\n' + js + '\n</script>';
  });
  if (faits !== attendus) throw new Error('référence restante dans ' + fichier);
  if (/https?:\/\/(?!www\.solarsystemscope|github\.com\/cosinekitty)/.test(html.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''))) console.warn('  (adresse web dans le texte de ' + path.basename(fichier) + ' : vérifier qu’elle n’est jamais chargée)');
  const sortie = fichier.replace(/\.html$/, '-autonome.html');
  fs.writeFileSync(sortie, html);
  console.log(path.relative(BRIQUES, sortie) + ' : ' + (fs.statSync(sortie).size / 1024).toFixed(0) + ' Ko');
}

const liste = process.argv.slice(2).length ? process.argv.slice(2).map((p) => path.resolve(p)) : DEFAUT;
for (const f of liste) assembler(f);
