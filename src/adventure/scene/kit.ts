// Verktøykassa for tegningen: felles lys- og vindverdier, materialer med litt magi, og hjelpere for å bygge
// former med farger i hjørnene. Alt i verden er laget i kode – ingen teksturfiler lastes.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Verdier som alle materialene deler; spillet oppdaterer dem én gang per bilde. */
export const shared = {
  uTime: { value: 0 },
  uHero: { value: new THREE.Vector3(0, -99, 0) },
  uRim: { value: new THREE.Color(0xffe2b0) },
  uSky: { value: new THREE.Color(0xa9dcf5) },
  uSun: { value: new THREE.Vector3(0.56, 0.78, -0.44).normalize() },
  /** Hvor mørke skyskyggene er (0 = ingen), og hvor sterkt det som lyser, lyser. Stemningen i hvert område stiller dem. */
  uCloud: { value: 1 },
  uGlow: { value: 1 },
};

export function rng(seed: number) {
  let s = seed >>> 0;
  const next = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  return Object.assign(next, { range: (a: number, b: number) => a + (b - a) * next(), pick: <T,>(list: readonly T[]): T => list[Math.floor(next() * list.length)]! });
}
export type Rng = ReturnType<typeof rng>;

export const NOISE = /* glsl */ `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return vnoise(p)*.55+vnoise(p*2.1+7.3)*.28+vnoise(p*4.3+1.7)*.17; }
`;

type Extra = { rim?: number; fill?: number; /** Kode som flytter `mvPosition` (i verden) etter at eksemplaret er plassert; `iAt` er eksemplarets fot. */ world?: string;  sway?: number; glow?: boolean; vertex?: string; vertexHead?: string; fragmentHead?: string; color?: string; normal?: string; uniforms?: Record<string, THREE.IUniform> };
/**
 * Et vanlig Lambert- eller Standard-materiale med hjørnefarger, en myk kant av lys (som får figurene til å
 * lyse opp mot bakgrunnen), og – når det trengs – vind og glød. `glow` leser attributtet med samme navn.
 */
export function paint(base: THREE.MeshLambertMaterialParameters & { standard?: boolean; roughness?: number; metalness?: number } = {}, x: Extra = {}): THREE.MeshLambertMaterial | THREE.MeshStandardMaterial {
  const { standard, roughness, metalness, ...rest } = base;
  const m = standard ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: roughness ?? 0.72, metalness: metalness ?? 0, ...rest }) : new THREE.MeshLambertMaterial({ vertexColors: true, ...rest });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: shared.uTime, uHero: shared.uHero, uRim: shared.uRim, uCloud: shared.uCloud, uGlow: shared.uGlow }, x.uniforms ?? {});
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\nuniform float uTime; uniform vec3 uHero; varying vec2 vCloud;\n${x.glow ? "attribute float glow; varying float vGlow;" : ""}\n${x.vertexHead ?? ""}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${x.glow ? "vGlow=glow;" : ""}\n${x.sway ? swayCode(x.sway) : ""}\n${x.vertex ?? ""}`)
      // Skyskyggene trenger stedet i verden.
      .replace("#include <fog_vertex>", "#include <fog_vertex>\n{ vec4 cw=vec4(transformed,1.);\n#ifdef USE_INSTANCING\ncw=instanceMatrix*cw;\n#endif\nvCloud=(modelMatrix*cw).xz; }");
    if (x.world) s.vertexShader = s.vertexShader.replace("#include <project_vertex>", `vec4 mvPosition=instanceMatrix*vec4(transformed,1.); vec3 iAt=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;\n${x.world}\nmvPosition=modelViewMatrix*mvPosition; gl_Position=projectionMatrix*mvPosition;`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform float uTime; uniform vec3 uRim; uniform float uCloud,uGlow; varying vec2 vCloud;\nfloat cl21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }\nfloat clN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(cl21(i),cl21(i+vec2(1,0)),f.x),mix(cl21(i+vec2(0,1)),cl21(i+vec2(1,1)),f.x),f.y); }\n${x.glow ? "varying float vGlow;" : ""}\n${x.fragmentHead ?? ""}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${x.color ?? ""}`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${x.normal ?? ""}`)
      .replace("#include <opaque_fragment>", `
        float rimF = pow(1. - saturate(dot(normalize(normal), normalize(vViewPosition))), 3.);
        outgoingLight += uRim * diffuseColor.rgb * rimF * ${(x.rim ?? 0.35).toFixed(3)} * (.35 + .65 * saturate((inverseTransformDirection(normal, viewMatrix)).y + .3));
        ${x.fill ? `outgoingLight += diffuseColor.rgb * vec3(.86,.95,1.) * ${x.fill.toFixed(3)};` : ""}
        { vec2 cq=vCloud*.03+vec2(uTime*.022,uTime*.013); float cn=clN(cq)*.62+clN(cq*2.3+7.)*.38; outgoingLight*=mix(vec3(1.),vec3(.66,.72,.86),(1.-smoothstep(.31,.65,cn))*uCloud*.87); }
        ${x.glow ? "outgoingLight += diffuseColor.rgb * vGlow * 1.9 * uGlow;" : ""}
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => JSON.stringify([!!standard, x.rim, x.fill, x.world, x.sway, x.glow, x.vertex, x.vertexHead, x.fragmentHead, x.color, x.normal]);
  return m;
}
const swayCode = (k: number) => `
  #ifdef USE_INSTANCING
  vec3 swayAt = (instanceMatrix * vec4(0.,0.,0.,1.)).xyz;
  #else
  vec3 swayAt = vec3(modelMatrix[3]);
  #endif
  float swayK = ${k.toFixed(3)} * max(0., position.y);
  transformed.x += sin(uTime*1.5 + swayAt.x*.4 + swayAt.z*.3 + position.y*.4) * swayK;
  transformed.z += cos(uTime*1.2 + swayAt.x*.3 + swayAt.z*.5) * swayK * .7;`;

const C = new THREE.Color();
export type Tint = number | ((p: THREE.Vector3, n: THREE.Vector3) => THREE.Color);
/** Legger farge (og glød) i alle hjørner, og fjerner det vi ikke bruker, så former kan slås sammen. */
export function tint(g: THREE.BufferGeometry, color: Tint, glow?: number): THREE.BufferGeometry {
  if (!g.attributes["normal"]) g.computeVertexNormals();
  const pos = g.attributes["position"]!, nor = g.attributes["normal"]!, out = new Float32Array(pos.count * 3), P = new THREE.Vector3(), N = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const c = typeof color === "number" ? C.setHex(color) : color(P.fromBufferAttribute(pos, i), N.fromBufferAttribute(nor, i));
    out[i * 3] = c.r; out[i * 3 + 1] = c.g; out[i * 3 + 2] = c.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(out, 3));
  if (glow !== undefined) g.setAttribute("glow", new THREE.BufferAttribute(new Float32Array(pos.count).fill(glow), 1));
  g.deleteAttribute("uv");
  return g;
}
export function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = list.map((g) => (g.index ? g.toNonIndexed() : g));
  // Noen deler gløder og andre ikke: de som mangler glød får null.
  if (flat.some((g) => g.attributes["glow"])) for (const g of flat) if (!g.attributes["glow"]) g.setAttribute("glow", new THREE.BufferAttribute(new Float32Array(g.attributes["position"]!.count), 1));
  const out = mergeGeometries(flat, false);
  list.forEach((g) => g.dispose());
  if (!out) throw new Error("former lot seg ikke slå sammen");
  return out;
}
export const at = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s: number | [number, number, number] = 1): THREE.BufferGeometry => {
  const [a, b, c] = typeof s === "number" ? [s, s, s] : s;
  return g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(a, b, c)));
};
/** Ujevn klump: en kule som er dyttet litt inn og ut – stein, løv, jordklumper. */
export function lump(r: Rng, detail: number, rough: number, flat = true): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes["position"]!, seen = new Map<string, number>();
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    let k = seen.get(key); if (k === undefined) { k = 1 + (r() - 0.5) * rough; seen.set(key, k); }
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
  }
  if (flat) g.computeVertexNormals();
  return g;
}
/** Kvadrer med avrundede kanter lagd av en ekstrudert boks – murstein, heller, brikker. */
export function slab(w: number, h: number, d: number, bevel = 0.08): THREE.BufferGeometry {
  const s = new THREE.Shape(), a = w / 2 - bevel, b = d / 2 - bevel;
  s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.01, h - bevel * 2), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, steps: 1 });
  g.rotateX(-Math.PI / 2); g.translate(0, -h / 2 + bevel, 0);
  return g;
}
/** Rør langs punkter, med ulik tykkelse. */
export function branch(pts: [number, number, number, number][], sides = 7): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))), n = (pts.length - 1) * 4;
  const g = new THREE.TubeGeometry(curve, n, 1, sides, false), p = g.attributes["position"]!, c = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(u)), r = pts[k]![3] + (pts[k + 1]![3] - pts[k]![3]) * (u - k);
    curve.getPointAt(i / n, c);
    for (let j = 0; j <= sides; j++) { const q = i * (sides + 1) + j; p.setXYZ(q, c.x + (p.getX(q) - c.x) * r, c.y + (p.getY(q) - c.y) * r, c.z + (p.getZ(q) - c.z) * r); }
  }
  g.computeVertexNormals();
  return g;
}
export function instanced(g: THREE.BufferGeometry, m: THREE.Material, list: { x: number; y: number; z: number; rx?: number; ry?: number; rz?: number; s?: number | [number, number, number]; c?: number }[], shadow = true): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(g, m, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  list.forEach((o, i) => {
    const s = o.s ?? 1, [a, b, c] = typeof s === "number" ? [s, s, s] : s;
    M.compose(new THREE.Vector3(o.x, o.y, o.z), q.setFromEuler(e.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0)), new THREE.Vector3(a, b, c));
    mesh.setMatrixAt(i, M);
    if (o.c !== undefined) mesh.setColorAt(i, C.setHex(o.c));
  });
  mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.computeBoundingSphere();
  return mesh;
}
/**
 * Deler noe som ligger spredt utover verden i ruter, så bare rutene kameraet (og sola) ser blir tegnet.
 * `far`: ruter lenger unna helten enn dette skjules helt.
 */
export const cells: { mesh: THREE.Object3D; x: number; z: number; r: number; far: number }[] = [];
export function scatter(g: THREE.BufferGeometry, m: THREE.Material, list: Parameters<typeof instanced>[2], shadow = true, far = 70, cell = 22): THREE.Group {
  const group = new THREE.Group(), by = new Map<string, typeof list>();
  for (const o of list) { const k = `${Math.floor(o.x / cell)},${Math.floor(o.z / cell)}`; let l = by.get(k); if (!l) by.set(k, (l = [])); l.push(o); }
  for (const l of by.values()) { const mesh = instanced(g, m, l, shadow), b = mesh.boundingSphere!; group.add(mesh); cells.push({ mesh, x: b.center.x, z: b.center.z, r: b.radius, far }); }
  return group;
}
/** Det samme for én stor, sammenslått form: trekantene fordeles på rutene de ligger i. */
export function split(g: THREE.BufferGeometry, m: THREE.Material, cell = 26, far = 999): THREE.Group {
  const group = new THREE.Group(), pos = g.attributes["position"]!, n = g.index ? g.index.count : pos.count, by = new Map<string, number[]>(), id = (i: number) => (g.index ? g.index.getX(i) : i);
  for (let i = 0; i < n; i += 3) { const a = id(i), b = id(i + 1), c = id(i + 2), k = `${Math.floor((pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3 / cell)},${Math.floor((pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3 / cell)}`; let l = by.get(k); if (!l) by.set(k, (l = [])); l.push(a, b, c); }
  const v = new THREE.Vector3(), box = new THREE.Box3();
  for (const l of by.values()) {
    const part = new THREE.BufferGeometry(); for (const [name, a] of Object.entries(g.attributes)) part.setAttribute(name, a);
    part.setIndex(new THREE.BufferAttribute(new Uint32Array(l), 1)); box.makeEmpty(); for (const i of l) box.expandByPoint(v.fromBufferAttribute(pos, i));
    part.boundingBox = box.clone(); part.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    const mesh = new THREE.Mesh(part, m), b = part.boundingSphere; mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); cells.push({ mesh, x: b.center.x, z: b.center.z, r: b.radius, far });
  }
  return group;
}
export const shade = (hex: number, k: number) => new THREE.Color(hex).multiplyScalar(k);
export const mixed = (a: number, b: number, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t)));

/** Vår egen goblinspringer (samme silhuett som ellers i spillet), med sokkel. Høyde ca. 2,9 før skalering. */
export function knightGeometry(body: Tint, base: Tint, glow?: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.59, 0.46); s.lineTo(0.62, 0.46); s.bezierCurveTo(0.76, 0.9, 0.83, 1.5, 0.55, 2.22);
  s.lineTo(0.48, 2.82); s.lineTo(0.18, 2.57); s.lineTo(-0.02, 2.9); s.lineTo(-0.2, 2.46); s.lineTo(-0.58, 2.31); s.lineTo(-0.81, 1.96);
  s.lineTo(-1.13, 1.74); s.lineTo(-1.2, 1.49); s.lineTo(-1.01, 1.37); s.lineTo(-0.81, 1.43); s.lineTo(-0.79, 1.25); s.lineTo(-0.48, 1.22);
  s.bezierCurveTo(-0.1, 1.31, -0.01, 1.08, -0.59, 0.46);
  const head = new THREE.ExtrudeGeometry(s, { depth: 0.44, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.07, bevelSegments: 2, curveSegments: 5 });
  head.translate(0, 0, -0.22); head.rotateY(Math.PI / 2);
  const foot = new THREE.LatheGeometry([[0, 0], [0.82, 0], [0.86, 0.06], [0.86, 0.18], [0.7, 0.23], [0.7, 0.32], [0.6, 0.38], [0.6, 0.47], [0.48, 0.54], [0, 0.54]].map(([x, y]) => new THREE.Vector2(x, y)), 18);
  const mane = Array.from({ length: 6 }, (_, i) => at(new THREE.BoxGeometry(0.5, 0.26, 0.26), 0, 2.4 - i * 0.29, -0.52 - Math.sin(i * 0.45) * 0.24, 0.2, 0, 0));
  const eyes = [-1, 1].map((k) => at(new THREE.SphereGeometry(0.1, 8, 6), k * 0.31, 2, 0.42));
  return merge([tint(head, body, glow), tint(foot, base, glow), ...mane.map((m) => tint(m, base, glow)), ...eyes.map((e) => tint(e, 0x1c1410, glow === undefined ? undefined : 0))]);
}
/** Bonde, tårn, løper, dronning og konge i dreid form – statuer og brikker. */
export function pieceGeometry(kind: "pawn" | "rook" | "bishop" | "queen" | "king", color: Tint, trim: Tint, glow?: number): THREE.BufferGeometry {
  const V = (list: [number, number][]) => list.map(([x, y]) => new THREE.Vector2(x, y));
  const foot: [number, number][] = [[0, 0], [0.8, 0], [0.84, 0.08], [0.8, 0.2], [0.6, 0.3], [0.58, 0.4]];
  const parts: THREE.BufferGeometry[] = [];
  const lathe = (pts: [number, number][], c: Tint) => parts.push(tint(new THREE.LatheGeometry(V(pts), 18), c, glow));
  const put = (g: THREE.BufferGeometry, c: Tint) => parts.push(tint(g, c, glow));
  if (kind === "pawn") { lathe([...foot, [0.32, 0.75], [0.26, 1.2], [0.45, 1.32], [0.42, 1.4], [0, 1.42]], color); put(at(new THREE.SphereGeometry(0.42, 16, 12), 0, 1.72, 0), color); }
  if (kind === "rook") { lathe([...foot, [0.46, 0.7], [0.42, 1.6], [0.6, 1.78], [0.62, 2.05], [0, 2.05]], color); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; put(at(new THREE.BoxGeometry(0.28, 0.3, 0.24), Math.sin(a) * 0.48, 2.18, Math.cos(a) * 0.48, 0, a, 0), trim); } }
  if (kind === "bishop") { lathe([...foot, [0.32, 0.9], [0.24, 1.7], [0.44, 1.82], [0.26, 1.95], [0.4, 2.25], [0.3, 2.6], [0.05, 2.85], [0, 2.86]], color); put(at(new THREE.SphereGeometry(0.1, 10, 8), 0, 2.95, 0), trim); put(at(new THREE.BoxGeometry(0.1, 0.5, 0.5), 0.12, 2.42, 0.2, 0.5, 0, -0.5), trim); }
  if (kind === "queen") { lathe([...foot, [0.36, 0.9], [0.27, 2], [0.5, 2.14], [0.32, 2.28], [0.46, 2.7], [0.38, 2.78], [0, 2.7]], color); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; put(at(new THREE.SphereGeometry(0.1, 8, 6), Math.sin(a) * 0.44, 2.86, Math.cos(a) * 0.44), trim); } put(at(new THREE.SphereGeometry(0.16, 10, 8), 0, 2.95, 0), trim); }
  if (kind === "king") { lathe([...foot, [0.38, 0.9], [0.3, 2.1], [0.55, 2.25], [0.36, 2.4], [0.5, 2.9], [0.3, 3.02], [0, 3.05]], color); put(at(new THREE.BoxGeometry(0.14, 0.62, 0.14), 0, 3.32, 0), trim); put(at(new THREE.BoxGeometry(0.46, 0.14, 0.14), 0, 3.36, 0), trim); }
  return merge(parts);
}
