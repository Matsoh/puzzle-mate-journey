import * as T from "three";
import type { RiverJourney } from "@/lib/river";
import {
  GUARDS,
  freed,
  riverX as X,
  riverFloor as H,
  clamp,
  blend,
  smooth,
} from "@/lib/river-path";
import { riverBeasts } from "./river-beasts";
import { Craft, ice, gold } from "./river-craft";
import { rng, paint } from "./kit";
import type { Mark } from "@/lib/river-guards";
const { sin, cos, PI } = Math;

// Match the surface of the bridge, not a flat billboard. The outer band stays
// fixed and the shrinking inner ring shows the time remaining before impact.
function marker(scene: T.Scene) {
  const shape = new T.RingGeometry(0.938, 1, 48).rotateX(-PI / 2);
  const mat = new T.MeshBasicMaterial({
    color: 0xff3d4f,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
  });
  const band = new T.Mesh(shape, mat);
  const ring = new T.Mesh(shape.clone(), mat);
  const field = new T.Mesh(
    new T.CircleGeometry(1, 48).rotateX(-PI / 2),
    new T.MeshBasicMaterial({
      side: T.DoubleSide,
      color: 0xff2436,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    }),
  );
  const shot = new T.Mesh(new T.IcosahedronGeometry(0.37, 1), new T.MeshBasicMaterial());
  const cage = new T.Mesh(
    new T.TorusGeometry(0.51, 0.065, 5, 16),
    new T.MeshBasicMaterial({ color: 0xffe390 }),
  );
  shot.add(cage);
  const group = new T.Group();
  group.add(field, band, ring, shot);
  scene.add(group);
  function place(g: T.BufferGeometry, m: Mark, size: number) {
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const angle = ((i % 49) / 48) * 2 * PI,
        scale = (i < 49 ? 0.938 : 1) * size;
      const d = m.d + sin(angle) * scale * m.rd;
      p.setXYZ(i, m.x + cos(angle) * m.rx * scale, H(d) + 0.092, -d);
    }
    p.needsUpdate = true;
  }
  // The moving world-space geometry has no static bounding sphere.
  band.frustumCulled = ring.frustumCulled = field.frustumCulled = false;
  return (m: Mark | undefined, origin: T.Vector3, magic: boolean, t: number, fly: number) => {
    group.visible = !!m;
    if (!m) return;
    const color = magic ? 0xdb59ff : 0xff3934;
    mat.color.setHex(color);
    field.material.color.copy(mat.color);
    field.material.opacity = 0.23 + 0.27 * t;
    place(shape, m, 1);
    place(ring.geometry, m, 1 - t);
    const arr = field.geometry.getAttribute("position");
    arr.setXYZ(0, m.x, H(m.d) + 0.073, -m.d);
    for (let i = 1; i < arr.count; i++) {
      const a = ((i - 1) * PI) / 24,
        d = m.d + sin(a) * m.rd;
      arr.setXYZ(i, m.x + m.rx * cos(a), H(d) + 0.073, -d);
    }
    arr.needsUpdate = true;
    shot.material.color.setHex(color);
    cage.material.color.setHex(magic ? 0xf8c4ff : 0xffd790);
    const k = fly;
    shot.position.set(
      origin.x + (m.x - origin.x) * k,
      origin.y + (H(m.d) + 0.14 - origin.y) * k + 1.23 * sin(PI * k),
      origin.z + (-m.d - origin.z) * k,
    );
    shot.scale.setScalar(0.14 + 0.98 * t);
    cage.rotation.set(4 * t, 7 * t, 3 * t);
  };
}

export function combatScene(scene: T.Scene) {
  const beasts = riverBeasts(scene),
    fields = [marker(scene), marker(scene)];
  const b = new Craft(rng(9918));
  for (let i = 0; i < 20; i++) {
    const a = (i * PI) / 10;
    b.gem(1.47 * cos(a), 1.47 * sin(a), 0, 0.077, 0.077, 0.077, ice, 1.2);
    if (i % 5 === 0) b.gem(1.65 * cos(a), 1.65 * sin(a), 0, 0.11, 0.21, 0.11, gold, 1.4);
  }
  b.ring(0, 0, 0, 1.31, 0.034, gold, 1.1);
  const seal = b.mesh(scene, paint({}, { glow: true }));
  const shield = new T.Mesh(
    new T.SphereGeometry(1.21, 14, 10),
    new T.MeshBasicMaterial({
      color: 0x52ecff,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: T.BackSide,
    }),
  );
  const rim = new T.Mesh(
    new T.TorusGeometry(1.16, 0.031, 5, 28),
    new T.MeshBasicMaterial({ color: 0x50fdff }),
  );
  rim.rotation.x = PI / 2;
  shield.add(rim);
  scene.add(shield);
  for (let i = 0; i < 25; i++) {
    const a = i * 2.4;
    b.gem(sin(a), cos(a), sin(a * 3), 0.052, 0.11, 0.052, i % 2 ? gold : ice, 1.86);
  }
  const sparks = b.mesh(scene, paint({}, { glow: true }));
  const origin = new T.Vector3();
  return (j: RiverJourney, glim: T.Group, lamp: T.PointLight, t: number) => {
    const f = j.fight,
      d = j.depth,
      h = j.hero;
    const charging = f?.phase === "warn";
    const released = (f?.phase === "hit" && !f.hp) || f?.phase === "free";
    const recoil = f?.phase === "hit" ? sin(PI * clamp(f.elapsed / 0.62)) : 0;
    for (const [i, { body, wings }] of beasts.entries()) {
      body.visible = false;
      if (!j.landed) continue;
      const g = GUARDS[i];
      if (!g) {
        if (i === 5 && d < 13) {
          body.visible = true;
          body.position.set(-2.03 + 0.21 * sin(t), 0.98 + 0.19 * cos(t * 2), -4.18);
          if (d > 3.7) {
            body.position.set(h.x + 0.89, H(d) + 0.61 + 0.14 * cos(3 * t), h.z + 0.88);
            body.rotation.y = PI;
          } else body.rotation.y = 0.34 + 0.18 * sin(t);
          body.scale.setScalar(0.86);
        } else if (i === 6 && d > 80 && d < 102) {
          body.visible = true;
          body.position.set(
            10.52 + 1.32 * sin(t * 0.85),
            -4.12 + 0.32 * cos(t),
            -97.42 + sin(t * 0.6),
          );
          body.rotation.y = -0.3 + 0.3 * cos(t * 0.65);
        }
        continue;
      }
      if (i === j.friend && i !== f?.id) {
        body.visible = true;
        body.scale.setScalar(f ? 0.269 : 0.33);
        const follow = f ? 1.45 : 1.1;
        body.position.set(h.x + follow, H(d) + 0.18 + 0.13 * sin(t * 4), h.z + (f ? 0.24 : 0.58));
        body.rotation.y = PI + 0.15 * sin(t * 2.7);
      } else if (
        !j.peaceful &&
        (i === f?.id || (!freed(j.allies, i) && d > g.start - 16 && d <= g.start))
      ) {
        const target = g.start + 7,
          active = f?.id === i;
        const rise = active ? 1 : blend(d, g.start - 16, g.start - 9);
        const lunge = active && charging ? sin(PI * f.flight * 0.87) : 0;
        const hover =
          i === 2 ? 0.91 + 1.4 * (1 - lunge) + sin(t * 3.6) * 0.17 : i === 0 ? 1.37 * lunge : 0;
        const pursuit = i === 3 && !active ? blend(d, g.start - 13, g.start - 2) * 3 : 0;
        const chase = target - pursuit - (i === 3 ? 3.6 : i === 2 || i === 0 ? 2.65 : 1.3) * lunge;
        body.visible = true;
        const x = X(chase) + (h.x - X(chase)) * 0.72 * lunge;
        body.position.set(
          x,
          H(chase) + hover + 0.04 + 0.08 * Math.abs(sin(2.1 * t)) + 0.35 * recoil,
          -chase - 0.48 * recoil,
        );
        body.rotation.y = Math.atan2(h.x - x, target - d);
        body.rotation.x = -recoil * 0.29 + (active && charging ? 0.21 * f.flight : 0);
        body.scale.setScalar((i === 1 || i === 3 ? 1.29 : 1.08) * rise * (1 + 0.028 * sin(t * 4)));
        if (active) {
          origin.copy(body.position);
          origin.y += 1.69;
        }
      }
      for (const wing of wings) wing.rotation.z = wing.scale.x * (0.23 + 0.48 * sin(t * 8));
    }
    const progress = charging ? clamp(f.elapsed / f.warning) : 0;
    fields.forEach((draw, i) =>
      draw(
        charging ? f.marks[i] : undefined,
        origin,
        !!f?.magic,
        progress,
        charging ? f.flight : 0,
      ),
    );
    seal.visible = f?.phase === "open" || f?.phase === "cast" || released;
    shield.visible = !!f?.shield || j.blessing;
    shield.position.set(h.x, H(d) + h.y + 1, h.z);
    sparks.visible = f?.phase === "hit";
    if (!f) return;
    sparks.position.copy(origin);
    sparks.scale.setScalar(1 + f.elapsed * 2.1);
    sparks.rotation.z = f.elapsed * 2;
    seal.position.copy(origin);
    seal.position.z += 1.09;
    seal.rotation.z = t * 0.67;
    seal.scale.setScalar((released ? 1.42 : 1.19) + 0.06 * sin(t * 6));
    if (f.phase === "cast") {
      const k = clamp(f.elapsed / 0.54);
      glim.position.lerp(origin, smooth(k));
      glim.position.y += 1.15 * sin(PI * k);
      glim.scale.setScalar((f.power > 1 ? 2.66 : 1.9) + sin(k * PI));
      lamp.position.copy(glim.position);
      lamp.intensity = 24;
    } else if (f.phase === "open") {
      glim.scale.setScalar(f.power > 1 ? 2.2 : 1.31);
    }
  };
}
