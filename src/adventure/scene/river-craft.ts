import * as T from "three";
import { at, merge, paint, tint, type Rng } from "./kit";

export type Point = [number, number, number];
export const brass = 0xc6843e,
  ink = 0x271e37,
  iron = 0x424260,
  oak = 0x62383a;
export const gold = 0xff932b,
  ice = 0x55ebef,
  mint = 0x4af0bd,
  violet = 0xbb73fe;
const up = new T.Vector3(0, 1, 0);

// Batch static pieces by stretch of river. The small variations in the grain
// and rock use world coordinates so adjacent triangles share the same light.
export const fieldMaterial = (cutAway = true) =>
  paint(
    { side: T.DoubleSide },
    {
      glow: true,
      rim: 0.38,
      fill: 0.14,
      // Clip scenery crowding the follow camera, only inside the sight cone to the hero.
      vertexHead: `varying vec3 bankPos;`,
      vertex: `bankPos=(modelMatrix*vec4(position,1.)).xyz;`,
      fragmentHead: `varying vec3 bankPos;uniform vec3 uHero;`,
      color:
        (cutAway
          ? `vec3 sight=uHero+vec3(0.,1.,0.)-cameraPosition;
  float span=length(sight);
  vec3 rel=bankPos-cameraPosition;
  float along=dot(rel,sight)/max(.01,span);
  if(span<11. && along<span-.68 && length(rel-sight*(along/span))<1.77 && bankPos.y>uHero.y-.05)discard;
  `
          : "") +
        `float grain=clN(vec2(vCloud.x*5.,vCloud.y*98.)+clN(vCloud*6.));
  diffuseColor.rgb*=.76+.21*clN(vCloud*3.)+.21*grain;`,
    },
  );
export class Craft {
  bits: T.BufferGeometry[] = [];
  constructor(readonly r: Rng) {}
  add(g: T.BufferGeometry, c: number, light = 0) {
    this.bits.push(tint(g, c, light));
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    c: number,
    rz = 0,
    ry = 0,
    light = 0,
  ) {
    this.add(at(new T.BoxGeometry(w, h, l), x, y, z, 0, ry, rz), c, light);
  }
  round(
    x: number,
    y: number,
    z: number,
    top: number,
    base: number,
    h: number,
    c: number,
    light = 0,
    n = 9,
  ) {
    this.add(new T.CylinderGeometry(top, base, h, n).translate(x, y, z), c, light);
  }
  gem(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    c: number,
    light = 0,
    detail = 0,
  ) {
    this.add(
      at(new T.IcosahedronGeometry(1, detail), x, y, z, 0, this.r() * 2, 0, [w, h, l]),
      c,
      light,
    );
  }
  rod(a: Point, b: Point, r: number, c: number, light = 0, end = r, n = 6) {
    const p = new T.Vector3(...a),
      q = new T.Vector3(...b);
    const delta = q.clone().sub(p),
      center = p.lerp(q, 0.5);
    const g = new T.CylinderGeometry(end, r, delta.length(), n);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, delta.normalize()));
    this.add(g.translate(center.x, center.y, center.z), c, light);
  }
  line(points: Point[], radius: number, c: number, light = 0, count = 10) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    this.add(new T.TubeGeometry(curve, count, radius, 4), c, light);
  }
  ring(
    x: number,
    y: number,
    z: number,
    r: number,
    size: number,
    c: number,
    light = 0,
    flat = false,
    n = 16,
  ) {
    this.add(at(new T.TorusGeometry(r, size, 4, n), x, y, z, flat ? Math.PI / 2 : 0), c, light);
  }
  lamp(x: number, y: number, z: number, c = gold, size = 1) {
    const s = size;
    this.round(x, y, z, 0.135 * s, 0.135 * s, 0.35 * s, c, 1.7, 6);
    this.round(x, y + 0.235 * s, z, 0.026 * s, 0.23 * s, 0.16 * s, ink, 0, 6);
    this.round(x, y - 0.19 * s, z, 0.177 * s, 0.14 * s, 0.08 * s, brass, 0, 6);
    for (const k of [-1, 1])
      this.box(x + k * 0.122 * s, y, z + 0.06 * s, 0.022 * s, 0.37 * s, 0.035 * s, ink);
  }
  geometry() {
    const g = merge(this.bits);
    this.bits = [];
    return g;
  }
  mesh(parent: T.Object3D, material: T.Material, mirror = false) {
    const m = new T.Mesh(this.geometry(), material);
    if (mirror) m.layers.enable(1);
    parent.add(m);
    return m;
  }
}
