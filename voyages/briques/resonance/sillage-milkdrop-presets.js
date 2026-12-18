/* Sillage — sept presets MilkDrop (extraits de butterchurn-presets 2.4.7, licence MIT, voir LICENCE-butterchurn-presets-MIT.txt),
   avec leur fiche (nom, auteur, caractère). */
(function (Sillage) {
  "use strict";
  const interne = (Sillage.interne = Sillage.interne || {});

  const PRESETS_MILKDROP = [
    {
      id: "aurore",
      name: "Aurore composite",
      author: "Flexi · Martin · Geiss",
      year: "MilkDrop",
      character: "Lumière lente",
      preset: {
        baseVals: {
          rating: 3,
          gammaadj: 1.56,
          decay: 1,
          echo_zoom: 0.362,
          echo_orient: 1,
          wave_thick: 1,
          wave_brighten: 0,
          darken: 1,
          wave_a: 0.001,
          wave_scale: 1.599,
          wave_smoothing: 0,
          wave_mystery: -0.5,
          modwavealphastart: 2,
          modwavealphaend: 2,
          warpscale: 0.107,
          zoomexp: 0.1584,
          fshader: 1,
          warp: 0.01,
          wave_r: 0.51,
          wave_g: 0.5,
          ob_size: 0,
          ob_a: 1,
          ib_r: 0,
          ib_g: 0,
          ib_b: 0,
          ib_a: 1,
          mv_x: 64,
          mv_y: 48,
          mv_l: 0.5,
          mv_r: 0,
          mv_g: 0,
          mv_b: 0,
          mv_a: 0,
        },
        shapes: [
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
        ],
        waves: [
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
        ],
        init_eqs_str: "a.d=0;a.cx1=0;a.y3=0;a.y1=0;a.cy1=0;a.x1=0;a.x3=0;a.dir=0;a.r=0;a.x2=0;a.y2=0;",
        frame_eqs_str:
          "a.ib_r=.3*Math.sin(5*a.time)+.7;a.ib_g=.3*Math.sin(4*a.time)+.3;a.ib_b=.5*Math.sin(4*div(a.time,3))+.5;a.wave_r=1-a.ib_r;a.wave_g=1-a.ib_g;a.wave_b=1-a.ib_b;a.wave_x=.5+.3*Math.sin(3*a.time);a.wave_y=.5+.3*Math.cos(2.187*a.time);",
        pixel_eqs_str: `a.r=div(a.bass,4);a.cx1=.5+.2*Math.sin(.618*a.time);a.cy1=.5+.2*Math.cos(1.618*a.time);a.d=sqrt((a.x-a.cx1)*(a.x-a.cx1)+(a.y-a.cy1)*(a.y-a.cy1));a.dir=a.bass*(a.r*a.r-a.d*a.d)*.3;a.x1=.00001<Math.abs(above(a.d,a.r))?0:Math.sin(a.y-a.cy1)*a.dir;a.y1=.00001<Math.abs(above(a.d,a.r))?0:-Math.sin(a.x-a.cx1)*a.dir;a.cx1=.5+.3*Math.sin(2.618*a.time);a.cy1=.5+.3*Math.cos(3.14*a.time);a.d=sqrt((a.x-a.cx1)*(a.x-a.cx1)+(a.y-a.cy1)*(a.y-a.cy1));a.dir=-a.mid*(a.r*a.r-a.d*a.d)*.3;a.x2=.00001<
Math.abs(above(a.d,a.r))?0:Math.sin(a.y-a.cy1)*a.dir;a.y2=.00001<Math.abs(above(a.d,a.r))?0:-Math.sin(a.x-a.cx1)*a.dir;a.cx1=.5+.4*Math.sin(2.618*-a.time);a.cy1=.5+.4*Math.cos(1.14*-a.time);a.d=sqrt((a.x-a.cx1)*(a.x-a.cx1)+(a.y-a.cy1)*(a.y-a.cy1));a.dir=-a.treb*(a.r*a.r-a.d*a.d)*.3;a.x3=.00001<Math.abs(above(a.d,a.r))?0:Math.sin(a.y-a.cy1)*a.dir;a.y3=.00001<Math.abs(above(a.d,a.r))?0:-Math.sin(a.x-a.cx1)*a.dir;a.dx=a.x1+a.x2+a.x3;a.dy=a.y1+a.y2+a.y3;`,
        warp: ` shader_body { 
  vec2 uv_1;
  vec2 tmpvar_2;
  tmpvar_2 = (((uv_orig * texsize.xy) * (texsize_noise_lq.zw * 2.0)) + rand_frame.xy);
  uv_1 = (uv + ((texture (sampler_noise_lq, tmpvar_2).xy - 0.5) * texsize.zw));
  vec2 tmpvar_3;
  tmpvar_3.x = bass;
  tmpvar_3.y = treb;
  vec4 tmpvar_4;
  tmpvar_4.w = 1.0;
  tmpvar_4.xyz = (texture (sampler_main, (uv_1 + (
    (texture (sampler_main, (mix (uv_1, uv_orig, vec2(-1.0, -1.0)) + texsize.zw)).xy - 0.4)
   * 
    (-0.004 + (0.04 * clamp ((tmpvar_3 - 1.0), 0.0, 1.0)))
  ))).xyz - (0.0008 + (
    (texture (sampler_noise_lq, tmpvar_2) - 0.5)
   * 0.02)).xyz);
  ret = tmpvar_4.xyz;
 }`,
        comp: ` shader_body { 
  vec2 uv1_1;
  vec2 tmpvar_2;
  tmpvar_2.y = 0.0;
  tmpvar_2.x = texsize.z;
  vec2 tmpvar_3;
  tmpvar_3.x = 0.0;
  tmpvar_3.y = texsize.w;
  vec2 tmpvar_4;
  tmpvar_4.x = (texture (sampler_main, (uv - tmpvar_2)).xyz - texture (sampler_main, (uv + tmpvar_2)).xyz).x;
  tmpvar_4.y = (texture (sampler_main, (uv - tmpvar_3)).xyz - texture (sampler_main, (uv + tmpvar_3)).xyz).x;
  uv1_1 = ((0.3 * cos(
    ((uv - 0.5) * 2.0)
  )) - tmpvar_4);
  float tmpvar_5;
  tmpvar_5 = clamp ((0.04 / sqrt(
    dot (uv1_1, uv1_1)
  )), 0.0, 1.0);
  uv1_1 = ((0.3 * cos(
    (uv1_1 * 12.0)
  )) - (9.0 * tmpvar_4));
  vec4 tmpvar_6;
  tmpvar_6.w = 1.0;
  tmpvar_6.xyz = (tmpvar_5 + ((texture (sampler_main, uv).xyz * 12.0) * vec3(clamp (
    (0.04 / sqrt(dot (uv1_1, uv1_1)))
  , 0.0, 1.0))));
  ret = tmpvar_6.xyz;
 }`,
      },
    },
    {
      id: "diffusion",
      name: "Diffusion d’encre",
      author: "Geiss",
      year: "MilkDrop",
      character: "Réaction-diffusion",
      preset: {
        baseVals: {
          rating: 5,
          gammaadj: 1.9,
          echo_zoom: 1.169,
          wave_thick: 1,
          wave_a: 0.433,
          wave_scale: 2.358,
          wave_smoothing: 0.54,
          wave_mystery: 0.2,
          modwavealphastart: 1.03,
          modwavealphaend: 1.61,
          warpanimspeed: 1.729,
          warpscale: 2.108,
          zoom: 1.00901,
          warp: 0.06778,
          wave_r: 0.5,
          wave_g: 0.5,
          wave_b: 0.5,
          mv_a: 0,
        },
        shapes: [
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
        ],
        waves: [
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
        ],
        init_eqs_str:
          "a.new_warp=0;a.decay_rate=0;a.my_zoom=0;a.rg=0;a.q9=0;a.bass_thresh=0;a.new_cy=0;a.my_rot=0;a.prev_beat=0;a.is_beat=0;a.new_rot=0;a.dx_residual=0;a.my_cx=0;a.beat=0;a.my_warp=0;a.my_cy=0;a.new_cx=0;a.new_zoom=0;a.dy_residual=0;a.q10=0;a.my_rot=0;a.my_zoom=1;",
        frame_eqs_str: `a.wave_r=.85+.25*Math.sin(.437*a.time+1);a.wave_g=.85+.25*Math.sin(.544*a.time+2);a.wave_b=.85+.25*Math.sin(.751*a.time+3);a.dx+=.003*(.6*Math.sin(.234*a.time)+.4*Math.sin(.277*a.time));a.dy+=.003*(.6*Math.sin(.284*a.time)+.4*Math.sin(.247*a.time));a.decay-=.01*equal(mod(a.frame,6),0);a.dx+=a.dx_residual;a.dy+=a.dy_residual;a.bass_thresh=2*above(a.bass_att,a.bass_thresh)+(1-above(a.bass_att,a.bass_thresh))*(.96*(a.bass_thresh-1.3)+1.3);a.dx_residual=.016*equal(a.bass_thresh,
2.13)*Math.sin(7*a.time)+(1-equal(a.bass_thresh,2.13))*a.dx_residual;a.dy_residual=.012*equal(a.bass_thresh,2.13)*Math.sin(9*a.time)+(1-equal(a.bass_thresh,2.13))*a.dy_residual;a.wave_x-=7*a.dx_residual;a.wave_y-=7*a.dy_residual;a.new_rot=a.rot+.013*(.6*Math.sin(17.381*a.time)+.4*Math.sin(11.579*a.time));a.new_zoom=a.zoom+.01*(.6*Math.sin(20.1934*a.time+3)+.4*Math.sin(16.307*a.time+9));a.new_warp=a.warp+.34*(.6*Math.sin(13.5442*a.time)+.4*Math.sin(22.543*a.time));a.new_cx=a.cx+.31*(.6*Math.sin(16.374*
a.time)+.4*Math.sin(26.294*a.time));a.new_cy=a.cy+.31*(.6*Math.sin(18.393*a.time)+.4*Math.sin(37.223*a.time));a.rg=Math.max(.77*a.rg,.02+.5*Math.min(2,1.3*Math.max(0,a.mid_att-1)));a.q9=a.rg;a.beat=Math.max(div(a.bass,a.bass_att),div(a.mid,a.mid_att));a.beat=Math.max(a.beat,div(a.treb,a.treb_att));a.decay_rate=pow(.9995,a.fps);a.beat=Math.max(a.beat,a.prev_beat*a.decay_rate);a.wave_a=24*(a.beat-a.prev_beat-.05);a.is_beat=above(a.wave_a,.5);a.rot=(1-a.is_beat)*a.my_rot+a.is_beat*a.new_rot;a.zoom=(1-
a.is_beat)*a.my_zoom+a.is_beat*a.new_zoom;a.warp=(1-a.is_beat)*a.my_warp+a.is_beat*a.new_warp;a.cx=(1-a.is_beat)*a.my_cx+a.is_beat*a.new_cx;a.cy=(1-a.is_beat)*a.my_cy+a.is_beat*a.new_cy;a.prev_beat=a.beat;a.my_rot=a.rot;a.my_zoom=a.zoom;a.my_warp=a.warp;a.my_cx=a.cx;a.my_cy=a.cy;`,
        pixel_eqs_str: "a.zoom+=.02*Math.cos(30*a.rad);",
        warp: ` shader_body { 
  vec3 ret_1;
  ret_1 = texture (sampler_main, uv).xyz;
  vec3 tmpvar_2;
  tmpvar_2 = ((texture (sampler_blur1, uv).xyz * scale1) + bias1);
  ret_1 = (ret_1 + (mix (
    (ret_1 - tmpvar_2)
  , 
    ((((texture (sampler_blur2, uv).xyz * scale2) + bias2) - tmpvar_2) * 2.0)
  , vec3(rad)) * 0.3));
  ret_1 = (ret_1 * 0.9);
  ret_1 = (mix (ret_1, vec3(0.5, 0.5, 0.5), vec3(0.03, 0.03, 0.03)) + (19.52 * (
    (texture (sampler_noise_lq, (((uv_orig * texsize.xy) * texsize_noise_lq.zw) + rand_frame.xy)).xyz - 0.5)
   / 256.0)));
  ret_1 = mix (ret_1, ret_1.zxy, vec3(0.02, 0.02, 0.02));
  vec4 tmpvar_3;
  tmpvar_3.w = 1.0;
  tmpvar_3.xyz = ret_1;
  ret = tmpvar_3.xyz;
 }`,
        comp: ` shader_body { 
  vec4 tmpvar_1;
  tmpvar_1.w = 1.0;
  tmpvar_1.xyz = (pow (texture (sampler_main, uv).xyz, vec3(1.7, 1.7, 1.7)) * 2.3);
  ret = tmpvar_1.xyz;
 }`,
      },
    },
    {
      id: "airhandler",
      name: "Airhandler",
      author: "Aderrasi",
      year: "MilkDrop",
      character: "Voiles peints",
      preset: {
        baseVals: {
          rating: 5,
          gammaadj: 2.001,
          decay: 0.95,
          echo_zoom: 0.9996,
          wave_mode: 1,
          wrap: 0,
          wave_a: 3.072644,
          wave_scale: 1.285746,
          wave_smoothing: 0,
          modwavealphastart: 0.71,
          modwavealphaend: 1.3,
          warpscale: 1.331,
          zoom: 0.999513,
          warp: 0.0101,
          wave_r: 0.65,
          wave_g: 0.65,
          wave_b: 0.65,
          ob_size: 0.005,
          ob_a: 0.8,
          ib_size: 0,
          mv_a: 0,
        },
        shapes: [
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
        ],
        waves: [
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
        ],
        init_eqs_str: "",
        frame_eqs_str:
          "a.wave_r+=.5*Math.sin(1.13*a.time);a.wave_g+=.5*Math.sin(1.23*a.time);a.wave_b+=.5*Math.sin(1.33*a.time);",
        pixel_eqs_str:
          "a.zoom+=.05*(Math.sin(6*a.ang)+.3*Math.sin(Math.sin(2*a.time*Math.sin(a.time)*a.rad))-.1*Math.cos(a.rad));a.rot+=.5*Math.sin(.5-a.rad)*Math.cos(.02*(.5-a.rad)+a.time);a.sx+=.01*(.99-a.rad)*Math.sin(.733*a.time)*below(Math.sin(a.time),0);a.sy+=.01*(.99-a.rad)*Math.cos(.953*a.time)*above(Math.sin(a.time),0);a.zoom-=.05*(1-a.rad)*below(a.rad,.5);",
        warp: ` shader_body { 
  vec4 tmpvar_1;
  tmpvar_1.w = 1.0;
  tmpvar_1.xyz = (texture (sampler_main, (uv + (
    (texture (sampler_main, (uv + texsize.zw)).xy - 0.37)
   * 0.03))).xyz - 0.004);
  ret = tmpvar_1.xyz;
 }`,
        comp: ` shader_body { 
  vec4 tmpvar_1;
  tmpvar_1.w = 1.0;
  tmpvar_1.xyz = (texture (sampler_main, uv).xyz * 2.0);
  ret = tmpvar_1.xyz;
 }`,
      },
    },
    {
      id: "spirales",
      name: "Proies spiralées",
      author: "Flexi",
      year: "MilkDrop",
      character: "Spirales organiques",
      preset: {
        baseVals: {
          rating: 1,
          gammaadj: 1.28,
          decay: 0.8,
          echo_zoom: 1,
          echo_orient: 3,
          wave_mode: 7,
          additivewave: 1,
          modwavealphabyvolume: 1,
          wave_brighten: 0,
          wrap: 0,
          brighten: 1,
          wave_a: 0.001,
          wave_scale: 1.286,
          wave_smoothing: 0.63,
          modwavealphastart: 0.71,
          modwavealphaend: 1.3,
          warpanimspeed: 0.01,
          warpscale: 100,
          zoomexp: 0.92178,
          zoom: 0.9901,
          warp: 0.01,
          wave_r: 0.65,
          wave_g: 0.65,
          wave_b: 0.65,
          ob_size: 0.005,
          ob_g: 1,
          ob_a: 1,
          ib_size: 0,
          ib_r: 0,
          ib_g: 0,
          ib_b: 0,
          ib_a: 1,
          mv_x: 64,
          mv_y: 48,
          mv_l: 0,
          mv_a: 0,
          b1ed: 0,
        },
        shapes: [
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
        ],
        waves: [
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
        ],
        init_eqs_str:
          "a.d=0;a.y3=0;a.y1=0;a.xx=0;a.s=0;a.x1=0;a.vx3=0;a.q6=0;a.dt=0;a.q1=0;a.q5=0;a.v=0;a.vx4=0;a.grav=0;a.x3=0;a.q11=0;a.q10=0;a.xx2=0;a.q4=0;a.a=0;a.yy1=0;a.vy4=0;a.dir=0;a.bounce=0;a.x4=0;a.r=0;a.x2=0;a.vy2=0;a.y2=0;a.q2=0;a.spring=0;a.vx2=0;a.q3=0;a.resist=0;a.yy=0;a.y4=0;a.vy3=0;a.xx1=0;a.v2=0;a.q8=0;a.x1=.9;a.y1=.5;a.x2=.5;a.y2=.5;a.x3=.5;a.y3=.5;a.x4=.5;a.y4=.5;",
        frame_eqs_str: `a.xx1=.9*a.xx1+.01*a.bass;a.xx2=.9*a.xx2+.01*a.treb;a.yy1=.94*a.yy1+.0075*(a.treb+a.bass);a.x1=.5+2*(a.xx1-a.xx2);a.y1=.4+a.yy1;a.x1=Math.max(0,Math.min(1,a.x1));a.y1=Math.max(0,Math.min(1,a.y1));a.spring=10;a.grav=.5;a.resist=1;a.bounce=.75;a.dt=.0001*div(60,a.fps);a.vx2=a.vx2*(1-a.resist*a.dt)+a.dt*(a.x1+a.x3-2*a.x2)*a.spring;a.vy2=a.vy2*(1-a.resist*a.dt)+a.dt*((a.y1+a.y3-2*a.y2)*a.spring-a.grav);a.vx3=a.vx3*(1-a.resist*a.dt)+a.dt*(a.x2+a.x4-2*a.x3)*a.spring;a.vy3=a.vy3*(1-
a.resist*a.dt)+a.dt*((a.y2+a.y4-2*a.y3)*a.spring-a.grav);a.vx4=a.vx4*(1-a.resist*a.dt)+a.dt*(a.x3-a.x4)*a.spring;a.vy4=a.vy4*(1-a.resist*a.dt)+a.dt*((a.y3-a.y4)*a.spring-a.grav);a.x2+=a.vx2;a.y2+=a.vy2;a.x3+=a.vx3;a.y3+=a.vy3;a.x4+=a.vx4;a.y4+=a.vy4;a.vx2=.00001<Math.abs(above(a.x2,0))?a.vx2:Math.abs(a.vx2)*a.bounce;a.vx2=.00001<Math.abs(below(a.x2,1))?a.vx2:-Math.abs(a.vx2)*a.bounce;a.vx3=.00001<Math.abs(above(a.x3,0))?a.vx3:Math.abs(a.vx3)*a.bounce;a.vx3=.00001<Math.abs(below(a.x3,1))?a.vx3:-Math.abs(a.vx3)*
a.bounce;a.vx4=.00001<Math.abs(above(a.x4,0))?a.vx4:Math.abs(a.vx4)*a.bounce;a.vx4=.00001<Math.abs(below(a.x4,1))?a.vx4:-Math.abs(a.vx4)*a.bounce;a.vy2=.00001<Math.abs(above(a.y2,0))?a.vy2:Math.abs(a.vy2)*a.bounce;a.vy2=.00001<Math.abs(below(a.y2,1))?a.vy2:-Math.abs(a.vy2)*a.bounce;a.vy3=.00001<Math.abs(above(a.y3,0))?a.vy3:Math.abs(a.vy3)*a.bounce;a.vy3=.00001<Math.abs(below(a.y3,1))?a.vy3:-Math.abs(a.vy3)*a.bounce;a.vy4=.00001<Math.abs(above(a.y4,0))?a.vy4:Math.abs(a.vy4)*a.bounce;a.vy4=.00001<
Math.abs(below(a.y4,1))?a.vy4:-Math.abs(a.vy4)*a.bounce;a.q4=a.x4;a.q8=a.y4;a.q1=a.aspectx;a.q2=a.aspecty;a.q10=a.x1;a.q11=a.y1;a.zoom=1;a.warp=0;a.q6=Math.atan2(a.vx4,a.vy4);a.q5=sqrt(a.vx4*a.vx4+a.vy4*a.vy4);a.a=.95*a.a+a.q5;a.s=.9*a.s+a.a;a.q3=.1*a.s;a.monitor=a.s;a.wave_a=0;`,
        pixel_eqs_str:
          "a.x=.5+(a.x-.5)*a.q1;a.y=.5+(a.y-.5)*a.q2;a.xx=a.q4;a.yy=1-a.q8;a.dx=0;a.dy=0;a.d=sqrt((a.x-a.xx)*(a.x-a.xx)+(a.y-a.yy)*(a.y-a.yy));a.r=.1;a.v=20;a.v2=a.q5;a.dx=(a.v*(Math.sin(a.y-a.yy)*(a.d-a.r)-(a.x-a.xx)*(a.d-div(a.r,2)))+Math.cos(a.dir)*a.v2)*(1-sigmoid(a.d-a.r,120));a.dy=(-a.v*(Math.sin(a.x-a.xx)*(a.d-a.r)+(a.y-a.yy)*(a.d-div(a.r,2)))-Math.sin(a.dir)*a.v2)*(1-sigmoid(a.d-a.r,120));",
        warp: ` shader_body { 
  vec3 ret_1;
  vec2 tmpvar_2;
  tmpvar_2 = mix (uv_orig, uv, vec2(2.0, 2.0));
  vec2 tmpvar_3;
  tmpvar_3 = (texsize.zw * 2.0);
  vec3 tmpvar_4;
  tmpvar_4 = (((texture (sampler_blur1, 
    (tmpvar_2 + (vec2(1.0, 0.0) * tmpvar_3))
  ).xyz * scale1) + bias1) - ((texture (sampler_blur1, 
    (tmpvar_2 - (vec2(1.0, 0.0) * tmpvar_3))
  ).xyz * scale1) + bias1));
  vec3 tmpvar_5;
  tmpvar_5 = (((texture (sampler_blur1, 
    (tmpvar_2 + (vec2(0.0, 1.0) * tmpvar_3))
  ).xyz * scale1) + bias1) - ((texture (sampler_blur1, 
    (tmpvar_2 - (vec2(0.0, 1.0) * tmpvar_3))
  ).xyz * scale1) + bias1));
  vec2 tmpvar_6;
  tmpvar_6.x = tmpvar_4.x;
  tmpvar_6.y = tmpvar_5.x;
  vec2 tmpvar_7;
  tmpvar_7 = (tmpvar_2 + ((tmpvar_6 * texsize.zw) * 8.0));
  vec2 tmpvar_8;
  tmpvar_8.x = tmpvar_4.y;
  tmpvar_8.y = tmpvar_5.y;
  vec2 tmpvar_9;
  tmpvar_9 = (tmpvar_2 + ((tmpvar_8 * texsize.zw) * 8.0));
  vec2 tmpvar_10;
  tmpvar_10.x = tmpvar_4.z;
  tmpvar_10.y = tmpvar_5.z;
  vec2 tmpvar_11;
  tmpvar_11 = (tmpvar_2 + ((tmpvar_10 * texsize.zw) * 8.0));
  ret_1.x = (texture (sampler_main, tmpvar_7).x - ((texture (sampler_main, tmpvar_7).xyz - 
    ((texture (sampler_blur3, tmpvar_7).xyz * scale3) + bias3)
  ).x * 0.02));
  ret_1.y = (texture (sampler_main, tmpvar_9).y - ((texture (sampler_main, tmpvar_9).xyz - 
    ((texture (sampler_blur3, tmpvar_9).xyz * scale3) + bias3)
  ).y * 0.02));
  ret_1.z = (texture (sampler_main, tmpvar_11).z - ((texture (sampler_main, tmpvar_11).xyz - 
    ((texture (sampler_blur3, tmpvar_11).xyz * scale3) + bias3)
  ).z * 0.02));
  ret_1 = (ret_1 + ((texture (sampler_noise_lq, 
    (((uv_orig * texsize.xy) * (texsize_noise_lq.zw * 1.2)) + rand_frame.xy)
  ).xyz - 0.5) * 0.04));
  ret_1 = (ret_1 - ((ret_1.yzx * 0.1) - 0.02));
  vec4 tmpvar_12;
  tmpvar_12.w = 1.0;
  tmpvar_12.xyz = ret_1;
  ret = tmpvar_12.xyz;
 }`,
        comp: ` shader_body { 
  vec2 tmpvar_1;
  tmpvar_1 = (texsize.zw * 8.0);
  vec3 tmpvar_2;
  tmpvar_2 = (((texture (sampler_blur1, 
    (uv + (vec2(1.0, 0.0) * tmpvar_1))
  ).xyz * scale1) + bias1) - ((texture (sampler_blur1, 
    (uv - (vec2(1.0, 0.0) * tmpvar_1))
  ).xyz * scale1) + bias1));
  vec3 tmpvar_3;
  tmpvar_3 = (((texture (sampler_blur1, 
    (uv + (vec2(0.0, 1.0) * tmpvar_1))
  ).xyz * scale1) + bias1) - ((texture (sampler_blur1, 
    (uv - (vec2(0.0, 1.0) * tmpvar_1))
  ).xyz * scale1) + bias1));
  vec2 tmpvar_4;
  tmpvar_4.x = q4;
  tmpvar_4.y = (1.0 - q8);
  vec2 tmpvar_5;
  tmpvar_5.x = tmpvar_2.y;
  tmpvar_5.y = tmpvar_3.y;
  vec2 x_6;
  x_6 = ((uv - (tmpvar_5 * 2.0)) - tmpvar_4);
  vec2 tmpvar_7;
  tmpvar_7.x = tmpvar_2.x;
  tmpvar_7.y = tmpvar_3.x;
  vec2 x_8;
  x_8 = ((uv - (tmpvar_7 * 2.0)) - tmpvar_4);
  vec2 tmpvar_9;
  tmpvar_9.x = tmpvar_2.z;
  tmpvar_9.y = tmpvar_3.z;
  vec2 x_10;
  x_10 = ((uv - (tmpvar_9 * 2.0)) - tmpvar_4);
  vec3 tmpvar_11;
  tmpvar_11.x = (1.1 - pow (sqrt(
    dot (x_8, x_8)
  ), 0.2));
  tmpvar_11.y = (1.1 - pow (sqrt(
    dot (x_6, x_6)
  ), 0.2));
  tmpvar_11.z = (1.1 - pow (sqrt(
    dot (x_10, x_10)
  ), 0.2));
  vec4 tmpvar_12;
  tmpvar_12.w = 1.0;
  tmpvar_12.xyz = ((tmpvar_11 * texture (sampler_main, uv).xyz) * 2.4);
  ret = tmpvar_12.xyz;
 }`,
      },
    },
    {
      id: "resistance",
      name: "Résistance oozing",
      author: "Rovastar",
      year: "MilkDrop",
      character: "Matière visqueuse",
      preset: {
        baseVals: {
          rating: 5,
          gammaadj: 1,
          decay: 1,
          echo_zoom: 1.006596,
          echo_alpha: 0.5,
          additivewave: 1,
          wave_thick: 1,
          wave_brighten: 0,
          wrap: 0,
          wave_a: 4.099998,
          wave_scale: 0.01,
          wave_smoothing: 0.63,
          wave_mystery: -0.4,
          modwavealphastart: 0.71,
          modwavealphaend: 1.3,
          warpscale: 1.331,
          zoom: 0.999513,
          warp: 0.01,
          wave_r: 0.65,
          wave_g: 0.65,
          wave_b: 0.65,
          ob_size: 0.005,
          ob_r: 0.01,
          ob_a: 1,
          ib_size: 0.26,
          mv_x: 64,
          mv_y: 48,
          mv_l: 0.5,
          mv_r: 0.35,
          mv_g: 0.35,
          mv_b: 0.35,
          mv_a: 0,
        },
        shapes: [
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
        ],
        waves: [
          {
            baseVals: {},
            init_eqs_str: "",
            frame_eqs_str: "",
            point_eqs_str: "",
          },
          {
            baseVals: {},
            init_eqs_str: "",
            frame_eqs_str: "",
            point_eqs_str: "",
          },
          {
            baseVals: {},
            init_eqs_str: "",
            frame_eqs_str: "",
            point_eqs_str: "",
          },
          {
            baseVals: {},
            init_eqs_str: "",
            frame_eqs_str: "",
            point_eqs_str: "",
          },
        ],
        init_eqs_str: "a.q8=0;a.oldq8=0;",
        frame_eqs_str:
          "a.ob_r=.5+.5*Math.sin(2*a.time);a.ob_g=.5+.5*Math.sin(1.23*a.time);a.ob_b=.5+.5*Math.sin(1.321*a.time);a.wave_a=0;a.q8=a.oldq8+.003*div(pow(1.2*a.bass+.4*a.bass_att+.1*a.treb+.1*a.treb_att+.1*a.mid+.1*a.mid_att,6),a.fps);a.oldq8=a.q8;a.warp=0;",
        pixel_eqs_str:
          "a.rot=.1*(a.rad+Math.cos(5+5*Math.sin(1.211*a.q8)*a.x-.5)-Math.sin((5+5*Math.sin(.973*a.q8))*a.y-.5));a.dx=.005*(Math.cos(5+5*Math.sin(1.311*a.q8)*a.x-.5)-Math.sin((5+5*Math.sin(.9431*a.q8))*a.y-.5));a.dy=.005*(Math.cos(5+5*Math.sin(1.021*a.q8)*a.x-.5)-Math.sin((5+5*Math.sin(.987*a.q8))*a.y-.5));a.zoom=1-.005*(a.rad+Math.cos(5+5*Math.sin(.943*a.q8)*a.x-.5)-Math.sin((5+5*Math.sin(1.0961*a.q8))*a.y-.5));",
        warp: "",
        comp: "",
      },
    },
    {
      id: "flamme",
      name: "Flamme numérique",
      author: "Krash",
      year: "MilkDrop",
      character: "Feu synthétique",
      preset: {
        baseVals: {
          rating: 5,
          decay: 0.9,
          echo_zoom: 1,
          wave_mode: 6,
          wave_brighten: 0,
          wrap: 0,
          wave_a: 1,
          wave_scale: 0.3697,
          warpanimspeed: 53.523884,
          warpscale: 0.408391,
          wave_r: 0.6999,
          wave_g: 0.6,
          wave_b: 0.8,
          wave_x: 0,
          ob_size: 0,
          ib_size: 0,
          ib_r: 0,
          ib_g: 0,
          ib_b: 0,
          mv_a: 0,
        },
        shapes: [
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
        ],
        waves: [
          {
            baseVals: {},
            init_eqs_str: "",
            frame_eqs_str: "",
            point_eqs_str: "",
          },
          {
            baseVals: {},
            init_eqs_str: "",
            frame_eqs_str: "",
            point_eqs_str: "",
          },
          {
            baseVals: {},
            init_eqs_str: "",
            frame_eqs_str: "",
            point_eqs_str: "",
          },
          {
            baseVals: {},
            init_eqs_str: "",
            frame_eqs_str: "",
            point_eqs_str: "",
          },
        ],
        init_eqs_str:
          "a.blue=0;a.red_aim=0;a.q1=0;a.bass_thresh=0;a.bass_on=0;a.treb_thresh=0;a.treb_on=0;a.green=0;a.red=0;a.q2=0;a.blue_aim=0;a.swapcolour=0;a.green_aim=0;",
        frame_eqs_str: `a.q1=div(a.bass_att+a.mid_att+a.treb_att,3);a.q2=a.time+1E3;a.bass_thresh=2*above(a.bass_att,a.bass_thresh)+(1-above(a.bass_att,a.bass_thresh))*(.95*(a.bass_thresh-1.4)+1.4);a.treb_thresh=2*above(a.treb_att,a.treb_thresh)+(1-above(a.treb_att,a.treb_thresh))*(.85*(a.treb_thresh-1.5)+1.2);a.bass_on=above(a.bass_thresh,1.9);a.treb_on=above(a.treb_thresh,1.9);a.swapcolour=a.bass_on-a.treb_on;a.red_aim=.00001<Math.abs(equal(a.swapcolour,1))?1:.00001<Math.abs(equal(a.swapcolour,0))?
.9:.7;a.green_aim=.00001<Math.abs(equal(a.swapcolour,1))?.7:.00001<Math.abs(equal(a.swapcolour,0))?.3:.6;a.blue_aim=.00001<Math.abs(equal(a.swapcolour,1))?0:.00001<Math.abs(equal(a.swapcolour,0))?.2:.8;a.red+=.5*(a.red_aim-a.red);a.green+=.5*(a.green_aim-a.green);a.blue+=.5*(a.blue_aim-a.blue);a.wave_r=a.red;a.wave_g=a.green;a.wave_b=a.blue;`,
        pixel_eqs_str:
          "a.dy=-.1*(a.q1-1)*Math.log(2-Math.abs(2*a.y-1.8));a.dy=below(a.dy,.02)*a.dy-.02;a.dy+=.01*(Math.sin(a.x*a.q2*.483+a.y*a.q2*1.238)+Math.sin(a.x*a.q2*1.612+a.y*a.q2*.648));",
        warp: "",
        comp: "",
      },
    },
    {
      id: "portal",
      name: "Portail 19",
      author: "Eo.S. · Phat",
      year: "MilkDrop",
      character: "Tunnel de chasseurs",
      preset: {
        baseVals: {
          rating: 1,
          gammaadj: 1.28,
          decay: 0.96,
          echo_zoom: 6.601,
          echo_orient: 3,
          wave_mode: 3,
          wave_dots: 1,
          wave_brighten: 0,
          darken: 1,
          invert: 1,
          wave_a: 0.001,
          wave_scale: 0.012,
          wave_smoothing: 0.9,
          warpanimspeed: 0.037,
          warpscale: 0.015,
          warp: 0.033,
          wave_r: 0.5,
          wave_g: 0.4,
          wave_b: 0.3,
          ob_size: 0,
          ob_r: 0.11,
          ob_b: 0.1,
          ib_size: 0,
          ib_r: 0,
          ib_g: 0,
          ib_b: 0,
          mv_x: 0,
          mv_y: 0,
          mv_l: 1,
          mv_g: 0.91,
          mv_b: 0.71,
          mv_a: 0,
        },
        shapes: [
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 1,
              sides: 5,
              textured: 1,
              rad: 0.2548,
              tex_zoom: 0.29408,
              g: 1,
              b: 1,
              r2: 1,
              b2: 1,
              border_a: 0,
            },
            init_eqs_str: "",
            frame_eqs_str: "a.tex_zoom=.6*(.5*Math.sin(div(a.time,2))+.5)+.1;a.tex_ang=Math.cos(a.time);",
          },
          {
            baseVals: {
              enabled: 1,
              sides: 14,
              rad: 0.08195,
            },
            init_eqs_str: "",
            frame_eqs_str: "",
          },
          {
            baseVals: {
              enabled: 1,
              sides: 14,
              rad: 1.08925,
              g: 1,
              b: 1,
              r2: 1,
              b2: 1,
            },
            init_eqs_str: "a.start=0;a.start=0;a.start=0;a.start=0;a.start=0;a.start=0;a.start=0;a.start=1;",
            frame_eqs_str:
              "a.start-=.02;a.start=Math.max(a.start,0);a.a=a.start;a.a2=a.start;a.rad=.00001<Math.abs(equal(a.start,0))?.05:a.rad;",
          },
        ],
        waves: [
          {
            baseVals: {
              enabled: 1,
              usedots: 1,
              thick: 1,
              additive: 1,
              r: 0.1,
              g: 0.5,
              b: 0.8,
            },
            init_eqs_str:
              "a.n=0;a.yq=0;a.xp=0;a.yr=0;a.xs=0;a.yp=0;a.xr=0;a.q1=0;a.xq=0;a.flip=0;a.ca=0;a.ys=0;a.sa=0;a.zq=0;a.phs=0;a.ang=0;a.tm=0;a.zp=0;a.q2=0;a.zr=0;",
            frame_eqs_str: "",
            point_eqs_str: `a.n=6.283*a.sample;a.phs=.2*-a.sample;a.tm=a.q1+.1*div(4*a.phs,a.q2);a.flip+=1;a.flip*=below(a.flip,2);a.xp=0;a.yp=(.1*a.flip-.05)*a.sample;a.zp=0;a.ang=20*a.tm+.4*Math.sin(76*a.tm+4*a.time);a.sa=Math.sin(a.ang);a.ca=Math.cos(a.ang);a.xr=a.xp*a.sa+a.yp*a.ca;a.yr=a.xp*a.ca-a.yp*a.sa;a.zr=a.zp;a.xp=a.xr;a.yp=a.yr+.05+.2*(.5*Math.sin(a.tm)+.5)+.05;a.zp=a.zr;a.ang=Math.sin(2*a.tm);a.xq=a.xp;a.sa=Math.sin(a.ang);a.ca=Math.cos(a.ang);a.yq=a.yp*a.sa+a.zp*a.ca;a.zq=a.yp*a.ca-a.zp*a.sa;
a.ang=8*a.tm;a.sa=Math.sin(a.ang);a.ca=Math.cos(a.ang);a.xp=a.xq*a.sa+a.yq*a.ca;a.yp=a.xq*a.ca-a.yq*a.sa;a.zp=a.zq;a.zp-=.3;a.ang=3.14+2.5*Math.sin(2*a.tm-.5);a.xq=a.xp;a.sa=Math.sin(a.ang);a.ca=Math.cos(a.ang);a.yq=a.yp*a.sa+a.zp*a.ca;a.zq=a.yp*a.ca-a.zp*a.sa;a.ang=-1+Math.cos(3*a.tm+.5);a.xp=a.xq*a.sa+a.yq*a.ca;a.yp=a.xq*a.ca-a.yq*a.sa;a.zp=a.zq;a.zp-=.35;a.ang=1.75*Math.cos(1*a.tm)-1.05;a.sa=Math.sin(a.ang);a.ca=Math.cos(a.ang);a.xq=a.xp*a.sa+a.zp*a.ca;a.yq=a.yp;a.zq=a.xp*a.ca-a.zp*a.sa;a.ang=
Math.cos(a.tm);a.xp=a.xq;a.sa=Math.sin(a.ang);a.ca=Math.cos(a.ang);a.yp=a.yq*a.ca-a.zq*a.sa;a.zp=a.yq*a.sa+a.zq*a.ca;a.yp=.1*a.yp-.2;a.zp+=1.5;a.xs=div(a.xp,a.zp);a.ys=div(a.yp,a.zp);a.x=a.xs+.5;a.y=1.3*a.ys+.5;a.a=.3*(1-a.sample);`,
          },
          {
            baseVals: {
              enabled: 0,
            },
          },
          {
            baseVals: {
              enabled: 1,
              usedots: 1,
              thick: 1,
              g: 0.32,
              b: 0,
            },
            init_eqs_str:
              "a.n=0;a.yq=0;a.xp=0;a.yr=0;a.xs=0;a.yp=0;a.xr=0;a.q1=0;a.xq=0;a.flip=0;a.ca=0;a.ys=0;a.sa=0;a.zq=0;a.phs=0;a.ang=0;a.tm=0;a.zp=0;a.q2=0;a.zr=0;",
            frame_eqs_str: "",
            point_eqs_str: `a.n=6.283*a.sample;a.phs=.4*-a.sample;a.tm=a.q1+.1*div(2*a.phs,a.q2)-2.02;a.flip+=1;a.flip*=below(a.flip,2);a.xp=0;a.yp=(.2*a.flip-.1)*a.sample;a.zp=0;a.ang=23*a.tm+.3*Math.sin(76*a.tm+4*a.time);a.sa=Math.sin(a.ang);a.ca=Math.cos(a.ang);a.xr=a.xp*a.sa+a.yp*a.ca;a.yr=a.xp*a.ca-a.yp*a.sa;a.zr=a.zp;a.xp=a.xr;a.yp=a.yr+.05+.2*(.5*Math.sin(a.tm)+.5)+.05;a.zp=a.zr;a.ang=Math.sin(2*a.tm);a.xq=a.xp;a.sa=Math.sin(a.ang);a.ca=Math.cos(a.ang);a.yq=a.yp*a.sa+a.zp*a.ca;a.zq=a.yp*a.ca-a.zp*
a.sa;a.ang=8*a.tm;a.sa=Math.sin(a.ang);a.ca=Math.cos(a.ang);a.xp=a.xq*a.sa+a.yq*a.ca;a.yp=a.xq*a.ca-a.yq*a.sa;a.zp=a.zq;a.zp-=.3;a.ang=3.14+2.5*Math.sin(2*a.tm-.5);a.xq=a.xp;a.sa=Math.sin(a.ang);a.ca=Math.cos(a.ang);a.yq=a.yp*a.sa+a.zp*a.ca;a.zq=a.yp*a.ca-a.zp*a.sa;a.ang=-1+Math.cos(3*a.tm+.5);a.xp=a.xq*a.sa+a.yq*a.ca;a.yp=a.xq*a.ca-a.yq*a.sa;a.zp=a.zq;a.zp-=.35;a.ang=1.75*Math.cos(1*a.tm)-1.05;a.sa=Math.sin(a.ang);a.ca=Math.cos(a.ang);a.xq=a.xp*a.sa+a.zp*a.ca;a.yq=a.yp;a.zq=a.xp*a.ca-a.zp*a.sa;a.ang=
Math.cos(a.tm)+1;a.xp=a.xq;a.sa=Math.sin(a.ang);a.ca=Math.cos(a.ang);a.yp=a.yq*a.ca-a.zq*a.sa;a.zp=a.yq*a.sa+a.zq*a.ca;a.zp+=1.5;a.xs=div(a.xp,a.zp);a.ys=div(a.yp,a.zp);a.x=a.xs+.5;a.y=1.3*a.ys+.5;a.a=1-a.sample;`,
          },
          {
            baseVals: {
              enabled: 1,
              additive: 1,
              r: 0.6,
              g: 0.7,
            },
            init_eqs_str:
              "a.n=0;a.yq=0;a.xp=0;a.yr=0;a.xs=0;a.yp=0;a.xr=0;a.q1=0;a.xq=0;a.flip=0;a.ca=0;a.ys=0;a.sa=0;a.zq=0;a.phs=0;a.ang=0;a.tm=0;a.zp=0;a.q2=0;a.zr=0;",
            frame_eqs_str: "",
            point_eqs_str: `a.n=6.283*a.sample;a.phs=.4*-a.sample;a.tm=a.q1+.1*div(2*a.phs,a.q2)-1.03;a.flip+=1;a.flip*=below(a.flip,2);a.xp=0;a.yp=(.15*a.flip-.075)*a.sample;a.zp=0;a.ang=14*-a.tm+.2*Math.sin(76*a.tm+4*a.time);a.sa=Math.sin(a.ang);a.ca=Math.cos(a.ang);a.xr=a.xp*a.sa+a.yp*a.ca;a.yr=a.xp*a.ca-a.yp*a.sa;a.zr=a.zp;a.xp=a.xr;a.yp=a.yr+.05+.2*(.5*Math.sin(a.tm)+.5)+.05;a.zp=a.zr;a.ang=Math.sin(2*a.tm);a.xq=a.xp;a.sa=Math.sin(a.ang);a.ca=Math.cos(a.ang);a.yq=a.yp*a.sa+a.zp*a.ca;a.zq=a.yp*a.ca-
a.zp*a.sa;a.ang=8*a.tm;a.sa=Math.sin(a.ang);a.ca=Math.cos(a.ang);a.xp=a.xq*a.sa+a.yq*a.ca;a.yp=a.xq*a.ca-a.yq*a.sa;a.zp=a.zq;a.zp-=.3;a.ang=3.14+2.5*Math.sin(2*a.tm-.5);a.xq=a.xp;a.sa=Math.sin(a.ang);a.ca=Math.cos(a.ang);a.yq=a.yp*a.sa+a.zp*a.ca;a.zq=a.yp*a.ca-a.zp*a.sa;a.ang=-1+Math.cos(3*a.tm+.5);a.xp=a.xq*a.sa+a.yq*a.ca;a.yp=a.xq*a.ca-a.yq*a.sa;a.zp=a.zq;a.zp-=.35;a.ang=1.75*Math.cos(1*a.tm)-1.05;a.sa=Math.sin(a.ang);a.ca=Math.cos(a.ang);a.xq=a.xp*a.sa+a.zp*a.ca;a.yq=a.yp;a.zq=a.xp*a.ca-a.zp*a.sa;
a.ang=Math.cos(a.tm)-3.5;a.xp=a.xq;a.sa=Math.sin(a.ang);a.ca=Math.cos(a.ang);a.yp=a.yq*a.ca-a.zq*a.sa;a.zp=a.yq*a.sa+a.zq*a.ca;a.zp+=1.5;a.xs=div(a.xp,a.zp);a.ys=div(a.yp,a.zp);a.x=a.xs+.5;a.y=1.3*a.ys+.5;a.a=.4*(1-a.sample);`,
          },
        ],
        init_eqs_str:
          "a.zm=0;a.vol=0;a.vol2=0;a.q2=0;a.mtime=0;a.q1=0;a.mv_x=64;a.mv_y=48;a.nut=0;a.stp=0;a.stq=0;a.rtp=0;a.rtq=0;a.wvr=0;a.decay=0;a.dcsp=0;",
        frame_eqs_str:
          "a.decay=1;a.vol=.25*(a.bass+a.mid+a.treb);a.vol*=a.vol;a.vol2=.25*(a.bass_att+a.mid_att+a.treb_att);a.vol2*=a.vol2;a.q2=a.vol2;a.mtime+=.03*(.5*Math.sin(a.time)+.5)*div(75,a.fps);a.q1=1*a.mtime;",
        pixel_eqs_str: "a.zm=1.002;a.sx=-a.zm;a.sy=a.zm;",
        warp: ` shader_body { 
  vec4 tmpvar_1;
  tmpvar_1.w = 1.0;
  tmpvar_1.xyz = (texture (sampler_main, uv).xyz * 0.96);
  ret = tmpvar_1.xyz;
 }`,
        comp: ` shader_body { 
  vec3 ret_1;
  vec2 tmpvar_2;
  tmpvar_2.x = (1.0 - uv.x);
  tmpvar_2.y = uv.y;
  ret_1 = (max (texture (sampler_main, uv).xyz, texture (sampler_main, tmpvar_2).xyz) * 1.28);
  ret_1 = (ret_1 * ret_1);
  ret_1 = (1.0 - ret_1);
  vec4 tmpvar_3;
  tmpvar_3.w = 1.0;
  tmpvar_3.xyz = ret_1;
  ret = tmpvar_3.xyz;
 }`,
      },
    },
  ];

  // exporté pour les autres fichiers de Sillage
  Object.assign(interne, { PRESETS_MILKDROP });
})((window.Sillage = window.Sillage || {}));
