import * as T from "three";
import { ARENA, LEVELS } from "../gaffelskogen";
import { projectile, width, type KingFight, type Kind } from "@/lib/king";
import { at, merge, tint, paint, pieceGeometry, knightGeometry } from "./kit";
import { crownGeometry, littleKing } from "./royal";
import type { Particles } from "./particles";

const Y = LEVELS.top,
  Z = ARENA.z;
const sat = (x: number) => Math.max(0, Math.min(1, x));
const { sin, cos, PI } = Math;
const flat = (color: number, opacity = 1) =>
  new T.MeshBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity === 1,
    side: T.DoubleSide,
  });
const lit = () => paint({ side: T.DoubleSide }, { glow: true, rim: 0.7 });
const hoop = (size: number, color: number, thickness = 0.045) => {
  const m = new T.Mesh(new T.TorusGeometry(size, thickness, 6, 52), flat(color));
  m.rotation.x = PI / 2;
  return m;
};

function lane() {
  const group = new T.Group();
  const warning = new T.Mesh(new T.PlaneGeometry(1, 1), flat(0xf21844, 0.78));
  warning.rotation.x = -PI / 2;
  const arrow = new T.Mesh(new T.ConeGeometry(0.28, 0.6, 3), flat(0xffecb3));
  arrow.rotation.x = PI / 2;
  const edges = [-1, 1].map((side) => {
    const m = new T.Mesh(new T.BoxGeometry(0.049, 0.027, 1), flat(0xffab6c));
    m.position.x = side * 0.5;
    return m;
  });
  group.add(warning, ...edges);
  const target = hoop(1, 0xff3355, 0.07);
  const dot = new T.Mesh(new T.CircleGeometry(1, 32), flat(0xff1d42, 0.53));
  target.add(dot);
  const base = hoop(0.55, 0xffcd88);
  const piece = new T.Mesh(new T.BufferGeometry(), lit());
  piece.castShadow = true;
  return { group, warning, arrow, target, base, piece };
}

// Local props sit on the actual checkered stone floor, in the forest's renderer.
// Keep geometry between attempts. The forest releases it when leaving the level.
export class KingStage {
  readonly root = new T.Group();
  private readonly lanes = [lane(), lane(), lane()];
  private readonly figures = new Map<Kind, T.BufferGeometry>();
  private readonly border = new T.Group();
  private readonly gate = new T.Group();
  private readonly crown = new T.Mesh(crownGeometry(), lit());
  private readonly prince = new T.Mesh(littleKing(0x3475cc), lit());
  private readonly sword = new T.Mesh(knightGeometry(0xfff6bb, 0xffb940, 1.1), lit());
  private readonly guard = new T.Mesh(new T.IcosahedronGeometry(1.09, 1), flat(0x76ffff, 0.19));
  private readonly seal = hoop(2.2, 0xffc254, 0.062);
  private readonly orbit = new T.Group();
  private readonly sprites = new T.Group();
  private readonly rubble = new T.Group();
  private readonly shards = new T.Group();
  private readonly light = new T.PointLight(0xff3820, 15, 9, 1.8);
  private old = "";
  constructor() {
    const r = this.root;
    r.position.set(0, Y, Z);
    for (const l of this.lanes) r.add(l.group, l.arrow, l.base, l.piece, l.target);
    r.add(
      this.border,
      this.gate,
      this.crown,
      this.prince,
      this.sword,
      this.guard,
      this.seal,
      this.orbit,
      this.sprites,
      this.rubble,
      this.shards,
      this.light,
    );
    const frame: T.BufferGeometry[] = [],
      bars: T.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
      frame.push(
        tint(
          new T.BoxGeometry(10.86, 0.08, 0.077).translate(0, 0.13, 1.8 + side * 3.6),
          0xffc247,
          0.72,
        ),
      );
      frame.push(
        tint(new T.BoxGeometry(0.077, 0.08, 7.2).translate(side * 5.4, 0.13, 1.8), 0xffc247, 0.72),
      );
      for (let i = 0; i < 5; i++) {
        const x = side * 5.4,
          z = i * 1.8 - 1.8;
        frame.push(tint(new T.OctahedronGeometry(0.136).translate(x, 0.21, z), 0x82f6ff, 0.49));
      }
    }
    this.border.add(new T.Mesh(merge(frame), lit()));
    for (let j = -8; j <= 8; j++) {
      const x = j * 0.67;
      bars.push(
        tint(new T.CylinderGeometry(0.058, 0.105, 1.52, 7).translate(x, 0.76, 0), 0x452044),
      );
      bars.push(tint(new T.OctahedronGeometry(0.19).translate(x, 1.59, 0), 0xf9ab44));
    }
    for (const y of [0.3, 1.21])
      bars.push(tint(new T.BoxGeometry(11.22, 0.15, 0.16).translate(0, y, 0), 0x885534));
    this.gate.add(new T.Mesh(merge(bars), lit()));
    const minion = littleKing(),
      mat = lit();
    for (let i = 0; i < 10; i++) this.sprites.add(new T.Mesh(minion, mat));
    const rock = new T.DodecahedronGeometry(0.23, 0),
      stone = new T.MeshLambertMaterial({ color: 0x84637a });
    const gold = new T.OctahedronGeometry(0.157),
      sparkle = flat(0xffd450);
    for (let i = 0; i < 22; i++) {
      this.rubble.add(new T.Mesh(rock, stone));
      this.shards.add(new T.Mesh(gold, sparkle));
    }
    for (let i = 0; i < 11; i++) this.orbit.add(new T.Mesh(gold, sparkle));
  }

  private model(kind: Kind) {
    let g = this.figures.get(kind);
    if (!g) {
      const col = 0x47175c,
        trim = 0xff9736;
      g =
        kind === "knight"
          ? knightGeometry(col, trim, 0.16)
          : kind === "spore"
            ? littleKing()
            : pieceGeometry(kind, col, trim, 0.17);
      this.figures.set(kind, g);
    }
    return g;
  }

  dispose() {
    this.figures.forEach((g) => g.dispose());
  }

  draw(
    b: KingFight,
    camera: T.PerspectiveCamera,
    king: T.Group,
    height: number,
    glim: T.Group,
    fx: Particles,
    reduced: boolean,
  ) {
    const { elapsed: e, mode, time: t, phase, hero: h } = b;
    const intro = mode === "intro",
      hit = mode === "hit",
      open = mode === "open";
    const finish = mode === "finish" || mode === "won";
    const shatter = !finish ? 0 : mode === "won" ? 1 : sat((e - 1.28) / 1.23);
    const k = intro ? sat(e / 2.1) : 1;
    const land = mode === "warning" && phase > 1 ? sin(PI * sat(e * 2)) : 0;
    const bx = b.kingX * (1 - shatter),
      bz = -5 - (1 - k) * 2 + shatter * 6.4;
    const by = (1 - k) * 1.43 + 1.32 * land + (finish ? sin(shatter * PI) * 2.22 : 0);
    const tall = (4.58 + 0.42 * (phase - 1)) * (1 - 0.818 * shatter);
    const s = tall / height,
      punch = hit ? sin(PI * sat(e * 1.74)) : 0;
    king.visible = shatter < 0.87;
    this.prince.visible = !king.visible;
    this.prince.position.set(bx, by + 0.16, bz);
    this.prince.scale.setScalar(0.68);
    this.prince.rotation.y = Math.atan2(h.x - bx, h.z - bz);
    king.position.set(bx, Y + by, Z + bz);
    king.rotation.set(
      0.22 * punch,
      shatter * PI * 4 + (1 - shatter) * Math.atan2(h.x - bx, h.z - bz),
      -0.12 * punch,
    );
    king.scale.set(s * (1 + 0.16 * punch), s * (1 + 0.016 * sin(3 * t) - 0.163 * punch), s);
    this.crown.visible = !shatter;
    this.crown.position.set(bx, by + tall + 0.21 + 0.065 * sin(t * 3), bz);
    this.crown.rotation.y = t * 0.65;
    this.crown.scale.setScalar(2.13);
    this.border.scale.x = width(phase) / 5.4;
    this.gate.position.set(0, 5.72 * (1 - sat(e / 2) ** 3) * (intro ? 1 : 0) - 2 * shatter, 7.75);
    this.light.position.set(bx, by + 2.4, bz + 2);
    this.light.color.setHex(open ? 0x45ffcb : 0xff424a);
    this.seal.position.set(bx, 0.16, bz);
    this.seal.material.color.setHex(open ? 0x57ffcb : 0xff8b41);
    this.seal.scale.setScalar((1 - shatter) * (0.91 + 0.05 * sin(t * 5)));
    this.orbit.visible = !finish;
    for (const [i, m] of this.orbit.children.entries()) {
      const a = (i * 2 * PI) / 11 + t * 0.85;
      m.position.set(bx + 2.15 * sin(a), 0.52 + 1.09 * (1 + sin(a + 1.15 * t)), bz + 2.15 * cos(a));
      m.rotation.set(a, t, 0);
      m.scale.setScalar(open ? 0.21 : 1);
    }
    this.sprites.children.forEach((m, i) => {
      const side = i % 2 ? 1 : -1;
      m.position.set(
        side * (width(phase) + 0.84),
        0.1 + (phase > 1 ? 0.46 * Math.abs(sin(2.53 * t + i)) : 0),
        Math.floor(i / 2) * 1.8 - 1.8,
      );
      m.rotation.y = -side * 0.97;
      m.scale.setScalar(k * (phase === 1 ? 0.54 : 0.98));
    });
    this.rubble.children.forEach((m, i) => {
      const j = sat((intro ? e - 1.26 : mode === "hit" ? e : 2) * 1.12 - i * 0.019);
      m.visible = !reduced && j > 0 && j < 1;
      m.position.set((4.4 + j * 2) * sin(i * 8), (1 - j * j) * (3.5 + (i % 6)), cos(i * 8) * 5);
      m.rotation.set(t * 4 + i, t * 3, 0);
    });

    // The red strip has the same width and endpoints as the actual hit test.
    for (const [i, l] of this.lanes.entries()) {
      const a = b.attacks[i],
        show = !!a && (mode === "warning" || mode === "attack");
      l.base.visible = l.piece.visible = show;
      l.group.visible = l.arrow.visible = l.target.visible = false;
      if (!show || !a) continue;
      const warn = mode === "warning",
        f = warn ? 0 : e / b.duration;
      const p = projectile(a, f),
        dx = a.end.x - a.start.x,
        dz = a.end.z - a.start.z;
      const knight = a.kind === "knight",
        spore = a.kind === "spore";
      const len = Math.hypot(dx, dz);
      l.piece.geometry = this.model(a.kind);
      const cast = warn ? sat(e / 0.8) : 1;
      l.piece.position.set(
        bx + (p.x - bx) * cast,
        0.12 + p.y + (1 - cast) * 2.74 + sin(cast * PI) * 2.18,
        bz + (p.z - bz) * cast,
      );
      l.piece.rotation.set(0, knight ? -0.65 : t * 1.9, 0);
      l.piece.scale.setScalar(spore ? 1.17 : 0.6);
      l.base.position.set(p.x, 0.155, p.z);
      l.target.visible = knight || spore;
      l.target.position.set(a.end.x, 0.105, a.end.z);
      l.target.scale.setScalar(p.radius);
      l.target.material.color.setHex(spore ? 0xc753ff : 0xff2744);
      l.group.visible = len > 0;
      l.group.position.set(a.start.x + dx / 2, 0.087 + i * 0.012, a.start.z + dz / 2);
      l.group.rotation.y = Math.atan2(dx, dz);
      l.group.scale.set(knight ? 0.18 : 2 * p.radius, 1, len);
      l.warning.material.opacity = warn ? 0.48 + 0.26 * (0.5 + 0.5 * sin(t * 8)) : 0.34;
      l.arrow.visible = warn && !spore;
      l.arrow.position.set(a.start.x + dx * 0.64, 0.24, a.start.z + dz * 0.64);
      l.arrow.rotation.order = "YXZ";
      l.arrow.rotation.y = l.group.rotation.y;
    }
    this.guard.visible = b.shield > 0;
    this.guard.position.set(h.x, h.y + 0.88, h.z);
    this.guard.rotation.y = t;
    const shot = mode === "shot",
      u = shot ? sat(e / 0.44) : 0;
    const start = shot ? b.from : h;
    const x = start.x + (bx - start.x) * u + 0.74 * (1 - u);
    const y = 1.17 + h.y + sin(t * 4) * 0.096 + sin(u * PI) * 1.09 + u * 1.49;
    const z = start.z + (bz - start.z) * u;
    glim.position.set(x, Y + y, Z + z);
    glim.rotation.y = t * 4;
    glim.scale.setScalar((shot ? 1.9 : 1) * (b.power === 2 ? 1.7 : 1));
    if (shot)
      fx.add({
        x,
        y: Y + y,
        z: Z + z,
        kind: 1,
        size: 0.74,
        life: 0.38,
        color: b.power === 2 ? 0x69ffff : 0xffc234,
      });
    if (mode !== this.old && (hit || mode === "finish"))
      fx.burst(42, bx, Y + 2, Z + bz, 4.1, { kind: 2, color: 0xffc44c, size: 0.54, life: 0.84 });
    this.old = mode;
    this.sword.visible = finish && !shatter;
    if (finish) {
      const j = sat(e / 1.28);
      this.sword.position.set(
        h.x + (bx - h.x) * j,
        1 + 3 * j + 2.9 * sin(j * PI),
        h.z + (bz - h.z) * j,
      );
      this.sword.rotation.set(-0.56 * j, -1.3, 0);
    }
    this.shards.children.forEach((m, i) => {
      m.visible = shatter > 0 && shatter < 1;
      m.position.set(
        b.kingX + sin(i * 8) * shatter * 5,
        5.52 - 5.3 * shatter * shatter + sin(i) * shatter * 2,
        -5 + cos(i * 8) * shatter * 5,
      );
      m.rotation.set(i + t * 7, t * 6, i);
      m.scale.setScalar((1 - shatter) * 1.68);
    });
    // Keep the full playable rectangle in shot, including narrow phones.
    const distance = Math.max(
      18.7 + (phase - 1) * 0.83,
      7.6 / Math.tan((camera.fov * PI) / 360) / camera.aspect + 3.55,
    );
    const zoom = intro && !reduced ? 1 - sat((e - 2.44) / 2.38) : 0;
    const shake = reduced ? 0 : punch * 0.128 + (intro && e > 1.88 && e < 2.31 ? 0.11 : 0);
    camera.position.set(
      zoom * 2.44 + sin(t * 57) * shake,
      Y + distance * 0.696 * (1 - zoom) + zoom * 3.31 + shake * cos(41 * t),
      Z + distance * 0.718 * (1 - zoom) + zoom * 3.76,
    );
    camera.lookAt(
      0,
      Y + 1.57 + 1.11 * zoom + 0.16 * (phase - 1) * (1 - zoom),
      Z + 0.48 - 5.37 * zoom,
    );
  }
}
