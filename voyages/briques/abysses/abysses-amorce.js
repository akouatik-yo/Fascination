// Abysses — amorce : premier script de code (après les images).
// Décode les grands décors (pictures), définit le repli 2D sans WebGL (fallback) et le premier gestionnaire d'erreurs,
// puis ouvre le contexte WebGL (canvas, glOpt, gl). Sans WebGL, ou si un nuanceur ne compile pas : repli, puis window.stop().
// Sans « 'use strict' » : ce code se trouvait hors de la fonction enveloppe dans le fichier reçu.
// Dépend de : abysses-images-decors.js (IMAGES_DECORS).

// Décodage des grands décors (IMAGES_DECORS vient de abysses-images-decors.js).
const pictures={};for(const [k,v] of Object.entries(IMAGES_DECORS)){let img=pictures[k]=new Image;img.src=v;}

function fallback(){
 document.body.innerHTML='<canvas id="surface" style="width:100%;height:100%"></canvas><button style="position:fixed;left:6%;bottom:8%;color:white;background:#001628b0;padding:16px;border-radius:22px" id="lite">WebGL indisponible　·　Paysage suivant　›</button>';
 let c=document.getElementById('surface'),g=c.getContext('2d'),n=0;
 document.getElementById('lite').onclick=()=>n=(n+1)%6;
 function draw(t){let img=Object.values(pictures)[n],w=c.width=innerWidth,h=c.height=innerHeight;
  if(img.naturalWidth){
   let s=1.09+.055*Math.sin(.00023*t);
   g.drawImage(img,(1-s)*w*.5,(1-s)*h*.5,w*s,h*s);
   g.fillStyle='#beffff77';for(let j=0;j<320;j++){g.beginPath();g.arc((j*971+7*Math.sin(t*.001+j))%w,(j*83+t*.009)%h,.54+j%3*.45,0,6.29);g.fill()}
  }requestAnimationFrame(draw)
 }draw(0)
}

window.addEventListener('error',function(e){var d=document.getElementById('err');if(d){d.textContent='Erreur : '+(e.message||'inconnue')+(e.lineno?' (ligne '+e.lineno+')':'');d.style.display='block';}});

// Contexte WebGL. Sans WebGL (ou si un nuanceur ne compile pas) : repli 2D, puis window.stop() empêche
// les scripts suivants de s'exécuter (ils supposent tous que gl existe).
const canvas=document.getElementById('c');
const glOpt={antialias:false,alpha:false,depth:false,stencil:false,premultipliedAlpha:false,powerPreference:'high-performance'};
const gl=canvas.getContext('webgl',glOpt)||canvas.getContext('experimental-webgl',glOpt);
if(!gl){fallback();window.stop();}
canvas.addEventListener("webglcontextrestored",()=>location.reload());
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail('Contexte graphique perdu — recharge la page.');});
