import * as T from "three";
import { NOISE } from "./kit";
const SKY = /*glsl*/ `
${NOISE}
uniform float tick;
uniform float dawn;
varying vec3 ray;
void main(){
 vec3 d=normalize(ray);
 vec2 uv=d.xz/max(.025,d.y+.08);
 vec3 sky=mix(vec3(.19,.154,.356),vec3(.009,.021,.097),smoothstep(.015,.52,d.y));
 sky+=vec3(.28,.076,.13)*exp(-abs(d.y-.074)*11.);
 vec2 st=d.xy*178.+d.z*7.;
 vec2 sub=fract(st)-.5;
 float star=h21(floor(st));
 sky+=smoothstep(.974,1.,star)*vec3(.82,1.,1.4)*exp(-dot(sub,sub)*72.)*(.86+.34*sin(781.*star+tick*1.42))*smoothstep(.03,.36,d.y);
 // Curtains of light curling across the star field.
 float h=.312+.064*sin(d.x*4.9+tick*.045)+.044*sin(d.x*10.8-tick*.07);
 float rayNoise=fbm(vec2(76.*d.x+11.*d.y,tick*.088));
 float band=d.y-h+.026*rayNoise;
 float ribbon=exp(-abs(band)*14.)*smoothstep(-.035,.012,band);
 sky+=mix(vec3(.004,.63,.43),vec3(.095,.153,.57),smoothstep(-.58,.47,d.x))*ribbon*(.18+rayNoise)*(.49+.65*rayNoise);
 vec3 sun=normalize(vec3(-.171,.287,-1.));
 float r=length(d-sun);
 sky+=vec3(.19,.36,.52)*exp(-6.8*r)+vec3(.17,.33,.48)*exp(-abs(r-.056)*38.);
 float moon=1.-smoothstep(.059,.061,r);
 sky=mix(sky,vec3(1.84,2.38,2.32)*(.75+fbm(d.xy*80. +3.)*.44),moon);
 vec2 cloud=uv*vec2(3.1,4.2)+vec2(.066*tick,0.);
 float fl=fbm(cloud+fbm(cloud*.4)*2.);
 float cl=smoothstep(.43,.76,fl)*smoothstep(.005,.18,d.y);
 sky=mix(sky,mix(vec3(.045,.046,.142),vec3(.36,.27,.43),1.-smoothstep(.35,.69,fl)),cl*.68);
 vec3 morning=mix(vec3(1.,.57,.29),vec3(.074,.43,.86),smoothstep(.01,.55,d.y));
 morning=mix(morning,vec3(1.,.93,.74),cl*.68);
 morning+=vec3(1.,.74,.31)*(.78*exp(-4.*r)+1.84*exp(-21.*r)+2.7*(1.-smoothstep(.049,.055,r)));
 sky=mix(sky,morning,dawn);
 gl_FragColor=vec4(mix(vec3(.107,.172,.275),sky,smoothstep(-.12,.046,d.y)),1.);
}`;
const CURRENT = /*glsl*/ `
${NOISE}
uniform sampler2D lake;
uniform float tick;
uniform vec3 glint;
varying vec4 coord;
varying vec3 world;
void main(){
 vec2 p=world.xz;
 // The route passes through a rock-lined air pocket beneath the river.
 if(p.y < -80. && p.y > -110. && abs(p.x-9.) < 5.2)discard;
 vec3 view=normalize(cameraPosition-world);
 float dist=distance(world,cameraPosition);
 vec2 q=p*vec2(.61,1.61)+vec2(.053,-.71)*tick;
 vec2 ag=vec2(fbm(q+vec2(.7,tick*.4)),vnoise(q*2.+tick*.33))-.5;
 ag+=.25*sin(vec2(p.x*3.42+p.y*6.-tick*1.38,p.y*8.7-tick*3.2)+ag*5.);
 float fres=pow(1.-clamp(view.y,0.,1.),3.);
 vec2 ref=coord.xy/coord.w*.5+.5;
 ref+=ag*vec2(.011,.041)*(1.+7./max(3.,dist));
 vec3 reflected=texture2D(lake,clamp(ref,vec2(.003),vec2(.997))).rgb;
 float ft=fbm(.12*p+ag*.21);
 vec3 water=mix(vec3(.001,.023,.06),vec3(.007,.176,.212),ft*ft);
 vec3 col=mix(water,reflected*vec3(.54,.81,1.11),.32+.58*fres);
 vec3 n=normalize(vec3(ag.x*.23,1.,ag.y*.27)),light=normalize(vec3(-.171,.287,-1.));
 float spec=pow(max(0.,dot(n,normalize(view+light))),187.);
 col+=vec3(.49,.9,1.1)*spec;
 float strip=sin((p.y-tick)*7.4+7.*ag.x+ft*5.);
 col+=vec3(.032,.24,.35)*smoothstep(.935,1.,strip)*smoothstep(.42,.71,ft)*exp(-dist*.018);
 float g=length(p-glint.xz);
 col+=vec3(1.,.62,.12)*exp(-g*1.9)*1.7*max(0.,1.-glint.y*.34);
 gl_FragColor=vec4(mix(col,vec3(.097,.156,.263),smoothstep(60.,206.,dist)),1.);
}`;

// Render the skyline from below the surface to a small texture. Only the
// distant shore and sky belong to this pass. The dock cannot occlude it.
export class RiverSky {
  readonly dawn = { value: 0 };
  readonly clock = { value: 0 };
  readonly lamp = { value: new T.Vector3() };
  private mirror = new T.PerspectiveCamera();
  private reflected = new T.Matrix4();
  private lake = new T.WebGLRenderTarget(576, 320);
  private last = -1;
  private direction = new T.Vector3();
  constructor(private scene: T.Scene) {
    const heavens = new T.Mesh(
      new T.SphereGeometry(430, 36, 24),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: { tick: this.clock, dawn: this.dawn },
        vertexShader:
          "varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}",
        fragmentShader: SKY,
      }),
    );
    heavens.renderOrder = -20;
    heavens.frustumCulled = false;
    scene.add(heavens);
    const river = new T.Mesh(
      new T.PlaneGeometry(390, 320).rotateX(-Math.PI / 2),
      new T.ShaderMaterial({
        uniforms: {
          tick: this.clock,
          lake: { value: this.lake.texture },
          reflection: { value: this.reflected },
          glint: this.lamp,
        },
        vertexShader: `uniform mat4 reflection; varying vec4 coord; varying vec3 world;
   void main(){vec4 w=modelMatrix*vec4(position,1.);world=w.xyz;coord=reflection*w;gl_Position=projectionMatrix*viewMatrix*w;}`,
        fragmentShader: CURRENT,
      }),
    );
    river.name = "water";
    river.position.z = -70;
    scene.add(river);
  }
  // Call once, before adding the jetty and the actors.
  mirrorShore() {
    this.scene.traverse((m) => {
      if (m.name !== "water") m.layers.enable(1);
    });
    this.mirror.layers.set(1);
  }
  reflect(gl: T.WebGLRenderer, cam: T.PerspectiveCamera, now: number, still: boolean) {
    if (still && now - this.last < 0.075 && now >= this.last) return;
    this.last = now;
    const m = this.mirror,
      d = cam.getWorldDirection(this.direction);
    m.position.copy(cam.position);
    m.position.y *= -1;
    m.lookAt(m.position.x + d.x, m.position.y - d.y, m.position.z + d.z);
    m.projectionMatrix.copy(cam.projectionMatrix);
    m.updateMatrixWorld();
    this.reflected.multiplyMatrices(m.projectionMatrix, m.matrixWorldInverse);
    const target = gl.getRenderTarget(),
      auto = gl.autoClear;
    gl.autoClear = true;
    gl.setRenderTarget(this.lake);
    gl.render(this.scene, m);
    gl.setRenderTarget(target);
    gl.autoClear = auto;
  }
  dispose() {
    this.lake.dispose();
  }
}
