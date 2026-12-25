import * as T from "three";
import { clamp, DURATION, PIER, RiverJourney, smooth } from "@/lib/river";
import { LAST, riverFloor as H, riverX as X, blend, submerged } from "@/lib/river-path";
import { combatScene } from "./river-combat";
import { fieldMaterial } from "./river-craft";
import { riverDragon } from "./vargoth";
import { riverLoot } from "./river-loot";
import { trail } from "./river-trail";
import { harbour } from "./river-harbour";
import { wilds, grotto } from "./river-wilds";
import { ruins, storm, monuments, pinCenter } from "./river-ruins";
import { LEVELS } from "../gaffelskogen";
import { GATE_Z } from "./river-gate";
import { buildPier, buildWake, riverLights } from "./river-pier";
import { RiverSky } from "./river-sky";
import { valley } from "./river-valley";
import { littleKing } from "./royal";
import { paint } from "./kit";
import type { HeroLook, HeroRig } from "./hero";

const { sin, cos, PI } = Math;
const sunlight = new T.Color(0xffedc7);
const height = LEVELS.top;
const pos = new T.Vector3();
const aim = new T.Vector3();
const center = new T.Vector3();

// Fly back from the castle and descend onto the jetty. The last sample is
// exactly the follow camera, so handing control back never snaps the view.
const flight = new T.CatmullRomCurve3([
  new T.Vector3(-5, 29, -108),
  new T.Vector3(11, 26, -94),
  new T.Vector3(4, 19, -72),
  new T.Vector3(-2, 16, -53),
  new T.Vector3(1, 13, -36),
  new T.Vector3(2, 9, -20),
  new T.Vector3(-1, 6, -2),
  new T.Vector3(0, 4.05, 10.95),
]);
const focus = new T.CatmullRomCurve3([
  new T.Vector3(4, 25, -184),
  new T.Vector3(4, 19, -184),
  new T.Vector3(2, 12, -132),
  new T.Vector3(-3, 7, -88),
  new T.Vector3(4, 9, -78),
  new T.Vector3(3, 6, -61),
  new T.Vector3(0, 3, -32),
  new T.Vector3(0, 2.25, -8.65),
]);

export function approach(
  trip: RiverJourney,
  camera: T.PerspectiveCamera,
  body: HeroRig,
  glim: T.Group,
  friend: T.Mesh | null,
  dt: number,
  look: HeroLook,
) {
  const { chapter, elapsed: e, reduced } = trip;
  const walk = chapter === "cross" ? smooth(e / 2.26) : 0;
  const slide = reduced ? 0 : chapter === "little" ? smooth(e / DURATION.little) : 1;
  const pan = reduced
    ? 0
    : chapter === "mike"
      ? smooth(e / DURATION.mike)
      : chapter === "cross"
        ? 1
        : 0;
  const z = -70.5 - 6.34 * walk;
  const y = height + 1.33 * smooth((walk - 0.49) / 0.41) + 1.52 * walk ** 4;
  body.group.position.set(0, y, z);
  body.update(
    {
      vx: 0,
      vz: walk > 0 && walk < 1 ? -4 : 0,
      vy: 0,
      face: PI,
      grounded: true,
      jumping: 0,
      lifted: false,
      air: 0,
    },
    trip.time,
    dt,
    look,
  );
  if (friend) {
    friend.visible = true;
    friend.position.set(
      -1.27 + walk * 0.92,
      y + 0.18 + 0.28 * Math.abs(sin(trip.time * 3.6)),
      z - 0.31,
    );
    friend.rotation.y = PI * (chapter === "little" ? slide : 1);
  }
  glim.position.set(1 - walk, y + 1.51 + 0.16 * sin(trip.time * 3) + walk, z - 0.73);
  const go = reduced ? 0 : smooth((e - 0.17) / 2.37) * Number(chapter === "cross");
  const far = camera.aspect < 1 ? 3.25 : 0;
  camera.position.set(
    (-2.6 + 3.72 * slide - 1.12 * pan) * (1 - go),
    height + 1.54 + 2.02 * go,
    -63 - (slide + pan) * 0.48 + far - (13.26 + far) * go,
  );
  camera.lookAt(0, height + 2.13 + 1.59 * go, GATE_Z);
}

export class RiverStage {
  readonly scene = new T.Scene();
  private sky = new RiverSky(this.scene);
  private wake: ReturnType<typeof buildWake>;
  private pet = new T.Mesh(littleKing(0x3475cc), paint({}, { glow: true, rim: 0.4 }));
  private shade = new T.Mesh(
    new T.CircleGeometry(1, 26).rotateX(-PI / 2),
    new T.MeshBasicMaterial({
      color: 0x130e25,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
    }),
  );
  private prevYaw = 0;
  private prevPitch = 0;
  private quiet = false;
  private seals: ReturnType<typeof ruins>;
  private combat: ReturnType<typeof combatScene>;
  private stones: ReturnType<typeof trail>;
  private dragon = riverDragon(this.scene);
  private loot = riverLoot(this.scene);
  private skiff: (t: number) => void;
  private eyes: (t: number) => void;
  private cave: (t: number) => void;
  private lightning: (t: number, on: boolean) => number;
  private fog = new T.FogExp2(0x485e89, 0.005);
  private blue = new T.Color(0x485e89);
  private teal = new T.Color(0x00708c);
  private dusk = new T.Color(0x514678);
  private orb = new T.PointLight(0xffb349, 2, 6, 1.5);
  private daylight = new T.HemisphereLight(0xc3dfff, 0x796197, 1.43);
  constructor() {
    this.scene.fog = this.fog;
    this.scene.add(this.daylight);
    const moon = new T.DirectionalLight(0x96dfff, 2.14);
    moon.position.set(-30, 46, -29);
    this.scene.add(moon);
    valley(this.scene, this.sky.clock);
    this.sky.mirrorShore();
    this.combat = combatScene(this.scene);
    const material = fieldMaterial();
    this.stones = trail(this.scene, fieldMaterial(false));
    this.skiff = harbour(this.scene, material);
    this.eyes = wilds(this.scene, material);
    this.cave = grotto(this.scene, material);
    this.seals = ruins(this.scene, material);
    this.lightning = storm(this.scene);
    this.scene.add(this.orb);
    buildPier(this.scene);
    riverLights(this.scene, this.sky.clock);
    this.wake = buildWake(this.scene);
    this.pet.scale.setScalar(0.73);
    this.scene.add(this.pet, this.shade);
  }
  step(
    trip: RiverJourney,
    camera: T.PerspectiveCamera,
    body: HeroRig,
    glim: T.Group,
    dt: number,
    look: HeroLook,
  ) {
    if (body.group.parent !== this.scene) this.scene.add(body.group, glim);
    const { hero: h, yaw, pitch, time: t, glow } = trip;
    this.sky.clock.value = t * (trip.reduced ? 0.32 : 1);
    const d = trip.depth,
      y = H(d),
      clock = this.sky.clock.value;
    const below = submerged(d),
      gloom = blend(d, 106, 114) - blend(d, 124, 135);
    const daylight = (this.sky.dawn.value = clamp(
      this.sky.dawn.value + (trip.sunny ? 1 : -1) * dt * (trip.reduced ? 100 : 0.41),
    ));
    this.stones(
      trip.opening,
      trip.progress && !trip.peaceful ? (trip.progress.riverRunes ?? 0) >> 2 : 7,
      dt,
      trip.dragon?.phase === 2,
    );
    this.seals(trip.allies, trip.sunny);
    this.skiff(clock);
    this.eyes(clock);
    this.cave(clock);
    const flash = this.lightning(clock, gloom > 0.52 && !trip.reduced);
    this.fog.density = 0.005 + 0.048 * below + 0.022 * gloom;
    this.fog.color.copy(this.blue).lerp(this.teal, below).lerp(this.dusk, gloom);
    this.daylight.intensity = 1.43 - 0.41 * gloom + flash * 0.86;
    this.fog.density *= 1 - 0.76 * daylight;
    this.daylight.intensity += daylight * 1.51;
    this.daylight.color.setHex(0xc3dfff).lerp(sunlight, daylight);
    const lift = trip.dragon?.phase === 2 ? 0.42 : trip.boating ? 0.32 : 0;
    this.shade.position.set(h.x, y + 0.067 + lift, h.z);
    this.shade.scale.set(0.56, 1, 0.36);
    body.group.position.set(h.x, y + h.y + lift, h.z);
    body.update(
      {
        vx: h.vx,
        vz: h.vz,
        vy: h.vy,
        face: h.face,
        grounded: h.y === 0,
        jumping: +(h.y > 0),
        lifted: false,
        air: 0,
      },
      t,
      dt,
      look,
    );
    // Round the back of the player smoothly at the left rail.
    const turn = PI * smooth((X(d) - h.x - 1.64) / 1.45);
    this.pet.position.set(
      h.x - 1.09 * cos(turn),
      H(d - 0.46 - 0.69 * sin(turn)) + 0.07 + 0.28 * Math.abs(sin(t * 3.6)),
      Math.min(PIER.rear - 0.4, h.z + 0.46 + 0.69 * sin(turn)),
    );
    this.pet.rotation.y = PI + 0.46 * sin(t);
    const u = glow ? 1 - glow / 2.6 : 0,
      k = sin(u * PI);
    const onPier = d <= 2;
    const target = onPier ? 10.6 : Math.min(LAST, d + 6.2);
    const tx = onPier ? -0.58 : X(target) - 0.48;
    glim.position.set(
      T.MathUtils.lerp(h.x + 0.86, tx, k),
      T.MathUtils.lerp(y + 1.24 + 0.12 * sin(t * 3), onPier ? 0.18 : H(target) + 0.9, k ** 4) +
        1.4 * sin(2 * PI * u) ** 2,
      T.MathUtils.lerp(h.z - 0.36, -target, k),
    );
    // Trace the pin just in front of the statues so the light stays visible.
    if (trip.showingPin && glow > 0) {
      const toKnight = blend(u, 0.22, 0.56),
        toKing = blend(u, 0.6, 0.8);
      const fly = blend(u, 0, 0.22) - blend(u, 0.8, 1);
      center.copy(monuments.bishop).lerp(monuments.knight, toKnight).lerp(monuments.king, toKing);
      center.x -= 0.85;
      center.z += 0.72;
      center.y += 2.25 + toKing * 1.7;
      glim.position.lerp(center, fly);
    }
    this.orb.position.copy(glim.position);
    this.orb.intensity = 1.9 + (trip.showingPin ? 34 : 12) * k;
    glim.rotation.set(0, t * 2.1 + u * PI * 4, 0.12 * sin(t * 22));
    glim.scale.setScalar(1 + (trip.showingPin ? 1.45 : 0.45) * k);
    this.combat(trip, glim, this.orb, clock);
    this.loot(trip, clock, this.pet);
    this.dragon(trip, clock, glim, this.orb);
    this.sky.lamp.value.copy(glim.position);
    const { beast, wake } = this.wake;
    beast.visible = wake.visible = onPier && glow > 0;
    beast.position.set(17 * (u - 0.5), -1.39 + 1.29 * k, -11.8 + 0.7 * sin(u * PI * 2));
    beast.rotation.z = 0.13 * sin(t * 5);
    wake.position.set(-0.88, 0.046, -10.6);
    wake.children.forEach((m, i) => {
      const size = clamp((u - 0.24 - i * 0.085) * 1.82);
      m.scale.setScalar(0.11 + size * 4.9);
      m.visible = size > 0;
      (m as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>).material.opacity = 0.85 * (1 - size);
    });
    // Keep the character in the lower third so the distant keep stays in view.
    const narrow = camera.aspect < 1,
      dist = narrow ? 5.94 : 6.6;
    const active = blend(d, 0, 11);

    // Look along bends and turn towards the pinned knight at the overlook.
    const overlook = blend(d, 121, 130) - blend(d, 134, 145);
    const follow = dist - active * (0.42 + 1.12 * below) + (narrow ? 5 : 1.05) * overlook;
    const bend = trip.reduced ? 0 : Math.atan2(X(d) - X(d - follow), follow) * 0.84;
    const angle = T.MathUtils.lerp(bend, Math.atan2(pinCenter.x - h.x, -pinCenter.z - d), overlook);
    const fight = trip.fight;
    const turned = fight ? Math.atan2(X(fight.depth) - h.x, fight.depth - d) : angle;
    const focusEnemy = fight?.phase === "intro" && !trip.reduced ? smooth(fight.elapsed / 0.72) : 1;
    const turnYaw = yaw + T.MathUtils.lerp(angle, turned, focusEnemy);
    const back = d - follow * cos(turnYaw);
    const base = 2.79 + 0.48 * active + (narrow ? 2.25 : 0.52) * overlook;
    // Lift just enough to see down both ramps into the cave. At its lowest
    // point the normal camera sits inside the pocket, below the water ceiling.
    let camY = y + base - pitch * 3.2;
    for (let i = 1; i <= 6; i++) {
      const fraction = i / 6;
      camY = Math.max(camY, y + 1 + (H(d + (back - d) * fraction) - y - 0.36) / fraction);
    }
    const elev = Math.atan2(camY - y - 0.98, follow);
    const pitchDown = elev - (0.176 + 0.025 * active) - pitch * 0.28 + (fight ? 0.028 : 0);
    pos.set(h.x - follow * sin(turnYaw), camY, -back);
    aim.set(
      h.x + 13 * sin(turnYaw),
      camY - (follow + 13) * Math.tan(pitchDown),
      h.z - 13 * cos(turnYaw),
    );
    const p = clamp(trip.flight / (DURATION.flight + DURATION.title));
    if (!trip.reduced && p < 1) {
      const q = p * (1 + p - p * p);
      const follow = smooth((p - 0.78) / 0.22);
      pos.lerp(flight.getPoint(q, center), 1 - follow);
      aim.lerp(focus.getPoint(q, center), 1 - follow);
    }
    if (trip.dragon || (d >= 153 && d <= 160 && (!trip.sunny || trip.victory)) || trip.gate) {
      const gate = trip.gate;
      const x = trip.dragon ? X(156) : h.x;
      // Stay in front of the marble bishop at d=144, even at portrait aspect ratios.
      const distance = Math.min(narrow ? 9.2 : 8.3, d - 146.5);
      pos.set(x, y + (trip.dragon?.phase === 2 ? 6.2 : 4.5), h.z + distance);
      aim.set(x, y + (gate ? 2.43 : trip.dragon?.phase === 2 ? 1.98 : 2.49), h.z - 3.2);
    }
    camera.position.copy(pos);
    camera.lookAt(aim);
    this.quiet = trip.landed && !h.vx && !h.vz && yaw === this.prevYaw && pitch === this.prevPitch;
    this.prevYaw = yaw;
    this.prevPitch = pitch;
  }
  reflect(gl: T.WebGLRenderer, camera: T.PerspectiveCamera, time: number) {
    if (camera.position.y > 0) this.sky.reflect(gl, camera, time, this.quiet);
  }
  // The shared avatar and Glimt are reattached to the forest before disposal.
  dispose() {
    this.sky.dispose();
    const geometries = new Set<T.BufferGeometry>(),
      materials = new Set<T.Material>();
    this.scene.traverse((o) => {
      if (o instanceof T.InstancedMesh) o.dispose();
      if (o instanceof T.Mesh || o instanceof T.Points) {
        geometries.add(o.geometry);
        for (const m of [o.material].flat()) materials.add(m);
      }
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  }
}
