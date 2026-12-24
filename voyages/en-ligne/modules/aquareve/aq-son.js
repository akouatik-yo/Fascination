'use strict';
// aq-son.js — `Sound` (bruit du pinceau, petits sons) et `Ambience` (la rivière : nappe d'eau qui suit le débit de la feuille,
// glouglous, averse quand le peintre goutte, oiseaux, papier ; coupée par défaut, « Ambiance » dans l'Atelier).
// Tout passe par la sortie commune (../son/sortie.js : compresseur doux, limiteur, plafond strict, un peu de plein air).
// Script classique (pas de module, pas d'IIFE) : les déclarations de premier niveau sont partagées entre tous les fichiers.
// Dépend de : ../son/sortie.js, ../son/nappe.js (facultatifs : sans eux, sortie directe et rivière de bruit filtré)
class Sound {
  constructor(){ this.enabled = true; this.ctx = null; this.ready = false; this.out = null; this.sortie = null; }
  unlock(){
    if(!this.enabled&&!nature) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if(!AC) return;
    if(!this.ctx){ try { this.ctx = new AC({ latencyHint: 0.12 }); this._sortie(); this._build(); } catch(e){ return; } }
    if(this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }
  // La sortie commune : la rive (réverbération plein air discrète), compresseur doux, limiteur à −1,5 dBFS.
  _sortie(){
    const ctx = this.ctx;
    if(typeof SORTIE_AUDIO !== 'undefined'){
      try { this.sortie = SORTIE_AUDIO.creer(ctx, { reglages: { salle: 'plein-air', espace: 14, compresseur: 28, largeur: 115 } }); this.out = this.sortie.entree; return; } catch(e){ this.sortie = null; }
    }
    this.out = ctx.destination;
  }
  _build(){
    const ctx = this.ctx, sr = ctx.sampleRate, len = Math.floor(sr * 2);
    const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0;
    for(let i = 0; i < len; i++){
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.03; b1 = 0.95 * b1 + w * 0.05; b2 = 0.72 * b2 + w * 0.12; b3 = 0.35 * b3 + w * 0.2;
      d[i] = (b0 + b1 + b2 + b3 + w * 0.1) * 0.34;
    }
    const cross = Math.floor(sr * 0.04);
    for(let i = 0; i < cross; i++){ const t = i / cross; d[i] = d[i] * t + d[len - cross + i] * (1 - t); }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    this.wetF = ctx.createBiquadFilter(); this.wetF.type = 'bandpass'; this.wetF.frequency.value = 520; this.wetF.Q.value = 0.8;
    this.wetG = ctx.createGain(); this.wetG.gain.value = 0;
    this.dryF = ctx.createBiquadFilter(); this.dryF.type = 'bandpass'; this.dryF.frequency.value = 1900; this.dryF.Q.value = 2.0;
    this.dryMod = ctx.createGain(); this.dryMod.gain.value = 0.8;
    this.lfo = ctx.createOscillator(); this.lfo.frequency.value = 24;
    this.lfoG = ctx.createGain(); this.lfoG.gain.value = 0.2;
    this.lfo.connect(this.lfoG).connect(this.dryMod.gain);
    this.dryG = ctx.createGain(); this.dryG.gain.value = 0;
    src.connect(this.wetF).connect(this.wetG).connect(this.out);
    src.connect(this.dryF).connect(this.dryMod).connect(this.dryG).connect(this.out);
    src.start(); this.lfo.start(); this.ready = true;
  }
  setEnabled(on){ this.enabled = on; if(!on){ this.brush(false, 0, 1, 0); } else this.unlock(); }
  brush(active, speed, load, kind){
    if(!this.ready || !this.ctx) return;
    const now = this.ctx.currentTime;
    if(!active || !this.enabled || this.ctx.state !== 'running'){
      this.wetG.gain.setTargetAtTime(0, now, 0.035); this.dryG.gain.setTargetAtTime(0, now, 0.03); return;
    }
    const sp = Math.min(Math.max(speed, 0), 1), ld = Math.min(Math.max(load, 0), 1);
    const dry = kind === 3 ? 0.95 : 1 - ld;
    const lvl = Math.pow(sp, 0.7) * (0.035 + 0.03 * sp);
    this.wetF.frequency.setTargetAtTime(300 + 420 * sp + 260 * ld, now, 0.05);
    this.wetG.gain.setTargetAtTime(lvl * (0.3 + 0.7 * ld), now, 0.04);
    this.dryF.frequency.setTargetAtTime(1450 + 1700 * sp, now, 0.05);
    this.lfo.frequency.setTargetAtTime(15 + 36 * sp, now, 0.06);
    this.dryG.gain.setTargetAtTime(lvl * Math.pow(dry, 1.3), now, 0.035);
  }
  blip(f0, f1, dur, level, type, pan){
    if(!this.enabled || !this.ready || !this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(Math.max(f0, 20), t);
    if(f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(level, t + Math.min(0.008, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let last = o.connect(g);
    if(pan && ctx.createStereoPanner){ const p = ctx.createStereoPanner(); p.pan.value = pan; last = last.connect(p); }
    last.connect(this.out); o.start(t); o.stop(t + dur + 0.02);
  }
  drop(size = 0.5){ const s = Math.min(Math.max(size, 0), 1), b = 760 - 300 * s; this.blip(b, b * 1.7, 0.06, 0.032, 'sine'); }
  tick(){ this.blip(240, 120, 0.02, 0.022, 'triangle'); }
  clack(){ this.blip(1050, 420, 0.04, 0.055, 'triangle'); this.blip(190, 95, 0.05, 0.03, 'triangle'); }
  splash(){ this.blip(320, 520, 0.05, 0.02, 'sine'); }
  // les outils de l'atelier : sel (grains qui tintent), vaporisateur (souffle bref), gomme (frottement)
  salt(){ for(let i = 0; i < 5; i++) setTimeout(() => this.blip(2600 + Math.random() * 2200, 1900 + Math.random() * 900, 0.03, 0.009, 'triangle', Math.random() * 1.2 - 0.6), i * (18 + Math.random() * 30)); }
  spray(){ this.burst(0.09, 3800, 0.03); }
  rub(){ this.burst(0.16, 900, 0.022); }
  burst(dur, freq, level){
    if(!this.enabled || !this.ready || !this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx, t = ctx.currentTime, n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for(let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.9; g.gain.value = level;
    s.connect(f).connect(g).connect(this.out); s.start(t);
  }
}


// ---------- ambiance : la rivière ----------
// La nappe (../son/nappe.js, réglée en surface : eau claire, souffle du courant, à peine de pression) suit le débit mesuré
// par la sonde de la feuille (eau mobile) ; des glouglous (sinus qui montent, 25 à 70 ms, panoramique au hasard) s'y posent,
// plus nombreux quand l'eau coule ; une averse fine monte quand le peintre goutte ; oiseaux en courtes phrases, papier qui craque.
// Profils par page : rivière claire (Isle, héron), sous-bois (plus sourd, plus d'oiseaux), averse (ciel, la page de pluie), Prisme (eau profonde, sans oiseaux).
const Ambience = { ctx:null, nodes:[], timers:[], kind:null, nappe:null, bus:null, pluieG:null, pluie:0, debit:0, cible:0, tNappe:0, profil:null,
  PROFILS: {
    riviere: { eau:1.5, niveau:0.62, profondeur:0.04, note:49, oiseaux:7600, glou:1, averse:0.02 },
    sousbois: { eau:0.95, niveau:0.42, profondeur:0.18, note:44, oiseaux:4600, glou:0.6, averse:0.03 },
    averse: { eau:1.25, niveau:0.5, profondeur:0.08, note:46, oiseaux:11000, glou:0.8, averse:0.32 },
    prisme: { eau:0.7, niveau:0.45, profondeur:0.55, note:55, oiseaux:0, glou:0.35, averse:0 }
  },
  profilDe(kind){
    const k = String(kind || '');
    if(k === 'psy' || /^(p\d|fx)/.test(k)) return this.PROFILS.prisme;
    if(k === 'wood' || k === 'rain' || /sous-bois/.test(k)) return this.PROFILS.sousbois;
    if(k === 'sky' || /averse|pluie/.test(k)) return this.PROFILS.averse;
    return this.PROFILS.riviere;
  },
  _noise(seconds, type){
    const ctx = this.ctx, sr = ctx.sampleRate, len = Math.floor(sr*seconds), b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0);
    let b0=0,b1=0;
    for(let i=0;i<len;i++){ const w=Math.random()*2-1;
      if(type==='river'){ b0=0.997*b0+w*0.03; b1=0.95*b1+w*0.05; d[i]=(b0+b1+w*0.08)*0.35; }
      else if(type==='rain'){ b0=0.6*b0+w*0.2; b1=0.4*b1+w*0.25; d[i]=(b0+b1+w*0.1)*0.28; }
      else { d[i]=w*0.3; }
    }
    const cross = Math.floor(sr * 0.05);
    for(let i = 0; i < cross; i++){ const t = i / cross; d[i] = d[i] * t + d[len - cross + i] * (1 - t); }
    return b;
  },
  start(kind){
    this.stop();
    sound.unlock();
    if(!sound.ctx || !nature) return;
    this.ctx = sound.ctx; this.kind = kind; const P = this.profil = this.profilDe(kind);
    const ctx = this.ctx, now = ctx.currentTime, out = sound.out || ctx.destination;
    const bus = this.bus = ctx.createGain(); bus.gain.value = 0.0001; bus.gain.setTargetAtTime(0.7, now, 1.2); bus.connect(out); this.nodes.push(bus);
    if(typeof NAPPE !== 'undefined'){
      try { this.nappe = NAPPE.creer(ctx, { destination: bus }); this.nappe.regler({ profondeur: P.profondeur, poussee: 0, eau: P.eau, niveau: P.niveau, grave: 0.35, note: P.note }, 0.2); } catch(e){ this.nappe = null; }
    }
    if(!this.nappe){
      const river = ctx.createBufferSource(); river.buffer = this._noise(7,'river'); river.loop = true;
      const rf = ctx.createBiquadFilter(); rf.type='lowpass'; rf.frequency.value = 400 * P.eau + 200; rf.Q.value=0.4;
      const rg = ctx.createGain(); rg.gain.value = 0.3 * P.niveau;
      river.connect(rf).connect(rg).connect(bus); river.start(now + Math.random()*1.5); this.nodes.push(river,rf,rg);
    }
    // averse : bruit fin passe-haut, niveau = fond du profil + gouttes du peintre (décroît en quelques secondes)
    const rain = ctx.createBufferSource(); rain.buffer = this._noise(5,'rain'); rain.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type='highpass'; hp.frequency.value = 1800;
    const lp = ctx.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value = 7200;
    this.pluieG = ctx.createGain(); this.pluieG.gain.value = 0.0001; this.pluie = P.averse;
    rain.connect(hp).connect(lp).connect(this.pluieG).connect(bus); rain.start(now + 0.5); this.nodes.push(rain,hp,lp,this.pluieG);
    if(P.oiseaux) this._planifier(() => this.oiseau(), P.oiseaux);
    this._planifier(() => this.papier(), 9400);
    this.debit = 0; this.cible = 0.15; this.tNappe = 0;
  },
  _planifier(fn, moyenne){
    const suivant = () => { const id = setTimeout(() => { if(!this.ctx || !nature) return; fn(); suivant(); }, moyenne * (0.6 + Math.random() * 0.8)); this.timers.push(id); };
    suivant();
  },
  // une courte phrase : 2 à 5 notes glissées, la dernière plus basse
  oiseau(){
    const ctx = this.ctx, bus = this.bus; if(!ctx || !bus) return;
    const t0 = ctx.currentTime + 0.05, n = 2 + Math.floor(Math.random() * 4), f = 2200 + Math.random() * 1800, pan = Math.random() * 1.6 - 0.8;
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; if(p){ p.pan.value = pan; p.connect(bus); }
    for(let i = 0; i < n; i++){
      const t = t0 + i * (0.09 + Math.random() * 0.05), o = ctx.createOscillator(), g = ctx.createGain(), fi = f * (i === n - 1 ? 0.72 : 1 + 0.12 * Math.sin(i * 2.1));
      o.type = 'sine'; o.frequency.setValueAtTime(fi, t); o.frequency.exponentialRampToValueAtTime(fi * (1.18 + Math.random() * 0.2), t + 0.05);
      o.frequency.exponentialRampToValueAtTime(fi * 0.86, t + 0.09);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.009 + Math.random() * 0.007, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      o.connect(g).connect(p || bus); o.start(t); o.stop(t + 0.12);
    }
  },
  papier(){
    const ctx = this.ctx, bus = this.bus; if(!ctx || !bus) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type='triangle'; o.frequency.setValueAtTime(110+Math.random()*40, t);
    g.gain.setValueAtTime(0.0001,t); g.gain.linearRampToValueAtTime(0.006,t+0.01); g.gain.exponentialRampToValueAtTime(0.0001,t+0.12);
    o.connect(g).connect(bus); o.start(t); o.stop(t+0.16);
  },
  // un glouglou : une bulle qui monte (bien en dessous du niveau du lit d'eau)
  glou(force){
    const ctx = this.ctx, bus = this.bus; if(!ctx || !bus) return;
    const t = ctx.currentTime + Math.random() * 0.05, f = 380 + Math.random() * 720, d = 0.025 + Math.random() * 0.045;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (1.5 + Math.random() * 0.6), t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime((0.004 + 0.008 * Math.random()) * (0.6 + 0.6 * force), t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    let last = o.connect(g);
    if(ctx.createStereoPanner){ const p = ctx.createStereoPanner(); p.pan.value = Math.random() * 1.4 - 0.7; last = last.connect(p); }
    last.connect(bus); o.start(t); o.stop(t + d + 0.02);
  },
  // le peintre (ou la pipette) laisse tomber une goutte : un « plic » et l'averse qui monte un peu
  goutte(taille){
    if(!this.ctx || !this.bus) return;
    this.pluie = Math.min(0.6, this.pluie + 0.02 + 0.03 * (taille || 0.5));
    const ctx = this.ctx; if(ctx.currentTime - (this._plic || 0) < 0.06) return; this._plic = ctx.currentTime;
    const t = ctx.currentTime + Math.random() * 0.04, f = 1300 + Math.random() * 1300;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.9, t + 0.035);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.008, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    o.connect(g).connect(this.bus); o.start(t); o.stop(t + 0.07);
  },
  // à chaque image : le débit suit l'eau mobile mesurée par la sonde (state.lastProbe, une fois par seconde)
  maj(dt){
    if(!this.ctx || !this.bus || !nature) return;
    const P = this.profil, pr = state.lastProbe;
    if(pr && isFinite(pr.maxWS)) this.cible = Math.min(1, Math.sqrt(Math.max(0, pr.maxWS) * 140) + (engine && engine.queue.length ? 0.15 : 0));
    if(state.paused) this.cible = 0;
    this.debit += (this.cible - this.debit) * (1 - Math.exp(-dt * 0.8));
    const base = P.averse || 0; this.pluie += (base - this.pluie) * (1 - Math.exp(-dt * 0.35));
    this.tNappe += dt;
    if(this.tNappe > 0.1){
      this.tNappe = 0; const t = this.ctx.currentTime;
      if(this.nappe) this.nappe.regler({ profondeur: P.profondeur, poussee: 0.05 + 0.25 * this.debit, eau: P.eau * (0.85 + 0.3 * this.debit), niveau: P.niveau * (0.75 + 0.45 * this.debit), grave: 0.35, note: P.note });
      this.pluieG.gain.setTargetAtTime(0.11 * this.pluie, t, 0.4);
    }
    if(Math.random() < dt * (1.2 + 9 * this.debit) * P.glou) this.glou(this.debit);
  },
  stop(){
    this.timers.forEach(t => clearTimeout(t)); this.timers = [];
    if(this.nappe){ try { this.nappe.detruire(); } catch(e){} this.nappe = null; }
    this.nodes.forEach(n => { try { if(n.stop) n.stop(); else n.disconnect(); } catch(e){} });
    this.nodes = []; this.bus = null; this.pluieG = null;
  }
};
