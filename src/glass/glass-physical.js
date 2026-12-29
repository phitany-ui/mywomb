// Glass My Womb mark, v2: a real 3D model built from the brand SVG, rendered with
// three.js physical glass (transmission, IOR, dispersion, pink attenuation) in a
// studio light setup. Same API as the v1 GlassLogo: place it over a DOM slot,
// then set({turn, tilt, zoom, glow}) and focus = {x, y}.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, Vector3, Color, ExtrudeGeometry, MeshPhysicalMaterial,
  MeshBasicMaterial, PlaneGeometry, SphereGeometry, BackSide, PMREMGenerator, ACESFilmicToneMapping,
  SRGBColorSpace, CanvasTexture, Box3,
} from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import logoSvg from './my-womb-logo.svg?raw';

const FOV = 26, RAD = Math.PI / 180;
export const MODEL_H = 2.5184; // same units as v1, so stage settings carry over

// ---- Look settings (edit freely) -----------------------------------------
const DEPTH = 0.4, BEVEL = 0.05; // body depth and edge rounding, in model units
const GLASS = { ior: 1.5, thickness: 1.1, roughness: 0.02, dispersion: 3, attenuation: '#ffc7de', distance: 3.2, color: '#fff0f6' };
const BABY = { attenuation: '#ff4da3', distance: 2.2, color: '#ff4f9e', glow: 0.14 };
// ----------------------------------------------------------------------------

function buildGeometries() {
  const { paths } = new SVGLoader().parse(logoSvg);
  const svgH = 632.9; // body height in SVG units (y 125 → 758)
  const k = MODEL_H / svgH;
  const geoms = paths.map((p) => {
    const shapes = SVGLoader.createShapes(p); // honours the SVG's even-odd hole (the head)
    const g = new ExtrudeGeometry(shapes, {
      depth: (DEPTH - 2 * BEVEL) / k, bevelEnabled: true, bevelThickness: BEVEL / k, bevelSize: BEVEL / k,
      bevelOffset: -BEVEL / k, bevelSegments: 10, curveSegments: 48,
    });
    // SVG y runs down: flip y and z together so faces keep their winding
    g.scale(k, -k, -k);
    return g;
  });
  // centre on the body (path 0)
  const box = new Box3().setFromBufferAttribute(geoms[0].attributes.position);
  const c = box.getCenter(new Vector3());
  return geoms.map((g) => {
    g.translate(-c.x, -c.y, -c.z);
    return toCreasedNormals(g, 70 * RAD); // smooth, rounded glass edges
  });
}

// Soft studio panels: used for reflections (environment) and, behind the logo,
// for what you see through the glass
function studioScene() {
  const s = new Scene();
  const room = new Mesh(new SphereGeometry(20, 32, 16), new MeshBasicMaterial({ color: 0x0b090b, side: BackSide }));
  s.add(room);
  const panel = (w, h, color, power, pos, look = [0, 0, 0]) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), side: BackSide }));
    m.position.set(...pos);
    m.lookAt(...look);
    m.rotateY(Math.PI);
    s.add(m);
  };
  panel(6, 8, 0xffffff, 6, [-7, 7, 6]); // key softbox, top left front
  panel(1.4, 14, 0xffffff, 5, [9, 1, 3]); // strip right
  panel(3, 9, 0xf2f4ff, 2.5, [4, 5, -9]); // back right
  panel(3, 11, 0xffe9f2, 3, [-10, -1, -5]); // left back
  panel(16, 6, 0xff1a70, 4.2, [1, -9, -2]); // pink floor bounce
  panel(4, 4, 0xff4da0, 2.4, [0, 8, -10]); // pink top back
  panel(2, 10, 0xff3d8f, 2.2, [-8, 0, 8]); // pink rim, front left
  return s;
}

// What the glass refracts: a dark backdrop with light streaks and a pink glow
function backdropTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const x = c.getContext('2d');
  const base = x.createLinearGradient(0, 0, 1024, 1024);
  base.addColorStop(0, '#6e686c'); base.addColorStop(0.5, '#38333a'); base.addColorStop(1, '#4a4046');
  x.fillStyle = base; x.fillRect(0, 0, 1024, 1024);
  const glow = x.createRadialGradient(512, 760, 10, 512, 760, 520);
  glow.addColorStop(0, 'rgba(255,52,130,.3)'); glow.addColorStop(1, 'rgba(255,52,130,0)');
  x.fillStyle = glow; x.fillRect(0, 0, 1024, 1024);
  // thin, sharp light lines: the glass bends these into bright edges
  const line = (x0, w, a, blur) => {
    x.filter = `blur(${blur}px)`; x.fillStyle = `rgba(255,255,255,${a})`;
    x.beginPath(); x.moveTo(x0, -60); x.lineTo(x0 + w, -60); x.lineTo(x0 + w - 300, 1090); x.lineTo(x0 - 300, 1090); x.fill();
  };
  line(120, 60, 1, 10); line(260, 10, 0.9, 2); line(420, 26, 0.8, 4); line(560, 6, 0.9, 1);
  line(700, 90, 0.85, 14); line(880, 14, 0.9, 2); line(980, 40, 0.7, 6);
  x.filter = 'none';
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export class GlassLogo {
  constructor(canvas, slot) {
    this.canvas = canvas;
    this.slot = slot;
    this.view = { turn: 0, tilt: 0, zoom: 1, x: 0, y: 0, glow: 0 };
    this.focus = { x: 0, y: 0 };
    this.pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    this.sway = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.running = false;
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.minDpr = Math.min(devicePixelRatio || 1, 1); // never softer than 1 CSS pixel
  }

  async init() {
    const r = (this.renderer = new WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true, powerPreference: 'high-performance' }));
    if (!r.capabilities.isWebGL2) throw new Error('WebGL2 not available');
    r.toneMapping = ACESFilmicToneMapping;
    r.toneMappingExposure = 1.15;
    r.outputColorSpace = SRGBColorSpace;
    r.setClearColor(0x000000, 0);

    this.scene = new Scene();
    const pmrem = new PMREMGenerator(r);
    this.scene.environment = pmrem.fromScene(studioScene(), 0.03).texture;
    this.scene.environmentIntensity = 1.6;
    pmrem.dispose();

    this.camera = new PerspectiveCamera(FOV, 1, 1, 100000);
    this.root = new Group(); // screen-space placement and scale
    this.pivot = new Group(); // rotation around the logo's centre
    this.root.add(this.pivot);
    this.scene.add(this.root);

    // Backdrop only the glass can see: drawn into the transmission pass, hidden on screen
    this.backdropMat = new MeshBasicMaterial({ map: backdropTexture(), toneMapped: false });
    const backdrop = new Mesh(new PlaneGeometry(4.2, 4.2), this.backdropMat);
    backdrop.position.z = -1.2;
    backdrop.onBeforeRender = (renderer) => { this.backdropMat.colorWrite = renderer.getRenderTarget() !== null; };
    this.root.add(backdrop);
    this.backdrop = backdrop;

    const glass = (o) => Object.assign(new MeshPhysicalMaterial({
      color: new Color(o.color), metalness: 0, roughness: GLASS.roughness, transmission: 1, thickness: GLASS.thickness,
      ior: GLASS.ior, dispersion: GLASS.dispersion, attenuationColor: new Color(o.attenuation),
      attenuationDistance: o.distance, specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0.04,
      envMapIntensity: 1.3, emissive: new Color('#ff2a85'), emissiveIntensity: o.glow || 0,
    }), { userData: { distance: o.distance } });
    const [body, baby] = buildGeometries();
    this.materials = [glass(GLASS), glass(BABY)];
    this.pivot.add(new Mesh(body, this.materials[0]), new Mesh(baby, this.materials[1]));

    this.resize();
    r.compile(this.scene, this.camera);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.canvas);
    this.resizeObserver.observe(this.slot);
    if (matchMedia('(hover: hover) and (pointer: fine)').matches && this.sway) {
      addEventListener('pointermove', (e) => {
        this.pointer.tx = (e.clientX / innerWidth - 0.5) * 2;
        this.pointer.ty = (e.clientY / innerHeight - 0.5) * 2;
      }, { passive: true });
    }
    return this;
  }

  resize() {
    const b = this.canvas.getBoundingClientRect();
    if (!b.width || !b.height) return;
    this.w = b.width; this.h = b.height;
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.w, this.h, false);
    this.camera.aspect = this.w / this.h;
    this.camera.position.set(0, 0, this.h / 2 / Math.tan((FOV / 2) * RAD)); // 1 unit = 1 CSS px at z 0
    this.camera.far = this.camera.position.z * 4;
    this.camera.updateProjectionMatrix();
    this.measure();
  }

  measure() {
    const c = this.canvas.getBoundingClientRect(), s = this.slot.getBoundingClientRect();
    this.target = { cx: s.left - c.left + s.width / 2, cy: s.top - c.top + s.height / 2, h: s.height };
  }

  set(view) { Object.assign(this.view, view); }

  start() {
    if (this.running) return;
    this.running = true;
    this.t0 ??= performance.now();
    const loop = (t) => {
      if (!this.running) return;
      // only lower the resolution if frames are really slow, and never below 1×
      if (this.last && t - this.last < 200) {
        this.slow = (this.slow ?? 16) * 0.95 + (t - this.last) * 0.05;
        if (this.slow > 34 && this.dpr > this.minDpr) { this.dpr = Math.max(this.minDpr, this.dpr * 0.85); this.slow = 16; this.resize(); }
      }
      this.last = t;
      this.draw(t);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() { this.running = false; cancelAnimationFrame(this.raf); }

  draw(t = performance.now()) {
    if (!this.target) return;
    const v = this.view, p = this.pointer, w = (t - (this.t0 || 0)) / 1000;
    p.x += (p.tx - p.x) * 0.05; p.y += (p.ty - p.y) * 0.05;
    const sway = this.sway ? 1 : 0;
    this.pivot.rotation.set(
      (v.tilt + sway * (1.6 * Math.sin(w * 0.5) + p.y * 4)) * RAD,
      (v.turn + sway * (4 * Math.sin(w * 0.42) + p.x * 6)) * RAD,
      0,
    );
    const { cx, cy, h } = this.target;
    const scale = (h * v.zoom) / MODEL_H;
    this.root.scale.setScalar(scale);
    const f = (this._f ||= new Vector3()).set(this.focus.x, this.focus.y, 0).applyEuler(this.pivot.rotation).multiplyScalar(scale);
    this.root.position.set(cx - this.w / 2 + v.x * h - f.x, -(cy - this.h / 2) - v.y * h - f.y, -f.z);
    // tint depth is in world units, so it scales with the logo
    for (const m of this.materials) m.attenuationDistance = m.userData.distance * scale;
    // the pink glow behind grows toward the later stages
    this.backdropMat.color.setScalar(1 + v.glow * 0.25);
    this.renderer.render(this.scene, this.camera);
  }
}
