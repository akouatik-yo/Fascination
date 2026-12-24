// Abysses — amorce : premier script de code (après les images).
// Décode les grands décors (pictures), définit le repli 2D sans WebGL (fallback) et l'unique gestionnaire d'erreurs,
// puis ouvre le contexte WebGL (canvas, glOpt, gl). Sans WebGL, ou si un nuanceur ne compile pas : repli, puis window.stop().
// Sans « 'use strict' » : ce code se trouvait hors de la fonction enveloppe dans le fichier reçu.
// Dépend de : abysses-images-decors.js (IMAGES_DECORS).

// Décodage des grands décors (IMAGES_DECORS vient de abysses-images-decors.js).
const pictures={};for(const [k,v] of Object.entries(IMAGES_DECORS)){let img=pictures[k]=new Image;img.src=v;}

// Repli sans relief : un diaporama des tableaux, cadrés sans déformation (la plus grande part visible de l'image, centrée), avec la neige marine.
// Ce code s'exécute seul : window.stop() empêche les scripts suivants de se charger.
function fallback(){
 const feuilles=['temple','lace','forest','canyon'],vues=[];
 for(const [k,img] of Object.entries(pictures)){
  if(feuilles.includes(k))for(let q=0;q<4;q++)vues.push([img,(q&1)*.5+.003,(q>>1)*.5+.004,.494,.492]);
  else vues.push([img,0,0,1,1]);
 }
 document.body.innerHTML='<canvas id="surface" style="position:fixed;inset:0;width:100%;height:100%"></canvas>'+
  '<div style="position:fixed;left:6%;right:6%;bottom:7%;color:#eafcfc;font:15px/1.5 sans-serif;text-shadow:0 1px 8px #000">'+
  '<div style="font:30px/1.1 Garamond,Georgia,serif;letter-spacing:.2em;margin-bottom:8px">ABYSSES</div>'+
  '<p style="margin:0 0 14px;max-width:34em">Ton appareil ne peut pas afficher la plongée en relief. Voici, en images, quelques-uns des paysages qu’elle traverse.</p>'+
  '<button id="lite" style="color:#fff;background:#001628c8;border:1px solid #6bd9e366;padding:13px 20px;border-radius:22px;font:inherit;cursor:pointer">Paysage suivant ›</button></div>';
 let c=document.getElementById('surface'),g=c.getContext('2d'),n=0;
 document.getElementById('lite').onclick=()=>n=(n+1)%vues.length;
 function draw(t){
  let [img,u,v,du,dv]=vues[n],w=c.width=innerWidth,h=c.height=innerHeight;
  if(img.naturalWidth){
   let sw=du*img.naturalWidth,sh=dv*img.naturalHeight,zoom=1.06+.05*Math.sin(.00023*t);
   // « cover » : l'échelle qui remplit la fenêtre sans étirer, puis un léger zoom lent
   let k=Math.max(w/sw,h/sh)*zoom,dw=sw*k,dh=sh*k;
   g.drawImage(img,u*img.naturalWidth,v*img.naturalHeight,sw,sh,(w-dw)/2,(h-dh)/2,dw,dh);
   let v=g.createLinearGradient(0,h*.4,0,h);v.addColorStop(0,'#01091200');v.addColorStop(1,'#010912d8');g.fillStyle=v;g.fillRect(0,h*.4,w,h*.6);
   g.fillStyle='#beffff77';for(let j=0;j<320;j++){g.beginPath();g.arc((j*971+7*Math.sin(t*.001+j))%w,(j*83+t*.009)%h,.54+j%3*.45,0,6.29);g.fill()}
  }requestAnimationFrame(draw)
 }draw(0)
}

window.addEventListener('error',function(e){if(/ResizeObserver loop/.test(e.message||''))return;var d=document.getElementById('err');if(d){d.textContent='Erreur : '+(e.message||'inconnue')+(e.lineno?' (ligne '+e.lineno+')':'');d.style.display='block';}});

// Contexte WebGL. Sans WebGL (ou si un nuanceur ne compile pas) : repli 2D, puis window.stop() empêche
// les scripts suivants de s'exécuter (ils supposent tous que gl existe).
const canvas=document.getElementById('c');
const glOpt={antialias:false,alpha:false,depth:false,stencil:false,premultipliedAlpha:false,powerPreference:'high-performance'};
const gl=canvas.getContext('webgl2',glOpt)||canvas.getContext('webgl',glOpt)||canvas.getContext('experimental-webgl',glOpt);
if(!gl){fallback();window.stop();}
canvas.addEventListener("webglcontextrestored",()=>location.reload());
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail('Contexte graphique perdu — recharge la page.');});
