/* Arbre-Monde — am-lumiere.js : ce que les matières vivantes partagent (GLSL) : volume de lumière cuit, ombre de la lampe, mise au ton (les très vives gardent leur teinte). */
(function () {
  'use strict';
  const AM = window.AM;
  // Éclairement au point P pour la normale N. A : tout sauf le direct de la lampe ; B : la lampe seule (elle reçoit l'ombre portée).
  AM.GL_VOLUME = `
uniform sampler3D uVol; uniform vec3 uVlo, uVhi, uVn; uniform float uVmax; uniform vec3 uFeux;
vec3 volFace(vec3 q, float f, float bloc){ float z = clamp(q.z*uVn.z, .5, uVn.z-.5); vec3 c = texture(uVol, vec3((f*uVn.x + clamp(q.x*uVn.x,.5,uVn.x-.5))/(6.*uVn.x), q.y, (bloc*uVn.z + z)/(2.*uVn.z))).rgb; return c*c*uVmax; }
void volume(vec3 P, vec3 N, out vec3 A, out vec3 B){ vec3 q = clamp((P-uVlo)/(uVhi-uVlo), 0., 1.), w = N*N; vec3 f = vec3(N.x>0.?0.:1., N.y>0.?2.:3., N.z>0.?4.:5.);
  A = volFace(q,f.x,1.)*w.x + volFace(q,f.y,1.)*w.y + volFace(q,f.z,1.)*w.z; B = volFace(q,f.x,0.)*w.x + volFace(q,f.y,0.)*w.y + volFace(q,f.z,0.)*w.z; }`;
  // une ou deux pièces : chacune sa lampe et sa carte d'ombre (moitié gauche, moitié droite de la texture), partagées au plan x = uCoupe
  AM.GL_LAMPE = `uniform vec3 uLampes[2]; uniform float uCoupe;
#define uLampe (vPOINT.x>uCoupe?uLampes[1]:uLampes[0])
`;
  AM.GL_OMBRE = `
uniform sampler2DShadow uOmb; uniform mat4 uOmbM[2]; uniform float uOmbOn, uCoupeO;
float ombre(vec3 P, float r){ if (uOmbOn < .5) return 1.; float d = P.x>uCoupeO ? .5 : 0.; vec4 h = (d>0. ? uOmbM[1] : uOmbM[0])*vec4(P,1.); if (h.w <= 0.) return 1.; vec3 q = h.xyz/h.w*.5+.5; if (q.x<.01||q.y<.01||q.x>.99||q.y>.99) return 1.; float s = 0.;
  for (int i=0;i<8;i++){ float a = float(i)*2.4, k = sqrt((float(i)+.5)/8.)*r; vec2 v = clamp(q.xy + vec2(cos(a),sin(a))*k, .004, .996); s += texture(uOmb, vec3(v.x*.5+d, v.y, q.z)); } return s/8.; }`;
  // AgX « contraste moyen », comme le décor
  AM.GL_TON = `
uniform float uExpo;
vec3 ton(vec3 c){ c *= uExpo; float fort = max(c.r,max(c.g,c.b)); c *= (1.-exp(-fort/2.3))*2.3/max(fort,1e-4); c = mat3(.842479,.0423282,.0423757, .0784336,.878468,.0784336, .0792237,.0791661,.879143)*c; c = clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.); vec3 a = c*c, b = a*a;
  c = 15.5*b*a - 40.14*b*c + 31.96*b - 6.868*a*c + .4298*a + .1191*c - .00232; c = pow(max(c,0.), vec3(1.32)); float l = dot(c, vec3(.2126,.7152,.0722)); c = l + (c-l)*1.12;
  return clamp(mat3(1.19688,-.0528969,-.0529716, -.0980209,1.1519,-.0980434, -.0990297,-.0989612,1.15107)*c,0.,1.); }`;
})();
