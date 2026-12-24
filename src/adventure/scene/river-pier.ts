import * as T from "three";
import { at, merge, rng, tint, slab, instanced, mixed, lump } from "./kit";
import { flames } from "./river-valley";
import { PIER } from "@/lib/river";
const { PI, cos, sin } = Math;
const deck = PIER.floor;
export function buildPier(scene: T.Scene) {
  const r = rng(118265),
    planks: T.BufferGeometry[] = [],
    bits: T.BufferGeometry[] = [];
  const mat = flames();
  const boxes: Parameters<typeof instanced>[2] = [];
  for (let j = 0; j < 31; j++) {
    const z = PIER.front + 0.155 + j * 0.35;
    const wood = r.pick([0x93583b, 0x955e48, 0x7e4f3a, 0x69413b, 0x976248]);
    planks.push(
      tint(
        at(
          slab(8 + r() * 0.13, 0.18, 0.338, 0.018),
          r.range(-0.05, 0.05),
          deck - 0.096,
          z,
          0,
          r.range(-0.001, 0.001),
        ),
        wood,
      ),
    );
    for (let k = 0; k < 12; k++) {
      const l = r.range(0.21, 2.7);
      boxes.push({
        x: r.range(-3.8 + l * 0.5, 3.8 - l * 0.5),
        y: deck - 0.004,
        z: z + r.range(-0.14, 0.14),
        s: [l, 0.004, r.range(0.004, 0.024)],
        ry: r.range(-0.009, 0.009),
        c: r.pick([0x503536, 0x6b4232, 0xb38158]),
      });
    }
    for (const x of [-3.49, -0.95, 0.95, 3.49])
      bits.push(
        tint(new T.CylinderGeometry(0.032, 0.037, 0.016, 7).translate(x, deck, z), 0x302234),
      );
  }
  for (const x of [-3.75, -1.25, 1.25, 3.75])
    planks.push(tint(slab(0.37, 0.4, 10.75).translate(x, deck - 0.33, 3.8), 0x3e2633));
  for (const side of [-1, 1]) {
    const x = 3.79 * side;
    for (let j = 0; j < 5; j++) {
      const z = -1.26 + j * 2.53;
      const postHeight = deck + 1.15;
      bits.push(
        tint(
          new T.CylinderGeometry(0.199, 0.253, postHeight + 0.5, 11).translate(
            x,
            postHeight / 2 - 0.25,
            z,
          ),
          0x59313a,
        ),
      );
      for (let k = 0; k < 3; k++)
        bits.push(
          tint(
            at(
              new T.TorusGeometry(0.211, 0.036, 5, 12),
              x,
              postHeight - 0.28 + 0.085 * k,
              z,
              PI / 2,
            ),
            0xb78c5e,
          ),
        );
      if (j < 4) {
        const rope = new T.CatmullRomCurve3(
          [0, 0.5, 1].map(
            (k) => new T.Vector3(x, postHeight - 0.26 - 0.29 * sin(PI * k), z + k * 2.53),
          ),
        );
        bits.push(tint(new T.TubeGeometry(rope, 12, 0.043, 6), 0xb58253));
      }
      if (j === 0 || j === 3) {
        bits.push(
          tint(
            new T.CylinderGeometry(0.24, 0.32, 0.21, 6).translate(x, postHeight + 0.1, z),
            0x463048,
          ),
          tint(
            new T.CylinderGeometry(0.202, 0.181, 0.423, 6).translate(x, postHeight + 0.41, z),
            0xffab36,
            3.2,
          ),
          tint(new T.ConeGeometry(0.373, 0.29, 6).translate(x, postHeight + 0.77, z), 0x244453),
          tint(
            new T.SphereGeometry(0.06, 6, 5).translate(x, postHeight + 0.946, z),
            0xfea948,
            1.26,
          ),
        );
        for (let k = 0; k < 6; k++)
          bits.push(
            tint(
              new T.CylinderGeometry(0.021, 0.024, 0.476, 5).translate(
                x + 0.19 * cos((k * PI) / 3),
                postHeight + 0.413,
                z + 0.19 * sin((k * PI) / 3),
              ),
              0x391f38,
            ),
          );
        const l = new T.PointLight(0xff9c41, 6.2, 5.8, 1.6);
        l.position.set(x, postHeight + 0.4, z);
        scene.add(l);
      }
    }
    // Bioluminescent caps on mossy islands of slate alongside the timber.
    for (let j = 0; j < 18; j++) {
      const z = r.range(-6, 12),
        x = side * r.range(6.36, 10.1),
        h = r.range(0.9, 2.76);
      bits.push(
        tint(at(lump(r, 1, 0.13), x, 0, z, 0, r() * 2, 0, [1.92, h, 2.14]), (p) =>
          mixed(0x252637, 0x046565, p.y / h),
        ),
      );
      for (let k = 0; k < 6; k++) {
        const X = x + r.range(-0.74, 0.74),
          Z = z + r.range(-0.8, 0.8),
          size = r.range(0.05, 0.236);
        bits.push(
          tint(
            new T.CylinderGeometry(size * 0.19, size * 0.26, size * 2, 6).translate(
              X,
              h + size * 0.15,
              Z,
            ),
            0x29808a,
            0.28,
          ),
          tint(
            at(new T.SphereGeometry(size, 8, 5), X, h + size * 1.18, Z, 0, 0, 0, [1, 0.77, 1]),
            r.pick([0x35d6f5, 0x6ec3ff, 0xad65e3]),
            0.84,
          ),
        );
      }
    }
  }
  // Inlaid compass rose at the end of the landing.
  for (const radius of [0.79, 0.91])
    bits.push(
      tint(
        at(new T.TorusGeometry(radius, 0.014, 5, 56), 0, deck + 0.012, 0.09, PI / 2),
        0xd58a4a,
        0.51,
      ),
    );
  for (let i = 0; i < 8; i++) {
    const ray = new T.ConeGeometry(0.101, i % 2 ? 0.46 : 0.88, 4);
    ray
      .rotateX(PI / 2)
      .translate(0, 0, i % 2 ? 0.32 : 0.48)
      .rotateY((i * PI) / 4)
      .scale(1, 0.088, 1)
      .translate(0, deck + 0.016, 0.09);
    bits.push(tint(ray, i % 2 ? 0xffb842 : 0x58f5ff, 0.86));
  }
  scene.add(instanced(tint(new T.BoxGeometry(), 0xffffff), mat, boxes, false));
  scene.add(new T.Mesh(merge([...planks, ...bits]), mat));
}

// Soft lights use a single batch and stay small at a distance.
export function riverLights(scene: T.Scene, tick: T.IUniform<number>) {
  const r = rng(1307),
    xyz: number[] = [],
    colors: number[] = [];
  for (let j = 0; j < 970; j++) {
    xyz.push(r.range(-16, 16), r.range(0.3, 8), r.range(-177, 6));
    colors.push(...(j % 4 ? [0.12, 0.87, 1.02] : [1.6, 0.54, 0.09]));
  }
  const shape = new T.BufferGeometry();
  shape.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  shape.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    blending: T.AdditiveBlending,
    uniforms: { tick },
    vertexShader: `uniform float tick;varying vec3 vColor;
 void main(){ vec3 p=position;p.x+=.63*sin(tick*.71+p.z);p.y+=.47*sin(tick+p.x);vec4 mv=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*mv;gl_PointSize=clamp(136./max(1.,-mv.z),2.,23.);vColor=color*(.53+.47*sin(p.z*24.+1.4*tick));}`,
    fragmentShader: `varying vec3 vColor;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vColor,1.2*exp(-r*r*30.)+.29*max(0.,1.-r));}`,
  });
  scene.add(new T.Points(shape, mat));
}

export function buildWake(scene: T.Scene) {
  const beast = new T.Group(),
    fin: T.BufferGeometry[] = [];
  for (let i = 0; i < 15; i++) {
    const k = i / 14,
      x = 9 * (k - 0.5),
      y = -0.41 + sin(k * PI) * 0.49;
    fin.push(
      tint(at(new T.SphereGeometry(0.68, 10, 6), x, y, 0, 0, 0, 0, [1.06, 0.67, 0.81]), 0x191339),
    );
    fin.push(
      tint(
        at(new T.ConeGeometry(0.29, 0.73 + 0.45 * sin(k * PI), 5), x, y + 0.49, 0, 0, 0, 0.49),
        0x1d3456,
      ),
    );
    fin.push(tint(new T.OctahedronGeometry(0.073).translate(x, y + 0.39, 0.39), 0x0ff4ff, 1.16));
  }
  beast.add(new T.Mesh(merge(fin), flames()));
  const wake = new T.Group();
  for (let i = 0; i < 3; i++) {
    const ring = new T.Mesh(
      new T.TorusGeometry(1, 0.015, 5, 64),
      new T.MeshBasicMaterial({ color: 0x85f7ff, transparent: true, opacity: 0.7 }),
    );
    ring.rotation.x = -PI / 2;
    wake.add(ring);
  }
  scene.add(beast, wake);
  return { beast, wake };
}
