'use strict';
// aq-nuanceurs.js — le nuanceur psychédélique du Prisme (FS_PSY). Les douze autres programmes GLSL ES 3.00 (papier, flou, copie, geste, vitesses MAC, advection, eau, dépôt ×3, optique, sonde, point, rendu)
// et le bruit psrdnoise (MIT, voir LICENCES.txt) sont dans la brique ../aquarelle/aquarelle.js.
// Script classique (pas de module, pas d'IIFE) : les déclarations de premier niveau sont partagées entre tous les fichiers.

// Post-traitement psychédélique : un seul plein-écran, coût borné.
const FS_PSY = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uTime, uAmount, uChroma, uPulse, uHalo, uKaleido, uMirror, uFlow, uSat, uVignette;
uniform int uSides;
out vec4 oCol;
vec3 tx(vec2 uv){ return texture(uTex, clamp(uv, vec2(0.001), vec2(0.999))).rgb; }
void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 p = uv - 0.5;
  float rv = length(p);                                   // rayon de vignette (cadre de l'écran)
  vec2 isoK = uRes / min(uRes.x, uRes.y);                 // repère isotrope : le kaléidoscope reste rond en portrait
  vec2 pi = p * isoK;
  float r = length(pi);
  float a = atan(pi.y, pi.x);
  float amt = max(uAmount, 0.0);
  if(uKaleido > 0.5){
    a+=.21*sin(uTime*.17)+.36*sin(7.*r-uTime*.24);
    float sec = 6.2831853 / float(uSides);
    a = mod(a + sec * 0.5, sec) - sec * 0.5;
    if(uMirror > 0.5) a = abs(a);
    uv = 0.5 + vec2(cos(a), sin(a)) * r / isoK;
  }
  if(uFlow > 0.5){
    uv += vec2(sin(uv.y * 9.0 + uTime * 0.55), cos(uv.x * 7.0 - uTime * 0.42)) * 0.005 * amt;
  }
  float ca = uChroma * 0.006 * amt;
  vec3 col;
  col.r = tx(uv + vec2(ca, 0.0)).r;
  col.g = tx(uv).g;
  col.b = tx(uv - vec2(ca, 0.0)).b;
  if(uHalo > 0.5){
    vec3 h = vec3(0.0);
    for(int i = 1; i <= 4; i++){
      float k = float(i) * 0.0035 * amt;
      h += tx(uv + vec2(k, 0.0)) + tx(uv - vec2(k, 0.0)) + tx(uv + vec2(0.0, k)) + tx(uv - vec2(0.0, k));
    }
    col = mix(col, h / 16.0, 0.32 * uHalo);
  }
  if(uPulse > 0.5){
    float pulse = 0.5 + 0.5 * sin(uTime * 0.9 + r * 5.0);
    col *= 0.88 + 0.24 * pulse * uPulse;
    col += vec3(0.02, 0.01, 0.04) * pulse * uPulse;
  }
  if(uSat > 0.5){
    float l = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(vec3(l), col, 1.0 + 0.25 * uSat);
  }
  vec3 dye=pow(max(vec3(.0),1.-col),vec3(.85));
  float depth=dot(dye,vec3(.26,.55,.19));
  vec3 aura=.52+.47*cos(vec3(.6,2.4,4.7)+depth*10.+r*5.+uTime*.22+vec3(dye.b,dye.r,dye.g)*4.);
  vec3 gem=vec3(.012,.035,.086)+aura*pow(max(0.,sin(depth*10.+.2)),2.)*.79+col*col*.26;
  gem+=.37*aura*depth+.18*sqrt(max(col,vec3(.0)));col=mix(col,gem,clamp(amt*.99,0.,.94));
  float v = 1.0 - smoothstep(0.30, 0.98, rv);
  col *= mix(1.0, mix(0.62, 1.0, v), uVignette);
  float g = fract(sin(dot(gl_FragCoord.xy + uTime * 17.0, vec2(12.9898, 78.233))) * 43758.5453);
  col += (g - 0.5) * 0.018;
  oCol = vec4(col, 1.0);
}`;
