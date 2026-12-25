import * as T from "three";
import { at, merge, NOISE, paint, rng, slab, tint } from "./kit";
import { LEVELS } from "../gaffelskogen";
import { smooth } from "@/lib/river";

const { PI, sin, cos } = Math;
export const GATE_Z = -76.72;
const gateFragment = /*glsl*/ `
uniform float seconds,opening;
varying vec2 field;
${NOISE}
void main(){
 vec2 p=field;
 float r=length(p), a=atan(p.y,p.x), t=seconds;
 vec2 spin=vec2(cos(a+r*4.-t*.52),sin(a+r*4.-t*.52));
 float n=fbm(spin*(2.1+r*2.)+vec2(t*.26, r*3.2));
 float streak=sin(24.*r+5.*a-3.4*t+n*9.)*.5+.5;
 float ring=pow(streak,6.)*(.32+n);
 float whirl=fbm(5.*p+n*3.-t*.32);
 vec3 hue=mix(vec3(.085,.007,.26),vec3(.005,.20,.57),whirl);
 vec3 col=vec3(.009,.014,.086)+hue*(.21+ring*1.5+n*n*.75);
 col+=vec3(.013,.31,.52)*pow(r,3.)*(1.2+2.*whirl);
 col+=vec3(.14,1.,1.)*(.014/(.01+abs(r-.965))+.024/(.045+r*r));
 col+=vec3(.34,1.,1.)*pow(1.-r,7.)*opening*4.;
 float spark=h21(floor(p*49.));col+=step(.992,spark)*pow(max(0.,sin(spark*5842.+t*2.)),2.)*vec3(.8,1.7,2.);
 gl_FragColor=vec4(col,1.);
}`;

export class RiverGate {
  readonly root = new T.Group();
  private wheel = new T.Group();
  private motes = new T.Group();
  private time = { value: 0 };
  private opening = { value: 0 };
  private beam = new T.PointLight(0x3dffff, 15, 8, 1.75);
  private age = 0;
  constructor() {
    const r = rng(1660),
      segments: T.BufferGeometry[] = [],
      runes: T.BufferGeometry[] = [];
    this.root.position.set(0, LEVELS.top + 3.77, GATE_Z);
    const iris = new T.Mesh(
      new T.CircleGeometry(2.58, 96),
      new T.ShaderMaterial({
        uniforms: { seconds: this.time, opening: this.opening },
        vertexShader:
          "varying vec2 field;void main(){field=position.xy/2.58;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: gateFragment,
        side: T.DoubleSide,
      }),
    );
    iris.position.z = 0.17;
    const material = paint({ side: T.DoubleSide }, { glow: true, rim: 0.38 });
    for (let i = 0; i < 32; i++) {
      const a = (i * PI) / 16,
        U = cos(a),
        V = sin(a);
      const place = (shape: T.BufferGeometry, x: number, y: number, z: number, rot = 0) =>
        at(shape, x * U - y * V, y * U + x * V, z, 0, 0, a + rot);
      segments.push(
        tint(
          place(slab(0.89, i % 4 ? 0.71 : 0.98, 0.86, 0.08), 0, 2.98, 0.02),
          r.pick([0x233255, 0x46506d, 0x354865, 0x403453]),
        ),
      );
      if (i % 4 === 0) {
        segments.push(
          tint(place(new T.OctahedronGeometry(0.37), 0, 3.49, 0.25), 0xf9b551, 0.55),
          tint(place(new T.OctahedronGeometry(0.26), 0, 3.48, 0.53), 0x57faff, 2.1),
        );
      }
      // Each stone is engraved with a different illuminated twig rune.
      const glyph = (x: number, y: number, length: number, turn: number) =>
        runes.push(
          tint(
            place(new T.BoxGeometry(0.038, length, 0.032), x, 2.95 + y, 0.49, turn),
            0x50fbff,
            1.1,
          ),
        );
      glyph(0, 0, 0.42, 0);
      glyph(0.084, r.pick([0.09, -0.08]), 0.213, r.pick([-0.88, 0.88]));
      glyph(-0.084, r.pick([0.09, 0, -0.1]), 0.204, i % 2 ? 0.88 : -0.88);
      if (i % 3) glyph(0, -0.135, 0.24, PI / 2);
      for (const s of [-1, 1])
        segments.push(
          tint(place(new T.SphereGeometry(0.048, 6, 5), s * 0.306, 2.98, 0.465), 0xe6a041, 0.6),
        );
    }
    for (const radius of [2.49, 2.62, 3.32]) {
      segments.push(
        tint(
          new T.TorusGeometry(radius, 0.048, 6, 96).translate(0, 0, 0.45),
          radius === 2.49 ? 0x95ffff : 0xffb83d,
          radius === 2.49 ? 2.2 : 0.32,
        ),
      );
    }
    for (const s of [-1, 1]) {
      segments.push(
        tint(slab(1.58, 0.44, 1.62).translate(s * 3.16, -3.51, 0.48), 0x495976),
        tint(new T.CylinderGeometry(0.26, 0.57, 2.8, 6).translate(s * 3.16, -1.95, 0.47), 0x182541),
      );
      for (const h of [-3.06, -2.8, -0.61])
        segments.push(
          tint(
            new T.CylinderGeometry(h < -1 ? 0.66 : 0.42, h < -1 ? 0.66 : 0.42, 0.121, 6).translate(
              s * 3.16,
              h,
              0.47,
            ),
            0xb97934,
            0.39,
          ),
        );
      segments.push(
        tint(
          at(new T.OctahedronGeometry(0.38), s * 3.16, -0.117, 0.47, 0, 0, 0, [1, 2.08, 1]),
          0x54faff,
          0.98,
        ),
      );
    }
    const stone = new T.Mesh(merge(segments), material);
    this.wheel.add(new T.Mesh(merge(runes), material));
    const speck = new T.OctahedronGeometry(0.038),
      spark = new T.MeshBasicMaterial({ color: new T.Color(0.46, 2.3, 2.7) });
    const motes = new T.InstancedMesh(speck, spark, 48);
    for (let i = 0; i < 48; i++) {
      const m = new T.Object3D(),
        a = i * 2.4,
        rad = r.range(1.44, 3.55);
      m.position.set(rad * sin(a), rad * cos(a), r.range(0.5, 2.4));
      m.scale.setScalar(r.range(0.44, 1.55));
      m.updateMatrix();
      motes.setMatrixAt(i, m.matrix);
    }
    this.motes.add(motes);
    this.beam.position.set(0, -0.61, 1.9);
    this.root.add(stone, iris, this.wheel, this.motes, this.beam);
  }
  update(t: number, dt: number, cross: number, reduced: boolean) {
    this.age += dt;
    this.time.value = t * (reduced ? 0.14 : 1);
    this.opening.value = cross;
    this.beam.intensity = 13 + sin(t * 2) * 2 + cross * 32;
    this.wheel.rotation.z = reduced ? 0 : (-smooth(this.age / 2.6) * PI) / 2 + cross * PI;
    this.motes.rotation.z = this.time.value * 0.48;
    this.root.scale.setScalar(reduced ? 1 : 0.08 + 0.92 * smooth(this.age / 1.32));
  }
}
