// Tegner en figur (GMON) med skjelettet sitt. Leddmatrisene er ferdig regnet ut i fila, så hvert bilde er bare
// å gli mellom to sett – og mellom to klipp når bevegelsen skifter, så figurene aldri «hopper» fra gå til stå.
import * as THREE from "three";
import { sampleClip, type MonsterMesh } from "@/lib/monster-mesh";
import { NOISE, paint } from "./kit";

/** sRGB → lineær, for hjørnefargene. */
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => new THREE.Color().setRGB(i / 255, 0, 0, THREE.SRGBColorSpace).r);

class Joints extends THREE.Skeleton {
  constructor(n: number) { super(Array.from({ length: n }, () => new THREE.Bone()), Array.from({ length: n }, () => new THREE.Matrix4())); this.computeBoneTexture(); }
  // Vi fyller matrisene selv; three skal bare sende dem videre.
  override update() { if (this.boneTexture) this.boneTexture.needsUpdate = true; }
}

const geometries = new WeakMap<MonsterMesh, THREE.BufferGeometry>();
function geometryOf(m: MonsterMesh): THREE.BufferGeometry {
  let g = geometries.get(m);
  if (g) return g;
  g = new THREE.BufferGeometry();
  const color = new Float32Array(m.verts * 3), glow = new Float32Array(m.verts);
  for (let v = 0; v < m.verts; v++) { for (let k = 0; k < 3; k++) color[v * 3 + k] = LINEAR[m.rgba[v * 4 + k]!]!; glow[v] = m.rgba[v * 4 + 3]! / 255; }
  g.setAttribute("position", new THREE.BufferAttribute(m.position, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(m.normal, 3));
  g.setAttribute("color", new THREE.BufferAttribute(color, 3));
  g.setAttribute("glow", new THREE.BufferAttribute(glow, 1));
  g.setAttribute("skinIndex", new THREE.Uint8BufferAttribute(m.skinIndex, 4));
  g.setAttribute("skinWeight", new THREE.Uint8BufferAttribute(m.skinWeight, 4, true));
  g.setIndex(new THREE.BufferAttribute(m.index, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, m.height / 2, 0), Math.max(m.height, m.max[0] - m.min[0]) * 1.2);
  geometries.set(m, g);
  return g;
}

export class Figure {
  readonly mesh: THREE.SkinnedMesh;
  readonly group = new THREE.Group();
  /** Leddene, 3×4 radvis; heltene stiller dem selv. */
  readonly pose: Float32Array;
  private readonly from: Float32Array;
  private readonly joints: Joints;
  private clip = "";
  private blend = 1;

  /** Egne farger (heltene kan farges om): samme form som de andre, men med sin egen fargeliste. */
  private readonly own: THREE.BufferGeometry | null = null;

  constructor(readonly data: MonsterMesh, material: THREE.Material = figurePaint(), ownColours = false) {
    this.joints = new Joints(data.joints);
    let geo = geometryOf(data);
    if (ownColours) { const base = geo; geo = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(base.attributes)) geo.setAttribute(k, a); geo.setIndex(base.index); geo.setAttribute("color", (base.attributes["color"] as THREE.BufferAttribute).clone()); geo.boundingSphere = base.boundingSphere; this.own = geo; }
    this.mesh = new THREE.SkinnedMesh(geo, material);
    this.mesh.bindMode = THREE.DetachedBindMode;
    this.mesh.bind(this.joints, new THREE.Matrix4());
    this.mesh.boundingSphere = this.mesh.geometry.boundingSphere!;
    this.mesh.castShadow = true; this.mesh.receiveShadow = true;
    this.pose = new Float32Array(data.joints * 12); this.from = new Float32Array(data.joints * 12);
    this.pose.set(data.matrices.subarray(0, data.joints * 12));
    this.group.add(this.mesh);
    this.commit();
  }
  /** Farg om: `pick` får leddet og fargen (0–255) til hvert hjørne og gir ny farge, eller null for originalen. */
  recolor(pick: (joint: number, r: number, g: number, b: number) => [number, number, number] | null) {
    if (!this.own) return;
    const m = this.data, col = this.own.attributes["color"] as THREE.BufferAttribute;
    for (let v = 0; v < m.verts; v++) { const r = m.rgba[v * 4]!, g = m.rgba[v * 4 + 1]!, b = m.rgba[v * 4 + 2]!, n = pick(m.skinIndex[v * 4]!, r, g, b); col.setXYZ(v, LINEAR[Math.round(n ? n[0] : r)]!, LINEAR[Math.round(n ? n[1] : g)]!, LINEAR[Math.round(n ? n[2] : b)]!); }
    col.needsUpdate = true;
  }
  has(name: string) { return this.data.clips.some((c) => c.name === name); }

  /** Still figuren `seconds` inn i klippet. Et ukjent klipp blir hvileklippet. */
  play(name: string, seconds: number, loop: boolean, dt: number) {
    const clip = this.data.clips.find((c) => c.name === name) ?? (name === "run" ? this.data.clips.find((c) => c.name === "walk") : undefined) ?? (name === "cheer" ? this.data.clips.find((c) => c.name === "yes") : undefined) ?? this.data.clips[0];
    if (!clip) return;
    if (clip.name !== this.clip) { if (this.clip) { this.from.set(this.pose); this.blend = 0; } this.clip = clip.name; }
    sampleClip(this.data, clip, seconds, this.pose, loop || (name === "cheer" && clip.name === "yes"));
    if (this.blend < 1) {
      this.blend = Math.min(1, this.blend + dt / 0.16);
      const k = this.blend * this.blend * (3 - 2 * this.blend);
      for (let i = 0; i < this.pose.length; i++) this.pose[i] = this.from[i]! + (this.pose[i]! - this.from[i]!) * k;
    }
    this.commit();
  }

  /** Setter ett ledd: sted, dreining (y så x så z) og størrelse. Størrelse 0 skjuler delen. */
  joint(i: number, x: number, y: number, z: number, yaw = 0, pitch = 0, roll = 0, sx = 1, sy = sx, sz = sx) {
    E.set(pitch, yaw, roll, "YXZ"); M.compose(P.set(x, y, z), Q.setFromEuler(E), S.set(sx, sy, sz));
    this.fromMatrix(i, M);
  }
  fromMatrix(i: number, m: THREE.Matrix4) { const e = m.elements, o = i * 12, p = this.pose; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) p[o + r * 4 + c] = e[c * 4 + r]!; }

  commit() {
    const out = this.joints.boneMatrices!, p = this.pose;
    for (let j = 0; j < this.data.joints; j++) {
      const a = j * 12, b = j * 16;
      out[b] = p[a]!; out[b + 1] = p[a + 4]!; out[b + 2] = p[a + 8]!; out[b + 3] = 0;
      out[b + 4] = p[a + 1]!; out[b + 5] = p[a + 5]!; out[b + 6] = p[a + 9]!; out[b + 7] = 0;
      out[b + 8] = p[a + 2]!; out[b + 9] = p[a + 6]!; out[b + 10] = p[a + 10]!; out[b + 11] = 0;
      out[b + 12] = p[a + 3]!; out[b + 13] = p[a + 7]!; out[b + 14] = p[a + 11]!; out[b + 15] = 1;
    }
  }
  dispose() { this.joints.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
const E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), M = new THREE.Matrix4();
/** Heltene er sydd av filt og plysj: matt, lodden i kanten, og med fibre man ser på nært hold. */
export const feltPaint = () => paint({ standard: true, roughness: 0.92 }, { glow: true, rim: 1.35, fill: 0.47, vertexHead: "varying vec3 vBind;", vertex: "vBind=position;", fragmentHead: `varying vec3 vBind; ${NOISE}`, color: "float fz=vnoise(vBind.xy*44.+vBind.z*19.)*.55+vnoise(vBind.zy*97.+3.)*.45; float fuzz=pow(1.-clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.,1.),2.); diffuseColor.rgb=diffuseColor.rgb*(.79+.43*fz)+vec3(.043,.06,.095)*fuzz*(.6+fz);" });
export const figurePaint = () => paint({ standard: true, roughness: 0.62 }, { glow: true, rim: 0.9, fill: 0.32 });
