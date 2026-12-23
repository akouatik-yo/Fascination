'use strict';
// aq-accueil.js — album, liste des pages, lancement d'une page, icônes, onglets du carnet, dock, guide et défis, `edition()`, `front()`.
// Script classique (pas de module, pas d'IIFE) : les déclarations de premier niveau sont partagées entre tous les fichiers.
// Dépend de : aq-scenes.js, aq-images.js
const album=[];let savingPlate=false;
async function rememberPlate(name){
 if(savingPlate||!name)return;savingPlate=true
 try{const blob=await engine.saveBlob(headerMeta());album.unshift({blob,name});album.length=Math.min(3,album.length);$('recent').hidden=false;$('album').replaceChildren(...album.map((x,i)=>new Option(x.name,i)))}catch(e){console.warn('Album',e)}finally{savingPlate=false}
}
let grandTour=false,autoStart,nature=false,touched=false,rainbow=false,marks,hideLater,wakeLock=null;
const PAGES_REPLI=[
[['isle','L’Isle au petit matin','Brume et saules'],['wood','Après la pluie','Cuivre, mousse et quartz'],['heron','Le guetteur blanc','Un héron en réserve'],['sky','Le ciel renversé','La page imprévue'],['unplanned','La fleur de feu','Nuit bleue'],['rain','Le sous-bois','Sur la piste de l’escargot']],
[['blue','Le trait bleu','Le papier à demi mouillé'],['leaves','Trois feuilles de chêne','Mélange, rencontre et glacis'],['finger','La réserve au doigt','Retirer la couleur'],['s1','La bande oblique','Outremer et Sienne'],['s2','L’auréole satinée','La goutte claire'],['s3','Le baiser de l’eau','Le pont capillaire']],
[['p0','Sève des aurores','Spirale en réserve'],['p1','Le jardin des racines inversées','Ramifications'],['p2','L’œil de l’eau','Trois courants'],['fx0','Le nœud de lumière','Prisme I'],['fx1','La rivière intérieure','Prisme II'],['fx2','Le jardin des fréquences','Prisme III'],['fxFree','Atelier de lumière','Charges, iridescent, kaléidoscope'],['fxRegie','La lumière en direct','Régie, musique, gouttes sur les temps']]];
// Les pages peintes viennent du sommaire du moteur (AQ_SOMMAIRE, aq-carnet.js) ; Prisme y ajoute ses spectacles et ses deux ateliers.
// Quatre onglets : Printemps, Études, Prisme, D'après le motif.
const PRISME_FX=[['fx0','Le nœud de lumière','Prisme I'],['fx1','La rivière intérieure','Prisme II'],['fx2','Le jardin des fréquences','Prisme III'],['fxFree','Atelier de lumière','Charges, iridescent, kaléidoscope'],['fxRegie','La lumière en direct','Régie, musique, gouttes sur les temps']]
const pages=typeof AQ_SOMMAIRE!=='undefined'?[AQ_SOMMAIRE.printemps,AQ_SOMMAIRE.etudes,[...AQ_SOMMAIRE.prisme,...PRISME_FX],...(AQ_SOMMAIRE.motifs&&AQ_SOMMAIRE.motifs.length?[AQ_SOMMAIRE.motifs]:[])]:PAGES_REPLI
for(let [id,name] of pages.flat())CARNET_WORKS[id]={name}
function look(x,y){return engine.probePoint(x,1-y)}
function resetScene(){grandTour=false;clearTimeout(hideLater);marks=null;rainbow=touched=false;engine.shield=null;$('c-panel').classList.remove('show');if(CARNET.compare.active)cQuitCompare(false);wakeLock?.release().catch(()=>{});wakeLock=null}
function mark(c){if(!marks){marks=document.createElement('canvas');marks.width=engine.simW;marks.height=engine.simH}
 let g=marks.getContext('2d');g.strokeStyle='white';g.lineCap='round';g.lineWidth=2*(c.radius+1);g.beginPath();g.moveTo(c.x0,c.y0);g.lineTo(c.x1??c.x0+.01,c.y1??c.y0);g.stroke();state.lastMark=[c.x0/engine.simW,c.y0/engine.simH]}
function applyShield(){if(!marks||marks.width!==engine.simW||marks.height!==engine.simH)return;const data=marks.getContext('2d').getImageData(0,0,marks.width,marks.height).data;if(engine.shield){const gl=engine.gl;gl.bindTexture(gl.TEXTURE_2D,engine.shield);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,marks.width,marks.height,gl.RGBA,gl.UNSIGNED_BYTE,data)}else engine.shield=engine.makeMaskTex(marks.width,marks.height,data)}
function answer(){if(!marks)return;let [x,y]=state.lastMark,q=engine.probePoint(x,y),wet=q.wet>.023,dark=q.pigment>.25,side=x<.5?1:-1;
let a=clamp(x+side*(dark?.17:.067),.04,.96),b=clamp(1-y,.05,.95);
stroke(engine,[[a,b],[a+side*.035,b+.009],[a+side*(wet?.052:.127),b+.015]],P(dark?4:0,.51),{kind:wet?3:2,width:wet?.012:.006,pig:.64,water:wet?.18:.35,taper:true})
let msg=(wet?'Le papier brille encore. Je raccourcis le trait. ':'Le papier est mat. J’étire la pointe. ')+(dark?'Je décale l’ocre au-delà de la tache.':'Je pose un bleu près du geste.');cSay(msg);captionShow(msg,4700)}
function early(n){let a=STUDIES[n],actions=a.build(),s={active:true,t:0,progress:()=>s.t/a.duration,update(dt){
s.t+=dt;for(let p of actions){if(p.done||s.t<(p.t??p.t0))continue;p.done=true
if(p.type==='tilt'){state.studyTiltX=p.tx;state.studyTiltY=p.ty}
if(p.type==='dry')engine.dryMul=p.mul
let load=P([0,6,9][p.pigId]??-1)
if(p.type==='drop')enq(engine,{mode:1,x0:p.u*engine.simW,y0:p.v*engine.simH,waterLoad:p.waterLoad,pigLoad:p.pigLoad,radius:p.rNorm*Math.min(engine.simW,engine.simH)*.046,load,seed:p.seed},0)
if(p.type==='stroke'){let pts=Array.from({length:18},(_,i)=>{let v=evalCubic(p.pts,i/17);return [v.u,1-v.v]});stroke(engine,pts,load,{width:p.size*.042,water:p.water,pig:p.pig,seed:p.seed,step:12,pressFn:p.press?()=>p.press:undefined})}
}if(s.t>=a.duration)s.active=false}};return s}
function unveil(){clearTimeout(hideLater);state.hidden=false;document.body.classList.remove('hide-ui')}
function changePage(run){if(touched||Psy.dirty&&Psy.active){pendingPage=run;$('confirmPage').showModal()}else run()}
function choose(id,loop=false){changePage(()=>launch(id,loop))}
function launch(id,loop=false){
seanceNouvelle();motifRef(null);
cleanupUI();$('namework').textContent=CARNET_WORKS[id]?.name||'';
 clearTimeout(autoStart);unveil();closeMenus();cClose();interruptStudy();state.opened=true;state.paused=false;state.userTiltX=state.userTiltY=0;state.drying=false;if(state.sensorOn) stopSensor()
 if(id==='blank'){startBlank();if(state.pigId<0)selectPig(0);captionShow('Choisis une couleur et dessine. Deux doigts pour agrandir ou déplacer le papier.',4300);return}
 grandTour=loop;if(loop)pageTournee();if(id.startsWith('fx')){if(id==='fxFree'){startPsyAtelier();setPsyCharge('iris');captionShow('Choisis une charge, Iridescent change de teinte à chaque trait.',3900);return}if(id==='fxRegie'){startPsyShow();psyVolet('regie');captionShow('Les pads changent la lumière en fondu ; Musique fait pulser la feuille sur les temps.',4600);return}startPsyShow();grandTour=loop;Psy.tableau=+id[2];psyPost(PSY_POST_DEFAULT[Psy.tableau]);$('psy-close').click()}
 else{
 let s;state.hasPainted=true;state.prep=false
 // un seul point d'entrée pour toute page peinte : aqTableau(id) (aq-scenes.js : tableau, embellissements, paroles, progression)
 if(typeof aqTableau==='function'){engine.initSheet(sheetOptions());engine.dryMul=1;state.sceneVariation=(state.sceneVariation||0)+1;s=aqTableau(id)}
 if(!s){if(['leaves','finger','blue'].includes(id)){startStudy(id,false,{force:true});s=state.study}
 else{engine.initSheet(sheetOptions());engine.dryMul=1;s=['isle','wood','heron'].includes(id)?riverBook(id):id==='sky'?makePainter('sky'):id.startsWith('s')?early(+id[1]):id.startsWith('p')?startPsyScene(+id[1]):makeSpringScene(id==='river'?'isle':id)}
 if(['river','rain','unplanned','sky','p0','p1','p2'].includes(id))embellish(s,id)}
 if(state.pigId<0)selectPig(0);CARNET.active=id;CARNET.protect=true;CARNET.zones=[];CARNET.contemplation=loop;state.study=s;s.log=[];s.name=CARNET_WORKS[id].name;s.resume??=answer;s.progress??=()=>s.done?1:Math.min(1,(s.t||0)/(id.startsWith('p')?210:68));s.start?.();cClose();cStatus('<b>'+s.name+'</b>');$('c-decisions').textContent='Touche le papier pour interrompre le peintre.';updateCarnetUI();refreshUI();Ambience.start(id);captionShow(s.caption||s.name,3300)}
 motifRef(id)
 if(navigator.wakeLock)navigator.wakeLock.request('screen').then(x=>wakeLock=x).catch(()=>{})
 hideLater=setTimeout(()=>{if(!touched&&!state.study?.paused)$('btn-hide').click()},3200)
}
let pendingPage,autoClock,task=null,drawerKey='',readyUI=false
const findAll=x=>Array.from(document.querySelectorAll(x))
const marksSVG={
 play:'M7 4L20 12 7 20Z',help:'M12 2a10 10 0 1 1-.01 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.2',
 brush:'M8 14 18 3Q22 0 21 5L11 17ZM8 14C2 14 7 19 2 21Q12 22 11 17',
 spark:'M10 3Q10 11 2 12Q10 13 10 21Q11 13 19 12Q11 11 10 3ZM19 2V8M16 5H22',
 folder:'M2 19V5H9L12 8H21V11M2 19L5 11H23L20 19Z',back:'M21 12H3M10 5 3 12 10 19',
 book:'M12 6Q7 2 2 5V19Q7 16 12 20Q17 16 22 19V5Q17 2 12 6V20',
 prism:'M12 2 22 20H2ZM12 2V15L2 20M12 15 22 20',split:'M12 2V22M8 5H3V19H8M16 5H21V19H16',
 tune:'M3 7H6M10 7H21M3 17H14M18 17H21M6 7a2 2 0 1 0 4 0a2 2 0 1 0-4 0M14 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
 sound:'M3 9H7L12 5V19L7 15H3ZM16 8Q20 12 16 16M19 5Q25 12 19 19',mute:'M3 9H7L12 5V19L7 15H3ZM16 10L21 15M21 10L16 15',
 hide:'M3 3 21 21M6 6Q3 8 1 12Q8 22 17 18M10 5Q18 4 23 12L20 15M9 9A4 4 0 0 0 15 15',
 mix:'M12 2C-1 2 -2 21 10 21C15 21 8 14 15 15C25 17 24 2 12 2ZM7 9a1 1 0 1 1 0 .1M12 6a1 1 0 1 1 0 .1M17 8a1 1 0 1 1 0 .1M6 14a1 1 0 1 1 0 .1',
 down:'M5 9L12 16 19 9',up:'M5 15L12 8 19 15',undo:'M9 5 3 11 9 17M3 11H14Q21 11 21 19',
 tilt:'M2 17 22 9M6 20H21M10 5a3 3 0 1 0 .01 0',drop:'M12 2Q5 11 5 15a7 7 0 0 0 14 0Q19 11 12 2Z',
 sun:'M12 7a5 5 0 1 0 .01 0M12 2V4M12 20V22M2 12H4M20 12H22M5 5 6 6M18 18 19 19M5 19 6 18M18 6 19 5',
 pause:'M8 5V19M16 5V19'
}
const ico=k=>'<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+marksSVG[k]+'"/></svg>'
function stopCountdown(){clearInterval(autoClock);clearTimeout(autoStart);$('countdown').hidden=true}
function startCountdown(){stopCountdown();let n=5;const dire=()=>{$('countdown').innerHTML='<i style="--reste:'+(n/5)+'"></i><span>Le carnet se feuillette tout seul dans <b>'+n+' s</b></span><u>Rester ici</u>'};dire();$('countdown').hidden=false;autoClock=setInterval(()=>{if(document.hidden)return;if(--n<=0){stopCountdown();launch('isle',true)}else dire()},1000)}
function tab(i){
 stopCountdown()
 $('chapter').textContent=['Au fil de l’Isle','Les secrets de l’eau','La couleur en liberté','D’après le motif'][i]
 $('intro').textContent=['Choisis un paysage. Touche la feuille pour rejoindre le peintre.','Observe le geste, puis essaie sur la même feuille.','Six spectacles de lumière, un atelier et une régie pour improviser.','Le peintre regarde une image et la peint en cinq valeurs, du clair au foncé.'][i]
 findAll('#tabs button').forEach((b,j)=>{b.classList.toggle('chosen',i===j);b.setAttribute('aria-pressed',j===i)})
 $('list').replaceChildren();pages[i].forEach(([id,n,d],k)=>{
 const b=document.createElement('button');b.dataset.scene=id
 b.innerHTML='<i></i><span>'+n+'<small>'+d+'</small></span>'+ico(id==='fxFree'?'brush':id==='fxRegie'?'tune':'play')
 let pic=samples[id]||(typeof AQ_MOTIFS!=='undefined'&&id.startsWith('motif-')&&AQ_MOTIFS[id.slice(6)]?.src);if(pic)b.firstChild.style.backgroundImage='url('+pic+')'
 b.onclick=()=>choose(id);$('list').append(b)
 });$('list').scrollTop=0;$('intro').insertAdjacentHTML('beforeend','<span id="morePages">'+pages[i].length+' pages</span>')
}
const toolnames=['Petit-gris','Plat','Fin','Brosse sèche','Pipette','Assoiffé','Doigt','Buvard','Sel','Vaporisateur','Gomme','Éponge']
const OUTILS_ORDRE=['pipette','thirsty','finger','blot','salt','spray','gum','sponge']
const how=['Trace lentement pour élargir le trait. Accélère pour retrouver la pointe.','Pose une large bande. Change de direction pour varier le bord.','Dessine une tige et relève la pointe pour finir en délié.','Effleure la feuille pour laisser le grain apparaître entre les poils.','Touche une fois pour déposer une goutte. Rince la pipette pour éclaircir un lavis.','Passe sur une flaque pour retirer l’excès d’eau et de pigment.','Creuse un chemin clair dans une couleur encore humide.','Presse brièvement sur le papier pour retrouver une lumière.','Sème quelques grains sur un lavis encore brillant : chacun boit l’eau et laisse une fleur claire en séchant.','Touche ou glisse : une pluie de fines gouttes ravive le lavis et ouvre des auréoles.','Trace un masque sur le papier sec, peins par-dessus ; quand tout est sec, « Frotter la gomme » rend le blanc.','Tamponne un lavis humide pour soulever la couleur sur une large zone, avec un bord doux.']
function sprite(el,i){el.style.backgroundPosition=(i%4)*100/3+'% '+Math.floor(i/4)*50+'%'}
function syncDock(){
 if(!readyUI)return
 $('paintPick').classList.toggle('stain',state.dirtAmt>.04);let i=state.tool==='brush'?state.kind:4+Math.max(0,OUTILS_ORDRE.indexOf(state.tool))
 sprite($('toolPick').firstChild,i);$('toolPick').lastChild.textContent=toolnames[i]
 let w=state.wells[state.activeWell],v=w.v.map((a,j)=>a?a+' × '+PIGMENTS[j].name:'').filter(Boolean)
 if(w.w)v.push(w.w+' × eau')
 $('recipe').textContent=v.join(' + ')||'Choisis une coupelle, puis touche Préparer.'
 $('clearWell').disabled=!v.length
 $('btn-prep').textContent=state.prep?'Charger le pinceau':'Préparer'
 $('mixPick').classList.toggle('mixing',state.prep)
 $('rub-gum').hidden=state.tool!=='gum'
 $('paintName').textContent=state.prep?'Coupelle '+(state.activeWell+1):rainbow?'Iridescent':state.pigId<0?'Eau claire':state.loadName
 $('paintChip').style.background=mixCss(state.loadVec,Math.max(.15,state.loadStrength))||'#dcecf2'
 $('hintLine').textContent=drawerKey==='toolPage'?how[i]:drawerKey==='mixPage'?state.prep?'Chaque godet ajoute une part. La goutte dilue le mélange. Termine avec « Charger le pinceau ».':'Touche une coupelle remplie pour reprendre sa couleur. Un appui long sur un godet le réhumidifie.':'Plus tu ajoutes d’eau, plus la couleur voyage. La charge règle la quantité de pigment.'
 $('sampleStroke').style.setProperty('--color',mixCss(state.loadVec,Math.max(.01,state.pig*state.loadStrength*1.7))||'#97c4de')
 $('sampleStroke').style.setProperty('--width',Math.round(4+state.size*26)+'px')
 $('sampleStroke').style.setProperty('--blur',state.water*2.7+'px')
 $('soundSetting').textContent=state.soundOn?'Couper le son des outils':'Activer le son des outils'
 $('btn-pause').setAttribute('aria-label',state.paused?'Reprendre':'Pause')
 $('btn-dry').setAttribute('aria-label',state.drying?'Séchage normal':'Accélérer le séchage')
 $('btn-sound').innerHTML=ico(state.soundOn?'sound':'mute');$('btn-sound').setAttribute('aria-pressed',state.soundOn)
 $('btn-pause').innerHTML=ico(state.paused?'play':'pause')+'<span>'+(state.paused?'Reprendre':'Pause')+'</span>'
 $('btn-dry').innerHTML=ico('sun')+'<span>'+(state.drying?'Normal':'Sécher')+'</span>'
 for(let b of findAll('#boite .tool,#boite .pan,#boite .well'))b.setAttribute('aria-pressed',b.matches('.sel,.on,.active'))
}
function fold(){
 if(!readyUI)return
 if(state.prep){state.prep=false;refreshUI()}
 $('tilt').style.visibility='';$('drawer').hidden=true;drawerKey='';findAll('[data-open]').forEach(b=>b.setAttribute('aria-expanded',false))
}
function openDrawer(k){
 const same=drawerKey===k;fold();if(same)return
 $('boite').classList.remove('small');$('shrink').innerHTML=ico('down')
 $('tilt').classList.remove('expanded');$('tilt').style.visibility='hidden';$('drawer').hidden=false;drawerKey=k
 for(let b of findAll('[data-open]')){$(b.dataset.open).hidden=b.dataset.open!==k;b.setAttribute('aria-expanded',b.dataset.open===k)}
 $('drawerTitle').firstChild.textContent=({toolPage:'Les outils',mixPage:'La palette',tunePage:'Le geste'})[k];syncDock()
}
function cleanupUI(){if(!readyUI)return;fold();stopCountdown();$('nextStep').classList.remove('done');$('tilt').classList.remove('expanded');$('mission').hidden=true;task=null;$('boite').classList.remove('small');$('shrink').innerHTML=ico('down');$('toast').classList.remove('show');$('c-panel').classList.remove('show');$('psy-close').click()}
const helpPages=[
 ['Débuter','Le premier trait','Choisis <b>Peindre librement</b>. Pose le doigt sur le papier et ralentis pour élargir le trait. La pointe est décalée de 42 pixels au-dessus du doigt pour rester visible. Tu peux couper ce décalage dans Atelier → Confort.','<b>Deux doigts</b> déplacent et agrandissent la vue. Pour retrouver le cadrage initial, ouvre Atelier → Confort → Recentrer.','<b>Annuler</b> restaure le papier humide. La flèche en bout de palette réduit la boîte. L’œil barré cache tout. Touche Outils pour revenir.'],
 ['Mélanger','Une couleur à toi','Ouvre <b>Mélanges</b>. Choisis une des trois coupelles et touche <b>Préparer</b>. Ajoute deux parts de citron et une part d’outremer en touchant les godets. Ajoute une goutte d’eau.','Touche <b>Charger le pinceau</b> puis peins. Rouvre Mélanges et touche la coupelle pour retrouver la même teinte. Vider efface uniquement la coupelle choisie.','<b>Rincer</b> rend la pointe propre et la charge d’eau claire. Maintiens un godet pour le réveiller. Dans Dosage, ajuste séparément l’eau, le pigment et la taille.'],
 ['L’eau','Le bon moment','Ouvre <b>Pente</b> et fais glisser la bille. L’eau suit la pente, les dépôts secs restent sur place. À plat remet la feuille à l’horizontale.','<b>Capteur</b> utilise la position actuelle comme référence. Une fois le capteur actif, À plat le recalibre. Si le navigateur refuse l’accès, la bille reste disponible.','<b>Pause</b> fige le temps et permet de poser de nouvelles marques. Sécher accélère l’évaporation sur ta feuille. Pour étudier les textures, essaie les trois chutes dans Atelier → Papier.'],
 ['À deux','Peindre à quatre mains','Ouvre un tableau du printemps et regarde-le se construire. Dès que tu touches le papier, le peintre te laisse la main. L’eau continue de bouger.','<b>Protégé</b> garde tes gestes à l’abri des prochains coups de pinceau. L’eau peut toujours traverser la zone. Touche <b>Rendre le pinceau</b> et ouvre A / B pour lire les décisions du peintre.','Dans <b>Prisme</b>, la lumière transforme tes couleurs. Le bouton Prisme ouvre les réglages de lumière sur ta feuille même : charges, effets, régie en direct et musique.'],
 ['Conserver','Une feuille, deux destins','<b>A / B</b> permet de garder un instant humide en A. Compare-le directement à une copie B, ou incline A quelques secondes pour préparer B. Le premier curseur change le zoom des deux vues. Le second déplace la séparation.','Reprends une feuille en touchant Version A ou Version B. Les versions restent en mémoire pendant la séance. Utilise <b>Fichier A</b> et <b>Fichier B</b> pour garder les deux.','Dans <b>Atelier → Fichiers</b>, choisis .aqm pour retrouver la matière et les mélanges, PNG pour l’image seule ou Image avec effets pour les lumières de Prisme. Le fichier humide ne rejoue pas le spectacle.']
]
const experiments=[
 ['Un ciel qui fuse','blue','Compare la couleur sur le papier sec et sur une bande mouillée.',[
 ['Mouille une large bande verticale au milieu de la feuille. Le pinceau contient déjà de l’eau claire.',0,-1,.98,.98],
 ['Traverse cette bande avec un long trait bleu horizontal. Observe où le bord devient flou.',0,0,.54,.56],
 ['Ouvre Pente et déplace la bille. Observe les grains qui restent derrière la couleur.']]],
 ['Une fleur dans le rose','s2','Une goutte d’eau claire repousse le pigment et dessine une auréole.',[
 ['Peins un petit lac rose en repassant deux ou trois fois au même endroit.',0,9,.84,.97],
 ['Laisse le reflet faiblir, puis touche le centre du rose avec la pipette d’eau claire.',4,-1,.95,.6],
 ['Essaie une seconde goutte près du bord. Compare les deux auréoles.']]],
 ['Le bout de la branche','wood','Du bois rugueux à la pointe d’une brindille.',[
 ['Pose une branche en biais avec la brosse sèche. Observe les petits blancs entre les poils.',3,6,.1,.79],
 ['Pars de la branche et trace deux rameaux fins en accélérant le geste.',2,7,.42,.29],
 ['Touche le bout des rameaux pour faire éclore des feuilles vertes.',0,10,.48,.34]]]
]
function guidePage(i){
 findAll('#chapters button').forEach((b,j)=>b.classList.toggle('chosen',i===j))
 let p=helpPages[i],el=$('explain')
 el.innerHTML=p?'<h2>'+p[1]+'</h2>'+p.slice(2).map((v,n)=>'<section><i>'+(n+1)+'</i><p>'+v+'</p></section>').join('')+'<button id="tryIt">Faire un essai guidé　→</button>':'<h2>Trois petits défis</h2><p>Une feuille neuve et les outils déjà réglés. Avance à ton rythme, puis garde ton dessin.</p>'+experiments.map(([n,id,t],j)=>'<button data-try="'+j+'"><img alt="" src="'+samples[id]+'"><span>'+n+'<small>'+t+'</small></span>'+ico('play')+'</button>').join('')
 if(i===0){el.insertAdjacentHTML('beforeend','<h2>Les douze outils</h2><div class="look">'+toolnames.map((n,j)=>'<button><i class="sprite"></i>'+n+'</button>').join('')+'</div><p class="lookText"></p>');findAll('.look button').forEach((b,j)=>{sprite(b.firstChild,j);b.onclick=()=>{findAll('.look button').forEach(x=>x.setAttribute('aria-pressed',x===b));document.querySelector('.lookText').textContent=how[j]}});document.querySelector('.look button').click()}
 if(p)$('tryIt').onclick=()=>guidePage(5)
 else findAll('[data-try]').forEach(b=>b.onclick=()=>{$('guide').close();changePage(()=>{launch('blank');task={id:+b.dataset.try,i:0};step()})})
 el.scrollTop=0
}
function showHelp(i){stopCountdown();clearTimeout(hideLater);closeMenus();guidePage(i);$('guide').showModal()}
function step(){
 if(!task)return
 let exp=experiments[task.id],a=exp[3][task.i]
 if(!a){$('mission').hidden=true;task=null;toast('À toi de continuer, ou de conserver ta feuille depuis Atelier.',null,3200);return}
 fold();captionShow('');$('mission').hidden=false;$('nextStep').textContent=task.i===2?'Terminer':'Suite';$('instructions').innerHTML='<b>'+exp[0]+'　·　'+(task.i+1)+'/3</b>'+a[0]
 if(a.length>1){let [,kind,col,water,size]=a;state.kind=kind%4;state.tool=kind===4?'pipette':'brush';state.water=water;state.size=size;state.pig=.9;state.dirtAmt=0;state.lastLoad=null;rainbow=false
 if(col<0)selectWater();else{state.panWet[col]=1;selectPig(col)}
 for(let k of ['water','pig','size'])syncSlider(k);refreshUI()}
}
function onGesture(c){if(task)$('nextStep').classList.add('done')}
function edition(){
 const on=(id,fn)=>$(id).addEventListener('click',fn)
 for(let dir of [-1,1]){let b=document.createElement('button');b.className='jump';b.textContent=dir===1?'›':'‹';b.setAttribute('aria-label',dir===1?'Page suivante':'Page précédente');b.onclick=()=>{let a=pages.flat().map(x=>x[0]).filter(x=>x!=='fxFree'&&x!=='fxRegie');choose(a[(a.indexOf(CARNET.active)+dir+a.length)%a.length],CARNET.contemplation)};if(dir===1)$('c-banner').append(b);else $('c-banner').prepend(b)}
 
 for(let b of findAll('[data-icon]'))b.insertAdjacentHTML('afterbegin',ico(b.dataset.icon))
 for(let b of findAll('.helpLink'))b.onclick=()=>showHelp(0)
 $('chapters').innerHTML=helpPages.map(p=>'<button>'+p[0]+'</button>').join('')+'<button>Défis</button>'
 findAll('#chapters button').forEach((b,i)=>b.onclick=()=>guidePage(i))
 on('guideClose',()=>$('guide').close());on('demo',()=>showHelp(5));on('importHome',()=>$('act-open').click())
 on('noPage',()=>$('confirmPage').close());on('savePage',()=>{$('confirmPage').close();cClose();unveil();$('act-save').click()})
 on('yesPage',()=>{$('confirmPage').close();pendingPage?.();pendingPage=null})
 on('nextStep',()=>{if(task){task.i++;$('nextStep').classList.remove('done');step()}});on('byeStep',()=>{task=null;$('mission').hidden=true})
 for(let d of findAll('dialog'))d.onclick=e=>{if(e.target===d&&e.clientX<d.getBoundingClientRect().left)d.close()}
 on('countdown',stopCountdown);for(const type of ['pointerdown','wheel','keydown'])$('c-cover').addEventListener(type,stopCountdown)
 on('closeAt',closeMenus)
 const [files,paper,qual,comfort,misc]=findAll('#atelier>.m')
 files.append($('recent'));paper.append($('act-chutes'));comfort.append($('nature'),$('act-parole'),$('act-full'),$('act-view'));files.append($('act-notes'));misc.remove()
 files.insertAdjacentHTML('afterbegin','<p>Le fichier .aqm garde l’eau et les mélanges. Le PNG garde l’image.</p>')
 paper.insertAdjacentHTML('afterbegin','<p>Ces réglages s’appliqueront à ta prochaine feuille.</p>')
 qual.insertAdjacentHTML('beforeend','<p>Choisis Fluide si le geste prend du retard. Fin donne davantage de détail aux dépôts.</p>')
 comfort.insertAdjacentHTML('beforeend','<button class="mact" id="soundSetting">Son des outils</button>')
 on('soundSetting',()=>$('btn-sound').click())
 for(let [id,label] of Object.entries({'btn-undo':'Annuler le dernier geste','btn-rinse':'Rincer le pinceau',slope:'Pente du papier'}))$(id).setAttribute('aria-label',label)
 const setSettings=i=>{findAll('#settings button').forEach((b,j)=>b.classList.toggle('chosen',j===i));[files,paper,qual,comfort].forEach((m,j)=>m.hidden=[0,1,1,2][j]!==i);$('atelier').scrollTop=0}
 findAll('#settings button').forEach((b,i)=>b.onclick=()=>setSettings(i));setSettings(0)
 const box=$('boite'),r=$('ribbon'),group=$('btn-undo').parentNode
 $('toolPage').append($('brush-group'),$('tool-group'))
 findAll('#toolPage button').forEach((b,i)=>{b.innerHTML='<i class="sprite"></i>'+toolnames[i];sprite(b.firstChild,i);onTool(b)})
 function onTool(b){b.addEventListener('click',()=>{$('hintLine').textContent=how[toolnames.indexOf(b.textContent)]})}
 $('toolPage').insertAdjacentHTML('beforeend','<button id="rub-gum" class="mact" hidden>Frotter la gomme</button>');on('rub-gum',()=>{frotterGomme();fold()})
 $('mixPage').append($('wells'),$('btn-prep'));$('mixPage').insertAdjacentHTML('beforeend','<button id="clearWell">Vider</button><div id="recipe"></div>')
 on('clearWell',()=>{state.wells[state.activeWell]={w:0,v:ZERO12.slice()};refreshUI()})
 $('tunePage').append($('sliders'));$('tunePage').insertAdjacentHTML('afterbegin','<i id="sampleStroke"></i>')
 $('btn-undo').innerHTML=ico('undo')+'<span>Annuler</span>'
 $('btn-rinse').removeAttribute('style');$('btn-rinse').innerHTML=ico('drop')+'<span>Rincer</span>'
 r.insertBefore(group,$('shrink'));box.insertAdjacentHTML('beforeend','<div id="swatches"><button id="paintPick"><i id="paintChip"></i><span id="paintName"></span></button></div>')
 $('swatches').append($('pans'),$('btn-rinse'))
 findAll('#boite>.row').forEach(b=>b.remove())
 $('pan-water').insertAdjacentHTML('beforeend',ico('drop'))
 findAll('#pans [data-p]').forEach(b=>b.addEventListener('click',e=>{if(!e.detail&&e.pointerType!=='touch'&&!e.pointerType)interactPan(+b.dataset.p)}))
 findAll('[data-open]').forEach(b=>b.onclick=()=>openDrawer(b.dataset.open))
 on('paintPick',()=>openDrawer('mixPage'))
 on('shrink',()=>{fold();$('shrink').innerHTML=ico(box.classList.toggle('small')?'up':'down')})
 on('fold',fold);on('slope',()=>$('tilt').classList.toggle('expanded'))
 on('btn-hide',fold);on('btn-rinse',()=>{fold();syncDock()})
 on('btn-sound',syncDock);on('btn-dry',syncDock);on('btn-pause',syncDock)
 $('boite').addEventListener('input',syncDock)
 $('sheet').addEventListener('pointerdown',()=>{fold();if(matchMedia('(max-height:480px) and (orientation:landscape)').matches&&!$('boite').classList.contains('small')){$('boite').classList.add('small');$('shrink').innerHTML=ico('up')}$('tilt').classList.remove('expanded');$('c-panel').classList.remove('show');psyReplier(true)},true)
 for(let id of ['btn-studies','btn-atelier','versions','btn-psy','btn-carnet'])on(id,()=>{fold();$('tilt').classList.remove('expanded')})
 $('c-panel').prepend($('c-close-panel'));$('c-close-panel').textContent='×';$('c-close-panel').setAttribute('aria-label','Fermer')
 $('psy-panel').prepend($('psy-close'));$('psy-close').textContent='×';$('psy-close').setAttribute('aria-label','Fermer')
 $('c-panel').insertBefore($('c-version-info'),$('c-panel').querySelector('.crow'))
 $('c-version-l').parentNode.insertBefore($('c-compare'),$('c-version-l'))
 $('tilt-disc').addEventListener('pointerup',()=>{$('slope').classList.toggle('lit',Math.hypot(state.userTiltX,state.userTiltY)>.03)})
 on('btn-flat',()=>$('slope').classList.remove('lit'))
 $('zoomAB').insertAdjacentHTML('beforebegin','<span>Zoom</span>')
 readyUI=true;syncDock()
}

function front(){
 edition();
 $('c-cover').addEventListener('keydown',()=>clearTimeout(autoStart))
 $('showPrint').onclick=()=>{closeMenus();if(!Psy.active&&!CARNET.active?.startsWith('p')){$('act-png').click();return}
 engine.prepareFrame();engine.renderPsy(Psy.active?Psy.uniforms():prism());canvas.toBlob(b=>{if(b)download(b,'Prisme-'+stamp()+'.png')})}
 $('memo').onclick=()=>{let x=album[+$('album').value];if(x)changePage(async()=>{let {header,arrs}=await engine.readFile(x.blob);interruptStudy();engine.restore(header,arrs);applyHeader(header);closeMenus();cClose();unveil();toast('Feuille retrouvée · '+x.name)})}
 
 if(/swiftshader|llvmpipe/i.test(engine.gpuName)||navigator.deviceMemory<=2||(typeof AQ_APPAREIL!=='undefined'&&AQ_APPAREIL.niveau==='low')){state.quality='low';syncSeg('seg-qual','low')}
 for(const id of ['btn-atelier','brand','btn-studies','btn-carnet','btn-psy','versions'])$(id).addEventListener('click',()=>{if(id!=='versions')$('c-panel').classList.remove('show');if(id!=='btn-psy')$('psy-close').click()},true)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)sound.ctx?.suspend().catch(()=>{});else{lastNow=performance.now();sound.ctx?.resume().catch(()=>{});if(state.study?.active&&navigator.wakeLock)navigator.wakeLock.request('screen').then(x=>wakeLock=x).catch(()=>{})}})
 
 $('c-contemplate').title='Feuilleter le printemps, les études et les tableaux de Prisme';
 cOpen();tab(0);$('c-close-cover').onclick=unveil
 document.querySelectorAll('#tabs button').forEach((b,i)=>b.onclick=()=>tab(i))
 $('versions').onclick=()=>{$('c-panel').classList.toggle('show');updateCarnetUI()}
 $('nature').onclick=()=>{nature=!nature;$('nature').textContent='Ambiance · '+(nature?'oui':'non');Ambience.start(CARNET.active||'isle')}
 $('dropB').onclick=()=>{let e=CARNET.compare.eng;e.enqueue({mode:1,x0:e.simW*.55,y0:e.simH*.5,radius:e.simH*.059,waterLoad:1,pigLoad:0,load:ZERO12,at:0})}
 $('zoomAB').oninput=e=>{engine.zoom=CARNET.compare.eng.zoom=+e.target.value}
 for(let k of ['A','B'])$('save'+k).onclick=()=>CARNET.compare[k]?download(CARNET.compare[k],'Lavis-'+k+'.aqm'):toast('Version '+k+' encore vide.')
 $('c-cover').addEventListener('pointerdown',()=>clearTimeout(autoStart))
 $('c-cover').addEventListener('wheel',()=>clearTimeout(autoStart))
 $('reveal').addEventListener('click',unveil)
 $('btn-hide').addEventListener('click',()=>{$('c-panel').classList.remove('show');$('psy-close').click()})
 $('btn-carnet').onclick=()=>clearTimeout(hideLater)
 document.addEventListener('pointerdown',()=>clearTimeout(hideLater),true)
 startCountdown()
}

// ---------- le peintre qui parle (toutes les pages, discret, désactivable dans Atelier → Confort) ----------
// Les phrases sont celles que le peintre écrit dans son journal (cSay → state.study.log, psySay → Psy.log) : une ligne qui
// apparaît en bas de la feuille et s'efface. Rien ne s'affiche pendant un geste.
let paroleOn = true, paroleDerniere = null, paroleT = 0;
try { paroleOn = localStorage.getItem('aquareve:parole') !== 'non'; } catch(e){}
function parolePeintre(dt){
  const log = Psy.active ? Psy.log : (CARNET.active && state.study ? state.study.log : null), der = log && log.length ? log[log.length - 1] : null;
  if(der && der !== paroleDerniere){
    paroleDerniere = der;
    if(paroleOn){ majDockH(); const el = $('parole'); el.textContent = der; el.classList.add('show'); paroleT = Math.min(9, 3.2 + der.length / 22); }
  }
  if(paroleT > 0 && (paroleT -= dt) <= 0) $('parole').classList.remove('show');
}
function syncParole(){ $('h-parole').textContent = paroleOn ? 'oui' : 'non'; if(!paroleOn) $('parole').classList.remove('show'); }
$('act-parole').addEventListener('click', () => { paroleOn = !paroleOn; try { localStorage.setItem('aquareve:parole', paroleOn ? 'oui' : 'non'); } catch(e){} syncParole(); });
syncParole();
// contemplation : la page suivante glisse comme une page tournée (pas d'écran vide entre deux tableaux)
function pageTournee(){ const c = $('sheet'); c.classList.remove('tourne'); void c.offsetWidth; c.classList.add('tourne'); setTimeout(() => c.classList.remove('tourne'), 1500); }
// hauteur de la boîte (le dock) : la parole et le tiroir de Prisme se posent juste au-dessus
function majDockH(){ const b = $('boite'); const h = b && !document.body.classList.contains('hide-ui') ? b.getBoundingClientRect().height : 0; document.documentElement.style.setProperty('--dock-h', Math.round(h || 0) + 'px'); }
document.addEventListener('aq-peintre', e => { const t = e.detail && e.detail.texte; if(!t || !paroleOn) return; paroleDerniere = t; majDockH(); const el = $('parole'); el.textContent = t; el.classList.add('show'); paroleT = Math.min(9, 3.2 + t.length / 22); });
// D'après le motif : l'image de référence, en vignette repliée dans un coin ; la toucher l'agrandit (et la replie)
function motifRef(id){
  const b = $('motif-ref'), src = id && id.startsWith('motif-') ? (state.study?.motif?.src || (typeof AQ_MOTIFS !== 'undefined' && AQ_MOTIFS[id.slice(6)]?.src)) : null;
  b.hidden = !src; b.classList.remove('grand'); if(src) b.querySelector('img').src = src;
}
$('motif-ref').addEventListener('click', () => { $('motif-ref').classList.toggle('grand'); clearTimeout(hideLater); });
