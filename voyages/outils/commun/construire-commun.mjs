/* Voyages · construire-commun — assemble une page autonome (un seul fichier, aucune requête réseau) à partir d'un index.html.
   Les modules pourront l'adopter un par un à la place de leur construire.mjs. Ce qu'il fait :
     - remplace chaque <script src> par son contenu (ordre de la page ; un même fichier n'est inséré qu'une fois ; « </script » échappé) ;
     - remplace chaque <link rel="stylesheet"> par un <style> ; les url(…) locales (polices, images) deviennent des data: URI ;
       ../socle/polices.css devient automatiquement la variante inline (polices du socle) ;
     - remplace les <img src>, <source src>, <link rel=icon>, locaux par des data: URI ;
     - contrôles : tout fichier cité existe ; chaque script a une syntaxe valide ; aucune référence réseau (http, https, //) ; aucun mot interdit.
   Usage CLI :  node construire-commun.mjs <dossier-du-module> [--index index.html] [--sortie fichier.html] [--sans-controle-mots]
   API :        import { assembler } from './construire-commun.mjs';  const { html, tailles, avertissements } = assembler({ dossier, index, sortie });  */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const SOCLE = path.resolve(ICI, '../../briques/socle');
const MIME = { '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.avif': 'image/avif', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.json': 'application/json' };
// mots interdits dans les sources (noms d'outils ou de modèles d'IA) : construits par morceaux pour ne pas se déclarer eux-mêmes
const MOTS = new RegExp('\\b(' + ['cla' + 'ude', 'anthro' + 'pic', 'g' + 'pt', 'chatg' + 'pt', 'open' + 'ai', 'co' + 'dex', 'gem' + 'ini', 'co' + 'pilot', 'mid' + 'journey', 'dall-e'].join('|') + ')\\b', 'i');
const dataUri = (f) => { const m = MIME[path.extname(f).toLowerCase()] || 'application/octet-stream'; return 'data:' + m + ';base64,' + fs.readFileSync(f).toString('base64'); };
const local = (u) => u && !/^(https?:|\/\/|data:|blob:|#|mailto:)/i.test(u);

export function assembler(o) {
  const dossier = path.resolve(o.dossier), indexF = path.join(dossier, o.index || 'index.html');
  const avertissements = [], deja = new Set(), scripts = [];
  let page = fs.readFileSync(indexF, 'utf8');
  const resoudre = (u, base) => path.resolve(base || dossier, u.split(/[?#]/)[0]);
  const lire = (f) => { if (!fs.existsSync(f)) throw new Error('fichier cité introuvable : ' + path.relative(process.cwd(), f)); return fs.readFileSync(f, 'utf8'); };

  function cssAvecUrls(css, base) {
    return css.replace(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/g, (tout, q, u) => {
      if (!local(u)) return tout; const f = resoudre(u, base); if (!fs.existsSync(f)) throw new Error('url(' + u + ') introuvable dans ' + base); return 'url(' + dataUri(f) + ')';
    });
  }
  // feuilles de style
  page = page.replace(/<link\b[^>]*rel=["']stylesheet["'][^>]*>/gi, (tag) => {
    const h = /href=["']([^"']+)["']/i.exec(tag); if (!h || !local(h[1])) return tag;
    let f = resoudre(h[1]); if (path.basename(f) === 'polices.css' && path.dirname(f) === SOCLE) { const inl = path.join(SOCLE, 'polices-inline.css'); if (fs.existsSync(inl)) return '<style>' + lire(inl) + '</style>'; }
    return '<style>' + cssAvecUrls(lire(f), path.dirname(f)) + '</style>';
  });
  // scripts
  page = page.replace(/<script\b([^>]*)\bsrc=["']([^"']+)["']([^>]*)>\s*<\/script>/gi, (tout, a, u, b) => {
    if (!local(u)) { avertissements.push('script distant laissé : ' + u); return tout; }
    const f = resoudre(u); if (deja.has(f)) return ''; deja.add(f);
    const code = lire(f); scripts.push({ f, code }); const mod = /type=["']module["']/i.test(a + b) ? ' type="module"' : '';
    return '<script' + mod + '>\n' + code.replace(/<\/script/gi, '<\\/script') + '\n</script>';
  });
  // images et icônes
  page = page.replace(/(<(?:img|source|link)\b[^>]*?\b(?:src|href)=["'])([^"']+)(["'][^>]*>)/gi, (tout, a, u, b) => { if (/rel=["']stylesheet["']/i.test(tout) || !local(u)) return tout; const f = resoudre(u); return a + dataUri(f) + b; });
  // contrôles
  for (const s of scripts) { try { new vm.Script(s.code, { filename: path.basename(s.f) }); } catch (e) { if (!/\bimport\b|\bexport\b/.test(s.code)) throw new Error('syntaxe invalide dans ' + path.basename(s.f) + ' : ' + e.message); } }
  const sansData = page.replace(/data:[^"')\s]+/g, 'data:');
  const reseau = [...sansData.matchAll(/(?:src|href|url\()\s*=?\s*["']?\s*(https?:\/\/[^"'\s)]+|\/\/[^"'\s)]+)/gi)].map((m) => m[1]).filter((u) => !/^https?:\/\/(www\.)?w3\.org\//.test(u));
  if (reseau.length) throw new Error('référence réseau : ' + [...new Set(reseau)].join(', '));
  if (!o.sansControleMots) { const m = MOTS.exec(sansData); if (m) throw new Error('mot interdit dans les sources : « ' + m[1] + ' »'); }
  if (/<!--/.test(scripts.map((s) => s.code).join('\n'))) avertissements.push('un script contient « <!-- » (à éviter dans une page autonome)');
  const sortie = o.sortie ? path.resolve(o.sortie) : null; if (sortie) fs.writeFileSync(sortie, page);
  return { html: page, octets: Buffer.byteLength(page), scripts: scripts.length, sortie, avertissements };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), val = (k) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
  const dossier = a.find((x) => !x.startsWith('--') && x !== val('--index') && x !== val('--sortie'));
  if (!dossier) { console.error('usage : node construire-commun.mjs <dossier> [--index index.html] [--sortie fichier.html] [--sans-controle-mots]'); process.exit(2); }
  const index = val('--index') || 'index.html', sortie = val('--sortie') || path.join(dossier, path.basename(path.resolve(dossier)) + '-autonome.html');
  try { const r = assembler({ dossier, index, sortie, sansControleMots: a.includes('--sans-controle-mots') }); console.log(path.relative(process.cwd(), r.sortie) + ' : ' + (r.octets / 1024).toFixed(0) + ' Ko, ' + r.scripts + ' scripts, aucune référence réseau'); r.avertissements.forEach((w) => console.log('avertissement : ' + w)); }
  catch (e) { console.error('ÉCHEC : ' + e.message); process.exit(1); }
}
