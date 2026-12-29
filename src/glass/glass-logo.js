// Real-time glass version of the My Womb mark (three.js).
// The logo is placed over a DOM "slot" element, so CSS decides where it sits;
// set(view) turns, tilts and zooms it. Light is ray-marched inside the glass.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, Shape, Path, Vector2, Vector3,
  Matrix3, ExtrudeGeometry, ShaderMaterial, DataTexture, RedFormat, HalfFloatType, LinearFilter,
} from 'three';
import { OUTLINES } from './outlines.js';

const HALF_DEPTH = 0.15, BEVEL = 0.034, TW = 256, TH = 348, BX = 1, BY = 1.36;
const FOV = 26, RAD = Math.PI / 180;
// Logo bounds in model units (from the traced outline)
const MIN_Y = -1.2605, MAX_Y = 1.2579, MIN_X = -0.8978, MAX_X = 0.8939;
const MODEL_H = MAX_Y - MIN_Y;

const vert = /* glsl */`varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const frag = /* glsl */`precision highp float;
varying vec3 vP;uniform sampler2D map;uniform vec3 cam,absorb;uniform float clear,glow;uniform mat3 rot;
const float H=${HALF_DEPTH.toFixed(4)},R=${BEVEL.toFixed(4)};
float d2(vec2 p){return texture2D(map,p/vec2(${BX.toFixed(3)},${BY.toFixed(3)})*.5+.5).r;}
float sdf(vec3 p){vec2 q=vec2(d2(p.xy)+R,abs(p.z)-H+R);return min(max(q.x,q.y),0.)+length(max(q,0.))-R;}
vec3 nrm(vec3 p){vec2 e=vec2(.009,0.);
  vec2 g=vec2(d2(p.xy+e.xy)-d2(p.xy-e.xy),d2(p.xy+e.yx)-d2(p.xy-e.yx));g/=max(length(g),1e-5);
  vec2 q=vec2(d2(p.xy)+R,abs(p.z)-H+R);
  vec2 w=(q.x>0.&&q.y>0.)?normalize(q):(q.x>q.y?vec2(1.,0.):vec2(0.,1.));
  return normalize(vec3(g*w.x,sign(p.z)*w.y));}
float box(vec3 d,vec3 c,vec3 u,vec2 s,float f){vec3 v=normalize(cross(c,u));u=cross(v,c);float k=dot(d,c);
  if(k<=0.)return 0.;vec2 q=abs(vec2(dot(d,v),dot(d,u))/k)-s;return smoothstep(f,-f,q.x)*smoothstep(f,-f,q.y);}
vec3 studio(vec3 d){
  vec3 c=mix(vec3(.012,.010,.013),vec3(.16,.145,.165),smoothstep(-.9,.9,d.y+.35*d.x));
  c+=vec3(1.,.97,.98)*3.2*box(d,normalize(vec3(-.75,.75,.6)),vec3(0,1,0),vec2(.42,.6),.12);
  c+=vec3(1.)*2.4*box(d,normalize(vec3(1.,.1,.35)),vec3(0,1,0),vec2(.13,1.1),.06);
  c+=vec3(.95,.96,1.)*1.5*box(d,normalize(vec3(.45,.55,-1.)),vec3(0,1,0),vec2(.22,.7),.15);
  c+=vec3(1.,.9,.94)*1.7*box(d,normalize(vec3(-1.,-.15,-.5)),vec3(0,1,0),vec2(.2,.9),.12);
  c+=vec3(1.,.13,.4)*(1.5+glow)*box(d,normalize(vec3(.2,-1.,-.25)),vec3(0,0,1),vec2(1.1,.5),.35);
  return c;}
vec3 env(vec3 d){return studio(normalize(rot*d));}
void main(){
  vec3 rd=normalize(vP-cam),n=nrm(vP);if(dot(n,rd)>0.)n=normalize(n-rd*dot(n,rd)*1.02);
  float f=.04+.96*pow(1.-max(dot(-rd,n),0.),5.);
  vec3 col=env(reflect(rd,n))*f,thr=vec3(1.-f);
  vec3 p=vP-n*.006,r=refract(rd,n,1./1.48);float path=0.;
  for(int b=0;b<5;b++){
    float t=0.;
    for(int i=0;i<30;i++){float d=-sdf(p+r*t);if(d<.0012)break;t+=d;}
    p+=r*t;path+=t;vec3 m=nrm(p);
    if(dot(m,r)<0.)m=normalize(m-r*dot(m,r)*1.02);
    vec3 a=exp(-absorb*max(path-clear,0.));
    vec3 g=refract(r,-m,1.48);
    if(dot(g,g)>.1){
      float k=.04+.96*pow(1.-max(dot(g,m),0.),5.);
      vec3 gr=refract(r,-m,1.465),gb=refract(r,-m,1.495);if(dot(gb,gb)<.1)gb=g;
      col+=thr*a*(1.-k)*vec3(env(gr).r,env(g).g,env(gb).b);thr*=k;
    }
    if(b==4)col+=thr*a*env(r)*.6;
    r=reflect(r,m);p-=m*.006;
  }
  col*=1.25;col=col*(2.51*col+.03)/(col*(2.43*col+.59)+.14);
  gl_FragColor=vec4(pow(clamp(col,0.,1.),vec3(1./2.2)),1.);
}`;

export class GlassLogo {
  /**
   * @param {HTMLCanvasElement} canvas  full-size canvas behind the page copy
   * @param {HTMLElement} slot          element whose box the logo fills at zoom 1
   * @param {string} distanceUrl        precomputed distance map (half floats)
   */
  constructor(canvas, slot, distanceUrl) {
    this.canvas = canvas;
    this.slot = slot;
    this.distanceUrl = distanceUrl;
    // turn/tilt in degrees, zoom 1 = fills the slot, x/y shift in slot heights
    this.view = { turn: 0, tilt: 0, zoom: 1, x: 0, y: 0, glow: 0 };
    this.pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    this.sway = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.running = false;
    // phones: a slightly softer render saves battery; the glass still reads sharp
    this.dpr = Math.min(devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1.35 : 1.75);
  }

  async init() {
    this.renderer = new WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    if (!this.renderer.capabilities.isWebGL2) throw new Error('WebGL2 not available');
    const buf = await (await fetch(this.distanceUrl)).arrayBuffer();
    const map = new DataTexture(new Uint16Array(buf), TW, TH, RedFormat, HalfFloatType);
    map.minFilter = map.magFilter = LinearFilter;
    map.needsUpdate = true;

    this.scene = new Scene();
    this.camera = new PerspectiveCamera(FOV, 1, 1, 100000);
    this.root = new Group(); // placed and scaled in screen space
    this.pivot = new Group(); // rotation around the logo's centre
    this.model = new Group(); // original outline coordinates (the shader needs these)
    this.model.position.set(-(MIN_X + MAX_X) / 2, -(MIN_Y + MAX_Y) / 2, 0);
    this.pivot.add(this.model);
    this.root.add(this.pivot);
    this.scene.add(this.root);

    this.shared = { map: { value: map }, cam: { value: new Vector3() }, rot: { value: new Matrix3() }, glow: { value: 0 } };
    const glass = (r, g, b, clear) => new ShaderMaterial({
      vertexShader: vert, fragmentShader: frag,
      uniforms: { ...this.shared, absorb: { value: new Vector3(r, g, b) }, clear: { value: clear } },
    });
    const pts = (o) => { const a = []; for (let i = 0; i < o.length; i += 2) a.push(new Vector2(o[i], o[i + 1])); return a; };
    const body = new Shape(pts(OUTLINES[0]));
    body.holes.push(new Path(pts(OUTLINES[1])));
    for (const [shape, mat] of [[body, glass(0.1, 5.2, 1.9, 0.3)], [new Shape(pts(OUTLINES[2])), glass(0.12, 7.5, 2.5, 0.06)]]) {
      const g = new ExtrudeGeometry(shape, {
        depth: 2 * (HALF_DEPTH - BEVEL), bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL,
        bevelOffset: -BEVEL, bevelSegments: 6, curveSegments: 1,
      });
      g.translate(0, 0, BEVEL - HALF_DEPTH);
      this.model.add(new Mesh(g, mat));
    }
    // compile now so the first scroll frame does not stall
    this.resize();
    this.renderer.compile(this.scene, this.camera);
    const gl = this.renderer.getContext();
    if (gl.isContextLost()) throw new Error('WebGL context lost');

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
    const r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.w = r.width; this.h = r.height;
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.w, this.h, false);
    // 1 world unit = 1 CSS pixel at z = 0
    this.camera.aspect = this.w / this.h;
    this.camera.position.set(0, 0, this.h / 2 / Math.tan((FOV / 2) * RAD));
    this.camera.far = this.camera.position.z * 4;
    this.camera.updateProjectionMatrix();
    this.measure();
  }

  // Where the slot sits inside the canvas, in canvas pixels
  measure() {
    const c = this.canvas.getBoundingClientRect(), s = this.slot.getBoundingClientRect();
    this.target = { cx: s.left - c.left + s.width / 2, cy: s.top - c.top + s.height / 2, h: s.height };
  }

  set(view) { Object.assign(this.view, view); }

  start() {
    if (this.running) return;
    this.running = true;
    this.t0 = performance.now();
    const loop = (t) => {
      if (!this.running) return;
      // lower the resolution on slow devices to keep scrolling smooth
      if (this.last && t - this.last < 200) {
        this.slow = (this.slow ?? 16) * 0.95 + (t - this.last) * 0.05;
        if (this.slow > 28 && this.dpr > 0.75) { this.dpr = Math.max(0.75, this.dpr * 0.8); this.slow = 16; this.resize(); }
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
    // bring the focus point of the mark to the middle of the slot
    const f = this._f || (this._f = new Vector3());
    f.set(this.focus?.x || 0, this.focus?.y || 0, 0).applyEuler(this.pivot.rotation).multiplyScalar(scale);
    this.root.position.set(cx - this.w / 2 + v.x * h - f.x, -(cy - this.h / 2) - v.y * h - f.y, -f.z);
    this.root.updateMatrixWorld(true);
    this.shared.cam.value.copy(this.camera.position);
    this.model.worldToLocal(this.shared.cam.value);
    this.shared.rot.value.setFromMatrix4(this.model.matrixWorld);
    this.shared.glow.value = v.glow;
    this.renderer.render(this.scene, this.camera);
  }
}
