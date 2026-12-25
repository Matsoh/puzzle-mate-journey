// Tilskårne klær. Høyden måles langs hvert panel, slik at Mikes halskant
// følger smilet, mens Fluffy har egen krage og to ermer med hvert sitt ledd.
import * as THREE from "three";
import { at, merge, mixed, tint } from "./kit";
import { star } from "./forest";
import type { Kind } from "./wear";

const TAU = Math.PI * 2;
const cloth = {
  dragerustning: [0x112245,0x157586,0xffbb5b,0x08182d],
  vinter: [0x961d38, 0xe74245, 0xffefce, 0x293c59],
  skogvakt: [0x0c4245, 0x1e9684, 0xecac53, 0x613223],
  stjernefrakk: [0x241940, 0x684cc1, 0xffcf62, 0x341b57],
} as const;
type Coat = keyof typeof cloth;
type Point = (u: number, v: number, loft?: number) => THREE.Vector3;

/** Piping, rope or a single line of embroidery. */
export function cord(points: THREE.Vector3[], width: number, colour: number, glow = 0, loop = false) {
  const path = new THREE.CatmullRomCurve3(points, loop);
  return tint(
    new THREE.TubeGeometry(path, Math.max(2, Math.ceil(points.length * 1.3)), width, 5, loop),
    colour,
    glow,
  );
}
const ring = (p: Point, h: number, r: number, colour: number, glow = 0) =>
  cord(
    Array.from({ length: 40 }, (_, i) => p(i / 40, h, 0.003)),
    r,
    colour,
    glow,
    true,
  );
const signed = (x: number, n: number) => Math.sign(x) * Math.abs(x) ** n;
function panel(p: Point, id: Coat, sleeve: boolean) {
  const [shade, light, trim, dark] = cloth[id];
  const count = sleeve ? 24 : 72,
    rows = sleeve ? 8 : 18;
  const g = new THREE.PlaneGeometry(1, 1, count, rows),
    pos = g.getAttribute("position");
  const rgb = new Float32Array(pos.count * 3);
  for (let j = 0; j <= rows; j++) {
    const v = 1 - j / rows;
    for (let i = 0; i <= count; i++) {
      const u = i / count,
        n = i + j * (count + 1);
      const seam = v < 0.12 || v > 0.89;
      const rib = Math.cos(TAU * u * (sleeve ? 12 : 36));
      const fold = Math.cos(TAU * (u * 9 + 0.14 * Math.sin(5 * v + 6 * u)));
      const q = p(u, v, seam ? 0.006 + 0.003 * rib : 0.004 * fold);
      pos.setXYZ(n, q.x, q.y, q.z);
      const color = seam
        ? new THREE.Color(dark).multiplyScalar(1 + rib * 0.24)
        : mixed(shade, light, 0.26 + v * 0.5 + 0.13 * fold);
      color.toArray(rgb, n * 3);
    }
  }
  g.computeVertexNormals();
  // Match both edges of the seam at the front.
  const normal = g.getAttribute("normal");
  for (let n = 0; n < pos.count; n += count + 1) {
    const a = new THREE.Vector3()
      .fromBufferAttribute(normal, n)
      .add(new THREE.Vector3().fromBufferAttribute(normal, n + count))
      .normalize();
    for (const i of [n, n + count]) normal.setXYZ(i, a.x, a.y, a.z);
  }
  g.setAttribute("color", new THREE.BufferAttribute(rgb, 3));
  g.deleteAttribute("uv");
  const parts = [
    g,
    ring(p, 0.02, sleeve ? 0.012 : 0.016, dark),
    ring(p, 0.12, 0.009, trim),
    ring(p, 0.9, 0.009, trim),
    ring(p, 0.99, 0.022, dark),
  ];
  if(id==="dragerustning"){
    const n=sleeve?8:20;
    for(let row=0;row<(sleeve?3:4);row++){
      const y=.27+.17*row;
      for(let i=0;i<n;i++){
        const u=(i+.5*(row%2))/n;
        const o=p(u,y,.019);
        const s=sleeve?.059:.079;
        parts.push(tint(at(new THREE.OctahedronGeometry(1),o.x,o.y,o.z,0,u*TAU,0,[s,s*1.27,.023]),(i+row)%2?0x135176:0x267e96,.09));
        parts.push(cord([p(u-.4/n,y,.042),p(u,y-.078,.044),p(u+.4/n,y,.042)],.006,row===3?trim:0x50dfd8,.19));
      }
    }
  }else if (id === "vinter") {
    const repeat = sleeve ? 6 : 20;
    for (let k = 0; k < repeat; k++) {
      const stitch = (u: number, v: number) => p((k + u) / repeat, v, 0.008);
      parts.push(
        cord([stitch(0.09, 0.53), stitch(0.5, 0.73), stitch(0.91, 0.53), stitch(0.5, 0.33)], 0.009, trim, 0.04, true),
      );
      if (!sleeve) parts.push(cord([stitch(0.5, 0.46), stitch(0.5, 0.6)], 0.01, trim, 0.06));
    }
    for (const v of [0.24, 0.81]) parts.push(ring(p, v, 0.007, trim));
  } else if (!sleeve) {
    for (const sign of [-1, 1]) {
      parts.push(
        cord(
          [0.04, 0.32, 0.63, 0.94].map((v) => p(sign * 0.017, v, 0.009)),
          0.008,
          trim,
          0.1,
        ),
      );
      const u = sign * 0.102;
      parts.push(cord([p(u - 0.036, 0.52, 0.009), p(u, 0.45, 0.011), p(u + 0.036, 0.52, 0.009)], 0.015, dark));
      parts.push(cord([p(u - 0.036, 0.55, 0.01), p(u, 0.49, 0.01), p(u + 0.036, 0.55, 0.01)], 0.005, trim));
    }
    for (const v of [0.3, 0.55, 0.79]) {
      const a = p(0, v, 0.015);
      parts.push(tint(at(new THREE.SphereGeometry(0.024, 12, 7), a.x, a.y, a.z, 0, 0, 0, [1, 1, 0.58]), trim, 0.19));
    }
    const jewel = p(0.5, 0.56, 0.017);
    const size = jewel.y > 0.69 ? 0.169 : 0.117;
    parts.push(...star(size, 0.018, trim, 0.28).map((g) => at(g, 0, jewel.y, jewel.z, 0, Math.PI)));
    const edge = new THREE.TorusGeometry(size * 1.19, 0.008, 5, 36);
    parts.push(tint(edge.translate(0, jewel.y, jewel.z + 0.005), trim, 0.13));
    if (id === "stjernefrakk") {
      for (const sign of [-1, 1])
        for (let j = 0; j < 5; j++) {
          const u = 0.5 + sign * (0.104 + j * 0.051),
            a = p(u, 0.47 + 0.24 * Math.cos(6.9 * j + 1.5), 0.014);
          parts.push(
            ...star(j % 2 ? 0.03 : 0.041, 0.008, 0xffe29a, 0.36).map((g) => at(g, a.x, a.y, a.z, 0, u * TAU)),
          );
        }
    } else {
      // A rolled leather yoke around the shoulders.
      parts.push(ring(p, 0.86, 0.024, dark), ring(p, 0.81, 0.006, trim));
    }
  }
  return merge(parts);
}

export function clothing(id: string, kind: Kind): THREE.BufferGeometry[] | null {
  if (id !== "vinter" && id !== "skogvakt" && id !== "stjernefrakk" && id!=="dragerustning") return null;
  const cat = kind === "fluffy";
  const fit: Point = (u, v, pad = 0) => {
    const a = u * TAU,
      c = Math.cos(a),
      s = Math.sin(a);
    const neckline = cat ? 0.894 - 0.067 * Math.max(0, c) : 0.437 + 0.74 * (1 - Math.max(0, c) ** 0.54);
    const hem = cat ? 0.321 : 0.211;
    const y = hem + (neckline - hem) * v;
    const scale = cat
      ? Math.max(0.55, 1 - Math.abs((y - 0.607) / 0.412) ** 2.174) ** 0.46
      : Math.max(0.22, 1 - Math.abs((y - 0.875) / 0.656) ** 3.636) ** 0.275;
    const flare = 0.041 + pad + (id === "stjernefrakk" ? 0.062 : 0.018) * (1 - v) ** 3;
    const x = (scale * (cat ? 0.336 : 0.506) + flare) * signed(s, cat ? 0.92 : 0.55);
    const z = (scale * (cat ? 0.291 : 0.33) + flare + (cat && c > 0 ? 0.033 : 0)) * signed(c, cat ? 0.92 : 0.55);
    return new THREE.Vector3(x, y, z);
  };
  const body = panel(fit, id, false);
  if (!cat) return [body];
  return [
    body,
    ...[-1, 1].map((sign) =>
      panel(
        (u, v, pad = 0) => {
          const r = 0.144 + 0.01 * Math.sin(v * 3) - 0.06 * v ** 6 + pad;
          return new THREE.Vector3(
            sign * (0.063 - 0.046 * v) + r * Math.sin(u * TAU),
            -0.222 + 0.302 * v,
            0.024 + r * Math.cos(u * TAU),
          );
        },
        id,
        true,
      ),
    ),
  ];
}
