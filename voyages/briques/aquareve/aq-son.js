'use strict';
// aq-son.js — `Sound` (bruit du pinceau, petits sons) et `Ambience` (rivière, averse, oiseaux ; coupée par défaut).
// Script classique (pas de module, pas d'IIFE) : les déclarations de premier niveau sont partagées entre tous les fichiers.
class Sound {
  constructor(){ this.enabled = true; this.ctx = null; this.ready = false; }
  unlock(){
    if(!this.enabled&&!nature) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if(!AC) return;
    if(!this.ctx){ try { this.ctx = new AC(); this._build(); } catch(e){ return; } }
    if(this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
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
    src.connect(this.wetF).connect(this.wetG).connect(ctx.destination);
    src.connect(this.dryF).connect(this.dryMod).connect(this.dryG).connect(ctx.destination);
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
  blip(f0, f1, dur, level, type){
    if(!this.enabled || !this.ready || !this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(Math.max(f0, 20), t);
    if(f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(level, t + Math.min(0.008, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  drop(size = 0.5){ const s = Math.min(Math.max(size, 0), 1), b = 760 - 300 * s; this.blip(b, b * 1.7, 0.06, 0.032, 'sine'); }
  tick(){ this.blip(240, 120, 0.02, 0.022, 'triangle'); }
  clack(){ this.blip(1050, 420, 0.04, 0.055, 'triangle'); this.blip(190, 95, 0.05, 0.03, 'triangle'); }
  splash(){ this.blip(320, 520, 0.05, 0.02, 'sine'); }
}


// ---------- ambiance : rivière, oiseaux, averse ; silences ----------
const Ambience = { ctx:null, nodes:[], timers:[], kind:null,
  _noise(seconds, type){
    const ctx = this.ctx, sr = ctx.sampleRate, len = Math.floor(sr*seconds), b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0);
    let b0=0,b1=0,b2=0,b3=0;
    for(let i=0;i<len;i++){ const w=Math.random()*2-1;
      if(type==='river'){ b0=0.997*b0+w*0.03; b1=0.95*b1+w*0.05; d[i]=(b0+b1+w*0.08)*0.35; }
      else if(type==='rain'){ b0=0.6*b0+w*0.2; b1=0.4*b1+w*0.25; d[i]=(b0+b1+w*0.1)*0.28; }
      else { d[i]=w*0.3; }
    }
    return b;
  },
  start(kind){
    this.stop();
    sound.unlock();
    if(!sound.ctx || !nature) return;
    this.ctx = sound.ctx; this.kind = kind;
    const ctx = this.ctx, now = ctx.currentTime;
    const bus = ctx.createGain(); bus.gain.value = 0.0001; bus.gain.setTargetAtTime(0.7, now, 1.2); bus.connect(ctx.destination); this.nodes.push(bus);
    const river = ctx.createBufferSource(); river.buffer = this._noise(7,'river'); river.loop = true; river.playbackRate.value = 0.94 + Math.random()*0.12;
    const rf = ctx.createBiquadFilter(); rf.type='lowpass'; rf.frequency.value = kind==='isle'?900:520; rf.Q.value=0.4;
    const rg = ctx.createGain(); rg.gain.value = kind==='wood'?0.10:0.20;
    river.connect(rf).connect(rg).connect(bus); river.start(now + Math.random()*1.5); this.nodes.push(river,rf,rg);
    if(kind === 'sky' || kind === 'isle'){
      const rain = ctx.createBufferSource(); rain.buffer = this._noise(5,'rain'); rain.loop = true;
      const hp = ctx.createBiquadFilter(); hp.type='highpass'; hp.frequency.value = 1800;
      const rai = ctx.createGain(); rai.gain.value = kind==='sky'?0.10:0.045;
      rain.connect(hp).connect(rai).connect(bus); rain.start(now + 2); this.nodes.push(rain,hp,rai);
    }
    const birdTimer = setInterval(() => {
      if(!this.ctx || !nature) return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      const f = 1800 + Math.random()*2400;
      o.type = 'sine'; o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f*(0.6+Math.random()*0.8), t+0.08+Math.random()*0.1);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.014+Math.random()*0.012, t+0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t+0.16+Math.random()*0.2);
      o.connect(g).connect(bus); o.start(t); o.stop(t+0.4);
    }, kind==='wood'? 5200 : 7600);
    this.timers.push(birdTimer);
    const paperTimer = setInterval(() => {
      if(!this.ctx || !nature) return;
      const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type='triangle'; o.frequency.setValueAtTime(110+Math.random()*40, t);
      g.gain.setValueAtTime(0.0001,t); g.gain.linearRampToValueAtTime(0.008,t+0.01); g.gain.exponentialRampToValueAtTime(0.0001,t+0.12);
      o.connect(g).connect(bus); o.start(t); o.stop(t+0.16);
    }, 9400);
    this.timers.push(paperTimer);
  },
  stop(){
    this.timers.forEach(t => clearInterval(t)); this.timers = [];
    this.nodes.forEach(n => { try { if(n.stop) n.stop(); else n.disconnect(); } catch(e){} });
    this.nodes = [];
  }
};
