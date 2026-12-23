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
// Kameraets dybde gir kontaktskygger ved røtter, føtter og steiner. Bruk den
// samme dybden til å finne det som speiler seg i vannet uten en ekstra scene.
const DEPTH = /* glsl */ `
uniform sampler2D zBuffer;
uniform vec4 lens;
uniform mat3 cameraBasis;
uniform float time;
vec3 viewPoint(vec2 uv){
 float z=lens.z/(lens.w-texture2D(zBuffer,uv).r);
 return vec3((uv*2.-1.)*lens.xy,-1.)*z;
}
float contact(vec3 p,vec3 n){
 float radius=clamp(-p.z*.054,.24,1.24);
 vec2 extent=radius/(-2.*p.z*lens.xy);
 vec2 dir=vec2(.933,.36);
 float sum=0.;
 for(int i=0;i<10;i++){
  float r=(float(i)+.65)*.1;
  vec3 to=viewPoint(clamp(vUv+dir*extent*r,.001,.999))-p;
  float dist2=dot(to,to);
  float cosine=max(0.,dot(n,to)*inversesqrt(dist2+.0001)-.125);
  sum+=cosine*max(0.,1.-dist2/(radius*radius));
  dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
 }
 return 1.-min(.53,sum*.265)*(1.-smoothstep(18.,47.,-p.z));
}
vec3 reflection(vec3 p,vec3 c){
 vec3 w=cameraBasis*p+eye;
 vec2 ripples=vec2(sin(w.x*4.3+w.z*2.+time*2.)+.5*cos(w.z*17.-time*4.),
                    cos(w.z*5.3-time*2.)+.46*sin(w.x*8.+w.z*13.+time*3.));
 vec3 normal=normalize(vec3(.025*ripples.x,1.,.032*ripples.y));
 vec3 ray=reflect(normalize(p),normal*cameraBasis);
 float grazing=1.-abs(dot(normalize(p),normal*cameraBasis));
 float t0=.12;
 for(int i=0;i<13;i++){
  float t1=t0*1.38+.12;
  vec3 hit=p+ray*t1;
  if(hit.z>-.1)break;
  vec2 uv=.5-hit.xy/(2.*hit.z*lens.xy);
  vec2 edge=min(uv,1.-uv);
  if(min(edge.x,edge.y)<0.)break;
  float gap=viewPoint(uv).z-hit.z;
  if(gap>0.){
   if(gap>max(.32,(t1-t0)*2.))break;
   float blend=smoothstep(0.,.075,min(edge.x,edge.y))*(.22+.49*grazing);
   vec3 light=min(texture2D(t,uv).rgb,vec3(1.65));
   return mix(c,light*vec3(.82,.94,1.),blend);
  }
  t0=t1;
 }
 return c;
}
`;

const FINAL = /* glsl */ `varying vec2 vUv; uniform sampler2D t,b; uniform float bloom,fade,aspect; uniform vec3 tint,eye;
#ifdef DEPTH_DETAIL
${DEPTH}
#endif
vec3 film(vec3 x){ x*=.92; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){
 vec4 source=texture2D(t,vUv);
 vec3 c=source.rgb;
 #ifdef DEPTH_DETAIL
  vec3 p=viewPoint(vUv);
  vec3 n=cross(dFdx(p),dFdy(p));
  n*=inversesqrt(max(dot(n,n),1e-16));
  if(-p.z<47.){
   if(source.a<.45)c=reflection(p,c);
   else c*=contact(p,n);
  }
 #endif
 if(bloom>0.) c+=texture2D(b,vUv).rgb*bloom;
 c=film(c)*tint; float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.018); c=mix(c,c*c*(3.-2.*c),.28);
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
  private readonly final = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FINAL, depthTest: false, depthWrite: false,
    uniforms: {
      t: { value: null }, b: { value: null }, bloom: { value: 0 }, fade: { value: 0 },
      aspect: { value: 1 }, tint: { value: new THREE.Vector3(1, 1, 1) },
      zBuffer: { value: null }, lens: { value: new THREE.Vector4() },
      cameraBasis: { value: new THREE.Matrix3() }, eye: { value: new THREE.Vector3() },
      time: { value: 0 },
    },
  });
  /** 0–1: ut i svart (mellom områder). */
  fade = 0;
  glow = 0.55;
  /** Fargetone over hele bildet (stemningen i området). */
  get tint(): THREE.Vector3 { return this.final.uniforms["tint"]!.value as THREE.Vector3; }

  constructor(private readonly gl: THREE.WebGLRenderer) { this.quad.frustumCulled = false; this.scene.add(this.quad); }

  size(w: number, h: number, samples: number, bloom: boolean) {
    this.main?.dispose(); this.chain.forEach((c) => c.dispose()); this.chain = [];
    this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples, depthBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    // Ingen ekstra dybdetekstur på laveste kvalitet eller mens spillet er i pause.
    if (bloom) this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    if (bloom !== Boolean(this.final.defines["DEPTH_DETAIL"])) {
      this.final.defines = bloom ? { DEPTH_DETAIL: 1 } : {};
      this.final.needsUpdate = true;
    }
    this.final.uniforms["zBuffer"]!.value = this.main.depthTexture;
    if (bloom) for (let i = 0, a = w >> 1, b = h >> 1; i < 5 && a > 8 && b > 8; i++, a >>= 1, b >>= 1) this.chain.push(new THREE.WebGLRenderTarget(a, b, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }));
    this.final.uniforms["aspect"]!.value = w / h;
  }
  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.quad.material = m; this.gl.setRenderTarget(to); this.gl.render(this.scene, this.cam); }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, time: number) {
    const { gl, chain } = this, auto = gl.autoClear;
    gl.setRenderTarget(this.main); gl.autoClear = true; gl.render(scene, camera); gl.autoClear = false;
    const d = this.down.uniforms, u = this.up.uniforms;
    chain.forEach((c, i) => { const src = i ? chain[i - 1]! : this.main; d["t"]!.value = src.texture; (d["px"]!.value as THREE.Vector2).set(1 / src.width, 1 / src.height); d["first"]!.value = i ? 0 : 1; this.pass(this.down, c); });
    for (let i = chain.length - 1; i > 0; i--) { const src = chain[i]!; u["t"]!.value = src.texture; (u["px"]!.value as THREE.Vector2).set(0.5 / src.width, 0.5 / src.height); this.pass(this.up, chain[i - 1]!); }
    const f = this.final.uniforms;
    f["t"]!.value = this.main.texture; f["b"]!.value = chain[0]?.texture ?? null; f["bloom"]!.value = chain.length ? this.glow / Math.sqrt(chain.length) : 0; f["fade"]!.value = this.fade;
    if (this.main.depthTexture) {
      const { near, far } = camera, projection = camera.projectionMatrix.elements;
      (f["lens"]!.value as THREE.Vector4).set(1 / projection[0], 1 / projection[5], near * far / (far - near), far / (far - near));
      (f["cameraBasis"]!.value as THREE.Matrix3).setFromMatrix4(camera.matrixWorld);
      (f["eye"]!.value as THREE.Vector3).setFromMatrixPosition(camera.matrixWorld);
      f["time"]!.value = time;
    }
    this.pass(this.final, null);
    gl.autoClear = auto;
  }
  dispose() { this.main?.dispose(); this.chain.forEach((c) => c.dispose()); [this.down, this.up, this.final].forEach((m) => m.dispose()); this.quad.geometry.dispose(); }
}
