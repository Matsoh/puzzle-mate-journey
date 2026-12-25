import * as T from "three";
import type { RiverJourney } from "@/lib/river";
import { riverFloor as H, riverX as X, clamp, smooth, blend } from "@/lib/river-path";
import { hasRune } from "@/lib/river-quests";
import { ARENA_D as D, RAFT_GAP, SCALE_X } from "@/lib/vargoth";
import { Craft, ice, brass, gold } from "./river-craft";
import { at, paint, rng } from "./kit";

const { sin, cos, PI } = Math;
const sea = 0x15536a,
  night = 0x08132b,
  plate = 0x233553,
  teeth = 0xffddaa;
const here = X(D),
  base = H(D);
const sides = [-1, 1];
export function makeDragon(parent: T.Object3D, mat: T.Material) {
  const root = new T.Group();
  root.name = "Vargoth";
  parent.add(root);
  const b = new Craft(rng(314));
  function oval(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    c: number,
    r = 0,
    light = 0,
  ) {
    b.add(at(new T.SphereGeometry(1, 16, 10), x, y, z, 0, 0, r, [w, h, l]), c, light);
  }
  // Crown, swept horns, paired ear fins and cheek armour.
  oval(0, 0.26, -0.21, 1.54, 1.31, 1.37, sea);
  oval(0, 0.33, 0.38, 1.29, 1.08, 1.22, plate);
  oval(0, -0.07, 1.08, 0.78, 0.65, 0.91, sea);
  oval(0, -0.39, 1.68, 0.98, 0.51, 0.77, 0x196679);
  oval(0, -0.82, 1.44, 0.9, 0.19, 0.84, night);
  for (const s of sides) {
    for (let i = 0; i < 5; i++) {
      const y = 0.81 - 0.38 * i;
      const x = 1.29 * s;
      b.rod(
        [x, y, -0.08],
        [(2.86 - i * 0.18) * s, y + 1.02 - i * 0.23, -1.35],
        0.47,
        0x183959,
        0,
        0.018,
      );
      b.rod(
        [x, y + 0.21, 0.02],
        [(2.78 - i * 0.18) * s, y + 1.04 - i * 0.23, -1.27],
        0.085,
        ice,
        0.42,
        0.005,
      );
      b.gem(1.23 * s, y, 0.34, 0.47, 0.34, 0.54, i % 2 ? sea : plate, 0.08, 1);
    }
    b.rod([0.94 * s, 0.97, -0.37], [1.78 * s, 2.17, -1.02], 0.43, night, 0, 0.21, 10);
    b.rod([1.78 * s, 2.17, -1.02], [2.36 * s, 2.91, -2.08], 0.213, 0xad8868, 0.18, 0.01, 10);
    for (let i = 1; i < 5; i++) {
      const k = i * 0.16;
      b.rod(
        [(0.94 + 0.84 * k) * s, 0.97 + 1.2 * k, -0.37 - 0.65 * k],
        [(0.98 + 0.84 * k) * s, 1.03 + 1.2 * k, -0.4 - 0.65 * k],
        0.462 - 0.23 * k,
        brass,
        0.26,
        0.445 - 0.23 * k,
        10,
      );
    }
    oval(0.84 * s, 0.36, 1.11, 0.58, 0.43, 0.255, night, 0.32 * s);
    oval(0.84 * s, 0.34, 1.24, 0.41, 0.244, 0.17, ice, 0.34 * s, 2.55);
    oval(0.8 * s, 0.35, 1.413, 0.055, 0.193, 0.04, night, 0.12 * s);
    oval(0.7 * s, 0.43, 1.44, 0.05, 0.06, 0.03, 0xffffff, 0, 3);
    oval(0.92 * s, 0.76, 1.09, 0.8, 0.215, 0.37, 0x274d67, 0.41 * s);
    b.rod([0.35 * s, 0.48, 1.45], [1.49 * s, 1.04, 1.08], 0.095, brass, 0.42, 0.058);
    oval(0.49 * s, -0.25, 2.22, 0.213, 0.14, 0.108, night, s * 0.33);
    b.line(
      [
        [0.76 * s, -0.39, 2.1],
        [1.32 * s, -0.23, 1.96],
        [2.21 * s, -0.61, 1.43],
        [2.8 * s, -0.18, 0.43],
      ],
      0.044,
      0xffba58,
      0.64,
    );
    for (let i = 0; i < 5; i++) {
      const x = (0.15 + i * 0.155) * s;
      const z = 2.17 - 0.74 * x * x;
      b.rod(
        [x, -0.74, z],
        [x * 0.98, -0.96 - (i === 3 ? 0.33 : 0.02), z + 0.082],
        i === 3 ? 0.141 : 0.08,
        teeth,
        0.22,
        0.006,
      );
    }
  }
  b.round(0, 1.47, -0.19, 1.18, 1.03, 0.56, night, 0, 12);
  b.round(0, 1.3, -0.19, 1.14, 1.12, 0.095, brass, 0.31, 12);
  for (let i = 0; i < 9; i++) {
    const a = (i * 2 * PI) / 9,
      x = sin(a),
      z = cos(a);
    b.rod(
      [x, 1.63, z - 0.19],
      [x * 1.27, 2.34 + (i === 0 ? 0.55 : 0.19 * cos(i * 2.5)), z * 1.27 - 0.19],
      0.315,
      0x12192b,
      0,
      0.016,
      5,
    );
    b.gem(x * 1.15, 1.66, z * 1.15 - 0.19, 0.112, 0.21, 0.12, i === 0 ? gold : ice, 1.55);
  }
  for (let i = 0; i < 4; i++)
    b.gem(
      0,
      1.11 - i * 0.24,
      1.19 + i * 0.13,
      0.37 - 0.055 * i,
      0.28,
      0.18,
      i === 0 ? ice : 0x249090,
      0.55,
      1,
    );
  const head = b.mesh(root, mat);
  // Lower jaw pivots at the hinge behind the fangs.
  oval(0, -0.13, 0.92, 0.94, 0.33, 1.08, plate);
  oval(0, 0.03, 0.98, 0.77, 0.21, 0.86, 0x6b2143);
  for (const s of sides)
    for (let i = 0; i < 4; i++)
      b.rod(
        [s * (0.21 + 0.18 * i), 0, 1.75 - i * 0.18],
        [s * (0.21 + 0.18 * i), 0.27, 1.75 - i * 0.18],
        0.098,
        teeth,
        0.16,
        0.004,
      );
  const jaw = b.mesh(head, mat);
  jaw.position.set(0, -0.98, 0.31);
  // Articulated neck. All segments share one geometry and shader.
  b.gem(0, 0, 0, 1.2, 0.91, 1.07, sea, 0.04, 1);
  b.gem(0, 0, 0.63, 0.94, 0.59, 0.54, 0x448c91, 0.14, 1);
  b.rod([0, 0.22, -0.68], [0, 1.1, -1.74], 0.48, 0x23939e, 0.52, 0.01);
  for (const s of sides) {
    b.rod([0, -0.34, 1.06], [s * 0.92, 0.1, 0.57], 0.057, brass, 0.27);
    b.gem(s * 0.94, 0.12, 0.26, 0.48, 0.51, 0.64, plate, 0.11);
  }
  const geometry = b.geometry();
  const spine = new T.InstancedMesh(geometry, mat, 19);
  spine.frustumCulled = false;
  root.add(spine);
  return { root, head, jaw, spine, geometry };
}

export function riverDragon(scene: T.Scene) {
  const mat = paint({ side: T.DoubleSide }, { glow: true, rim: 0.56, fill: 0.3 });
  const { root, head, jaw, spine } = makeDragon(scene, mat);
  const b = new Craft(rng(157));
  const temp = new T.Object3D(),
    mouth = new T.Vector3(),
    end = new T.Vector3(),
    axis = new T.Vector3(0, 1, 0);
  b.gem(0, 0, 0, 0.56, 0.79, 0.24, gold, 2.3, 1);
  b.ring(0, 0, 0, 0.84, 0.064, 0xffdf6e, 1.95);
  const scale = b.mesh(root, mat);
  const rafts = [-1, 0, 1].map((lane) => {
    b.round(0, -0.29, 0, 0.99, 0.81, 0.55, plate, 0.04, 8);
    b.round(0, -0.09, 0, 1.01, 1, 0.13, brass, 0.31, 8);
    b.ring(0, 0.01, 0, 0.76, 0.05, ice, 0.51, true);
    const m = b.mesh(scene, mat);
    m.position.set(here + RAFT_GAP * lane, base, -D);
    return m;
  });
  const bindings = [0, 1, 2].map((n) => {
    const a = (n * PI * 2) / 3;
    for (let k = 0; k < 18; k++) {
      const u = k / 17;
      const length = 0.38 + u * 3.96;
      b.add(
        at(
          new T.TorusGeometry(0.097, 0.028, 5, 10),
          length * sin(a),
          0.76 + 0.69 * u - 0.45 * sin(PI * u),
          length * cos(a),
          PI / 2 - 0.25 + u * 0.52,
          a,
          k % 2 ? 0 : PI / 2,
          [1, 1.68, 1],
        ),
        k % 2 ? 0xb757f7 : 0xff994c,
        0.79,
      );
    }
    b.ring(0, 0.48 + n * 0.26, 0, 0.64, 0.045, 0xb757f7, 1, true);
    return b.mesh(scene, mat);
  });
  const hazard = new T.Mesh(
    new T.PlaneGeometry(2.62, 3.95).rotateX(-PI / 2),
    new T.MeshBasicMaterial({
      color: 0xff3649,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
  );
  const target = new T.Mesh(
    new T.RingGeometry(0.59, 0.82, 28).rotateX(-PI / 2),
    new T.MeshBasicMaterial({ color: 0xffcf48, side: T.DoubleSide }),
  );
  const beam = new T.Mesh(
    new T.CylinderGeometry(0.17, 0.46, 1, 12),
    new T.MeshBasicMaterial({ color: 0x72f6ff, transparent: true, opacity: 0.78 }),
  );
  scene.add(hazard, target, beam);
  for (let i = 0; i < 45; i++)
    b.gem(sin(i * 3.8) * 0.37, cos(i * 3.8) * 0.37, i / 45, 0.072, 0.071, 0.08, ice, 1.9);
  const foam = b.mesh(scene, mat);
  b.ring(0, 0, 0, 2.96, 0.146, brass, 0.75, false, 48);
  b.ring(0, 0, 0, 2.71, 0.048, ice, 2, false, 48);
  for (let i = 0; i < 16; i++)
    b.gem(2.89 * sin((i * PI) / 8), 2.89 * cos((i * PI) / 8), 0.12, 0.12, 0.18, 0.12, ice, 1.58);
  const arch = b.mesh(scene, mat);
  arch.position.set(4, 10.52, -169.6);
  const portal = new T.Mesh(
    new T.CircleGeometry(2.7, 48),
    new T.ShaderMaterial({
      uniforms: { clock: { value: 0 } },
      vertexShader:
        "varying vec2 p;void main(){p=position.xy/2.7;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec2 p;uniform float clock;
    void main(){float r=length(p);float lane=1.-smoothstep(.0,.014,abs(p.x)-max(.012,-p.y*.48));
    vec3 sky=mix(vec3(1.,.63,.26),vec3(.058,.34,.95),smoothstep(-.2,.69,p.y));
    float hills=step(p.y,-.11+.06*sin(p.x*16.)+.19*abs(p.x));
    vec3 c=mix(sky,vec3(.061,.27,.25),hills);
    float halo=sin(r*34.-clock*2.+sin(atan(p.y,p.x)*5.));
    c+=vec3(1.,.68,.25)*(lane*step(p.y,-.12)*(.51+.26*sin(45.*p.y+clock*2.))+pow(r,5.)*(1.+.28*halo)+1.3*exp(-10.*length(p-vec2(.0,.03))));
    gl_FragColor=vec4(c,1.);}`,
    }),
  );
  portal.position.copy(arch.position);
  scene.add(portal);

  return (j: RiverJourney, t: number, glim: T.Group, lamp: T.PointLight) => {
    const f = j.dragon,
      d = j.depth,
      h = j.hero;
    bindings.forEach((m, n) => {
      m.visible =
        j.progress?.vargothPhase === 3 &&
        j.bank === 6 &&
        !j.peaceful &&
        !hasRune(j.progress, 7 + n);
      m.position.set(h.x, H(d) + 0.04 * sin(2 * t + n), h.z);
    });
    portal.visible = arch.visible = j.sunny;
    portal.material.uniforms["clock"]!.value = t;
    arch.rotation.z = t * 0.12;
    const arena = !!f || (d >= 151 && (!j.sunny || j.victory));
    const swimming = !arena && d > 103 && d < 151;
    root.visible = arena || swimming;
    hazard.visible = beam.visible = foam.visible = target.visible = scale.visible = false;
    rafts.forEach((r, i) => {
      r.visible = f?.phase === 2;
      r.position.y =
        base +
        0.42 -
        (f?.mode === "jump" && f.lane === i - 1 ? 1.12 * smooth((f.fraction - 0.67) / 0.33) : 0);
    });
    if (!root.visible) return;
    const swim = t * 0.48;
    root.position.set(
      arena ? here : 10 + sin(swim) * 9,
      arena ? base : 0,
      arena ? -164 : -141 + cos(swim) * 6,
    );
    root.rotation.y = arena ? 0 : swim + PI / 2;
    const rise = arena ? 1 : clamp(0.25 + 0.62 * cos(swim * 2));
    const crown = 5.36 * rise + 0.19 * sin(1.94 * t) - (j.victory ? 1.01 : 0);
    head.position.set(0.43 * sin(t * 0.89), crown, 0.96 + 0.12 * cos(t));
    head.rotation.set(0.19 + 0.05 * sin(t * 1.41), 0.22 * clamp(h.x - here, -1, 1), 0.045 * sin(t));
    jaw.rotation.x = 0.19 + 0.08 * sin(t * 2) + (f?.mode === "fire" ? f.fraction * 0.62 : 0);
    for (let i = 0; i < spine.count; i++) {
      const k = i / 18;
      temp.position.set(
        0.42 * sin(t * 0.89 - k * 4) + smooth(k * 2.8) * 6.3 * sin(6 * k + swim),
        i < 7 ? crown - 0.76 - i * 0.65 : -0.45 + sin(13 * k - t * 0.92) * 0.89,
        0.53 - i * 0.68,
      );
      temp.scale.setScalar((1.16 + 0.08 * sin(i)) * (1 - 0.89 * k * k));
      temp.rotation.set(0.24 - 0.89 * k, 0.15 * sin(i - t), 0);
      temp.updateMatrix();
      spine.setMatrixAt(i, temp.matrix);
    }
    spine.instanceMatrix.needsUpdate = true;
    if (!f) return;
    const spot = f.phase === 1 ? f.target * SCALE_X : f.target * RAFT_GAP;
    target.visible = f.exposed || f.mode === "jump";
    target.position.set(here + spot, base + (f.phase === 2 ? 0.48 : 0.13), -D);
    target.scale.setScalar(1 + 0.08 * sin(9 * t));
    scale.visible = f.exposed;
    scale.position.set(spot, crown - 1.18, 2.42);
    scale.rotation.y = 0.24 * sin(t * 3);
    if (f.mode === "cast") {
      end.copy(root.position).add(scale.position);
      const u = clamp(f.elapsed / 0.58);
      glim.position.set(h.x, base + 1.32, -D).lerp(end, u);
      glim.position.y += sin(u * PI) * 1.37;
      glim.scale.setScalar(2.2 + u * 1.6);
      lamp.position.copy(glim.position);
      lamp.intensity = 47;
    }
    if (f.mode === "fire") {
      hazard.visible = true;
      hazard.position.set(here + f.aim, base + 0.19, -D);
      hazard.material.opacity = 0.28 + f.fraction * 0.48;
      const k = blend(f.fraction, 0.36, 1);
      if (k > 0) {
        beam.visible = foam.visible = true;
        mouth.copy(root.position).add(head.position);
        mouth.y -= 1.21;
        mouth.z += 1.94;
        end.set(here + f.aim, base + 0.55, -D).lerp(mouth, 1 - k);
        beam.position.lerpVectors(mouth, end, 0.5);
        beam.scale.y = mouth.distanceTo(end);
        beam.quaternion.setFromUnitVectors(axis, temp.position.subVectors(mouth, end).normalize());
        foam.position.copy(mouth);
        foam.lookAt(end);
        foam.scale.z = beam.scale.y;
      }
    }
  };
}
