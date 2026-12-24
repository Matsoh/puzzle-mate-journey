import * as T from "three";
import { at, instanced, lump, merge, mixed, NOISE, paint, rng, slab, tint, type Rng } from "./kit";

const { PI, sin, cos } = Math;
type Geometry = T.BufferGeometry;
type Copies = Parameters<typeof instanced>[2];
const rockColors = [0x445070, 0x4b5168, 0x383d5d, 0x414966, 0x2b3954];
const foliage = [0x175057, 0x24495c, 0x14525c, 0x133049, 0x345169];
export const flames = () => paint({ side: T.DoubleSide }, { glow: true, rim: 0.16 });

function spruce(seed: number) {
  const r = rng(seed),
    bits = [tint(new T.CylinderGeometry(0.019, 0.042, 0.86, 6).translate(0, 0.43, 0), 0x542e38)];
  for (let i = 0; i < 5; i++) {
    const radius = 0.24 - i * 0.037,
      h = 0.39 - i * 0.026;
    const part = new T.ConeGeometry(radius, h, 9, 1, true);
    const pos = part.attributes["position"]!;
    for (let k = 0; k < pos.count; k++)
      if (pos.getY(k) < 0) {
        const v = r.range(0.8, 1.16);
        pos.setXYZ(k, pos.getX(k) * v, pos.getY(k) + r.range(-0.069, 0.035), pos.getZ(k) * v);
      }
    bits.push(
      tint(part.rotateY(r() * 4).translate(0, 0.349 + i * 0.144, 0), (p) =>
        mixed(0x84949e, 0xffffff, p.y),
      ),
    );
  }
  return merge(bits);
}

// A distant silhouette of the next destination. Windows are part of one
// geometry, so even the battlements and hundreds of lit panes cost one draw.
function keep(scene: T.Scene, r: Rng) {
  const stone: Geometry[] = [],
    lights: Geometry[] = [];
  const tower = (x: number, z: number, y: number, h: number, rad: number, spire: boolean) => {
    const top = y + h;
    const ring = (Y: number, R: number, H: number, color: number) =>
      stone.push(tint(new T.CylinderGeometry(R, R * 0.97, H, 10).translate(x, Y, z), color));
    stone.push(
      tint(new T.CylinderGeometry(rad, rad * 1.21, h, 10, 3).translate(x, y + h / 2, z), (p, n) =>
        mixed(0x16132c, 0x554069, 0.4 + n.y * 0.28 + sin(p.y * 3) * 0.15),
      ),
    );
    ring(top - 0.55, rad * 1.22, 1.18, 0x373051);
    for (const k of [0.23, 0.6, 0.92]) ring(y + h * k, rad * 1.086, 0.24, 0x705270);
    for (let j = 0; j < 10; j++) {
      const a = ((j + 0.5) * PI) / 5;
      const block = (R: number, Y: number, w: number, H: number, d: number) =>
        at(new T.BoxGeometry(w, H, d), x + sin(a) * R, Y, z + cos(a) * R, 0, a);
      if (!spire) stone.push(tint(block(1.05 * rad, top + 0.52, rad * 0.41, 1.24, 0.61), 0x343155));
      for (let l = 1; l < h / 2.8; l++)
        if (r() > 0.32)
          lights.push(
            tint(
              block(rad * (1.17 - ((l * 2.8) / h) * 0.19), y + l * 2.8, rad * 0.14, 1.06, 0.2),
              r.pick([0xffb434, 0xff7a21, 0xffc570]),
              2.2,
            ),
          );
    }
    if (spire) {
      const peak = rad * 2.82;
      stone.push(
        tint(new T.ConeGeometry(rad * 1.38, peak, 10).translate(x, top + peak / 2, z), 0x2d1c48),
      );
      for (let i = 0; i < 4; i++)
        ring(top + peak * 0.21 * i, rad * (1.4 - 0.28 * i), 0.16, 0xb26a50);
      lights.push(
        tint(
          new T.OctahedronGeometry(rad * 0.15).translate(x, top + peak + 0.09, z),
          0xff9341,
          2.1,
        ),
      );
      if (rad > 2.5) {
        stone.push(
          tint(
            new T.CylinderGeometry(0.06, 0.1, 3.2, 6).translate(x, top + peak + 1.62, z),
            0xae693d,
          ),
        );
        const pennant = new T.BufferGeometry();
        pennant.setAttribute(
          "position",
          new T.Float32BufferAttribute(
            [x, top + peak + 3, z, x + 5, top + peak + 2.3, z, x, top + peak + 1.5, z],
            3,
          ),
        );
        stone.push(tint(pennant, 0xdc2a52, 0.32));
      }
    }
  };
  const land = new T.Group();
  const island = tint(at(lump(r, 2, 0.14), 0, 0.26, 0, 0, 0, 0, [23, 7, 14]), 0x252c48);
  stone.push(island, tint(slab(25, 11, 11).translate(1, 8, 0), 0x342940));
  for (let i = 0; i < 21; i++)
    stone.push(
      tint(new T.BoxGeometry(0.71, 1.3, 1.3).translate(i * 1.18 - 10.8, 13.9, 5.01), 0x2b243d),
    );
  for (const side of [-1, 1]) {
    tower(side * 12, 1, 2.3, 13.8, 2.49, true);
    tower(side * 16.8, 3, 0.1, 9.4, 2.35, false);
    tower(side * 4.4, 6.2, 2.3, 10.2, 1.68, false);
    tower(side * 7.1, -3, 9, r.range(9, 14), 1.96, true);
  }
  tower(0.7, -3, 9, 15.1, 3.46, true);
  tower(5.2, -3.2, 12, 9.2, 1.46, true);
  tower(-4.3, -1.3, 10, 11.7, 1.34, true);
  // The foot of the keep reaches the water with a lantern-lined stair.
  for (let step = 0; step < 14; step++) {
    const y = 5.1 - 0.38 * step,
      z = 8.5 + step * 0.66;
    stone.push(tint(new T.BoxGeometry(4.6, 0.52, 0.83).translate(0, y, z), 0x5a5678));
    if (step % 4 === 0)
      for (const side of [-1, 1]) {
        stone.push(
          tint(
            new T.CylinderGeometry(0.14, 0.23, 1.2, 6).translate(side * 2.22, y + 0.56, z),
            0x916567,
          ),
        );
        lights.push(
          tint(
            new T.SphereGeometry(0.19, 6, 4).translate(side * 2.22, y + 1.23, z),
            0xff833b,
            2.42,
          ),
        );
      }
  }
  stone.push(tint(new T.BoxGeometry(5.1, 6.1, 3).translate(0, 6.04, 6.6), 0x121227));
  lights.push(tint(new T.TorusGeometry(1.42, 0.16, 6, 26).translate(0, 11.09, 6.1), 0xff9742, 2.8));
  for (let i = -1; i < 2; i++)
    lights.push(tint(new T.BoxGeometry(0.48, 4, 1).translate(i * 0.93, 6, 8.24), 0xff8825, 1.5));
  land.add(new T.Mesh(merge(stone), flames()), new T.Mesh(merge(lights), flames()));
  land.position.set(4, 0, -104);
  scene.add(land);
}

function ropeBridge(x0: number, x1: number, z: number, height: number) {
  const beams: Geometry[] = [];
  const level = (k: number) => height - 3.36 * sin(PI * k);
  for (let i = 0; i <= 36; i++) {
    const k = i / 36,
      x = x0 + (x1 - x0) * k,
      y = level(k);
    if ((i > 12 && i < 16) || i === 26 || i === 27) continue;
    beams.push(
      tint(
        at(
          new T.BoxGeometry((x1 - x0) / 39, 0.25, 2.2),
          x,
          y,
          z,
          i === 12 ? 1.26 : 0.05 * cos(i),
          0,
          -0.28 * cos(k * PI),
        ),
        0x713e31,
      ),
    );
    if (i % 2 === 0)
      for (const s of [-1, 1]) {
        beams.push(
          tint(new T.CylinderGeometry(0.06, 0.078, 2, 5).translate(x, y + 1, z + s), 0x6a4534),
        );
      }
    if (i % 6 === 0)
      beams.push(
        tint(new T.SphereGeometry(0.16, 6, 5).translate(x, y + 1.96, z + 1), 0xff9a32, 2.7),
      );
  }
  for (const s of [-1, 1])
    for (const rise of [0, 2]) {
      const path = new T.CatmullRomCurve3(
        Array.from(
          { length: 13 },
          (_, i) => new T.Vector3(x0 + ((x1 - x0) * i) / 12, level(i / 12) + rise, z + s),
        ),
      );
      beams.push(tint(new T.TubeGeometry(path, 30, 0.103, 5), 0x543134));
    }
  return new T.Mesh(merge(beams), flames());
}

export function valley(scene: T.Scene, tick: T.IUniform<number>) {
  const r = rng(518030);
  const cliff: Copies = [],
    pine: Copies = [],
    caps: Copies = [];
  const addFir = (x: number, y: number, z: number, size: number) => {
    pine.push({
      x,
      y,
      z,
      ry: r() * PI,
      s: [size * r.range(0.69, 1.13), size, size],
      c: r.pick(foliage),
    });
  };
  // Three ranges. Keep the valley open along the sightline from the pier to the castle.
  for (let i = 0; i < 58; i++) {
    const x = r.range(-220, 220),
      d = r.range(150, 247),
      h = r.range(14, 33) + Math.min(1, Math.abs(x) / 120) * 31;
    cliff.push({
      x,
      y: 2,
      z: -d,
      ry: r() * 3,
      s: [r.range(16, 54), h, r.range(21, 37)],
      c: r.pick(rockColors),
    });
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 54; i++) {
      const z = 22 - i * 3.12;
      const edge = 12.9 - z * 0.18 + 2.6 * sin(z * 0.139 + side);
      const high = 3 + Math.pow(sin(z * 0.081 + side), 2) * 4;
      for (let j = 0; j < 3; j++) {
        const x = side * (edge + j * 13 + r.range(2, 6)),
          y = j === 0 ? high : j === 1 ? r.range(8, 19) : r.range(20, 47);
        const width = r.range(5, 8) + j * 3;
        cliff.push({
          x,
          y: -1,
          z,
          ry: r() * 4,
          s: [width, y + 1, j * 3.5 + 6],
          c: r.pick(rockColors),
        });
        if (j < 2) {
          caps.push({ x, y: y * 0.72, z, s: [width * 0.79, y * 0.34, 5.8], c: r.pick(foliage) });
          for (let l = 0; l < 5; l++)
            addFir(
              x + r.range(-0.52, 0.52) * width,
              y * 0.66,
              z + r.range(-2.1, 2.1),
              r.range(3.8, 10),
            );
        }
      }
      // Fractured dark slate along the waterline.
      for (let n = 0; n < 4; n++) {
        const x = side * (edge + r.range(-2, 1.8));
        cliff.push({
          x,
          y: -0.5,
          z: z + r.range(-3, 3),
          ry: r() * PI,
          s: [r.range(1, 4), r.range(0.94, 3.3), r.range(2, 4)],
          c: r.pick(rockColors),
        });
      }
    }
  }
  const stone = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const waterfalls = [
    [-15, -24, 13, 4.1, 1],
    [22, -47, 18, 5.1, -1],
    [-28, -76, 25, 4, 1],
    [36, -91, 31, 6, -1],
  ] as const;
  const falls = new T.ShaderMaterial({
    uniforms: { tick },
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader:
      "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec2 v; uniform float tick;
   ${NOISE}
   void main(){
    float x=v.x+.022*sin(v.y*18.+tick*2.);
    float n=fbm(vec2(x*24.,v.y*3.+tick*2.34));
    float spume=smoothstep(.73,1.,1.-v.y);
    float edge=smoothstep(0.,.15,min(v.x,1.-v.x));
    vec3 col=mix(vec3(.012,.16,.25),vec3(.43,.98,1.24),n*n+.27*spume+.148*max(0.,sin(x*127.)));
    gl_FragColor=vec4(col,edge*(.43+.57*n)*smoothstep(.0,.069,v.y));}`,
  });
  const haze = new T.ShaderMaterial({
    uniforms: { tick },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader:
      "varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `uniform float tick; varying vec2 v;
  ${NOISE}
  void main(){float d=length((v-.5)*2.);float f=fbm(v*vec2(6.,3.)-vec2(.075,.11)*tick);
  gl_FragColor=vec4(.16,.37,.59,.56*(1.-smoothstep(.15,1.,d))*f);}`,
  });
  // Foam fans out from each fall, breaking into concentric ripples.
  const spray = new T.ShaderMaterial({
    uniforms: { tick },
    transparent: true,
    depthWrite: false,
    vertexShader:
      "varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `uniform float tick; varying vec2 v;
  ${NOISE}
  void main(){
    vec2 q=(v-.5)*2.;
    float r=length(q);
    float bubbles=fbm(q*vec2(18.,10.)+vec2(.5,-1.8)*tick);
    float s=r+.17*bubbles;
    float ripples=smoothstep(.79,1.,sin(36.*s-tick*4.));
    float alpha=(1.-smoothstep(.18,1.,r))*(.26+ripples*.6+bubbles*bubbles);
    gl_FragColor=vec4(mix(vec3(.04,.4,.62),vec3(.68,1.28,1.44),bubbles),alpha);
  }`,
  });
  for (const [x, z, h, w, side] of waterfalls) {
    for (let i = -4; i <= 4; i++) {
      const X = x + 0.75 * i * w;
      // Keep the ridge on its own bank and parallel to the lip of the falls.
      if (side * (X - x) > w * 0.8) continue;
      const Z = z - 4.05 - side * (X - x) * 0.535,
        H = h + 0.53 + Math.abs(i) * r.range(0.12, 0.84);
      cliff.push({ x: X, y: -1, z: Z, s: [w * 0.87, H, 4.25], c: r.pick(rockColors) });
      for (let k = 0; k < 5; k++)
        addFir(X + r.range(-1.35, 1.35), H * 0.71, Z + r.range(-1.2, 0), r.range(3, 7));
    }
    const lip = slab(w * 1.94, h, 3.6, 0.35)
      .translate(0, h * 0.49, -1.97)
      .rotateY(side * 0.49)
      .translate(x, 0, z);
    scene.add(
      new T.Mesh(
        tint(lip, (p, n) => mixed(0x242d4b, 0x496374, 0.4 + 0.31 * sin(p.y * 1.52) + 0.24 * n.y)),
        stone,
      ),
    );
    for (let i = 0; i < 3; i++) {
      const a = new T.Mesh(new T.PlaneGeometry(i === 0 ? w * 1.15 : w * 0.26, h, 8, 16), falls);
      const X = i === 0 ? x : x + (i === 1 ? -1 : 1) * w * 0.74;
      a.rotation.y = side * 0.49;
      a.position.set(X, h * 0.49, z - side * (X - x) * 0.535 + 1.26);
      // The stream curves out over the lip.
      const pos = a.geometry.attributes["position"]!;
      for (let k = 0; k < pos.count; k++) {
        const v = pos.getY(k) / h + 0.5;
        pos.setZ(k, 1.4 * Math.sqrt(Math.max(0, 1 - v)) - 1.45 * v ** 8);
      }
      scene.add(a);
    }
    const foam = new T.Mesh(new T.PlaneGeometry(2.9 * w, 1.6 * w), spray);
    foam.rotation.order = "YXZ";
    foam.rotation.set(-PI / 2, side * 0.49, 0);
    foam.position.set(x + side * 0.76, 0.055, z + 2.62);
    scene.add(foam);
    for (let j = 0; j < 5; j++) {
      const a = new T.Mesh(new T.PlaneGeometry(3.4 * w, 5.8), haze);
      a.position.set(x + r.range(-3, 3), 1, z + 2.5 + j * 0.61);
      a.rotation.y = side * 0.53;
      scene.add(a);
    }
  }
  // drifting mists, layered between shore and spires
  for (let i = 0; i < 22; i++) {
    const a = new T.Mesh(new T.PlaneGeometry(r.range(24, 71), r.range(3, 8)), haze);
    a.position.set(r.range(-34, 34), r.range(0.7, 5.2), r.range(-103, -22));
    scene.add(a);
  }
  scene.add(instanced(tint(lump(r, 1, 0.21), 0xffffff), stone, cliff, false));
  scene.add(instanced(tint(lump(r, 1, 0.15), 0xffffff), stone, caps, false));
  scene.add(
    instanced(
      spruce(9),
      new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
      pine,
      false,
    ),
  );
  scene.add(ropeBridge(-33, -8.2, -61, 10.1));
  const support = merge([
    tint(at(lump(r, 1, 0.14), -8.5, -0.8, -61, 0, 0, 0, [4.5, 10.9, 4.2]), 0x3a445c),
    tint(new T.CylinderGeometry(1.74, 2.4, 5.8, 8).translate(-8.5, 6.83, -61), 0x303751),
    tint(slab(4.4, 0.65, 4.2, 0.22).translate(-8.5, 9.71, -61), 0x64577a),
  ]);
  scene.add(new T.Mesh(support, stone));
  keep(scene, r);
}
