// Siste hånd på bildet: myk glød rundt det som lyser, filmaktig lys og litt varme. Bildet tegnes først i høy
// dynamikk med kantutjevning, så gløden kan hentes fra det som faktisk er sterkere enn hvitt.
import * as THREE from "three";

const VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const DOWN = /* glsl */ `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first;
void main(){ vec3 c=texture2D(t,vUv).rgb*4.; c+=texture2D(t,vUv+px*vec2(-1,-1)).rgb+texture2D(t,vUv+px*vec2(1,-1)).rgb+texture2D(t,vUv+px*vec2(-1,1)).rgb+texture2D(t,vUv+px).rgb; c/=8.;
 if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.82,1.9,l); c=min(c,vec3(6.)); } gl_FragColor=vec4(c,1.); }`;
const UP = /* glsl */ `varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
void main(){ vec3 c=vec3(0.); c+=texture2D(t,vUv+px*vec2(-2,0)).rgb+texture2D(t,vUv+px*vec2(2,0)).rgb+texture2D(t,vUv+px*vec2(0,2)).rgb+texture2D(t,vUv+px*vec2(0,-2)).rgb;
 c+=2.*(texture2D(t,vUv+px*vec2(-1,1)).rgb+texture2D(t,vUv+px*vec2(1,1)).rgb+texture2D(t,vUv+px*vec2(1,-1)).rgb+texture2D(t,vUv+px*vec2(-1,-1)).rgb); gl_FragColor=vec4(c/12.,1.); }`;
const FINAL = /* glsl */ `varying vec2 vUv; uniform sampler2D t,b; uniform float bloom,fade,aspect; uniform vec3 tint;
vec3 film(vec3 x){ x*=.92; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec3 c=texture2D(t,vUv).rgb; if(bloom>0.) c+=texture2D(b,vUv).rgb*bloom;
 c=film(c)*tint; float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.12); c=mix(c,c*c*(3.-2.*c),.22);
 c*=mix(vec3(.985,.99,1.03),vec3(1.025,1.005,.975),smoothstep(.15,.8,l));
 vec2 q=(vUv-.5)*vec2(min(aspect,1.4),1.); c*=1.-.34*smoothstep(.35,1.05,length(q)); c*=1.-fade;
 c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(vec3(.0031308),c));
 c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; gl_FragColor=vec4(c,1.); }`;

export class Post {
  private readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private readonly scene = new THREE.Scene();
  private main!: THREE.WebGLRenderTarget;
  private chain: THREE.WebGLRenderTarget[] = [];
  private readonly down = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: DOWN, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } }, depthTest: false, depthWrite: false });
  private readonly up = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: UP, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, transparent: true });
  private readonly final = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FINAL, uniforms: { t: { value: null }, b: { value: null }, bloom: { value: 0.5 }, fade: { value: 0 }, aspect: { value: 1 }, tint: { value: new THREE.Vector3(1, 1, 1) } }, depthTest: false, depthWrite: false });
  /** 0–1: ut i svart (mellom områder). */
  fade = 0;
  glow = 0.55;
  /** Fargetone over hele bildet (stemningen i området). */
  get tint(): THREE.Vector3 { return this.final.uniforms["tint"]!.value as THREE.Vector3; }

  constructor(private readonly gl: THREE.WebGLRenderer) { this.quad.frustumCulled = false; this.scene.add(this.quad); }

  size(w: number, h: number, samples: number, bloom: boolean) {
    this.main?.dispose(); this.chain.forEach((c) => c.dispose()); this.chain = [];
    this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples, depthBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    if (bloom) for (let i = 0, a = w >> 1, b = h >> 1; i < 5 && a > 8 && b > 8; i++, a >>= 1, b >>= 1) this.chain.push(new THREE.WebGLRenderTarget(a, b, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }));
    this.final.uniforms["aspect"]!.value = w / h;
  }
  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.quad.material = m; this.gl.setRenderTarget(to); this.gl.render(this.scene, this.cam); }

  render(scene: THREE.Scene, camera: THREE.Camera) {
    const { gl, chain } = this, auto = gl.autoClear;
    gl.setRenderTarget(this.main); gl.autoClear = true; gl.render(scene, camera); gl.autoClear = false;
    const d = this.down.uniforms, u = this.up.uniforms;
    chain.forEach((c, i) => { const src = i ? chain[i - 1]! : this.main; d["t"]!.value = src.texture; (d["px"]!.value as THREE.Vector2).set(1 / src.width, 1 / src.height); d["first"]!.value = i ? 0 : 1; this.pass(this.down, c); });
    for (let i = chain.length - 1; i > 0; i--) { const src = chain[i]!; u["t"]!.value = src.texture; (u["px"]!.value as THREE.Vector2).set(0.5 / src.width, 0.5 / src.height); this.pass(this.up, chain[i - 1]!); }
    const f = this.final.uniforms;
    f["t"]!.value = this.main.texture; f["b"]!.value = chain[0]?.texture ?? null; f["bloom"]!.value = chain.length ? this.glow / Math.sqrt(chain.length) : 0; f["fade"]!.value = this.fade;
    this.pass(this.final, null);
    gl.autoClear = auto;
  }
  dispose() { this.main?.dispose(); this.chain.forEach((c) => c.dispose()); [this.down, this.up, this.final].forEach((m) => m.dispose()); this.quad.geometry.dispose(); }
}
