/** La présentation : socle de noyer, laiton, méridien incliné et cloche de verre. */
import * as THREE from "three";
import { drain } from "../data/pace";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

function woodTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#3a2014";
  g.fillRect(0, 0, 1024, 256);
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 420; i++) {
    const y = r() * 256;
    g.strokeStyle = r() > 0.5 ? `rgba(18,8,3,${0.1 + r() * 0.35})` : `rgba(150,90,45,${0.05 + r() * 0.2})`;
    g.lineWidth = 0.5 + r() * 2.5;
    g.beginPath();
    const a = 2 + r() * 8;
    const p = r() * 6;
    for (let x = 0; x <= 1024; x += 32) g.lineTo(x, y + Math.sin((x / 1024) * Math.PI * 4 + p) * a);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function plaqueTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 192;
  const g = c.getContext("2d")!;
  const gr = g.createLinearGradient(0, 0, 1024, 192);
  gr.addColorStop(0, "#8d6b32");
  gr.addColorStop(0.45, "#e3c57e");
  gr.addColorStop(1, "#8a672e");
  g.fillStyle = gr;
  g.fillRect(0, 0, 1024, 192);
  g.strokeStyle = "#5c431c";
  g.lineWidth = 5;
  g.strokeRect(14, 14, 996, 164);
  g.fillStyle = "#3a280f";
  g.textAlign = "center";
  g.font = "600 68px Georgia, serif";
  g.fillText("LA TERRE SOUS CLOCHE", 512, 96);
  g.font = "italic 32px Georgia, serif";
  g.fillText("pièce unique · trente ans d'atelier", 512, 148);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export class Stage {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(30, 1, 0.5, 60);
  private meridian = new THREE.Group();

  /** Monte le socle, le méridien et la cloche, une pièce à la fois. */
  async prepare(renderer: THREE.WebGLRenderer, pause: () => Promise<void>) {
    // les nuanceurs de la pièce éclairante d'abord, traduits à côté, puis son reflet
    const room = new RoomEnvironment();
    const probe = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    renderer.setRenderTarget(probe);
    renderer.compile(room, this.camera);
    renderer.setRenderTarget(null);
    probe.dispose();
    await drain(renderer);
    const pm = new THREE.PMREMGenerator(renderer);
    this.scene.environment = pm.fromScene(room, 0.02).texture;
    this.scene.environmentIntensity = 0.32;
    pm.dispose();
    await pause();
    const lamp = new THREE.DirectionalLight(0xffc98a, 2.4);
    lamp.position.set(-4, 3, 4);
    this.scene.add(lamp);
    const cool = new THREE.DirectionalLight(0x8fb0ff, 0.5);
    cool.position.set(5, 1, -2);
    this.scene.add(cool);

    const brass = new THREE.MeshStandardMaterial({ color: 0xc69a52, metalness: 1, roughness: 0.27 });
    const wood = new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.36, metalness: 0.05 });
    await pause();
    const profile = (pts: [number, number][], m: THREE.Material) => {
      const mesh = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 128), m);
      this.scene.add(mesh);
      return mesh;
    };
    // socle tourné
    profile([[0, -1.67], [1.54, -1.67], [1.56, -1.64], [1.56, -1.6], [1.49, -1.57], [1.47, -1.53], [1.43, -1.5], [1.41, -1.4], [1.45, -1.37], [1.45, -1.33], [1.38, -1.31], [0, -1.31]], wood);
    await pause();
    // anneaux de laiton
    for (const [r, y, t] of [[1.33, -1.3, 0.026], [1.525, -1.585, 0.013]] as const) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, t, 16, 128), brass);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = y;
      this.scene.add(ring);
    }
    await pause();
    // pied et méridien incliné à 23,4°
    profile([[0, -1.31], [0.38, -1.31], [0.36, -1.28], [0.14, -1.25], [0.07, -1.2], [0.09, -1.17], [0.05, -1.14], [0.05, -1.11], [0, -1.11]], brass);
    const arc = new THREE.Mesh(new THREE.TorusGeometry(1.14, 0.022, 14, 160, Math.PI), brass);
    arc.rotation.z = Math.PI / 2; // demi-cercle passant à gauche
    this.meridian.add(arc);
    for (const y of [1.11, -1.11]) {
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.1, 16), brass);
      pin.position.y = y;
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 24, 16), brass);
      knob.position.y = y * 1.055;
      this.meridian.add(pin, knob);
    }
    await pause();
    // graduations
    for (let a = -80; a <= 80; a += 10) {
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.007, 0.05), brass);
      const r = 1.165;
      tick.position.set(-Math.cos((a * Math.PI) / 180) * r, Math.sin((a * Math.PI) / 180) * r, 0);
      tick.rotation.z = (-a * Math.PI) / 180;
      this.meridian.add(tick);
    }
    this.meridian.rotation.z = (-23.44 * Math.PI) / 180;
    this.scene.add(this.meridian);
    await pause();
    // masque de profondeur : la planète cache l'arrière du méridien
    const mask = new THREE.Mesh(new THREE.SphereGeometry(1.035, 96, 64), new THREE.MeshBasicMaterial({ colorWrite: false }));
    mask.renderOrder = -1;
    this.scene.add(mask);

    const plate = new THREE.Mesh(new THREE.CylinderGeometry(1.432, 1.432, 0.095, 48, 1, true, -0.3, 0.6), new THREE.MeshStandardMaterial({ map: plaqueTexture(), metalness: 0.75, roughness: 0.34 }));
    plate.position.y = -1.455;
    this.scene.add(plate);

    await pause();
    // cloche de verre
    const glass = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP;
        void main(){ vP=position; vec4 mv=modelViewMatrix*vec4(position,1.0); vN=normalize(normalMatrix*normal); vV=-mv.xyz; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP;
        float sq(float x){ return x*x; }
        void main(){
          vec3 n=normalize(vN); vec3 v=normalize(vV);
          float f=pow(max(1.0-abs(dot(n,v)),0.0),3.0);
          float ang=atan(vP.x,vP.z);
          float h=smoothstep(-1.3,-0.8,vP.y)*(1.0-smoothstep(0.7,1.75,vP.y));
          float streak=exp(-sq((ang+0.92)/0.05))*0.20 + exp(-sq((ang+0.78)/0.018))*0.14 + exp(-sq((ang-1.12)/0.09))*0.07;
          float top=pow(max(dot(n,normalize(vec3(-0.45,0.75,0.55))),0.0),60.0)*0.35;
          vec3 c=vec3(0.55,0.66,0.78)*f*0.42 + vec3(1.0,0.86,0.66)*(streak*h + top)*(gl_FrontFacing?1.0:0.3);
          gl_FragColor=vec4(c, f*0.16);
        }`,
    });
    const R = 1.3;
    const pts: THREE.Vector2[] = [new THREE.Vector2(R + 0.015, -1.3), new THREE.Vector2(R, -1.27)];
    for (let y = -1.15; y < 0.1; y += 0.25) pts.push(new THREE.Vector2(R, y));
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * (Math.PI / 2);
      pts.push(new THREE.Vector2(Math.max(0.001, R * Math.cos(a)), 0.18 + Math.sin(a) * R * 0.93));
    }
    const bell = new THREE.Mesh(new THREE.LatheGeometry(pts, 128), glass);
    bell.renderOrder = 2;
    this.scene.add(bell);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.075, 32, 20), brass);
    knob.position.y = 0.18 + R * 0.93 + 0.055;
    this.scene.add(knob);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.055, 0.07, 24), brass);
    neck.position.y = 0.18 + R * 0.93 + 0.012;
    this.scene.add(neck);
  }

  /** La caméra de présentation suit la même focale et le même cadrage que la planète. */
  sync(planetCam: THREE.PerspectiveCamera, dist: number) {
    this.camera.fov = planetCam.fov;
    this.camera.aspect = planetCam.aspect;
    this.camera.position.set(0, 0, dist);
    this.camera.lookAt(0, 0, 0);
    this.camera.view = planetCam.view ? { ...planetCam.view } : null;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }
}
