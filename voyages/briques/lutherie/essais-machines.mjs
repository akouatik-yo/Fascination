/* Essais de la Rouleuse et de la Boîte à musique, sous Node, sans navigateur : node essais-machines.mjs
   Justesse au temps, absence de choc entre billes, même tour au bit près, relecture identique, rouleaux complets. Code 1 si l'un échoue. */
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
const ICI = fileURLToPath(new URL('.', import.meta.url)), w = {}; globalThis.window = w; let faute = 0; const dit = (ok, t) => { console.log((ok ? 'ok   ' : 'FAUX ') + t); if (!ok) faute++; };
{
let s=fs.readFileSync(ICI+'lu-i-billes.js','utf8');s=s.replace("LU.rouleuse = MOTEUR;","LU.rouleuse = MOTEUR; LU.PARCOURS=PARCOURS;");vm.runInThisContext(s);
const {Monde,TPS,HZ}=w.LU.rouleuse;
for(const P of w.LU.PARCOURS){const m=new Monde({ecart:P.ecart,motif:P.motif,nb:P.nb,pieces:P.pieces()});let bb=0,mur=0,manque=0;const H=[],cyc=new Map();const t0=process.hrtime.bigint();const N=HZ*240;let lib=0;for(let k=0;k<N;k++){m.pas();for(const c of m.chocs){if(c.t==='bb')bb++;if(c.t==='mur')mur++;if(c.t==='bec')lib++;if(c.t==='p'){const p=m.piece(c.id);if(p.t!=='rail')H.push([c.k,p.n,p.t,c.v,c.id])}}m.chocs.length=0}
const ms=Number(process.hrtime.bigint()-t0)/1e6;const att=Math.floor(N/(P.ecart*TPS));const ec=H.map(h=>{const b=h[0]/TPS*4;return Math.abs(b-Math.round(b))/4*TPS/HZ*1000});
dit(lib===att,P.nom+' : '+lib+' lâchers sur '+att+' en 4 min');dit(bb===0&&mur===0,P.nom+' : chocs entre billes '+bb+', murs '+mur);dit(Math.max(...ec)<6,P.nom+' : écart au quart de temps '+Math.max(...ec).toFixed(1)+' ms');
const per=8*TPS,k0=per*12,A=H.filter(h=>h[0]>k0&&h[0]<=k0+per).map(h=>(h[0]-k0)+':'+h[4]+':'+h[3]).sort().join(),B=H.filter(h=>h[0]>k0+per*9&&h[0]<=k0+per*10).map(h=>(h[0]-k0-per*9)+':'+h[4]+':'+h[3]).sort().join();dit(A===B&&A.length>0,P.nom+' : le même tour, au bit près, '+A.split(',').length+' notes par tour ; vitesses '+Math.min(...H.map(h=>h[3])).toFixed(2)+' à '+Math.max(...H.map(h=>h[3])).toFixed(2));console.log('     calcul : '+(ms/240).toFixed(2)+' ms par seconde de jeu ; pièces '+m.pieces.length);
// photo, gestes, relecture
const g=(M,k)=>{if(k===300)M.px=.7;if(k===700)M.px=0;if(k===900)M.pieces.splice(2,1);if(k===1000)for(const b of M.billes)if(b.m===0)b.vy+=1.3};const x=new Monde(m.photo()),y=new Monde(JSON.parse(JSON.stringify(m.photo())));let a='',b='';for(let k=0;k<4000;k++){g(x,k);g(y,k);x.pas();y.pas();a+=x.chocs.map(c=>c.k+c.t+(c.v||'')).join();b+=y.chocs.map(c=>c.k+c.t+(c.v||'')).join();x.chocs.length=y.chocs.length=0}dit(a===b,P.nom+' : photo JSON + gestes = relecture identique ('+a.length+' signes)');
// personne ne reste coincé : penché fort pendant 20 s puis retour
let c=0;for(let k=0;k<HZ*20;k++){x.px=Math.sin(k/200);x.pas()}x.px=0;let q=0;for(let k=0;k<HZ*60;k++){x.pas();for(const z of x.chocs)if(z.t==='bec')q++;x.chocs.length=0}dit(q>=Math.floor(60*HZ/(P.ecart*TPS))-3,P.nom+' : après secousses, '+q+' lâchers en 60 s')}
}
{
vm.runInThisContext(fs.readFileSync(ICI+'lu-i-boite.js','utf8'));
const {Lecteur,ROULEAUX,ecrire,lire,HZ,NC}=w.LU.boite;
for(const R of ROULEAUX){const T=lire(R.t,R.n);dit(ecrire(T,R.n)===R.t,R.nom+' : écriture aller-retour, '+T.reduce((a,b)=>a+(b===1),0)+' trous, '+R.t.length+' signes');
const L=new Lecteur({...R,anneau:0,pos:-1});L.mode=2;L.vc=R.allure;let N=[];for(let k=0;k<HZ*90;k++){L.pas();for(const d of L.dents)N.push([(L.k-1+d.f)/HZ,d.c]);L.dents.length=0}const m=T.reduce((a,b)=>a+(b===1),0);dit(N.length===m,'   lu en entier une fois : '+N.length);if(m){const ts=[...new Set(N.map(n=>n[0].toFixed(4)))].map(Number).slice(20);const e=ts.slice(1).map((t,i)=>{const q=(t-ts[i])*R.allure;return Math.abs(q-Math.round(q))/R.allure*1000});dit(Math.max(...e)<.5,'   régularité '+Math.max(...e).toFixed(3)+' ms ; durée '+(N.at(-1)[0]).toFixed(0)+' s')}
L.v=-9;L.mode=1;L.vc=-9;let r=[];for(let k=0;k<HZ*40;k++){L.pas();for(const d of L.dents)r.push(d.c);L.dents.length=0}dit(r.length===m,'   à l’envers : '+r.length);
const Z=new Lecteur({...R,anneau:1,pos:0});Z.mode=2;Z.vc=30;let q=0;for(let k=0;k<HZ*60;k++){Z.pas();q+=Z.dents.length;Z.dents.length=0}dit(!m||Math.abs(q-m*Z.vc*60/R.n)<m*1.2,'   en anneau, 60 s à toute vitesse : '+q)}
const a=new Lecteur({...ROULEAUX[1],pos:3});a.mode=2;a.vc=4;for(let i=0;i<500;i++)a.pas();const b=new Lecteur(JSON.parse(JSON.stringify(a.photo())));let ok=1;for(let i=0;i<3000;i++){if(i===700){a.mode=b.mode=1;a.vc=b.vc=-7}a.pas();b.pas();if(a.pos!==b.pos||a.v!==b.v)ok=0}dit(ok,'photo JSON puis gestes : identique');
}
process.exit(faute ? 1 : 0);
