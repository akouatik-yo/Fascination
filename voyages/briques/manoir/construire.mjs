// Assemble la page autonome du manoir : feuille, scripts et scènes en clair (aucune requête réseau, marche hors ligne).
// Usage : node construire.mjs [dossier de la scène] [dossier du rêve] [--sortie fichier]
//   par défaut : scenes/hall, scenes/hall-reve (s'il existe) → manoir-autonome.html
// Vérifie avant d'écrire : fichiers du contrat § 4 présents, aucune ressource externe, `</script` échappé.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2), k = args.indexOf('--sortie');
const sortie = k >= 0 ? resolve(args.splice(k, 2)[1]) : join(ICI, 'manoir-autonome.html');
const scene = resolve(args[0] || join(ICI, 'scenes/hall')), reve = args[1] ? resolve(args[1]) : args[0] ? null : join(ICI, 'scenes/hall-reve');
const MIME = { webp: 'image/webp', json: 'application/json', glb: 'model/gltf-binary' }, donnees = {};
const porter = (dossier, nom, vueMini) => {
  const lieux = JSON.parse(readFileSync(join(dossier, 'lieux.json'), 'utf8')), vues = lieux.vues.filter((v) => ['.webp', '-parts.webp'].every((s) => existsSync(join(dossier, v.id + s))));
  const absentes = lieux.vues.filter((v) => !vues.includes(v)).map((v) => v.id); if (absentes.length) console.log(`${nom} : vues sans rendu, laissées de côté : ${absentes.join(', ')}`);
  if (vues.length < vueMini) throw new Error(`${nom} : aucune vue rendue dans ${dossier}`);
  lieux.vues = vues; const mettre = (f, t) => { donnees[`scenes/${nom}/${f}`] = `data:${MIME[f.split('.').pop()]};base64,${(t || readFileSync(join(dossier, f))).toString('base64')}`; };
  mettre('lieux.json', Buffer.from(JSON.stringify(lieux))); mettre('decor.glb'); mettre('env.webp'); for (const v of vues) { mettre(v.id + '.webp'); mettre(v.id + '-parts.webp'); }
};
porter(scene, 'hall', 1);
if (reve && existsSync(join(reve, 'lieux.json'))) porter(reve, 'hall-reve', 1); else console.log('pas de scène de rêve');

let page = readFileSync(join(ICI, 'index.html'), 'utf8').replace(/\s*<!--[\s\S]*?-->/g, '');
page = page.replace(/<link rel="stylesheet" href="([^"]+)" \/>/g, (_, f) => `<style>\n${readFileSync(join(ICI, f), 'utf8')}</style>`);
let premier = true;
page = page.replace(/<script src="([^"]+)"><\/script>/g, (_, f) => { const d = premier ? `<script>window.MR_DONNEES=${JSON.stringify(donnees)};</script>\n    ` : ''; premier = false; return `${d}<script>\n${readFileSync(join(ICI, f), 'utf8').replace(/<\/script/gi, '<\\/script')}</script>`; });
const reste = page.match(/(?:src|href)="(?!data:|#)[^"]+"/g); if (reste) throw new Error('ressource externe : ' + reste.join(', '));
writeFileSync(sortie, page);
console.log(`${sortie} : ${(page.length / 1048576).toFixed(1)} Mo`);
