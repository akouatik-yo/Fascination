// cuit les nuages des quatre géantes et écrit les faces brutes
const {chromium}=require('playwright');const fs=require('fs');const D=__dirname+'/';
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await (await b.newContext({viewport:{width:480,height:270}})).newPage();const err=[];p.on('pageerror',e=>err.push(e.message));
await p.goto('file://'+D+'page.html');await p.waitForTimeout(2500);await p.evaluate(()=>{const P=SceneSysteme.prototype,u=P.update;P.update=function(...a){window.__s=this;return u.apply(this,a)}});await p.waitForTimeout(3000);
for(const [id,t] of [['jupiter',768],['saturn',768],['uranus',512],['neptune',512]]){const t0=Date.now();
 await p.evaluate(([id,t])=>{GEANTES.forcer=64;GEANTES.taille=t;GEANTES.moteurs[id].preparer()},[id,t]);
 await p.waitForFunction(id=>GEANTES.moteurs[id].pret,id,{timeout:600000,polling:1000});
 for(let f=0;f<6;f++){const s=await p.evaluate(([id,f,t])=>{const M=GEANTES.moteurs[id].cuisson.M,d=new Uint8Array(t*t*4);window.__s.renderer.readRenderTargetPixels(M,0,0,t,t,d,f);let s='';for(let i=0;i<d.length;i+=32768)s+=String.fromCharCode.apply(null,d.subarray(i,i+32768));return btoa(s)},[id,f,t]);fs.writeFileSync(D+'cuit-'+id+'-'+f+'.raw',Buffer.from(s,'base64'))}
 console.log(id,(Date.now()-t0)/1000,'s');await p.evaluate(id=>GEANTES.moteurs[id].oublier(),id)}
console.log(JSON.stringify(err.slice(0,5)));await b.close()})();
