// Alt som står i Gaffelskogen: trær med bustete løv, sopper som gynger, steiner, stjernebrua, portene,
// springerbrettet og Soppkongens ruin. Formene bygges i kode fra tallene i ../gaffelskogen.ts.
import * as THREE from "three";
import type { Ground } from "../ground";
import { ARENA, BOARD, BRIDGE, DOORS, FALL, FENCE_LINES, GATES, LANTERN, LEVELS, MUSHROOMS, PATH, POND, POOL, RAMP, ROCKS, SEA, STAIRS, STUMPS, TABLES, TREES, WINGS, bridgeRow, cliffZ, pathDistance, riverHalf, riverZ, wallZ, type Gate, type Mushroom } from "../gaffelskogen";
import { SIZE } from "../forkboard";
import { NOISE, at, branch, instanced, knightGeometry, lump, merge, mixed, paint, pieceGeometry, rng, scatter, shade, shared, slab, split, tint, type Rng, type Tint } from "./kit";
import { grows } from "./land";

const V = (list: [number, number][]) => list.map(([x, y]) => new THREE.Vector2(x, y));

/** En klase med blader, tegnet på et lerret én gang. */
function leafTexture(): THREE.Texture {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d");
  if (g) {
    const r = rng(9);
    for (let i = 0; i < 34; i++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * 44, s = 13 + r() * 10, l = 175 + r() * 80;
      g.save(); g.translate(64 + Math.cos(a) * d, 64 + Math.sin(a) * d); g.rotate(a + (r() - 0.5) * 1.6);
      const vein = g.createLinearGradient(0, -s * .53, 0, s * .53);
      vein.addColorStop(0, "#696969"); vein.addColorStop(.46, `rgb(${l},${l},${l})`);
      vein.addColorStop(.51, "#fff"); vein.addColorStop(.53, "#888"); vein.addColorStop(1, "#ddd");
      g.fillStyle = vein; g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * 0.88, s, 0); g.quadraticCurveTo(0, s * 0.72, -s, 0); g.fill(); g.restore();
    }
  }
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
  return t;
}

/** Løv: tusenvis av bladklaser som alltid vender mot kameraet, men lyssettes som om trekronen var en kule. */
class Foliage {
  private at4: number[] = []; private nor: number[] = []; private col: number[] = [];
  add(x: number, y: number, z: number, n: THREE.Vector3, size: number, c: THREE.Color) { this.at4.push(x, y, z, size); this.nor.push(n.x, n.y, n.z); this.col.push(c.r, c.g, c.b); }
  build(): THREE.Mesh {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute("at4", new THREE.InstancedBufferAttribute(new Float32Array(this.at4), 4)); g.setAttribute("lit", new THREE.InstancedBufferAttribute(new Float32Array(this.nor), 3)); g.setAttribute("tone", new THREE.InstancedBufferAttribute(new Float32Array(this.col), 3));
    g.instanceCount = this.at4.length / 4; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    const m = paint({ vertexColors: false }, {
      rim: 0, uniforms: { uLeaf: { value: leafTexture() } },
      vertexHead: "attribute vec4 at4; attribute vec3 lit; attribute vec3 tone; varying vec2 vLeaf; varying vec3 vTone;",
      vertex: "transformed=at4.xyz; vLeaf=position.xy*.5+.5; vTone=tone;",
      fragmentHead: "varying vec2 vLeaf; varying vec3 vTone; uniform sampler2D uLeaf;",
      color: "vec4 leaf=texture2D(uLeaf,vLeaf); if(leaf.a<.42) discard; diffuseColor.rgb=vTone*(.33+.83*leaf.r);",
    });
    const base = m.onBeforeCompile;
    m.onBeforeCompile = (s, gl) => {
      base(s, gl);
      s.vertexShader = s.vertexShader.replace("#include <beginnormal_vertex>", "vec3 objectNormal=lit;").replace("#include <project_vertex>", `
        vec4 mvPosition=viewMatrix*vec4(transformed,1.);
        float turn=at4.x*3.1+at4.z*1.7+.14*sin(uTime*1.3+at4.x*.6+at4.y*.4); float cs=cos(turn),sn=sin(turn);
        mvPosition.xy+=mat2(cs,sn,-sn,cs)*position.xy*at4.w; mvPosition.x+=.09*sin(uTime*1.1+at4.x*.35+at4.z*.25)*at4.w;
        gl_Position=projectionMatrix*mvPosition;`);
    };
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true;
    return mesh;
  }
}

export type Cap = { def: Mushroom; group: THREE.Group; squash: number; grow: number };
export type Forest = {
  root: THREE.Group;
  caps: Map<string, Cap>;
  bridge: THREE.Mesh[];
  /** `rootY` er høyden rotporten står i når den er stengt. */
  doors: { root: THREE.Group; castle: THREE.Group; rootY: number };
  /** Stjernesløret foran hver stengt port (se `veil`). */
  veils: Record<Gate["id"], THREE.Mesh>;
  lilies: { id: string; mesh: THREE.Mesh }[];
  tiles: THREE.InstancedMesh;
  /** Lyktene som lyser (for glød og møll). */
  lamps: THREE.Vector3[];
  lantern: THREE.Mesh;
  king: THREE.Group;
};

const CAPS = { red: [0xe2402f, 0xff7a4a], blue: [0x2f86e0, 0x64d2f5], violet: [0x8a4fd6, 0xd07ae8], gold: [0xf2a324, 0xffdc5e] } as const;
/** Soppen: hatten er flat på midten (så føttene står der de skal) og bøyer seg ned mot kanten. */
function mushroom(r: Rng, m: Pick<Mushroom, "r" | "stem" | "color"> & { tall: number }, spots = 11, round = 40): THREE.BufferGeometry {
  const [dark, light] = CAPS[m.color], R = m.r, thick = Math.min(1.5, R * 0.42), parts: THREE.BufferGeometry[] = [];
  const drop = (t: number) => -thick * 0.95 * Math.pow(t, 3.6);
  const top: [number, number][] = [[0, 0.02]]; const rings = round > 20 ? 12 : 5; for (let i = 1; i <= rings; i++) { const t = i / rings; top.push([R * t, drop(t) + 0.02]); }
  top.push([R * 0.985, drop(1) - thick * 0.16], [R * 0.9, drop(1) - thick * 0.2]);
  parts.push(tint(new THREE.LatheGeometry(V([...top].reverse()), round), (p) => mixed(light, dark, Math.pow(Math.hypot(p.x, p.z) / R, 1.6) * 0.95), 0.05));
  // Lamellene under, med svak glød.
  parts.push(tint(new THREE.LatheGeometry(V([[m.stem * 0.8, -thick * 0.62], [R * 0.55, -thick * 0.8], [R * 0.92, drop(1) - thick * 0.18]]), round), (p) => mixed(0xfff0cf, 0xe8b483, (Math.sin(Math.atan2(p.x, p.z) * 40) + 1) / 2), 0.3));
  for (let i = 0; i < spots; i++) {
    const a = i * 2.4 + r() * 0.5, t = 0.25 + 0.68 * Math.sqrt((i + 0.4) / spots), s = R * (0.075 + r() * 0.075), x = Math.sin(a) * R * t, z = Math.cos(a) * R * t, tilt = Math.atan(thick * 0.95 * 3.6 * Math.pow(t, 2.6) / R);
    const g = new THREE.SphereGeometry(s, round > 20 ? 12 : 6, round > 20 ? 7 : 4); g.scale(1, 0.32, 1); g.rotateX(tilt); g.rotateY(a); parts.push(tint(g.translate(x, drop(t) + 0.02, z), 0xfff7e2, 0.12));
  }
  const h = m.tall, w = m.stem;
  parts.push(tint(new THREE.LatheGeometry(V([[w * 1.75, -h], [w * 1.5, -h * 0.93], [w * 1.08, -h * 0.72], [w * 0.92, -h * 0.4], [w * 0.95, -thick * 0.9], [w * 1.25, -thick * 0.6]]), round > 20 ? 18 : 7), (p) => mixed(0xd9b88e, 0xfff3dc, (p.y + h) / h)));
  const ring: [number, number][] = [[w * 0.9, -h * 0.3], [w * 1.75, -h * 0.36], [w * 1.7, -h * 0.385], [w * 0.92, -h * 0.34]];
  if (h > 1.4) parts.push(tint(new THREE.LatheGeometry(V(ring), 18), 0xfff1d6));
  return merge(parts);
}

/** Røtter og sprekker følger stammen. Langs bakken går barken over i fuktig mose. */
function barkPaint() {
  return paint({}, {
    rim: 0.23, fill: 0.085,
    vertexHead: "varying vec3 vWood; attribute float foot; varying float vFoot;",
    vertex: "vWood=position; vFoot=foot;",
    fragmentHead: `varying vec3 vWood; varying float vFoot; ${NOISE}`,
    color: /* glsl */ `
      vec2 woodUV=vec2(vWood.x+vWood.z*.77,vWood.y);
      float bend=vnoise(woodUV*vec2(1.6,.79))+.5*vnoise(vWood.zy*vec2(3.5,1.45));
      float groove=fbm(vec2(woodUV.x*10.+bend*3.,vWood.y*1.64));
      float grain=vnoise(vec2((vWood.z-vWood.x*.63)*25.+bend*4.,vWood.y*3.));
      float fine=vnoise(woodUV*vec2(83.,28.));
      float furrow=smoothstep(.28,.56,groove);
      diffuseColor.rgb*=(.43+.57*furrow+.31*grain+.22*(fine-.5));
      vec2 mossUV=vWood.xz+vec2(.43,.76)*vWood.y;
      float lichen=fbm(mossUV*3.5);
      float moss=1.-smoothstep(.19,.7,vFoot*.56-lichen*1.49+.45);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.034,.087,.023),vec3(.23,.37,.067),lichen*fine*1.6),moss*.83);
    `,
    normal: /* glsl */ `
      vec3 barkNormal=vec3((groove-.48)*.58,.065*(fine-.5),(grain-.52)*.36);
      normal=normalize(normal+mat3(viewMatrix)*barkNormal);
    `,
  });
}

/** Skiferlag, lyse mineralårer og mose på oversiden av stein. */
function stonePaint() {
  return paint({}, {
    rim: 0.17, vertexHead: "varying vec3 vStone; varying float vTop;",
    vertex: "vStone=(instanceMatrix*vec4(position,1.)).xyz; vTop=normalize(mat3(instanceMatrix)*normal).y;",
    fragmentHead: `varying vec3 vStone; varying float vTop; ${NOISE}`,
    color: /* glsl */ `
      vec2 q=vStone.xz+vec2(.53,.86)*vStone.y;
      vec2 q2=vStone.zy-vec2(.31,.43)*vStone.x;
      float fleck=.5*(vnoise(q*38.)+vnoise(q2*38.));
      float rough=fbm(q*4.3)*.57+fbm(q2*4.1)*.43+.16*(fleck-.5);
      float rockStrata=fbm(vec2(q.x+q.y*.46,vStone.y*5.+q.x*.73+rough*2.1));
      float line=1.-smoothstep(.01,.046,abs(rockStrata-.48));
      diffuseColor.rgb*=vec3(.79,.86,.94)*(.46+.66*rough+.31*rockStrata+.19*line);
      float green=smoothstep(.49,.89,vTop*.51+rough*.7+vnoise(q*.82)*.17);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.031,.082,.037),vec3(.29,.414,.055),rough*fleck*1.55),green);
    `,
    normal: "normal=normalize(normal+mat3(viewMatrix)*vec3(rough-.5,fleck-.5,rockStrata-.5)*.33);",
  });
}

/** Siv i klynger og små, brune kjevler. Bare langs naturlige vannkanter. */
function reeds(g: Ground) {
  const r = rng(174), points: number[] = [], tones: number[] = [], bends: number[] = [];
  const put = (x: number, y: number, z: number, c: THREE.Color, wind: number) => {
    points.push(x, y, z); tones.push(c.r, c.g, c.b); bends.push(wind);
  };
  const clump = (x: number, z: number, level: number) => {
    if (pathDistance(x, z) < 2.25) return;
    const h = r.range(0.61, 1.3);
    for (let j = 0; j < 18; j++) {
      const X = x + r.range(-0.39, 0.39), Z = z + r.range(-0.44, 0.44), Y = g.terrain(X, Z);
      if (Y < level - 0.42 || Y > level + 0.38) continue;
      const a = r() * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a), tall = j % 6 === 0;
      const H = h * (tall ? 1.32 : r.range(0.48, 1)), lean = tall ? 0.064 : r.range(0.085, 0.48);
      const tip = r.pick([0x7ca244, 0x90b74c, 0xb4c45b, 0x619046]);
      const point = (t: number, w: number, c: THREE.Color) => put(
        X + lean * dx * t * t - dz * w, Y - 0.12 + H * t, Z + lean * dz * t * t + dx * w, c, t * t,
      );
      const base = shade(0x22452b, 0.5), mid = shade(tip, 0.76), W = tall ? 0.014 : 0.037;
      point(0, -W, base); point(0, W, base); point(0.59, -W, mid);
      point(0, W, base); point(0.59, W, mid); point(0.59, -W, mid);
      point(0.59, -W, mid); point(0.59, W, mid); point(1, 0, shade(tip, 1.2));
      if (tall) {
        const brown = shade(0x75391d, 1), gold = shade(0xc58338, 1);
        point(.74, 0, brown); point(.84, -.048, brown); point(1, 0, gold);
        point(.74, 0, brown); point(.84, .048, brown); point(1, 0, gold);
      }
    }
  };
  for (const p of [POND, POOL]) {
    for (let i = 0; i < 35; i++) {
      const a = i * 2.4, d = p.r + r.range(-.09, .7);
      clump(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, p.level);
    }
  }
  for (const s of [-1, 1]) for (let x = -35; x < 35; x += r.range(.63, 1.95)) {
    if (Math.abs(x) > 4.5) clump(x, riverZ(x) + s * (riverHalf(x) + 1.12), SEA);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(tones, 3));
  geo.setAttribute("bend", new THREE.Float32BufferAttribute(bends, 1));
  geo.computeVertexNormals();
  const mat = paint({ side: THREE.DoubleSide }, {
    vertexHead: "attribute float bend;",
    vertex: "transformed.x+=bend*(.11*sin(uTime*1.7+position.x*.71+position.z*.48)+.046*sin(uTime*3.+position.z*2.3));",
    normal: "normal=normalize(mat3(viewMatrix)*vec3(.16,.94,.22)+.3*normal);",
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function trees(root: THREE.Group, g: Ground, detail: number) {
  const r = rng(2024), wood: THREE.BufferGeometry[] = [], core: THREE.BufferGeometry[] = [], leaves = new Foliage(), N = new THREE.Vector3();
  const greens = [0x4fae3e, 0x6cc24a, 0x3d9a4c, 0x8fcf4f], high = [0xe9a23b, 0xf0c04a, 0xd9793a, 0xa9c24c], top = [0xe27fae, 0xf0a7c4, 0xc96aa8, 0xf6c9a0];
  const crown = (x: number, y: number, z: number, rad: number, tone: number, cards: number, solid: boolean) => {
    if (solid) core.push(tint(at(lump(r, 1, 0.3), x, y - rad * 0.06, z, 0, r() * 6, 0, [rad * 0.82, rad * 0.66, rad * 0.82]), () => shade(tone, 0.42)));
    for (let i = 0; i < cards; i++) {
      const u = r() * 2 - 1, a = r() * 6.283, q = Math.sqrt(1 - u * u); N.set(Math.cos(a) * q, u, Math.sin(a) * q); if (N.y < -0.55) N.y *= -0.6;
      const k = rad * (0.78 + r() * 0.26), light = 0.72 + 0.42 * (N.y * 0.5 + 0.5) + (r() - 0.5) * 0.18;
      leaves.add(x + N.x * k, y + N.y * k * 0.78, z + N.z * k, N.clone().normalize(), rad * (0.3 + r() * 0.16), shade(tone, light));
    }
  };
  for (const t of TREES) {
    const y = g.terrain(t.x, t.z) - 0.3, lean = r.range(-0.9, 0.9), lean2 = r.range(-0.9, 0.9), palette = y > 12 ? top : y > 6 ? high : greens, bark = r.pick([0x7a5238, 0x8a6242, 0x6d4a3a]);
    const P = (f: number, rad: number): [number, number, number, number] => [t.x + lean * f + Math.sin(f * 5) * 0.25, y + t.h * f, t.z + lean2 * f, t.r * rad];
    const barkTint = (p: THREE.Vector3) => mixed(bark, 0xb98b5a, 0.35 + 0.35 * Math.sin(p.x * 9 + p.z * 7 + p.y * 1.3)).multiplyScalar(0.75 + 0.35 * Math.min(1, (p.y - y) / 5));
    wood.push(tint(branch([P(0, 1.55), P(0.06, 1.12), P(0.25, 0.92), P(0.55, 0.7), P(0.82, 0.4)], 10), barkTint));
    for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 + r(), l = t.r * r.range(2, 3.1), X = t.x + Math.sin(a) * l, Z = t.z + Math.cos(a) * l; wood.push(tint(branch([[t.x + Math.sin(a) * t.r * 0.5, y + t.r * 1.9, t.z + Math.cos(a) * t.r * 0.5, t.r * 0.5], [t.x + Math.sin(a) * t.r * 1.3, y + t.r * 0.75, t.z + Math.cos(a) * t.r * 1.3, t.r * 0.42], [X, g.terrain(X, Z) - 0.1, Z, 0.07]], 6), barkTint)); }
    const count = 5 + Math.floor(r() * 2);
    for (let i = 0; i < count; i++) {
      const f = i === 0 ? 0.98 : r.range(0.62, 0.9), a = i * 2.4 + r(), d = i === 0 ? 0 : t.h * r.range(0.16, 0.25), [bx, by, bz] = P(f, 1), x = bx + Math.sin(a) * d, z = bz + Math.cos(a) * d, yy = by + r.range(0.2, 1.2);
      if (i) wood.push(tint(branch([[...P(f * 0.82, 1).slice(0, 3), t.r * 0.34] as [number, number, number, number], [(bx + x) / 2, by - 0.4, (bz + z) / 2, t.r * 0.2], [x, yy, z, 0.06]], 5), barkTint));
      crown(x, yy + 0.6, z, t.h * r.range(0.17, 0.225), r.pick(palette), Math.round(58 * detail), true);
    }
  }
  // Skogen rundt: enklere trær som lukker verden inne uten å stenge utsikten mot ruinen.
  const L = g.level; let n = 0;
  for (let i = 0; i < 900 && n < 150; i++) {
    const x = r.range(L.minX + 2, L.maxX - 2), z = r.range(L.minZ + 2, L.maxZ - 1), edge = Math.max(Math.abs(x) - 37.5, z - 48.5, -79 - z);
    if (edge < 0) continue;
    n++;
    const y = g.terrain(x, z) - 0.4, h = r.range(8, 14), palette = z < -56 ? top : z < -33 ? high : greens, tone = r.pick(palette);
    wood.push(tint(branch([[x, y, z, 0.55], [x + r.range(-0.4, 0.4), y + h * 0.4, z, 0.36], [x + r.range(-0.5, 0.5), y + h * 0.8, z, 0.14]], 6), () => shade(0x7a5238, 0.8)));
    for (let k = 0; k < 3; k++) crown(x + r.range(-1.5, 1.5), y + h * (0.62 + k * 0.17), z + r.range(-1.5, 1.5), h * (0.23 - k * 0.035), tone, Math.round(26 * detail), true);
  }
  const trunks = merge(wood), pos = trunks.getAttribute("position");
  const foot = new Float32Array(pos.count);
  for (let i = 0; i < foot.length; i++) foot[i] = pos.getY(i) - g.terrain(pos.getX(i), pos.getZ(i));
  trunks.setAttribute("foot", new THREE.BufferAttribute(foot, 1));
  root.add(split(trunks, barkPaint()), split(merge(core), paint({}, { rim: 0.1 })));
  root.add(leaves.build());
}

function boulders(root: THREE.Group, g: Ground) {
  const r = rng(31), list: Parameters<typeof instanced>[2] = [], cliff = [0xb7a88a, 0x9c9282, 0xcabb98, 0x8a8798];
  const line = (edge: (x: number) => number, low: number, high: number, skip: (x: number) => boolean) => {
    for (let x = -43; x < 43; x += r.range(1, 1.9)) {
      if (skip(x)) continue;
      const z = edge(x); if (Math.abs(edge(x + 0.4) - edge(x - 0.4)) > 1.4) continue;
      for (const f of [0.12, 0.45, 0.8]) if (r() < 0.8) list.push({ x: x + r.range(-0.5, 0.5), y: low + (high - low) * f + r.range(-0.5, 0.4), z: z + 0.55 - f * 0.75 + r.range(-0.15, 0.25), ry: r() * 6, rx: r() * 6, s: [r.range(0.8, 1.7), r.range(0.8, 1.5), r.range(0.6, 1.05)], c: r.pick(cliff) });
      if (r() < 0.5) list.push({ x: x + r.range(-1, 1), y: low + r.range(-0.1, 0.35), z: z + r.range(1.4, 3), ry: r() * 6, rx: r(), s: r.range(0.3, 0.85), c: r.pick(cliff) });
    }
  };
  line(cliffZ, 2.4, LEVELS.cliff, (x) => Math.abs(x - RAMP.x) < 4.6 || Math.abs(x - FALL.x) < 2.6);
  line(wallZ, LEVELS.cliff, LEVELS.top, (x) => Math.abs(x) < 5.2);
  for (const s of [-1, 1]) for (let z = RAMP.from - 5; z > RAMP.to + 5; z -= r.range(1.6, 2.6)) list.push({ x: RAMP.x + s * r.range(3.5, 4.2), y: g.terrain(RAMP.x, z) + r.range(0, 1), z, ry: r() * 6, rx: r() * 6, s: r.range(0.6, 1.25), c: r.pick(cliff) });
  // Elvebredden og litt strø.
  for (let i = 0; i < 130; i++) { const x = r.range(-42, 42), s = r.pick([-1, 1]), z = riverZ(x) + s * r.range(5.4, 7.6); if (Math.abs(x) < 3.4) continue; const y = g.terrain(x, z); if (y > 1.3 || y < -1.6) continue; list.push({ x, y: y - 0.05, z, ry: r() * 6, rx: r() * 6, s: r.range(0.18, 0.75), c: r.pick(cliff) }); }
  for (const p of [POND, POOL]) for (let i = 0; i < 22; i++) { const a = r() * 6.283, d = p.r + r.range(0.1, 1); const x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; list.push({ x, y: g.terrain(x, z), z, ry: r() * 6, s: r.range(0.16, 0.5), c: r.pick(cliff) }); }
  for (const q of ROCKS) { list.push({ x: q.x, y: q.y - q.h * 0.52, z: q.z, ry: r() * 6, s: [q.r * 1.12, q.h * 0.56, q.r * 1.12], c: r.pick(cliff) }); }
  root.add(scatter(tint(lump(r, 1, 0.42), 0xffffff), stonePaint(), list, true, 90));
  // Flate moseheller på toppen av steinene man kan stå på.
  root.add(instanced(tint(at(lump(r, 1, 0.3), 0, 0, 0, 0, 0, 0, [1, 0.18, 1]), 0xffffff), paint({}, {
    rim: .19, vertexHead: "varying vec3 vMoss;", vertex: "vMoss=position;",
    fragmentHead: `varying vec3 vMoss; ${NOISE}`,
    color: "vec2 p=vMoss.xz+vMoss.y*.62; diffuseColor.rgb*=.44+.57*fbm(p*4.)+.34*vnoise(p*58.);",
  }), ROCKS.map((q) => ({ x: q.x, y: q.y - 0.1, z: q.z, ry: r() * 6, s: [q.r * 1.02, 0.9, q.r * 1.02] as [number, number, number], c: 0x86af49 }))));
}

/** Noen blader løsner fra trekronene. Start og landing er faste steder i terrenget. */
function leafFall(g: Ground, detail: number) {
  const rand = rng(9517), list: Parameters<typeof instanced>[2] = [];
  for (const t of TREES) {
    const palette = t.z < -56 ? [0xf394ad, 0xfbd6c7] : t.z < -32 ? [0xe46a1d, 0xffca34] : [0x99c542, 0xd8d75f];
    for (let j = 0; j < 8 * detail; j++) {
      const x = t.x + rand.range(-4, 4), z = t.z + rand.range(-3.6, 3.6);
      list.push({ x, z, y: Math.max(g.terrain(x,z), g.waterAt(x,z)), c: rand.pick(palette), s: rand.range(.066,.145) });
    }
  }
  const leaf = new THREE.BufferGeometry();
  leaf.setAttribute("position", new THREE.Float32BufferAttribute([
    0, 0, -1, -.55, .22, .1, 0, -.045, .15, .55, .22, .1, 0, .18, 1,
  ], 3));
  leaf.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 3]); leaf.computeVertexNormals();
  const m = paint({ side: THREE.DoubleSide }, {
    fill: .36,
    world: /* glsl */ `
      float seed=dot(iAt.xz,vec2(2.48,3.71));
      float t=fract(seed+uTime*(.077+.026*sin(seed)));
      float phase=uTime*2.1+seed;
      vec3 v=(mvPosition.xyz-iAt)*smoothstep(0.,.09,min(t,1.-t));
      v.xz=mat2(cos(phase),sin(phase),-sin(phase),cos(phase))*v.xz;
      v.xy=mat2(cos(seed+phase),sin(seed+phase),-sin(seed+phase),cos(seed+phase))*v.xy;
      mvPosition.xyz=iAt+v+vec3(.84*sin(phase)+3.*(t-1.),(1.-t)*8.+.19*cos(phase*1.7),.7*cos(phase*.72));
    `,
  });
  const mesh = instanced(tint(leaf, 0xffffff), m, list, false);
  mesh.receiveShadow = false;
  mesh.boundingSphere!.radius += 10;
  return mesh;
}

function flowers(root: THREE.Group, g: Ground, detail: number) {
  const r = rng(808), heads: Parameters<typeof instanced>[2] = [], stems: Parameters<typeof instanced>[2] = [], small: Parameters<typeof instanced>[2] = [], ferns: Parameters<typeof instanced>[2] = [];
  const tones = [[0xff6f91, 0xffc2d1], [0xffd23f, 0xfff0a8], [0xffffff, 0xffe9b8], [0xb388ff, 0xe1d0ff], [0xff8a4c, 0xffd0a8]];
  for (let i = 0; i < 260 * detail; i++) {
    const cx = r.range(-36, 36), cz = r.range(-77, 47); if (!grows(g, cx, cz, 0.4)) continue;
    const tone = r.pick(tones);
    for (let k = 0; k < 4 + r() * 6; k++) { const x = cx + r.range(-1.3, 1.3), z = cz + r.range(-1.3, 1.3); if (!grows(g, x, z)) continue; const y = g.terrain(x, z), h = r.range(0.32, 0.62), s = r.range(0.75, 1.25); stems.push({ x, y, z, s: [1, h, 1] }); heads.push({ x, y: y + h, z, ry: r() * 6, rx: r.range(-0.4, 0.4), rz: r.range(-0.4, 0.4), s, c: r.pick(tone) }); }
  }
  for (let i = 0; i < 300 * detail; i++) { const x = r.range(-38, 38), z = r.range(-78, 48); if (!grows(g, x, z, 0.2)) continue; const y = g.terrain(x, z); if (r() < 0.45) small.push({ x, y, z, ry: r() * 6, s: r.range(0.16, 0.42), c: r.pick([0xffffff, 0xffd9c0, 0xd6ecff]) }); else ferns.push({ x, y: y - 0.05, z, ry: r() * 6, s: r.range(0.6, 1.35), c: r.pick([0x5fb84a, 0x3f9f5a, 0x86c94e]) }); }
  const petal = merge(Array.from({ length: 5 }, (_, i) => { const p = new THREE.SphereGeometry(0.075, 5, 3); p.scale(1, 0.35, 1.5); p.translate(0, 0, 0.1); p.rotateX(-0.3); p.rotateY((i / 5) * 6.283); return tint(p, 0xffffff, 0.12); }).concat(tint(at(new THREE.OctahedronGeometry(0.06, 0), 0, 0.03, 0), 0xffc42e, 0.3)));
  root.add(scatter(petal, paint({}, { glow: true, rim: 0.3, world: "vec2 fd=iAt.xz-uHero.xz; float fn=(1.-smoothstep(.2,1.15,length(fd)))*(1.-smoothstep(.4,1.6,abs(uHero.y-iAt.y+.3))); float fh=1.; vec2 push=normalize(fd+1e-4)*fn*.42+vec2(sin(uTime*1.7+iAt.x*1.3+iAt.z*.7),cos(uTime*1.3+iAt.x*.6))*.035; mvPosition.xz+=push*fh*fh; mvPosition.y-=fn*fh*.12;" }), heads, false, 42));
  root.add(scatter(tint(at(new THREE.CylinderGeometry(0.014, 0.02, 1, 3, 1, true), 0, 0.5, 0), 0x4f9a3c), paint({}, { world: "vec2 fd=iAt.xz-uHero.xz; float fn=(1.-smoothstep(.2,1.15,length(fd)))*(1.-smoothstep(.4,1.6,abs(uHero.y-iAt.y+.3))); float fh=position.y; vec2 push=normalize(fd+1e-4)*fn*.42+vec2(sin(uTime*1.7+iAt.x*1.3+iAt.z*.7),cos(uTime*1.3+iAt.x*.6))*.035; mvPosition.xz+=push*fh*fh; mvPosition.y-=fn*fh*.12;" }), stems, false, 26));
  root.add(scatter(mushroom(r, { r: 1, stem: 0.32, color: "red", tall: 1.5 }, 6, 14).translate(0, 1.5, 0), paint({}, { glow: true, world: "float ms=length(instanceMatrix[1].xyz); float fn=(1.-smoothstep(ms*.7,ms*1.2+.3,length(iAt.xz-uHero.xz)))*(1.-smoothstep(.2,.9,abs(uHero.y-iAt.y-ms*.5))); float wob=fn*(.42+.08*sin(uTime*31.)); mvPosition.y=iAt.y+(mvPosition.y-iAt.y)*(1.-wob); mvPosition.xz=iAt.xz+(mvPosition.xz-iAt.xz)*(1.+wob*.5);" }), small, true, 46));
  const fern = merge(Array.from({ length: 8 }, (_, i) => { const leaf = new THREE.PlaneGeometry(0.26, 1, 2, 5), p = leaf.attributes["position"]!; for (let k = 0; k < p.count; k++) { const t = p.getY(k) + 0.5, w = p.getX(k) * Math.sin(Math.min(1, t * 1.02) * Math.PI) * 1.25; p.setXYZ(k, w, Math.sin(t * 2) * 0.55, t * 0.95 - Math.abs(w) * 0.2); } leaf.rotateY((i / 8) * 6.283 + (i % 2) * 0.2); return tint(leaf, (v) => shade(0xffffff, 0.55 + 0.5 * Math.min(1, v.y * 1.6))); }));
  root.add(scatter(fern, paint({ side: THREE.DoubleSide }, {
    sway: 0.068, rim: 0.39,
    vertexHead: "varying vec2 vFrond;", vertex: "vFrond=position.xz;",
    fragmentHead: "varying vec2 vFrond;",
    color: "float ribs=cos(length(vFrond)*67.); diffuseColor.rgb*=.83+.11*ribs+.25*abs(sin(atan(vFrond.x,vFrond.y+.0001)*5.));",
  }), ferns, false, 46));
}

/** Årringer på stubben og dypere furer ned langs siden. */
function stumpPaint() {
  return paint({}, {
    rim: .22,
    vertexHead: "varying vec3 vLog;",
    vertex: "vLog=position;",
    fragmentHead: `varying vec3 vLog; ${NOISE}`,
    color: /* glsl */ `
      float dist=length(vLog.xz);
      float twist=fbm(vLog.xz*3.);
      float rings=sin(82.*dist+twist*5.);
      float side=fbm(vec2(atan(vLog.x,vLog.z+.0001)*15.+twist*1.85,vLog.y*6.));
      float bark=.57+.51*side+.27*smoothstep(.32,.55,side);
      diffuseColor.rgb*=mix(bark,.97+.078*rings-.22*pow(max(0.,rings),6.),1.-smoothstep(.84,.94,dist));
    `,
  });
}

/** Samme stein i porten og ruinen. Mørke porer og avsetninger følger murverket. */
function masonry() {
  return paint({ flatShading: true }, {
    rim: .26,
    vertexHead: "varying vec3 vWall;",
    vertex: "vWall=position;",
    fragmentHead: `varying vec3 vWall; ${NOISE}`,
    color: /* glsl */ `
      vec2 q=vec2(vWall.x+.53*vWall.z,vWall.y-.62*vWall.z);
      float patina=fbm(q*2.)*.6+vnoise(q*11.)*.4;
      float fleck=vnoise(q*56.);
      diffuseColor.rgb*=.62+.48*patina+.22*fleck;
      float green=smoothstep(.62,.84,patina+.14*vnoise(q*.58)-.08*fleck);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.124,.174,.046)*(.5+fleck),green*.72);
    `,
  });
}

function props(root: THREE.Group, g: Ground): THREE.Vector3[] {
  const r = rng(5150), lamps: THREE.Vector3[] = [], list: Parameters<typeof instanced>[2] = [];
  const lamp = merge([
    tint(branch([[0, 0, 0, 0.11], [0.05, 1.1, 0, 0.075], [0.02, 1.9, 0.05, 0.06], [0.12, 2.3, 0.3, 0.05], [0.12, 2.22, 0.52, 0.04]], 6), 0x6d4a34, 0),
    tint(at(new THREE.CylinderGeometry(0.2, 0.15, 0.4, 6), 0.12, 1.88, 0.55), 0xffbb58, 1.05), tint(at(new THREE.ConeGeometry(0.33, 0.26, 6), 0.12, 2.2, 0.55), 0x3f5d4a, 0), tint(at(new THREE.CylinderGeometry(0.24, 0.2, 0.07, 6), 0.12, 1.66, 0.55), 0x3f5d4a, 0),
    ...Array.from({ length: 6 }, (_, i) => {
      const a = i * Math.PI / 3;
      return tint(at(new THREE.CylinderGeometry(.016, .012, .434, 4), .12 + Math.sin(a) * .184, 1.886, .55 + Math.cos(a) * .184, .115 * Math.cos(a), 0, -.115 * Math.sin(a)), 0x493027);
    }),
    tint(at(new THREE.CylinderGeometry(.124, .035, .14, 8), .12, 1.57, .55), 0xb27c36),
    tint(at(new THREE.CylinderGeometry(.16, .17, .06, 8), 0, .21, 0), 0xb27c36),
    tint(at(new THREE.CylinderGeometry(.14, .22, .33, 8), 0, .03, 0), 0x445553),
  ]);
  for (let i = 1; i < PATH.length; i += 1) {
    const [ax, az] = PATH[i - 1]!, [bx, bz] = PATH[i]!, mx = (ax + bx) / 2, mz = (az + bz) / 2, d = Math.hypot(bx - ax, bz - az), s = i % 2 ? 1 : -1, x = mx + ((bz - az) / d) * 2.3 * s, z = mz - ((bx - ax) / d) * 2.3 * s, y = g.terrain(x, z);
    if (y < g.waterAt(x, z) + 0.3 || g.slope(x, z).tan > 0.6 || (Math.abs(mx) < 4 && mz < -48)) continue;
    const ry = Math.atan2(mx - x, mz - z); list.push({ x, y: y - 0.05, z, ry, s: 1.05 });
    lamps.push(new THREE.Vector3(x + Math.sin(ry) * 0.58, y + 1.95, z + Math.cos(ry) * 0.58));
  }
  root.add(instanced(lamp, paint({}, { glow: true }), list));
  // Gåtemesterens bord: sjakkbrett, bok og en boblende flaske.
  const table = merge([
    tint(at(new THREE.CylinderGeometry(0.85, 0.8, 0.12, 9), 0, 0.74, 0), 0x9a6a42, 0), tint(at(new THREE.CylinderGeometry(0.3, 0.46, 0.72, 8), 0, 0.34, 0), 0x7a5238, 0),
    ...Array.from({ length: 16 }, (_, i) => tint(at(new THREE.BoxGeometry(0.19, 0.04, 0.19), -0.285 + (i % 4) * 0.19, 0.82, -0.285 + Math.floor(i / 4) * 0.19), (i + Math.floor(i / 4)) % 2 ? 0x2c4a63 : 0xf6e6c0, 0)),
    tint(at(new THREE.BoxGeometry(0.34, 0.1, 0.26), 0.58, 0.85, -0.1, 0, 0.5, 0), 0xb4423a, 0), tint(at(new THREE.SphereGeometry(0.12, 10, 8), -0.56, 0.92, 0.12), 0x5ff0d0, 0.9), tint(at(new THREE.CylinderGeometry(0.04, 0.05, 0.14, 6), -0.56, 1.05, 0.12), 0xcfe8e0, 0),
  ]);
  root.add(instanced(table, paint({}, { glow: true }), TABLES.map((t) => ({ x: t.x, y: g.terrain(t.x, t.z), z: t.z, ry: r() * 6 }))));
  const stump = merge([tint(new THREE.CylinderGeometry(0.96, 1.06, 1, 12, 1).translate(0, -0.5, 0), (p) => mixed(0x7a5238, 0xa87a4e, 0.5 + 0.5 * Math.sin(Math.atan2(p.x, p.z) * 9))), tint(at(new THREE.CylinderGeometry(0.86, 0.9, 0.05, 14), 0, 0.01, 0), 0xe6c08a), tint(at(new THREE.TorusGeometry(0.5, 0.035, 4, 18), 0, 0.045, 0, Math.PI / 2), 0xb98a55), tint(at(new THREE.TorusGeometry(0.24, 0.03, 4, 12), 0, 0.045, 0, Math.PI / 2), 0xb98a55)]);
  root.add(instanced(stump, stumpPaint(), STUMPS.map((s) => ({ x: s.x, y: s.top, z: s.z, ry: r() * 6, s: [s.r, Math.max(1.2, s.top - g.terrain(s.x, s.z) + 0.6), s.r] as [number, number, number] }))));
  return lamps;
}

function bridge(root: THREE.Group, g: Ground): THREE.Mesh[] {
  const m = paint({}, { glow: true, rim: 0.4 });
  const row = (flip: boolean) => merge([...[0, 1, 2].map((k) => tint(slab(1.34, 0.42, 1.44, 0.09).translate(-1.38 + k * 1.38, -0.21, 0), (k + (flip ? 1 : 0)) % 2 ? 0x34557c : 0xf6e7c4, 0)), tint(slab(4.3, 0.3, 1.3, 0.08).translate(0, -0.42, 0), 0x8d8478, 0), ...[-1, 1].map((s) => tint(at(new THREE.BoxGeometry(0.09, 0.1, 1.4), s * 2.12, -0.05, 0), 0xffc34d, 0.8))]);
  const tiles = Array.from({ length: BRIDGE.rows }, (_, i) => { const t = new THREE.Mesh(row(i % 2 === 0), m), at = bridgeRow(i); t.position.set(BRIDGE.x, at.top, at.z); t.castShadow = true; t.receiveShadow = true; root.add(t); return t; });
  const stone = (p: THREE.Vector3) => mixed(0x9c9282, 0xd4c7a6, 0.5 + 0.5 * Math.sin(p.y * 5));
  root.add(instanced(pieceGeometry("pawn", stone, 0xffc34d), paint({}, { rim: 0.4 }), [[-2.9, BRIDGE.from + 1.3], [2.9, BRIDGE.from + 1.3], [-2.9, bridgeRow(BRIDGE.rows - 1).z - 1.6], [2.9, bridgeRow(BRIDGE.rows - 1).z - 1.6]].map(([x, z]) => ({ x: x!, y: g.terrain(x!, z!) - 0.06, z: z!, s: 1.05 }))));
  return tiles;
}

function gates(root: THREE.Group, g: Ground): Forest["doors"] {
  const r = rng(64), rootDoor = new THREE.Group(), castle = new THREE.Group();
  // Rotporten: tykke, flettede røtter med et glødende stjernelås i midten.
  const parts: THREE.BufferGeometry[] = [], y0 = g.terrain(DOORS.root.x, DOORS.root.z) - 0.4, bark = (p: THREE.Vector3) => mixed(0x5b3d2e, 0xa37348, 0.5 + 0.5 * Math.sin(p.x * 5 + p.y * 3));
  for (let i = 0; i < 9; i++) { const x = -3.6 + i * 0.9; parts.push(tint(branch([[x, -1, 0.1, 0.42], [x + Math.sin(i * 2) * 0.7, 1.6, 0.35 * Math.sin(i), 0.36], [x - Math.sin(i * 1.4) * 0.9, 3.4, -0.3 * Math.cos(i), 0.33], [x + r.range(-0.7, 0.7), 5.4 + r() * 0.8, 0.1, 0.16]], 7), bark, 0)); }
  for (let i = 0; i < 4; i++) parts.push(tint(branch([[-4, 0.8 + i * 1.2, 0.35, 0.26], [-1.4, 1.4 + i * 1.1 + Math.sin(i) * 0.5, 0.55, 0.3], [1.6, 0.9 + i * 1.25, 0.5, 0.3], [4, 1.3 + i * 1.1, 0.3, 0.24]], 6), bark, 0));
  parts.push(...star(0.95, 0.24).map((s) => s.translate(0, 2.7, 0.95)));
  const door = new THREE.Mesh(merge(parts), paint({}, { glow: true })); door.castShadow = true; rootDoor.add(door); rootDoor.position.set(DOORS.root.x, y0, DOORS.root.z); root.add(rootDoor);
  const posts = merge([-1, 1].flatMap((s) => [tint(branch([[s * 4.6, -1.5, 0, 1.2], [s * 4.4, 2.4, 0.1, 0.95], [s * 3.6, 5.6, 0, 0.75], [s * 1.6, 7.3, 0, 0.6], [0, 7.7, 0, 0.55]], 9), bark), tint(at(lump(r, 1, 0.3), s * 3.4, 6.5, 0.2, 0, 0, 0, [1.7, 1, 1.4]), 0x5fae45)]));
  const P = new THREE.Mesh(posts, paint({}, { rim: 0.4 })); P.position.set(DOORS.root.x, y0, DOORS.root.z); P.castShadow = true; P.receiveShadow = true; root.add(P);

  // Borgporten: to tårn, bue og et fallgitter.
  const wall = (p: THREE.Vector3) => { const row = Math.floor(p.y / 0.55), k = Math.sin(row * 12.9 + Math.floor((Math.atan2(p.x, p.z) * 4) + row * 0.5) * 78.2) * 0.5 + 0.5; return mixed(0xb3a68e, 0xded0ae, k); };
  const t: THREE.BufferGeometry[] = [], gy = LEVELS.cliff;
  for (const s of [-1, 1]) {
    t.push(tint(new THREE.CylinderGeometry(1.45, 1.7, 9, 14, 10).translate(s * 4.9, gy + 4, -50.5), wall), tint(new THREE.CylinderGeometry(1.85, 1.5, 0.6, 14).translate(s * 4.9, gy + 8.5, -50.5), 0xe8d9b4));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; t.push(tint(at(new THREE.BoxGeometry(0.62, 0.75, 0.42), s * 4.9 + Math.sin(a) * 1.6, gy + 9.1, -50.5 + Math.cos(a) * 1.6, 0, a, 0), 0xd4c5a0)); }
    t.push(tint(at(new THREE.ConeGeometry(1.75, 3.1, 14), s * 4.9, gy + 10.9, -50.5), (p) => mixed(0xa4342f, 0xe0604a, (p.y - gy - 9) / 4)), tint(at(new THREE.SphereGeometry(0.2, 10, 8), s * 4.9, gy + 12.6, -50.5), 0xffc34d));
  }
  // Trappehuset: en mur fra hvert tårn og inn i bergveggen. Porten er eneste vei opp trappa.
  for (const s of [-1, 1]) {
    const len = WINGS.from - WINGS.to, zc = (WINGS.from + WINGS.to) / 2, high = WINGS.top - gy + 1.2, brick = (p: THREE.Vector3) => { const row = Math.floor(p.y / 0.55), k = Math.sin(row * 12.9 + Math.floor(p.z * 1.1 + row * 0.5) * 78.2) * 0.5 + 0.5; return mixed(0xb3a68e, 0xded0ae, k); };
    t.push(tint(at(new THREE.BoxGeometry(WINGS.thick, high, len, 1, 14, 9), s * WINGS.x, WINGS.top - high / 2, zc), brick), tint(at(new THREE.BoxGeometry(WINGS.thick + 0.36, 0.3, len), s * WINGS.x, WINGS.top + 0.15, zc), 0xe8d9b4));
    for (let i = 0; i < 5; i++) t.push(tint(at(new THREE.BoxGeometry(WINGS.thick + 0.2, 0.7, 0.62), s * WINGS.x, WINGS.top + 0.65, WINGS.from - 0.6 - (i * (len - 1.4)) / 4), 0xd4c5a0));
  }
  t.push(tint(at(new THREE.BoxGeometry(7.4, 1.5, 1.3), 0, gy + 7.3, -50.5), wall)); for (let i = 0; i < 6; i++) t.push(tint(at(new THREE.BoxGeometry(0.7, 0.7, 1.3), -3.1 + i * 1.24, gy + 8.35, -50.5), 0xd4c5a0));
  const T = new THREE.Mesh(merge(t), masonry()); T.castShadow = true; T.receiveShadow = true; root.add(T);
  const bars: THREE.BufferGeometry[] = []; for (let i = 0; i < 8; i++) bars.push(tint(at(new THREE.BoxGeometry(0.26, 6.8, 0.26), -2.95 + i * 0.84, 3.2, 0), 0x4a3b34, 0)); for (let i = 0; i < 4; i++) bars.push(tint(at(new THREE.BoxGeometry(6.6, 0.24, 0.36), 0, 0.9 + i * 1.6, 0), 0x5f4a3c, 0)); bars.push(...star(1, 0.26).map((s) => s.translate(0, 3.1, 0.4)));
  const C = new THREE.Mesh(merge(bars), paint({}, { glow: true })); C.castShadow = true; castle.add(C); castle.position.set(0, gy, -50.5); root.add(castle);
  // Steintrappa bak porten, og to springere som vokter den.
  const steps: THREE.BufferGeometry[] = [], n = 16; for (let i = 0; i < n; i++) { const f = (i + 0.5) / n, z = STAIRS.from + (STAIRS.to - STAIRS.from) * f, y = LEVELS.cliff + (LEVELS.top - LEVELS.cliff) * f; if (z > -51.4) continue; steps.push(tint(slab(6.3 + (i % 2) * 0.2, 0.42, 0.86, 0.06).translate(0, y - 0.17, z), () => mixed(0xb8ab90, 0xe3d6b4, (i * 37 % 10) / 10))); }
  const S = new THREE.Mesh(merge(steps), masonry()); S.receiveShadow = true; S.castShadow = true; root.add(S);
  const stone = (p: THREE.Vector3) => mixed(0x9a917f, 0xe0d4b6, 0.35 + 0.4 * Math.sin(p.y * 4) + p.y * 0.08);
  root.add(instanced(knightGeometry(stone, 0xb9ac8f), paint({}, { rim: 0.5 }), [{ x: -5.6, y: g.terrain(-5.6, -46.6), z: -46.6, s: 1.35, ry: 0.35 }, { x: 5.6, y: g.terrain(5.6, -46.6), z: -46.6, s: 1.35, ry: -0.35 }]));
  return { root: rootDoor, castle, rootY: y0 };
}

/**
 * Stjernesløret: et tynt slør av små stjerner langs en stengt grense. Det synes bare der han står helt inntil det,
 * så verden ser åpen ut på avstand – men ingen kommer gjennom før sjakkstjernene har åpnet porten.
 */
function veil(g: Ground, line: (x: number) => number): THREE.Mesh {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], HIGH = 6.5, L = g.level;
  let along = 0, px = 0, pz = 0;
  for (let x = L.minX + 1, n = 0; x <= L.maxX - 1 + 1e-6; x += 0.6, n++) {
    const z = line(x), y = Math.max(g.terrain(x, z), g.waterAt(x, z)) - 0.3;
    if (n) along += Math.hypot(x - px, z - pz); px = x; pz = z;
    pos.push(x, y, z, x, y + HIGH, z); uv.push(along, 0, along, 1);
    if (n) { const k = n * 2; idx.push(k - 2, k - 1, k, k, k - 1, k + 1); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { uTime: shared.uTime, uHero: shared.uHero, uShow: { value: 1 }, uHigh: { value: HIGH } },
    vertexShader: "varying vec3 vW; varying vec2 vQ; uniform float uHigh; void main(){ vQ=vec2(uv.x,uv.y*uHigh); vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }",
    fragmentShader: /* glsl */ `
      varying vec3 vW; varying vec2 vQ; uniform vec3 uHero; uniform float uTime,uShow,uHigh;
      float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float star(vec2 p){ p=abs(p); float d=p.x+p.y; return smoothstep(.5,.0,d)*.5+smoothstep(.07,.0,min(p.x,p.y))*smoothstep(.62,.04,max(p.x,p.y)); }
      void main(){
        float near=1.-smoothstep(2.4,7.5,distance(vW,uHero+vec3(0.,1.,0.)));
        float a=near*uShow; if(a<.004) discard;
        vec2 q=vec2(vQ.x*1.15,vQ.y*1.15-uTime*.28), id=floor(q), f=fract(q)-.5; float h=hash(id);
        f+=(vec2(hash(id+7.3),hash(id+3.1))-.5)*.46;
        float s=star(f*(2.1+h*1.7))*(.5+.5*sin(uTime*2.6+h*40.))*step(.3,h);
        // Selve sløret: myke lysbånd som bølger sakte, som nordlys.
        float band=pow(.5+.5*sin(vQ.x*2.1+1.4*sin(vQ.y*.5+uTime*.45)+uTime*.3),3.);
        float sheet=.055+.2*band;
        float fade=(1.-smoothstep(.25,1.,vQ.y/uHigh))*smoothstep(0.,.5,vQ.y);
        gl_FragColor=vec4(mix(vec3(.5,.8,1.),vec3(1.,.87,.5),clamp(s*1.6+band*.3,0.,1.)),(s*1.25+sheet)*fade*a);
      }`,
  }));
  m.frustumCulled = false; m.renderOrder = 5; return m;
}
/** Tykk, glødende femkantstjerne som vender mot +z. */
export function star(size: number, depth: number, color: Tint = 0xffd24a, glow = 1.1): THREE.BufferGeometry[] {
  const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283, k = i % 2 ? size * 0.52 : size; s[i ? "lineTo" : "moveTo"](Math.sin(a) * k, Math.cos(a) * k); } s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: size * 0.12, bevelSize: size * 0.1, bevelSegments: 2 }); g.translate(0, 0, -depth / 2);
  return [tint(g, color, glow)];
}

function ruin(root: THREE.Group): THREE.Group {
  const r = rng(1500), Y = LEVELS.top, stone = (p: THREE.Vector3) => mixed(0xa89c86, 0xe2d5b5, 0.5 + 0.5 * Math.sin(p.x * 1.7 + p.z * 1.3) * Math.cos(p.y * 2.1)), parts: THREE.BufferGeometry[] = [];
  // Arenaen: et sjakkbrett i stein, slitt i kantene.
  const tiles: Parameters<typeof instanced>[2] = [];
  for (let i = -5; i < 5; i++) for (let j = -5; j < 5; j++) { const x = (i + 0.5) * 1.8, z = (j + 0.5) * 1.8, d = Math.hypot(x, z); if (d > ARENA.r - 0.1) continue; tiles.push({ x: ARENA.x + x, y: Y - 0.13 - (d > 7.6 ? r() * 0.1 : 0), z: ARENA.z + z, ry: d > 7.6 ? r.range(-0.08, 0.08) : 0, c: (i + j) % 2 ? 0x4c5f86 : 0xf0e2bd }); }
  root.add(instanced(tint(slab(1.74, 0.34, 1.74, 0.07), 0xffffff), paint({}, { rim: 0.25 }), tiles));
  parts.push(tint(at(new THREE.TorusGeometry(ARENA.r + 0.35, 0.3, 6, 44), ARENA.x, Y + 0.02, ARENA.z, Math.PI / 2), stone));
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * 6.283; if (Math.cos(a) > 0.85) continue;
    const x = ARENA.x + Math.sin(a) * (ARENA.r + 1.6), z = ARENA.z + Math.cos(a) * (ARENA.r + 1.6), h = 3.4 + (i % 3) * 0.9;
    parts.push(tint(new THREE.CylinderGeometry(0.62, 0.72, h, 10, 5).translate(x, Y + h / 2, z), stone), tint(new THREE.CylinderGeometry(0.95, 0.9, 0.35, 10).translate(x, Y + 0.15, z), 0xd9ccaa), tint(new THREE.CylinderGeometry(0.92, 0.66, 0.4, 10).translate(x, Y + h + 0.1, z), 0xe8dab6));
    for (const dy of [.41, h - .31]) {
      const band = new THREE.CylinderGeometry(dy < 1 ? .761 : .676, dy < 1 ? .771 : .687, .145, 14);
      parts.push(tint(band.translate(x, Y + dy, z), 0xbe843c));
    }
    if (i % 3) parts.push(tint(at(lump(r, 1, 0.3), x, Y + h + 0.5, z, 0, 0, 0, [0.9, 0.45, 0.9]), 0x74b84a));
  }
  // En ring av små gullstifter langs arenaen.
  for (let i = 0; i < 64; i++) {
    const a = i * Math.PI / 32, r = ARENA.r + .35;
    parts.push(tint(at(new THREE.OctahedronGeometry(.116), ARENA.x + Math.sin(a) * r, Y + .272, ARENA.z + Math.cos(a) * r, 0, a), 0xecab43));
  }
  // Murrester bak tronen.
  for (const [x, z, w, h, ry] of [[-9.5, -79, 6, 5, 0.35], [9.5, -79, 6, 6.4, -0.35], [-15, -73, 5, 3.4, 1.1], [15.5, -71, 5, 4.2, -1.2]] as const) { const cols = Math.ceil(w / 1.1), rows = Math.ceil(h / 0.7); for (let i = 0; i < cols; i++) for (let j = 0; j < rows - Math.floor(r() * 3 + Math.abs(i - cols / 2) * 0.9); j++) { const u = (i - cols / 2 + 0.5 + (j % 2) * 0.5) * 1.1; parts.push(tint(slab(1.04, 0.66, 0.95, 0.07).applyMatrix4(new THREE.Matrix4().makeRotationY(ry)).translate(x + Math.cos(ry) * u, Y + 0.33 + j * 0.69, z - Math.sin(ry) * u), () => mixed(0xa89c86, 0xe2d5b5, r()))); } }
  // Tronen.
  parts.push(tint(slab(4.6, 1.1, 2.4, 0.1).translate(0, Y + 0.55, -76.4), stone), tint(slab(3.4, 0.5, 1.6, 0.1).translate(0, Y + 1.3, -76.9), 0xe8dab6), tint(slab(3, 3.6, 0.5, 0.12).translate(0, Y + 3, -77.6), stone));
  for (const s of [-1, 1]) parts.push(tint(slab(0.5, 1, 1.6, 0.08).translate(s * 1.6, Y + 1.9, -76.9), 0xe8dab6));
  // Innfelt solhjul på tronryggen med stråler av gull.
  parts.push(tint(at(new THREE.TorusGeometry(1.03, .1, 6, 36), 0, Y + 4.6, -77.27), 0xf3b749));
  for (let i = -5; i <= 5; i++) {
    const a = i * .288, length = i % 2 ? .66 : .93;
    parts.push(tint(at(new THREE.ConeGeometry(.146, length, 5),
      Math.sin(a) * (1+length/2), Y + 4.6 + Math.cos(a) * (1+length/2), -77.27, 0, 0, -a), 0xf5b854));
  }
  const M = new THREE.Mesh(merge(parts), masonry()); M.castShadow = true; M.receiveShadow = true; root.add(M);
  // Kjempesoppene bak ruinen: landemerket man ser fra den første bakken.
  const king = new THREE.Group(), km = paint({}, { glow: true, rim: 0.6 });
  for (const [x, z, R, h, c] of [[0, -84, 9.5, 21, "red"], [-13, -82, 5, 12.5, "gold"], [12.5, -83, 6, 14.5, "violet"], [-21, -79, 3.4, 8, "red"], [21.5, -80, 3.6, 9, "blue"]] as const) { const m = new THREE.Mesh(mushroom(r, { r: R, stem: R * 0.24, color: c, tall: h + 3 }, 17), km); m.position.set(x, Y + h, z); m.rotation.z = x * -0.006; m.castShadow = true; m.receiveShadow = true; king.add(m); }
  root.add(king);
  return king;
}

function board(root: THREE.Group): THREE.InstancedMesh {
  const list: Parameters<typeof instanced>[2] = [], s = BOARD.tile, half = (SIZE * s) / 2;
  for (let row = 0; row < SIZE; row++) for (let col = 0; col < SIZE; col++) list.push({ x: BOARD.x - half + (col + 0.5) * s, y: BOARD.y - 0.16, z: BOARD.z - half + (row + 0.5) * s, c: (row + col) % 2 ? 0x3f6a8f : 0xf6e7c4 });
  const tiles = instanced(tint(slab(s - 0.08, 0.34, s - 0.08, 0.08), 0xffffff), paint({}, { rim: 0.3 }), list); tiles.instanceColor!.setUsage(THREE.DynamicDrawUsage); root.add(tiles);
  const frame: THREE.BufferGeometry[] = []; for (const k of [-1, 1]) frame.push(tint(slab(half * 2 + 1.1, 0.5, 0.5, 0.1).translate(BOARD.x, BOARD.y - 0.2, BOARD.z + k * (half + 0.28)), 0x9a7348), tint(slab(0.5, 0.5, half * 2 + 0.1, 0.1).translate(BOARD.x + k * (half + 0.28), BOARD.y - 0.2, BOARD.z), 0x9a7348));
  const F = new THREE.Mesh(merge(frame), paint({}, { rim: 0.4 })); F.castShadow = true; F.receiveShadow = true; root.add(F);
  return tiles;
}

export function buildForest(g: Ground, detail: number, reduced = false): Forest {
  const root = new THREE.Group(), r = rng(606), caps = new Map<string, Cap>(), capPaint = paint({ standard: true, roughness: .49 }, {
    glow: true, rim: .58, vertexHead: "varying vec3 vCap;", vertex: "vCap=position;",
    fragmentHead: `varying vec3 vCap; ${NOISE}`,
    color: `
      vec2 u=vCap.xz+vCap.y*.37;
      float grain=fbm(u*6.)*.66+vnoise(u*42.)*.34;
      float stem=vnoise(vCap.xz*24.+.7*vCap.y);
      diffuseColor.rgb*=mix(.71+.41*stem,.74+.53*grain,smoothstep(-.65,-.16,vCap.y));
    `,
  });
  trees(root, g, detail); boulders(root, g); flowers(root, g, detail); root.add(reeds(g));
  if (!reduced) root.add(leafFall(g, detail));
  const lamps = props(root, g);
  for (const m of MUSHROOMS) {
    const mesh = new THREE.Mesh(mushroom(r, { ...m, tall: m.top - g.terrain(m.x, m.z) + 0.4 }), capPaint), group = new THREE.Group();
    mesh.castShadow = true; mesh.receiveShadow = true; group.position.set(m.x, m.top, m.z); group.rotation.y = r() * 6; group.add(mesh); root.add(group); caps.set(m.id, { def: m, group, squash: 0, grow: 1 });
  }
  const B = bridge(root, g), doors = gates(root, g), tiles = board(root), king = ruin(root);
  const veils = Object.fromEntries(GATES.map((x) => { const m = veil(g, FENCE_LINES[x.id]); root.add(m); return [x.id, m]; })) as Forest["veils"];
  // Øya med en liten palmebusk av bregner, og vannliljene.
  const isle = new THREE.Mesh(merge([tint(at(lump(r, 2, 0.18), 27.5, -1.15, 4.4, 0, 0, 0, [2.85, 1.5, 2.85]), (p) => (p.y > 0 ? mixed(0x7cc04a, 0xa6d957, r()) : mixed(0xe2cf98, 0xa89572, -p.y)))]), paint({}, { rim: 0.4 })); isle.receiveShadow = true; isle.castShadow = true; root.add(isle);
  const pad = () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.absarc(0, 0, 1.35, 0.25, 6.03, false); s.closePath(); const q = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.06, bevelSegments: 1, curveSegments: 22 }); q.rotateX(-Math.PI / 2); return merge([tint(q, (p) => mixed(0x4fb85a, 0xa4e06a, Math.hypot(p.x, p.z) / 1.4), 0), ...Array.from({ length: 7 }, (_, i) => { const e = new THREE.SphereGeometry(0.2, 7, 5); e.scale(0.55, 0.45, 1.4); e.translate(0, 0.02, 0.2); e.rotateX(-0.55); e.rotateY((i / 7) * 6.283); return tint(e.translate(0.75, 0.16, 0.5), 0xffb3d1, 0.25); })]); };
  const padPaint = paint({}, { glow: true, rim: 0.5 }), lilies = ["lily1", "lily2"].map((id) => { const mesh = new THREE.Mesh(pad(), padPaint); mesh.receiveShadow = true; mesh.castShadow = true; root.add(mesh); return { id, mesh }; });
  const still: Parameters<typeof instanced>[2] = []; for (const p of [POND, POOL]) for (let i = 0; i < 6; i++) { const a = r() * 6.283, d = r.range(1.4, p.r - 0.7); still.push({ x: p.x + Math.sin(a) * d, y: p.level + 0.01, z: p.z + Math.cos(a) * d, ry: r() * 6, s: r.range(0.28, 0.5) }); } root.add(instanced(pad(), padPaint, still, false));
  // Hella fossen renner over.
  const shelf = new THREE.Mesh(merge([tint(at(lump(r, 2, 0.22), FALL.x, LEVELS.cliff - 1.15, -35.1, 0, 0, 0, [3.7, 0.95, 3.3]), (p) => mixed(0x8d8478, 0xcabb98, 0.5 + 0.5 * Math.sin(p.x * 3 + p.z * 2)))]), paint({ flatShading: true }, { rim: 0.3 })); shelf.castShadow = true; shelf.receiveShadow = true; root.add(shelf);
  // Lykta som starter lysløypa.
  const lantern = new THREE.Mesh(merge([tint(new THREE.CylinderGeometry(0.55, 0.7, 0.5, 8).translate(0, 0.25, 0), 0xb9ac8f, 0), tint(new THREE.CylinderGeometry(0.16, 0.22, 0.9, 7).translate(0, 0.9, 0), 0x8d8478, 0), tint(at(new THREE.OctahedronGeometry(0.42, 0), 0, 1.75, 0), 0x7df7ff, 1.3), tint(at(new THREE.TorusGeometry(0.58, 0.06, 6, 20), 0, 1.75, 0), 0xffc34d, 0.3)]), paint({}, { glow: true })); lantern.position.set(LANTERN.x, g.terrain(LANTERN.x, LANTERN.z), LANTERN.z); lantern.castShadow = true; root.add(lantern);
  return { root, caps, bridge: B, doors, veils, lilies, tiles, lamps, lantern, king };
}
