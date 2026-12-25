import type { AdventureState } from "@/lib/adventure";
import type { RiverEvent } from "@/lib/vargoth";
import { VARGOTH, councilBank } from "@/lib/river-quests";
// Selve eventyret: binder styring, fysikk, kamera, skapninger, skatter og bilde sammen, 60 ganger i sekundet.
// Regler (hvem er åpen, hva er premien, hva er Elo) kommer utenfra gjennom `Port` – her bestemmes aldri noe slikt.
import * as THREE from "three";
import type { AdventureView, StationView } from "@/lib/adventure";
import type { MonsterMesh } from "@/lib/monster-mesh";
import type { MonsterFigure } from "@/lib/monster-store";
import { colorOf, lookFromCode } from "@/lib/wardrobe";
import type { Pal } from "@/lib/world-pals";
import { eyeOf, newRig, recenter, stepRig, toWorld, type Rig } from "../camera-rig";
import { FEEL, ease, newHero, runHero, wrap, type HeroEvent, type HeroState } from "../controller";
import { answer, applaud, bonk, newCreature, stepCreature, talk, type Creature, type Scene } from "../creature";
import { ROUNDS, SIZE, aimHop, danger, hops, isDanger, isFork, type Sq } from "../forkboard";
import { KingFight, KING, type Phase } from "@/lib/king";
import { RiverJourney, riverOpen, nearGate, smooth } from "@/lib/river";
import { RiverGate } from "./river-gate";
import { RiverStage, approach } from "./river";
import { KingStage } from "./king-stage";
import { crownGeometry, littleKing } from "./royal";
import {
  ARENA,
  LEVELS,
  AREAS,
  BELLS,
  BOARD,
  BRIDGE,
  GAFFELSKOGEN,
  GATES,
  GOLD,
  HOMES,
  LANTERN,
  LIGHTS,
  PATH,
  areaAt,
  bridgeRow,
  openGates,
  pathDistance,
  type Area,
} from "../gaffelskogen";
import { ALF_PLACES, alfRoad } from "../gaffelskogen";
import { TICK_SECONDS, alfDoing, alfFooting, alfOf, alfView, greeted, newAlf, shapeOf, tick as alfTick, wake, type AlfState, type AlfView, type AlfWorld } from "../alf";
/** Det Alf drømmer om, som et lite tegn i tankebobla. */
const DREAMS: Record<string, string> = { rest: "💤", eat: "🍒", roam: "👣", gather: "🔎", build: "🧱", sing: "🎵", greet: "👋" };
import { AlfRig } from "./alf";
import { AlfBushes } from "./alf-bushes";
import { AlfGlade } from "./alf-glade";
import { Ground } from "../ground";
import { Input } from "../input";
import type { LastResult, Spot } from "../session";
import { Music, sfx } from "../sound";
import { Figure } from "./figure";
import { buildForest, star, type Forest } from "./forest";
import { FittingRoom } from "./fitting-room";
import { HeroRig, type HeroLook } from "./hero";
import { Life, type LifeEvent } from "./life";
import { at, cells, instanced, knightGeometry, merge, mixed, paint, pieceGeometry, shared, tint } from "./kit";
import { Grass, Water, sky, terrain } from "./land";
import { Particles, pollen } from "./particles";
import { Post } from "./post";

export type Finds = { bells: ReadonlySet<number>; gold: ReadonlySet<string> };
export type HeroData = { mike: MonsterMesh; fluffy: MonsterMesh };
export type Port = {
  view: () => AdventureView;
  finds: () => Finds;
  found: (id: string) => void;
  figure: (name: string) => MonsterFigure | null;
  hero: () => { kind: "mike" | "fluffy"; look: HeroLook };
  act: (id: string) => void;
  me: (s: { zone: 0; x: number; y: number; z: number; face: number; moving: boolean; hero: "mike" | "fluffy"; boots: boolean; crown: boolean; cloak: boolean; lantern: boolean }) => void;
  pals: () => Pal[];
  phase: () => Phase;
  checkpoint: (p: Phase) => void;
  victory: () => void;
  riverState: () => AdventureState;
  advanceRiver: (e:RiverEvent) => void;
  hasDock: () => boolean;
  discoverDock: () => void;
  lastBank: () => number;
  riverAllies: () => number;
  freeGuardian: (id: number) => void;
  discoverBank: (bank: number) => void;
  takeResult: () => LastResult | null;
  /** Alf (se ../alf.ts): det som er lagret om ham, lagring, og stjernestøvet hans – mynter vunnet ved brettet i alt. (Maten finner han selv.) */
  alf: () => unknown;
  saveAlf: (s: AlfState) => void;
  alfFood: () => number;
  reduced: boolean;
};
export type Prompt = { id: string; label: string; note?: string; locked?: boolean };
export type Banner = { kind: "star" | "gold" | "gate" | "bells"; title: string; sub: string; elo?: { before: number; after: number }; coins?: number };
export type Hud = {
  /** Kortet om Alf, når helten har hilst på ham. */
  alf: AlfView | null;
  ready: boolean; area: string; title: { name: string; sub: string } | null; prompt: Prompt | null; banner: Banner | null; say: string | null;
  bells: number; gold: number; timer: { left: number; got: number; of: number } | null; board: { round: number; hops: number } | null; guiding: boolean; cinema: boolean; stick: { x: number; y: number; dx: number; dy: number } | null; pad: boolean;
};

type Actor = { c: Creature; home: (typeof HOMES)[number]; view: StationView | null; figure: Figure | null; data: MonsterFigure | null; group: THREE.Group; tag: HTMLDivElement; seen: string; rise: number; bubble: string; bubbleAt: number; reply: string; replyAt: number };
type Shot = { px: number; py: number; pz: number; lx: number; ly: number; lz: number };
type Step = { secs: number; start?: () => void; during?: (k: number, dt: number) => void; end?: () => void; cam?: (k: number) => Shot };
type Orb = { mesh: THREE.Object3D; x: number; y: number; z: number; id: string; taken: number };

const QUALITY = [{ mp: 0.95e6, samples: 0, bloom: false, shadow: 1024, grass: 0.35 }, { mp: 1.45e6, samples: 4, bloom: true, shadow: 1536, grass: 0.65 }, { mp: 2.4e6, samples: 4, bloom: true, shadow: 2048, grass: 1 }] as const;
const BARKS: Record<string, string[]> = {
  "w1:nubb": ["Hei! Hei! Du!", "Skal vi spille?"], "w1:slimo": ["Blubb! Bønder?", "Har du noen brikker?"], "w1:gaffel": ["En gåte, kanskje?"], "w1:hoppsan": ["Hopp! Hopp! Gaffel!", "Tør du?"], "w1:pigg": ["ANGRIP!", "Au … spille?"],
  "w1:binding": ["Ser du bindingen?"], "w1:kvekk": ["Kvekk! Bytte brikker?"], "w1:storsopp": ["Jeg venter …"], "w1:matt": ["Matt i to. Ikke tre."], "w1:pipp": ["Pip! Der er du!"], "w1:gorm": ["GORM VIL SPILLE!"], "w1:skog": ["Den store gåten …"], "w1:boss": ["Så du kom helt opp hit."],
};
/** I skogen er monstrene større enn på torget: de skal vises bak Mike. */
const BIG = 1.32;
const wait = (secs: number): Step => ({ secs });
const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;
/** Det de mumler for seg selv – hver sin personlighet, som også er måten de spiller på. */
const HABITS: Record<string, string[]> = {
  "w1:nubb": ["Hvor la jeg tårnet?", "Hm? Hva?", "Å ja! … Nei."], "w1:slimo": ["Nam, bønder!", "Blubb.", "Sulten …"], "w1:hoppsan": ["Hopp, hopp!", "To fram, én til siden!"], "w1:pigg": ["GRR!", "ANGRIP!", "Utvikling er for pyser!"],
  "w1:kvekk": ["Kvekk.", "Bytte? Bytte!"], "w1:storsopp": ["…", "Jeg venter."], "w1:pipp": ["Pip pip!", "Jeg ser alt herfra!"], "w1:gorm": ["GORM STERK!", "HA!"],
  "w1:gaffel": ["Hm, hm …", "To mål, én brikke."], "w1:binding": ["Sitter den fast?", "Hm, hm …"], "w1:matt": ["Matt i to …", "Sjakk først."], "w1:skog": ["Skogen hvisker.", "Hm, hm …"], "w1:boss": ["Hvem våger?", "Skogen er min."],
};
const CHATS = ["Så du det trekket?", "Bla, bla, bla!", "Hihi!", "♪ ♫ ♪", "Han er god, han der."], ANSWERS = ["Ja, ja!", "Næh!", "Hihi.", "Sier du det?", "♪"];

export class Adventure {
  readonly hud: Hud = { alf: null, ready: false, area: "", title: null, prompt: null, banner: null, say: null, bells: 0, gold: 0, timer: null, board: null, guiding: false, cinema: false, stick: null, pad: false };
  private readonly subs = new Set<() => void>();
  private readonly gl: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(52, 1, 0.12, 900);
  private readonly post: Post;
  private readonly sun = new THREE.DirectionalLight(0xffe4ba, 2.85);
  private readonly ground: Ground;
  private readonly forest: Forest;
  private readonly grass: Grass;
  private readonly water: Water;
  private readonly fx = new Particles();
  private readonly hemi = new THREE.HemisphereLight(0xc4e2ff, 0x8f9a62, 2.15);
  private readonly life: Life;
  private readonly lifeEvents: LifeEvent[] = [];
  readonly input: Input;
  private readonly music = new Music();
  private hero: HeroState; private rig: Rig; private body: HeroRig;
  private readonly actors: Actor[];
  private readonly tags: HTMLDivElement;
  private view: AdventureView;
  private open: Set<string>;
  private readonly bells: THREE.InstancedMesh; private bellAt: { x: number; y: number; z: number; gone: number }[] = [];
  private readonly golds: Orb[] = [];
  private readonly lights: Orb[] = [];
  private run: { left: number; got: Set<string> } | null = null;
  private readonly glim = { group: new THREE.Group(), x: 0, y: 2, z: 0, out: 0, dx: 0, dz: 0, guide: false, hit: new Set<string>() };
  private readonly pals = new Map<string, { rig: HeroRig; tag: HTMLDivElement; x: number; y: number; z: number; face: number; vx: number; vz: number; hero: string; waved: boolean }>();
  private readonly pieces: THREE.Group;
  private board: { round: number; at: Sq; from: Sq; to: Sq | null; t: number; hops: number; aim: Sq | null; done: number; shake: number } | null = null;
  private readonly pony: THREE.Mesh;
  private glimBody!: THREE.Mesh;
  private readonly starMesh: THREE.Mesh;
  private script: Step[] = []; private stepAt = 0; private stepT = 0; private shot: Shot | null = null; private camMix = 0;
  private focus: Actor | null = null;
  private t = 0; private last = 0; private raf = 0; private paused = true; private lost = false; private slow = 0; private frames = 0; private stepped = 0; private quality = 2; private asked = 0; private hintAt = 0; private lastArea = ""; private riseBridge = 0; private sayUntil = 0; private titleUntil = 0; private trail = 0; private gestureT = 0;
  private readonly watch: ResizeObserver;

  constructor(private readonly host: HTMLElement, private readonly port: Port, heroes: HeroData, from: Spot | null) {
    this.view = port.view();
    const canvas = document.createElement("canvas"); canvas.className = "adv__canvas"; canvas.tabIndex = 0; canvas.setAttribute("aria-label", "Gaffelskogen i 3D. Gå med stikken, WASD eller piltastene. Mellomrom hopper.");
    host.append(canvas);
    this.tags = document.createElement("div"); this.tags.className = "adv__tags"; host.append(this.tags);
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false });
    this.gl.toneMapping = THREE.NoToneMapping; this.gl.outputColorSpace = THREE.LinearSRGBColorSpace; this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.PCFShadowMap; this.gl.info.autoReset = false;
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); if (this.gone) return; this.lost = true; this.onLost(); });
    this.post = new Post(this.gl);
    try { const q = Number(localStorage.getItem("goblin.adv.quality") ?? ""); if (q >= 0 && q < 3 && localStorage.getItem("goblin.adv.quality") !== null) this.quality = q; } catch { /* privat vindu */ }
    const small = Math.min(window.innerWidth, window.innerHeight) < 500, detail = small ? 0.7 : 1;

    // Lys: varm sol, blå himmel som fyll, og en dis som gir dybde uten å skjule ruinen.
    const fog = new THREE.FogExp2(0xbfe3ea, 0.0074); this.scene.fog = fog;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.sun.castShadow = true; this.sun.shadow.camera.near = 1; this.sun.shadow.camera.far = 120; this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.05; this.sun.shadow.radius = 2.2;
    const S = 26; Object.assign(this.sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S });

    this.open = openGates(this.starsBefore());
    this.ground = new Ground(GAFFELSKOGEN, this.open);
    this.scene.add(sky(), terrain(this.ground));
    this.forest = buildForest(this.ground, detail, this.port.reduced); this.scene.add(this.forest.root);
    this.grass = new Grass(this.ground, small ? 5 : 8); this.scene.add(this.grass.group);
    this.water = new Water(this.ground); this.water.uniforms.fogColor.value.copy(fog.color); this.water.uniforms.fogDensity.value = fog.density; this.scene.add(this.water.group);
    this.scene.add(this.fx.points, pollen(small ? 260 : 420), this.rays());
    this.life = new Life(this.ground, small); this.scene.add(this.life.group);
    this.bornAlf();

    // Skattene.
    const bell = merge([
      tint(new THREE.LatheGeometry([[0, 0.34], [0.1, 0.33], [0.15, 0.2], [0.17, 0.06], [0.27, -0.06], [0.22, -0.04], [0.12, 0.08], [0, 0.12]].map(([x, y]) => new THREE.Vector2(x, y)), 12), (p) => mixed(0x2f6bff, 0x8fc4ff, (0.3 - p.y) * 1.8), 0.32),
      tint(at(new THREE.SphereGeometry(0.06, 8, 6), 0, -0.05, 0), 0xffe27a, 1.4), tint(at(new THREE.TorusGeometry(0.1, 0.025, 5, 12, Math.PI), 0, 0.33, 0), 0x57b84a, 0.2),
    ]);
    this.bellAt = BELLS.map(([x, up, z]) => ({ x, y: this.floorTop(x, z) + up, z, gone: 0 }));
    this.bells = instanced(bell, paint({}, { glow: true, rim: 0.9 }), this.bellAt, false); this.bells.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.bells.frustumCulled = false; this.scene.add(this.bells);
    const gold = knightGeometry(() => mixed(0xffb21f, 0xffe27a, 0.4), 0xffc23a, 0.42), goldPaint = paint({ standard: true, roughness: 0.28, metalness: 0.35 }, { glow: true, rim: 1.6 });
    for (const g of GOLD) { const m = new THREE.Mesh(gold, goldPaint); m.scale.setScalar(0.34); m.castShadow = true; this.scene.add(m); this.golds.push({ mesh: m, x: g.x, y: (g.id === "fall" ? this.ground.terrain(g.x, g.z) : this.floorTop(g.x, g.z)) + g.up, z: g.z, id: g.id, taken: 0 }); }
    const crystal = tint(new THREE.OctahedronGeometry(0.42, 0), 0x7df7ff, 1.5), crystalPaint = paint({}, { glow: true });
    LIGHTS.forEach((l, i) => { const m = new THREE.Mesh(crystal, crystalPaint); m.visible = false; this.scene.add(m); this.lights.push({ mesh: m, x: l.x, y: this.floorTop(l.x, l.z) + l.up, z: l.z, id: String(i), taken: 0 }); });
    this.starMesh = new THREE.Mesh(merge(star(0.72, 0.3, (p) => mixed(0xff9d1c, 0xffe45c, 0.5 + p.y * 0.75), 0.4)), paint({}, { glow: true, rim: 1.4 })); this.starMesh.visible = false; this.scene.add(this.starMesh);
    this.pony = new THREE.Mesh(knightGeometry(0x8a5a34, 0xffc34d), paint({}, { rim: 0.8 })); this.pony.scale.setScalar(0.5); this.pony.visible = false; this.pony.castShadow = true; this.scene.add(this.pony);
    this.pieces = new THREE.Group(); this.scene.add(this.pieces);

    // Glimt, ildflua som er med overalt.
    const g = this.glim.group; this.glimBody = new THREE.Mesh(tint(at(new THREE.SphereGeometry(0.15, 14, 10), 0, 0, 0, 0, 0, 0, [1, 1.15, 1]), 0xffffff, 2.2), paint({ vertexColors: false, color: 0xffd65c }, { glow: true }));
    g.add(this.glimBody, new THREE.Mesh(merge([-1, 1].map((s) => tint(at(new THREE.SphereGeometry(0.16, 9, 6), s * 0.18, 0.1, -0.03, 0, 0, s * 0.5, [1, 0.62, 0.22]), 0xfff6d8, 1))), paint({}, { glow: true }))); this.scene.add(g);

    // Figurene.
    this.actors = HOMES.map((home, i) => {
      const y = this.ground.floor(home.x, home.z, 99, 0).y, tag = document.createElement("div"); tag.className = "adv-tag"; tag.hidden = true; this.tags.append(tag);
      const c = newCreature(home.station, home.temper, home.x, home.temper === "king" ? 13.5 : y, home.z, home.roam, i + 3), group = new THREE.Group(); group.visible = false; this.scene.add(group);
      return { c, home, view: null, figure: null, data: null, group, tag, seen: "", rise: 0, bubble: "", bubbleAt: 0, reply: "", replyAt: 0 };
    });
    const h = port.hero(); this.heroes = heroes; this.body = new HeroRig(heroes[h.kind], h.kind); this.scene.add(this.body.group);
    const spot = from && this.reachable(from) ? from : this.arrival(this.bestArea());
    this.hero = newHero(spot.x, this.ground.floor(spot.x, spot.z, spot.y + 0.5).y, spot.z, spot.face); this.rig = newRig(this.hero); this.rig.yaw = spot.yaw;
    this.input = new Input(canvas); this.input.onStick = (s) => { this.hud.stick = s; this.emit(); };
    try { this.input.flipY = localStorage.getItem("goblin.adv.flipY") === "1"; } catch { /* privat vindu */ }
    this.sync(); this.resize(); this.watch = new ResizeObserver(() => this.resize()); this.watch.observe(host);
    this.gl.compile(this.scene, this.camera);
  }
  private readonly heroes: HeroData;
  onLost: () => void = () => {};

  // ─── Kobling til appen ────────────────────────────────────────────────────
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  private version = 0; snapshot = () => this.version;
  private emit() { this.version++; this.subs.forEach((f) => f()); }
  private set(p: Partial<Hud>) { let changed = false; for (const [k, v] of Object.entries(p)) if (JSON.stringify(this.hud[k as keyof Hud]) !== JSON.stringify(v)) { Object.assign(this.hud, { [k]: v }); changed = true; } if (changed) this.emit(); }

  private stars(v = this.view) { return v.world > 1 ? 99 : v.scenes["forest"]!.filter((s) => s.state === "done" && !s.boss).length; }
  private pending: LastResult | null = null;
  private starsBefore() { this.pending = this.port.takeResult(); return this.stars() - (this.pending?.first ? 1 : 0); }

  /** Appen sier fra når noe er endret (parti spilt, drakt byttet, arket lukket). */
  sync() {
    this.view = this.port.view();
    if(this.journey)this.journey.progress=this.port.riverState();
    const list = this.view.scenes["forest"] ?? [];
    for (const a of this.actors) {
      const v = list.find((s) => s.id === `adv:${a.home.station}`) ?? null; a.view = v;
      if (!v) continue;
      const first = a.seen === ""; a.c.state = v.state;
      if (first && v.state === "locked") a.c.mode = "sleep"; if (first && v.state === "done") a.c.calm = 4;
      a.seen = v.state;
    }
    const f = this.port.finds(); this.set({ bells: f.bells.size, gold: f.gold.size });
    this.bellAt.forEach((b, i) => { if (f.bells.has(i) && !b.gone) b.gone = 1; });
    for (const g of this.golds) if (f.gold.has(g.id) && !g.taken) g.taken = 1;
    const h = this.port.hero(); if (h.kind !== this.body.kind) { this.body.group.removeFromParent(); this.body.dispose(); this.body = new HeroRig(this.heroes[h.kind], h.kind); (this.room?.scene ?? this.scene).add(this.body.group); this.fx.burst(26, this.hero.x, this.hero.y + 0.8, this.hero.z, 3, { kind: 2, color: 0xffd65c, size: 0.4 }); }
    if (!this.pending?.first && !this.holding) this.setOpen(openGates(this.stars()));
  }
  private setOpen(open: Set<string>) { this.open = open; this.ground.setGates(open); }

  pause(on: boolean) {
    if (on === this.paused) return;
    // Bildeflatene er det tyngste i minnet: de slippes mens et parti står åpent oppå skogen.
    if (on) { this.post.size(8, 8, 0, false); this.keepAlf(); } else this.resize();
    this.paused = on; this.input.enabled = !on; this.input.reset(); cancelAnimationFrame(this.raf);
    if (!on) { this.pending ??= this.port.takeResult(); this.sync(); this.last = performance.now(); this.slow = this.frames = 0; this.gl.domElement.focus({ preventScroll: true }); this.raf = requestAnimationFrame(this.frame); if (this.pending) this.homecoming(this.pending); }
  }
  spot(): Spot { return { x: this.hero.x, y: this.hero.y, z: this.hero.z, face: this.hero.face, yaw: this.rig.yaw }; }
  journey: RiverJourney | null = null;
  private gate: RiverGate | null = null;
  private river: RiverStage | null = null;
  private journeyKey = "";
  private landed = false;
  private updateGate(dt: number) {
    const show =
      riverOpen(this.view.world) && !this.battle && !this.holding && !this.board && !this.mirrorOn;
    if (!this.gate && show && (this.journey || this.hero.z < -43)) {
      this.gate = new RiverGate();
      this.scene.add(this.gate.root);
    }
    if (!this.gate) return;
    this.gate.root.visible = show;
    if (show)
      this.gate.update(
        this.t,
        dt,
        this.journey?.chapter === "cross" ? smooth(this.journey.elapsed / 2.4) : 0,
        this.port.reduced,
      );
  }
  goBank(bank:number) {
    if(!this.port.hasDock())return;
    if(!this.journey)this.travelRiver(true);
    const j=this.journey;
    if(!j)return;
    j.progress=this.port.riverState();
    if(!j.landed)j.skip();
    j.visit(bank);
    if(bank===6 && j.sunny)j.gate=true;
    this.emit();
  }
  travelRiver(shortcut = false) {
    if (
      !riverOpen(this.view.world) ||
      this.battle ||
      this.focus ||
      this.script.length ||
      this.mirrorOn ||
      this.journey
    )
      return;
    this.leaveBoard();
    this.seek = null;
    this.run = null;
    for (const l of this.lights) l.mesh.visible = false;
    this.glim.guide = false;
    this.glim.out = 0;
    this.input.reset();
    this.tags.hidden = true;
    this.journeyKey = "";
    this.landed = false;
    this.journey = new RiverJourney(
      this.port.reduced,
      shortcut && this.port.hasDock(),
      this.port.lastBank(),
      this.port.riverAllies(),
    );
    this.journey.progress=this.port.riverState();
    this.journey.store=event=>{this.port.advanceRiver(event);return this.port.riverState()};
    this.journey.collect=id=>{this.port.found(id);sfx.bell();return this.port.riverState()};
    this.place({ x: 0, y: LEVELS.top, z: -70.5, face: Math.PI, yaw: 0 });
    this.body.rest = false;
    this.body.gaze = null;
    this.set({ prompt: null, timer: null, say: null, title: null, stick: null, guiding: false });
    this.stepLittleKing(0.05);
    for (const actor of this.actors) actor.group.visible = false;
    for (const pal of this.pals.values()) pal.rig.group.visible = false;
    if (this.memoryCrown) this.memoryCrown.visible = false;
    this.updateGate(0.01);
    this.emit();
  }
  private unloadRiver() {
    if (!this.journey) return;
    this.scene.add(this.body.group, this.glim.group);
    this.river?.dispose();
    this.journey = null;
    this.river = null;
    this.post.fade = 0;
  }
  returnForest() {
    if (!this.journey) return;
    this.unloadRiver();
    this.input.reset();
    this.tags.hidden = false;
    this.post.tint.set(1, 1, 1);
    this.post.glow = 0.55;
    this.gl.domElement.setAttribute(
      "aria-label",
      "Gaffelskogen i 3D. Gå med stikken, WASD eller piltastene. Mellomrom hopper.",
    );
    for (const p of this.pals.values()) p.rig.group.visible = true;
    this.place({ x: 0, y: LEVELS.top, z: -67.1, face: Math.PI, yaw: 0 });
    this.sync();
    this.gl.domElement.focus({ preventScroll: true });
    this.emit();
  }
  riverAction(action: (j: RiverJourney) => void) {
    if (!this.journey?.landed) return;
    action(this.journey);
    this.input.reset();
    this.emit();
  }
  riverMap(stop?: number) {
    const j = this.journey;
    if (!j?.landed || j.fight?.frozen || j.blocked) return;
    if (stop !== undefined && j.map) j.visit(stop);
    else j.map = !j.map;
    this.input.reset();
    this.emit();
  }
  private stepJourney(j: RiverJourney, dt: number) {
    if (j.map) return;
    const reached = j.furthest;
    const fight = j.fight, phase = fight?.phase;
    const allies = j.allies;
    fight?.trial?.clock(performance.now());
    j.quest?.q.clock(performance.now());
    const previous = j.chapter,
      lit = j.glow;
    j.step(dt, this.input.read(dt));
    if (!j.fight?.frozen && !j.blocked) this.t += dt;
    if (j.fight?.phase === "cast" && phase !== "cast") sfx.glim();
    if (j.fight?.frozen && phase !== j.fight.phase) this.input.reset();
    if (j.allies !== allies && j.fight) {this.port.freeGuardian(j.fight.id);j.progress=this.port.riverState()}
    if (j.chapter !== previous) {
      this.input.reset();
      if (j.chapter === "cross") sfx.glim();
    }
    if (j.furthest > reached) {this.port.discoverBank(j.furthest);j.progress=this.port.riverState()}
    const key = j.chapter + (j.landed ? j.location + j.riverKey + String(j.atBarrier) + (j.hint ?? "") + (j.fight?.key ?? "") : "");
    if (this.journeyKey !== key) {
      this.journeyKey = key;
      this.emit();
    }
    const look = this.port.hero().look;
    this.post.fade = j.fade;
    if (j.inRuin) {
      this.updateGate(dt);
      this.stepMood("ruin", dt);
      this.post.tint.set(0.89, 0.98, 1.16);
      this.post.glow = 0.28;
      approach(j, this.camera, this.body, this.glim.group, this.friendKing, dt, look);
    } else {
      if (!this.river) {
        this.river = new RiverStage();
        this.gl.domElement.setAttribute(
          "aria-label",
          "Bindingselva. Gå med stikken, WASD eller piltastene. Dra for å se deg rundt. F sender Glimt.",
        );
      }
      if (j.landed && !this.landed) {
        this.landed = true;
        this.port.discoverDock();
        j.progress=this.port.riverState();
        this.input.reset();
      }
      if (j.glow > lit) sfx.glim();
      this.post.tint.set(1, 1, 1.03);
      this.post.glow = 0.36;
      const tint = colorOf(look.style?.glimt) ?? 0xffd65c;
      if(tint!==this.glimHex){this.glimHex=tint;(this.glimBody.material as THREE.MeshLambertMaterial).color.setHex(tint)}
      this.river.step(j, this.camera, this.body, this.glim.group, dt, look);
    }
    this.music.mood = 1;
    this.music.update(!this.paused);
  }

  battle: KingFight | null = null;
  private arena: KingStage | null = null;
  private challenger: Actor | null = null;
  private memoryCrown: THREE.Mesh | null = null;
  private friendKing: THREE.Mesh | null = null;
  private battleKey = "";
  private savedWin = false;
  private practice = false;
  get kingPractice() {
    return this.practice;
  }
  startKing() {
    const king = this.actors.find((a) => a.home.station === KING);
    if (
      this.journey ||
      !king?.data ||
      !king.figure ||
      !king.view ||
      king.view.state === "locked" ||
      this.battle ||
      !this.open.has("castle")
    )
      return;
    this.release();
    this.seek = null;
    this.input.reset();
    this.glim.guide = false;
    this.glim.out = 0;
    this.savedWin = false;
    this.practice = king.view.state === "done";
    this.challenger = king;
    this.battle = new KingFight(
      this.practice ? 1 : this.port.phase(),
      Math.floor(Math.random() * 1000),
    );
    if (!this.arena) {
      this.arena = new KingStage();
      this.scene.add(this.arena.root);
    }
    this.arena.root.visible = true;
    this.tags.hidden = true;
    this.body.rest = false;
    this.body.gaze = null;
    for (const a of this.actors) a.group.visible = a === king;
    for (const p of this.pals.values()) p.rig.group.visible = false;
    if (this.friendKing) this.friendKing.visible = false;
    if (this.gate) this.gate.root.visible = false;
    if (this.memoryCrown) this.memoryCrown.visible = false;
    this.set({ prompt: null, say: null, title: null, guiding: false, stick: null });
    this.emit();
    sfx.rumble();
  }
  endKing() {
    if (!this.battle) return;
    this.battle = null;
    this.challenger = null;
    this.arena!.root.visible = false;
    this.tags.hidden = false;
    this.input.reset();
    this.input.enabled = true;
    this.glim.group.scale.setScalar(1);
    this.camera.up.set(0, 1, 0);
    for (const p of this.pals.values()) p.rig.group.visible = true;
    this.sync();
    this.place({ x: 0, y: LEVELS.top, z: ARENA.z + 2.7, face: Math.PI, yaw: 0 });
    this.gl.domElement.focus({ preventScroll: true });
    this.emit();
  }
  kingAction(f: (b: KingFight) => void) {
    const b = this.battle;
    if (!b) return;
    f(b);
    // Award at the last legal move. Leaving before the victory animation
    // finishes or a WebGL context loss must not lose or repeat the payment.
    if (!this.savedWin && b.conquered) {
      this.savedWin = true;
      if (!this.practice) this.port.victory();
    }
    this.emit();
  }
  private stepKing(b: KingFight, f: ReturnType<Input["read"]>, dt: number) {
    const a = this.challenger!,
      mode = b.mode,
      phase = b.phase;
    b.step(dt, f, performance.now());
    if (phase !== b.phase && !this.practice) this.port.checkpoint(b.phase);
    if (mode !== b.mode) {
      if (b.mode === "attack") sfx.bonk();
      if (b.mode === "shot") sfx.glim();
      if (b.mode === "duel") sfx.notice();
      if (b.mode === "hit") sfx.rumble();
      if (b.mode === "won") sfx.star();
      if (b.frozen) this.input.reset();
    }
    if (mode === "finish" && b.elapsed >= 1.28 && b.elapsed - dt < 1.28) sfx.rumble();
    const key = [
      b.mode,
      b.phase,
      b.hearts,
      b.seconds,
      b.wave,
      Math.floor(b.elapsed * (b.mode === "open" ? 1 : 2)),
      Math.ceil(b.shield),
    ].join("/");
    if (this.battleKey !== key) {
      this.battleKey = key;
      this.emit();
    }
    if (!b.frozen) this.t += dt;
    const h = b.hero,
      look = this.port.hero().look;
    this.body.group.position.set(h.x, LEVELS.top + 0.09 + h.y, ARENA.z + h.z);
    if (!b.frozen) {
      this.body.update(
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
        this.t,
        dt,
        look,
      );
      const clip =
        b.mode === "hit"
          ? "hit"
          : b.mode === "warning"
            ? "taunt"
            : b.mode === "finish"
              ? "no"
              : "idle";
      a.figure!.play(clip, clip === "idle" ? b.time : b.elapsed, clip === "idle", dt);
      this.fx.update(dt);
    }
    this.arena!.draw(
      b,
      this.camera,
      a.group,
      a.data!.height,
      this.glim.group,
      this.fx,
      this.port.reduced,
    );
    this.stepMood("ruin", dt);
    this.sun.intensity = 2.43 - 0.32 * b.phase;
    this.hemi.intensity = 1.49;
    this.hemi.color.setHex(0xaea7ff);
    shared.uSky.value.copy(this.hemi.color);
    this.post.tint.set(1.03, 0.92, 1.13);
    this.post.glow = 0.45;
    this.music.mood = 1;
    this.music.update(!b.frozen);
    if (this.t - this.asked > 0.1) {
      this.asked = this.t;
      const p = this.port.hero();
      this.port.me({
        zone: 0,
        x: h.x,
        y: LEVELS.top + h.y,
        z: ARENA.z + h.z,
        face: h.face,
        moving: Math.hypot(h.vx, h.vz) > 0.4,
        hero: p.kind,
        boots: look.boots,
        crown: look.crown,
        cloak: look.cloak,
        lantern: false,
      });
    }
  }
  private stepLittleKing(dt: number) {
    const show = this.view.world > 1 && !this.mirrorOn && !this.board && !this.hud.cinema;
    if (!show) {
      if (this.friendKing) this.friendKing.visible = false;
      return;
    }
    const h = this.hero;
    if (!this.friendKing) {
      this.friendKing = new THREE.Mesh(littleKing(0x3475cc), paint({}, { glow: true, rim: 0.4 }));
      this.friendKing.castShadow = true;
      this.scene.add(this.friendKing);
      this.friendKing.position.set(h.x, h.y + 1, h.z);
    }
    const m = this.friendKing,
      pos = m.position;
    m.visible = true;
    const x = h.x + 1.14 * Math.cos(h.face) - 1.07 * Math.sin(h.face),
      z = h.z - 1.14 * Math.sin(h.face) - 1.07 * Math.cos(h.face);
    const y =
      Math.max(h.y, this.ground.terrain(x, z)) + 0.16 + 0.32 * Math.abs(Math.sin(this.t * 3.5));
    const k = Math.hypot(x - pos.x, z - pos.z) > 8 ? 1 : ease(5, dt);
    pos.x += (x - pos.x) * k;
    pos.y += (y - pos.y) * k;
    pos.z += (z - pos.z) * k;
    m.rotation.y = Math.atan2(h.x - pos.x, h.z - pos.z);
    m.scale.setScalar(0.68);
  }

  private gone = false;
  dispose() {
    this.unloadRiver();
    this.arena?.dispose();
    this.alfGlade?.dispose();
    this.alfRig.dispose(); this.alfBushes.dispose();
    this.gone = true; this.keepAlf();
    cancelAnimationFrame(this.raf); this.paused = true; this.watch.disconnect(); this.input.dispose(); this.post.dispose(); this.mirror(false); this.body.dispose();
    this.scene.traverse((o) => { if(o instanceof THREE.InstancedMesh)o.dispose(); const m = o as THREE.Mesh; if (m.isMesh || (o as THREE.Points).isPoints) { m.geometry.dispose(); for (const x of Array.isArray(m.material) ? m.material : [m.material]) x.dispose(); } });
    cells.length = 0; this.gl.dispose(); this.gl.forceContextLoss(); this.host.replaceChildren();
  }
  /** Arket er lukket uten at han gikk til et parti. */
  release() { if (this.focus) { talk(this.focus.c, false); this.focus = null; this.shot = null; } }
  wave() { this.body.wave = 1.6; }
  travel(id: Area["id"]) { const a = AREAS.find((x) => x.id === id); if (!a || (a.gate && !this.open.has(a.gate))) return; this.leaveBoard(); this.play([{ secs: 0.3, during: (k) => { this.post.fade = k; } }, { secs: 0.05, start: () => this.place(this.arrival(a)) }, { secs: 0.45, during: (k) => { this.post.fade = 1 - k; }, end: () => { this.post.fade = 0; } }]); }
  areas(): { id: Area["id"]; name: string; open: boolean }[] { return AREAS.map((a) => ({ id: a.id, name: a.name, open: !a.gate || this.open.has(a.gate) })); }
  guide(on = !this.glim.guide) { this.glim.guide = on; this.set({ guiding: on }); if (on) { sfx.glim(); this.say("Follow Glimt!", 3); } }
  setFlip(on: boolean) { this.input.flipY = on; try { localStorage.setItem("goblin.adv.flipY", on ? "1" : "0"); } catch { /* privat vindu */ } }

  private reachable(s: Spot) { const a = areaAt(s.x, s.z); return (!a.gate || this.open.has(a.gate)) && !this.ground.fenced(s.x, s.z); }
  private arrival(a: Area): Spot { const [x, z, face] = a.arrive; return { x, y: this.ground.floor(x, z, 99, 0).y, z, face, yaw: wrap(face + Math.PI) }; }
  private bestArea(): Area { const next = this.view.scenes["forest"]!.find((s) => s.state === "open"), home = HOMES.find((h) => `adv:${h.station}` === next?.id), a = AREAS.find((x) => x.id === home?.area) ?? AREAS[0]!; return !a.gate || this.open.has(a.gate) ? a : AREAS[0]!; }
  private place(s: Spot) { this.hero = newHero(s.x, s.y, s.z, s.face); this.rig = newRig(this.hero); this.rig.yaw = s.yaw; this.glim.x = s.x; this.glim.y = s.y + 1.6; this.glim.z = s.z; }
  private floorTop(x: number, z: number) { let y = this.ground.terrain(x, z); for (const s of this.ground.near(x, z)) if (!s.tall && !s.move && s.id !== "fall-roof" && !s.id.endsWith("door") && s.cy > y && Math.hypot(x - s.cx, z - s.cz) < (s.r ?? Math.min(s.w ?? 0, s.d ?? 0) / 2)) y = s.cy; const w = this.ground.waterAt(x, z); return Math.max(y, w); }
  private say(text: string, secs = 5) { this.sayUntil = this.t + secs; this.set({ say: text }); }

  // ─── Bildet ───────────────────────────────────────────────────────────────
  private resize() {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight), q = QUALITY[this.quality]!, ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(q.mp / (w * h)));
    this.gl.setPixelRatio(1); this.gl.setSize(Math.round(w * ratio), Math.round(h * ratio), false);
    this.post.size(Math.round(w * ratio), Math.round(h * ratio), q.samples, q.bloom);
    if (this.sun.shadow.mapSize.x !== q.shadow) { this.sun.shadow.mapSize.set(q.shadow, q.shadow); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
    this.camera.aspect = w / h; this.camera.fov = w <= h ? 64 : 52; this.camera.updateProjectionMatrix(); this.fx.scale.value = (h * ratio) / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
  }
  private frame = (now: number) => {
    if (this.paused || this.lost) return;
    this.raf = requestAnimationFrame(this.frame);
    // While the board is up the scene is still. Keep the wall clock alive
    // without rendering the entire forest at the display refresh rate.
    const frozen = this.battle?.frozen || this.journey?.fight?.frozen || this.journey?.blocked || this.journey?.map;
    if (frozen && now - this.last < 100) return;
    const real = (now - this.last) / 1000; this.last = now;
    this.step(Math.min(this.journey && !this.journey.landed ? 0.16 : 0.05, Math.max(0.001, real)));
    this.draw();
    // Går det tregt i to sekunder, senkes kvaliteten ett hakk – flyt er viktigere enn pynt.
    if (!frozen && real < 0.4) {
      this.frames++;
      this.slow += real;
      if (this.frames >= 110) {
        if (this.slow / this.frames > 0.0235 && this.quality > 0) {
          this.quality--;
          try {
            localStorage.setItem("goblin.adv.quality", String(this.quality));
          } catch {
            /* privat vindu */
          }
          this.resize();
        }
        this.frames = this.slow = 0;
      }
    }
  };
  /** Én tegning av verden slik den står. */
  draw() {
    const h = this.hero, e = this.camera.position; shared.uTime.value = this.t; shared.uHero.value.set(h.x, h.y, h.z);
    if (this.river && this.journey && !this.journey.inRuin) {
      this.gl.info.reset();
      shared.uHero.value.copy(this.body.group.position);
      this.river.reflect(this.gl, this.camera, this.journey.time);
      this.post.render(this.river.scene, this.camera, this.t);
      return;
    }
    if (this.alfGlade) {
      this.gl.info.reset();
      this.alfGlade.draw(this.alfRig, this.post, Math.max(1, this.host.clientWidth), Math.max(1, this.host.clientHeight), this.t);
      return;
    }
    if (this.room) {
      this.gl.info.reset();
      this.room.draw(this.body.group, this.post, this.host.clientWidth, this.host.clientHeight, this.t, this.closeUp);
      return;
    }
    this.grass.update((e.x + h.x) / 2, (e.z + h.z) / 2, QUALITY[this.quality]!.grass);
    for (const c of cells) c.mesh.visible = Math.hypot(c.x - e.x, c.z - e.z) - c.r < c.far;
    // Skyggekartet følger helten i hele teksler, så kantene ikke kryper.
    const cx = h.x - Math.sin(this.rig.yaw) * 8, cz = h.z - Math.cos(this.rig.yaw) * 8, texel = 52 / this.sun.shadow.mapSize.x, D = shared.uSun.value;
    const px = Math.round(cx / texel) * texel, pz = Math.round(cz / texel) * texel; this.sun.target.position.set(px, h.y, pz); this.sun.position.set(px + D.x * 60, h.y + D.y * 60, pz + D.z * 60);
    this.gl.info.reset(); this.post.render(this.scene, this.camera, this.t);
  }

  // ─── Ett steg ─────────────────────────────────────────────────────────────
  step(dt: number) {
    // Alf holder seg unna når Soppkongen kjemper.
    this.alfRig.group.visible = !this.battle;
    if (this.journey) {
      this.stepJourney(this.journey, dt);
      return;
    }
    if (this.battle) {
      this.stepKing(this.battle, this.input.read(dt), dt);
      return;
    }
    this.t += dt; const f = this.input.read(dt), h = this.hero;
    if (f.pad !== this.hud.pad && f.pad) this.set({ pad: true });
    this.ground.tick(this.t, dt);
    const scripted = this.runScript(dt), busy = scripted || !!this.focus || this.mirrorOn || !!this.hud.alf;
    if (this.board) this.stepBoard(f, dt);
    else {
      const look = this.port.hero().look, dir = busy ? { x: 0, z: 0 } : this.runTo(f, dt) ?? toWorld(this.rig, f.right, f.up);
      if (f.glim && !busy) this.throwGlim();
      const events = runHero(h, { ...dir, jump: f.jump && !busy, hold: f.hold && !busy, glim: f.glim && !busy, boost: look.boots ? 1.08 : 1 }, this.ground, dt, look.cloak ? FEEL.sprint : FEEL.run);
      this.react(events, look);
      this.standOnCreatures();
      // Skulle han likevel stå bak en stengt port (et gammelt lagret sted, en plattform som bar ham), settes han pent tilbake.
      if (!scripted && this.ground.fenced(h.x, h.z)) { const back = this.ground.fenced(h.safe.x, h.safe.z) ? this.arrival(this.bestArea()) : { x: h.safe.x, y: h.safe.y, z: h.safe.z, face: h.face, yaw: this.rig.yaw }; this.fx.burst(24, h.x, h.y + 0.9, h.z, 3, { kind: 2, color: 0xffe9a0, size: 0.36 }); this.place(back); sfx.pop(); }
    }
    if (f.recenter) recenter(this.rig, h);
    this.stepActors(dt); this.stepGlim(dt); this.stepTreasure(dt); this.stepWorld(dt); this.stepPals(dt);
    this.stepLife(dt); this.stepAlf(dt);
    this.stepLittleKing(dt);
    this.updateGate(dt);
    this.findPrompt();
    if ((f.act || this.tapped(f.taps)) && !busy) this.act();
    this.stepCamera(f, dt);
    this.stepped += dt;
    const look = this.port.hero().look;
    this.body.group.position.set(h.x, h.y + (this.board ? 1.02 : 0), h.z);
    this.body.rest = !busy && !this.board; this.body.gaze = this.mirrorOn ? null : this.gazeAt();
    if (this.body.doze > 0.6 && Math.random() < dt * 0.7) this.fx.add({ x: h.x + 0.3, y: h.y + 1.5, z: h.z, vx: 0.25, vy: 0.55, size: 0.32, life: 2.2, kind: 0, color: 0xcfe2ff, drag: 0.1 });
    const glim = colorOf(look.style?.glimt) ?? 0xffd65c; if (glim !== this.glimHex) { this.glimHex = glim; (this.glimBody.material as THREE.MeshLambertMaterial).color.setHex(glim); }
    if (this.mirrorOn) this.turnNow += (this.turnTo - this.turnNow) * (this.port.reduced ? 1 : ease(13, dt));
    this.body.update(this.board || this.room ? { vx: 0, vz: 0, vy: 0, face: this.room ? this.turnNow : h.face, grounded: true, jumping: 0, lifted: false, air: 0 } : { vx: h.vx, vz: h.vz, vy: h.vy, face: h.face, grounded: h.grounded, jumping: h.jumping, lifted: h.lifted, air: h.air }, this.t, dt, look);
    this.fx.update(dt); this.labels(dt);
    this.music.mood = areaAt(h.x, h.z).id === "ruin" ? 1 : 0; this.music.update(!this.paused);
    if (this.t - this.asked > 0.1) { this.asked = this.t; const p = this.port.hero(); this.port.me({ zone: 0, x: h.x, y: h.y, z: h.z, face: h.face, moving: Math.hypot(h.vx, h.vz) > 0.4, hero: p.kind, boots: p.look.boots, crown: p.look.crown, cloak: p.look.cloak, lantern: false }); }
    if (this.hud.say && this.t > this.sayUntil) this.set({ say: null });
    if (this.hud.title && this.t > this.titleUntil) this.set({ title: null });
    if (!this.hud.ready) this.set({ ready: true });
  }

  /** Han trykket på et monster litt unna: Mike løper bort til det av seg selv, til spilleren tar styringen igjen. */
  private seek: { a: Actor; t: number } | null = null;
  private runTo(f: { right: number; up: number; jump: boolean }, dt: number): { x: number; z: number } | null {
    const s = this.seek; if (!s) return null;
    const h = this.hero, c = s.a.c, dx = c.x - h.x, dz = c.z - h.z, d = Math.hypot(dx, dz) || 1; s.t += dt;
    if (f.jump || Math.hypot(f.right, f.up) > 0.2) { this.seek = null; return null; }
    if (d < this.gap(s.a) + 0.9) { this.seek = null; this.meet(s.a); return { x: 0, z: 0 }; }
    if (s.t > 6 || (s.t > 0.8 && Math.hypot(h.vx, h.vz) < 0.8)) { this.seek = null; if (d < 6 && Math.abs(c.y - h.y) < 1.5) this.meet(s.a); return null; }
    return { x: dx / d, z: dz / d };
  }
  private gap(a: Actor) { return Math.max(1.9, (a.data?.tall ?? 1.5) * 0.55 + 1.1) * (a.c.temper === "king" ? 2.1 : 1); }

  private fence: { gate: string; until: number } | null = null; private fenceFx = 0;

  // ─── Alf: eksperimentet som lever her ─────────────────────────────────────
  private alf!: AlfState; private alfRig!: AlfRig; private alfBushes!: AlfBushes; private alfWorld!: AlfWorld; private alfClock = 0; private alfSave = 30; private alfDirty = false; private alfTag!: HTMLDivElement; private alfDream: { text: string; until: number } | null = null;
  private bornAlf() {
    const foot = alfFooting(this.ground), now = Date.now();
    this.alfWorld = { food: 0, areas: 1, home: ALF_PLACES.home, hubs: ALF_PLACES.hubs.map((i) => PATH[i]!), sites: ALF_PLACES.sites, bushes: ALF_PLACES.bushes, road: alfRoad, walkable: foot.walkable, areaOf: (x, z) => AREAS.indexOf(areaAt(x, z)), hero: null, night: false };
    this.alfRig = new AlfRig(foot.height, ALF_PLACES.sites); this.scene.add(this.alfRig.group, this.alfRig.works);
    this.alfBushes = new AlfBushes(foot.height, ALF_PLACES.bushes); this.scene.add(this.alfBushes.group);
    this.alfTag = document.createElement("div"); this.alfTag.className = "adv-tag"; this.alfTag.hidden = true; this.tags.append(this.alfTag);
    this.alfSee();
    const raw = this.port.alf(), stored = raw ? alfOf(structuredClone(raw), ALF_PLACES.sites.length) : null;
    this.alf = stored ?? newAlf(now % 2147483647, this.alfWorld, now);
    // Han har levd videre mens ingen så på.
    if (wake(this.alf, now, this.alfWorld) || !stored) this.keepAlf();
  }
  /** Det Alf kan vite om verden akkurat nå: stjernestøvet fra sjakken, hvilke porter som er åpne, og om det er kveld. */
  private alfSee() { const w = this.alfWorld, hour = new Date().getHours(); w.food = this.port.alfFood(); w.areas = 1 + GATES.filter((g) => this.open.has(g.id)).length; w.night = hour >= 20 || hour < 7; w.hero = this.hero ? { x: this.hero.x, z: this.hero.z } : null; }
  private keepAlf() { this.alfDirty = false; this.alfSave = 45; this.alf.at = Date.now(); this.port.saveAlf(structuredClone(this.alf)); }
  private stepAlf(dt: number) {
    const rig = this.alfRig, h = this.hero; this.alfClock += dt;
    if (this.alfClock >= TICK_SECONDS) {
      this.alfClock = 0; this.alfSee();
      const near = Math.hypot(h.x - rig.x, h.z - rig.z) < 30; let big = false, shape = "";
      for (const e of alfTick(this.alf, this.alfWorld)) {
        if (e.type === "berries") this.fx.burst(Math.min(18, 6 + e.n * 2), rig.x, rig.head + 0.6, rig.z, 2.4, { kind: 2, color: 0xffd24a, size: 0.34, life: 1, gravity: 3 });
        if (e.type === "pick" && near) { const top = this.alfBushes.top(e.bush); if (top) { sfx.pop(); this.fx.burst(4, top.x, top.y - 0.2, top.z, 1.2, { kind: 2, color: 0xff6f8a, size: 0.24, life: 0.5 }); } }
        if (e.type === "eat" && near) { sfx.pop(); this.fx.burst(5, rig.x, rig.head, rig.z, 1.4, { kind: 2, color: 0xffe07a, size: 0.26, life: 0.5 }); }
        if (e.type === "piece") { const top = rig.tops[e.work]; if (top) this.fx.burst(12, top.x, top.y + 0.5, top.z, 2, { kind: 2, color: 0xfff0a0, size: 0.3, life: 0.7 }); if (near) sfx.tile(4); }
        if (e.type === "sing") { if (near) sfx.alf(e.notes); for (let i = 0; i < 4; i++) this.fx.add({ x: rig.x + (Math.random() - 0.5) * 0.6, y: rig.head + 0.2 + i * 0.18, z: rig.z, vy: 0.9, vx: (Math.random() - 0.5) * 0.5, kind: 2, color: e.kept ? 0x9ff5ff : 0xd8c9ff, size: 0.24, life: 1.2, drag: 0.4 }); }
        if (e.type === "greet") { rig.hop(); if (near) sfx.pop(); }
        if (e.type === "cocoon") { big = true; this.fx.burst(22, rig.x, rig.y + 0.7, rig.z, 2.4, { kind: 0, color: 0xfff1cf, size: 0.4, life: 0.9, drag: 1.2 }); }
        if (e.type === "stage") { big = true; this.fx.burst(46, rig.x, rig.y + 0.9, rig.z, 4.2, { kind: 2, color: 0xffe07a, size: 0.42, life: 1.2 }); if (near) sfx.gold(); shape = shapeOf(e.gene); }
        if (e.type === "brain" && !this.hud.cinema) this.title("Alf har forvandlet seg", `Han har fått ${shape || "en ny kropp"} – og ${e.grew} nye nerveceller.`, 6);
        if (e.type === "dream" && near) this.alfDream = { text: `💭 ${DREAMS[e.act] ?? ""}`, until: this.t + 2.4 };
        if (e.type === "work") { big = true; if (!this.hud.cinema) this.title("Alf har bygget noe", "Ingen vet hva det er. Ikke han heller.", 5); }
        if (e.type === "skill") { big = true; if (near && !this.hud.cinema) this.title("Alf har lært seg noe nytt", "Han satte sammen noe han kunne fra før, til en egen ferdighet.", 5); }
      }
      this.alfDirty = true; if (big) this.keepAlf();
    }
    this.alfGlade?.step(dt);
    rig.update(this.alf, this.t, dt, h, !!this.alfGlade, this.port.reduced);
    this.alfBushes.update(this.alf.bush, this.t, this.port.reduced);
    if (this.alfGlade && this.alfClock === 0) this.set({ alf: alfView(this.alf) });
    // Tankebobla når han drømmer.
    const dreamt = this.alfDream; if (dreamt && this.t < dreamt.until && this.alf.doing === "rest") this.pin(this.alfTag, rig.x, rig.head + 0.55, rig.z, 30, dreamt.text, "adv-tag adv-tag--say"); else this.alfTag.hidden = true;
    this.alfSave -= dt; if (this.alfDirty && this.alfSave <= 0) this.keepAlf();
  }
  private alfGlade: AlfGlade | null = null;
  // Å se i boka fra menyen er ikke en hilsen og gir ingen endring i vennskap.
  showAlf() {
    if (this.alfGlade || this.journey || this.battle || this.room) return;
    this.alfGlade = new AlfGlade(this.port.reduced);
    this.tags.hidden = true;
    this.input.reset();
    this.set({ alf: alfView(this.alf) });
  }
  turnAlf(angle: number) { if (this.alfGlade) this.alfGlade.angle += angle; }
  zoomAlf(on: boolean) { if (this.alfGlade) this.alfGlade.zoom = on; }
  closeAlf() {
    this.alfGlade?.dispose();
    this.alfGlade = null;
    this.tags.hidden = false;
    this.input.reset();
    this.set({ alf: null });
    this.gl.domElement.focus({ preventScroll: true });
  }
  private react(events: HeroEvent[], look: HeroLook) {
    const h = this.hero, water = this.ground.waterAt(h.x, h.z), wading = water > h.y + 0.05;
    for (const e of events) {
      if (e.type === "jump") { sfx.jump(e.n); this.fx.ring(h.x, h.y, h.z, 7 + e.n * 2, 1.6 + e.n * 0.5, wading ? 0xd8fbff : 0xf3e4c0); if (e.n === 3) this.fx.burst(10, h.x, h.y + 0.5, h.z, 2.2, { kind: 2, color: 0xffe07a, size: 0.34, life: 0.6 }); }
      if (e.type === "land") { sfx.land(e.speed); this.body.kick(-2.2 - e.speed * 0.24); this.fx.ring(h.x, h.y, h.z, 9, 1.2 + e.speed * 0.14, wading ? 0xd8fbff : 0xf3e4c0); }
      if (e.type === "bounce") { sfx.bounce(); this.body.kick(4.5); const cap = this.forest.caps.get(e.solid.id); if (cap) cap.squash = 1; this.fx.burst(12, h.x, h.y + 0.1, h.z, 2.6, { kind: 0, color: 0xffd0b0, size: 0.4, life: 0.7, drag: 1.5 }); this.fx.burst(6, h.x, h.y + 0.2, h.z, 3, { kind: 2, color: 0xfff0a0, size: 0.3 }); }
      if (e.type === "lift") { sfx.lift(); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; this.fx.add({ x: h.x + Math.sin(a) * 0.7, y: h.y + 0.5, z: h.z + Math.cos(a) * 0.7, vx: Math.cos(a) * 2, vz: -Math.sin(a) * 2, vy: 0.6, kind: 1, color: this.glimHex, size: 0.36, life: 0.45 }); } }
      if (e.type === "skid") { this.fx.ring(h.x, h.y, h.z, 6, 1.7); sfx.step(); }
      if (e.type === "fence") {
        // Han kom borti stjernesløret: et lite gnistregn der han traff, og beskjeden om hva som åpner det.
        this.fence = { gate: e.gate, until: this.t + 2.6 };
        if (this.t > this.fenceFx) { this.fenceFx = this.t + 0.4; sfx.pop(); this.fx.burst(9, h.x + Math.sin(h.face) * 0.5, h.y + 1, h.z + Math.cos(h.face) * 0.5, 1.8, { kind: 2, color: 0xffe9a0, size: 0.3, life: 0.6 }); }
      }
      if (e.type === "splash") { sfx.splash(); this.fx.burst(30, e.x, e.y + 0.1, e.z, 4.6, { kind: 0, color: 0xe6fdff, size: 0.36, gravity: 12, life: 0.8, drag: 0.4 }); this.fx.ring(h.x, h.y, h.z, 10, 2, 0xd8fbff); this.rig.x = h.x; this.rig.z = h.z; }
    }
    const speed = Math.hypot(h.vx, h.vz);
    if (h.grounded && speed > 2.4) {
      this.gestureT += speed * 0.016;
      if (this.gestureT > 0.62) { this.gestureT = 0; sfx.step(); const c = wading ? 0xe6fdff : pathDistance(h.x, h.z) < 1.4 ? 0xeed9ad : 0xb9e07a; this.fx.add({ x: h.x - h.vx * 0.05, y: h.y + 0.12, z: h.z - h.vz * 0.05, vy: 0.7, vx: -h.vx * 0.1, vz: -h.vz * 0.1, size: 0.34, life: 0.42, grow: 0.8, color: c, drag: 2 }); }
    }
    // Sporet fra garderoben.
    const trail = look.style?.trail;
    if (trail && speed > 2.6 && this.t > this.trailAt) {
      this.trailAt = this.t + (trail === "regnbue" ? 0.028 : 0.06); const x = h.x + (Math.random() - 0.5) * 0.5, y = h.y + 0.2 + Math.random() * 0.8, z = h.z + (Math.random() - 0.5) * 0.5;
      if (trail === "blader") this.fx.add({ x, y, z, vx: -h.vx * 0.1, vy: 0.7, vz: -h.vz * 0.1, kind: 3, color: pick([0x9bd34f, 0xf0b040, 0xe07a3a]), size: 0.17, life: 1.6, drag: 1, gravity: 1.3 });
      else if (trail === "bobler") this.fx.add({ x, y, z, vy: 0.9, kind: 0, color: 0xd6f1ff, size: 0.2 + Math.random() * 0.16, life: 1.3, gravity: -0.7, drag: 0.8 });
      else if (trail === "stjerner") this.fx.add({ x, y, z, vy: 0.3, kind: 2, color: 0xfff0a0, size: 0.28, life: 0.8 });
      else if (trail === "regnbue") this.fx.add({ x: h.x, y: h.y + 0.4, z: h.z, kind: 1, color: C1.setHSL((this.t * 0.8) % 1, 1, 0.6).getHex(), size: 0.46, life: 0.75 });
      else this.fx.add({ x, y, z, vy: 0.4, kind: 2, color: 0xffd24a, size: 0.26, life: 0.8 });
    }
  }

  private trailAt = 0; private glimHex = 0xffd65c; private glances = 0;
  /** Hva helten ser på: et våkent monster i nærheten, en skatt, eller – når han står stille – deg. */
  private gazeAt(): { x: number; y: number; z: number } | null {
    const h = this.hero; let best: { x: number; y: number; z: number } | null = null, near = 9;
    for (const a of this.actors) { if (!a.data || a.c.mode === "sleep") continue; const d = Math.hypot(a.c.x - h.x, a.c.z - h.z); if (d < near) { near = d; best = { x: a.c.x, y: a.c.y + a.data.tall * 0.75, z: a.c.z }; } }
    if (best) return best;
    for (const o of this.golds) if (o.mesh.visible && Math.hypot(o.x - h.x, o.z - h.z) < 7) return o;
    near = 4.5; for (const b of this.bellAt) { if (b.gone) continue; const d = Math.hypot(b.x - h.x, b.z - h.z); if (d < near) { near = d; best = b; } }
    if (best) return best;
    if (Math.hypot(h.vx, h.vz) > 0.3) { this.glances = this.t + 2.5; return null; }
    return (this.t - this.glances) % 6 < 2.2 ? this.camera.position : null;
  }
  private room: FittingRoom | null = null;
  private get mirrorOn() { return !!this.room; }
  private turnTo = 0;
  private turnNow = 0;
  private closeUp = false;
  /** Drei bare modellen i speilet. Spilleren og vennene beholder den samme retningen. */
  turnMirror(angle: number) {
    if (this.mirrorOn) this.turnTo += angle;
  }
  zoomMirror(on: boolean) { this.closeUp = on; }

  mirror(on: boolean) {
    if (on === this.mirrorOn) return;
    this.turnNow = this.turnTo = 0;
    this.closeUp = false;
    this.tags.hidden = on;
    if (on) {
      this.leaveBoard();
      this.room = new FittingRoom(this.port.reduced);
      this.room.scene.add(this.body.group);
      this.hero.vx = this.hero.vz = 0;
    } else {
      this.scene.add(this.body.group);
      this.body.group.position.set(this.hero.x, this.hero.y, this.hero.z);
      this.body.group.rotation.y = this.hero.face;
      this.room?.dispose();
      this.room = null;
    }
  }

  /** Lander han på hodet til en skapning, spretter han videre – og den ler av det. */
  private standOnCreatures() {
    const h = this.hero; if (h.grounded || h.vy > -1) return;
    for (const a of this.actors) {
      if (!a.data || a.rise < 0.9 || a.c.mode === "sleep") continue;
      const top = a.c.y + a.c.lift + a.data.tall * a.data.mark * (1 - a.c.squash * 0.4), r = Math.min(0.95, a.data.tall * 0.42) + 0.25;
      if (Math.hypot(h.x - a.c.x, h.z - a.c.z) < r && h.y < top + 0.15 && h.y > top - 0.6) { h.vy = 9.6; h.y = top; h.bounced = true; h.cut = false; h.lifted = false; h.jumping = 1; h.air = 0; bonk(a.c); sfx.bonk(); this.body.kick(3.5); this.fx.burst(9, h.x, top, h.z, 2.6, { kind: 2, color: 0xfff0a0, size: 0.34 }); this.bark(a, a.c.state === "done" ? "Hihi! En gang til!" : "Boing! Hei der oppe!"); return; }
    }
  }

  // ─── Skapningene ──────────────────────────────────────────────────────────
  private bark(a: Actor, text: string, secs = 2.4) { a.bubble = text; a.bubbleAt = this.t + secs; }
  private stepActors(dt: number) {
    const h = this.hero, g = this.ground;
    const scene: Scene = { heroX: h.x, heroY: h.y, heroZ: h.z, rnd: Math.random, heroUp: !h.grounded && h.air > 0.22 && !this.board, floor: (x, z, y) => g.floor(x, z, y + 0.4, 0.4).y,
      clear: (x, z, y) => { const p = g.push(x, z, y, 0.6, 1.3), t = g.terrain(p.x, p.z); return { x: p.x, z: p.z, ok: t > g.waterAt(p.x, p.z) - 0.35 && Math.abs(t - y) < 0.9 && g.slope(p.x, p.z).tan < 0.95 }; } };
    for (const a of this.actors) {
      const v = a.view, c = a.c; if (!v) continue;
      if (!a.data) { const got = this.port.figure(v.figure); a.data = got && { ...got, tall: got.tall * BIG }; if (a.data) { a.figure = new Figure(a.data); a.group.add(a.figure.group); a.group.visible = true; } else continue; }
      const far = Math.hypot(h.x - c.x, h.z - c.z), d = a.data;
      // After victory the hovering crown marks the rematch spot. The king
      // himself is now small and follows the hero instead.
      if (c.temper === "king" && v.state === "done" && !this.holding && !this.scripted) {
        if (!this.memoryCrown) {
          this.memoryCrown = new THREE.Mesh(crownGeometry(), paint({}, { glow: true, rim: 0.6 }));
          this.memoryCrown.scale.setScalar(2.5);
          this.scene.add(this.memoryCrown);
        }
        this.memoryCrown.visible = true;
        this.memoryCrown.position.set(c.x + 3.62, c.y + 1.3 + 0.12 * Math.sin(this.t * 2), c.z);
        this.memoryCrown.rotation.y = this.t;
        a.group.visible = false;
        continue;
      }
      if (c.temper === "king" && this.memoryCrown) this.memoryCrown.visible = false;
      a.rise = Math.min(1, a.rise + dt * 1.6);
      // Nærmeste våkne nabo, til en prat.
      scene.buddy = null; let nb: Actor | null = null, nd = 5.4;
      for (const o of this.actors) if (o !== a && o.data && o.c.mode !== "sleep" && Math.abs(o.c.y - c.y) < 1.6) { const q = Math.hypot(o.c.x - c.x, o.c.z - c.z); if (q < nd) { nd = q; nb = o; } }
      if (nb) scene.buddy = { x: nb.c.x, z: nb.c.z };
      if (a.reply && this.t >= a.replyAt) { this.bark(a, a.reply, 2); a.reply = ""; }
      for (const e of stepCreature(c, scene, dt)) {
        if (far > 26) continue;
        const k = far < 14;
        if (e === "fidget" && far < 16) this.bark(a, pick(HABITS[c.id] ?? ["…"]), 2);
        if (e === "gasp" && k) this.bark(a, pick(["Oi!", "Wow!", "Så høyt!"]), 1.4);
        if (e === "follow" && k) { this.bark(a, pick(["Vent på meg!", "Jeg blir med!", "Hvor skal vi?"]), 2.4); sfx.pop(); }
        if (e === "bye" && k) this.bark(a, pick(["Ha det, mester!", "Lykke til!", "Slå dem alle!"]), 2.4);
        if (e === "chat" && far < 18) { this.bark(a, pick(CHATS), 2.2); if (nb && answer(nb.c, c.x, c.z)) { nb.reply = pick(ANSWERS); nb.replyAt = this.t + 1.3; } }
        if (e === "notice" && k) { sfx.notice(); this.bark(a, BARKS[c.id]?.[0] ?? "Hei!"); this.fx.burst(5, c.x, c.y + d.tall + 0.2, c.z, 1.6, { kind: 2, color: 0xfff07a, size: 0.36 }); }
        if (e === "wave" && k) this.bark(a, BARKS[c.id]?.[1] ?? BARKS[c.id]?.[0] ?? "Skal vi spille?", 3.2);
        if (e === "land" && far < 18) this.fx.ring(c.x, c.y, c.z, 5, 1);
        if (e === "charge" && k) this.bark(a, "ANGRIIIP!");
        if (e === "bonk" && k) { sfx.bonk(); this.fx.burst(7, c.x, c.y + d.tall, c.z, 1.8, { kind: 2, color: 0xfff07a, size: 0.36, life: 1 }); this.bark(a, "Oi … svimmel."); }
        if (e === "cheer" && k) { sfx.cheer(); this.bark(a, "Hei, mester!"); this.fx.burst(8, c.x, c.y + d.tall, c.z, 2.2, { kind: 2, color: 0xffd24a, size: 0.32 }); }
      }
      // Helten og skapningen dytter hverandre litt, i stedet for å gå gjennom hverandre.
      const near = Math.min(1.05, d.tall * 0.36) + FEEL.radius * 0.7; if (!this.board && far < near && Math.abs(h.y - c.y) < d.tall * 0.8 && far > 0.01) { const k = (near - far) / far, p = g.push(h.x + (h.x - c.x) * k, h.z + (h.z - c.z) * k, h.y, FEEL.radius, FEEL.height); h.x = p.x; h.z = p.z; }
      const visible = (far < 70 || c.temper === "king") && (this.scripted !== null || Math.hypot(this.camera.position.x - c.x, this.camera.position.z - c.z) > (c.temper === "king" ? d.tall * 1.15 : 2.6)); a.group.visible = visible; if (!visible) continue;
      const king = c.temper === "king", sleep = c.mode === "sleep", pop = 1 - Math.pow(1 - a.rise, 3), s = (d.tall / d.height) * pop * (king ? 1.75 : 1) * (1 + 0.16 * Math.sin(a.rise * Math.PI)), q = c.squash * c.squash, wide = 1 + q * 0.42;
      const breathe = sleep ? 1 + 0.035 * Math.sin(this.t * 1.5 + c.homeX) : 1 + 0.018 * Math.sin(this.t * 2.3 + c.homeX);
      if (c.speed > 2.4 && c.lift < 0.02 && far < 30 && Math.random() < dt * 7) this.fx.add({ x: c.x, y: c.y + 0.1, z: c.z, vy: 0.6, size: 0.3, life: 0.4, grow: 0.8, color: 0xeed9ad, drag: 2 });
      a.group.position.set(c.x, c.y + c.lift + d.hover, c.z); a.group.rotation.set(sleep && !king ? 0.16 : 0, king && sleep ? 0 : c.face, sleep && !king ? 0.1 * Math.sin(this.t * 0.7) : 0); a.group.scale.set(s * wide, s * (1 - q * 0.45) * breathe, s * wide);
      const rate = c.clip === "walk" ? Math.max(0.6, c.speed / (d.tall * 0.8)) : c.clip === "run" ? Math.max(0.7, c.speed / (d.tall * 2)) : sleep ? 0.45 : 1;
      if (far < 45 || king) a.figure!.play(c.clip, c.at * rate, c.loop, dt);
      if (sleep && far < 22 && Math.random() < dt * 0.55) this.fx.add({ x: c.x + 0.3, y: c.y + d.tall * (king ? 1.7 : 1), z: c.z, vx: 0.25, vy: 0.55, size: 0.32, life: 2.2, kind: 0, color: 0xcfe2ff, drag: 0.1 });
    }
  }

  // ─── Glimt ────────────────────────────────────────────────────────────────
  private throwGlim() { const g = this.glim, h = this.hero; if (g.out > 0) return; g.out = 0.62; g.dx = Math.sin(h.face); g.dz = Math.cos(h.face); g.x = h.x + g.dx * 0.6; g.y = h.y + 0.9; g.z = h.z + g.dz * 0.6; g.hit.clear(); sfx.glim(); this.body.kick(1.4); }
  private guideTo(): { x: number; z: number } | null {
    if (riverOpen(this.view.world) && !this.port.hasDock()) return { x: 0, z: -71 };
    const open = this.view.scenes["forest"]!.filter((s) => s.state === "open"), next = open.find((s) => s.boss) ?? open[0], home = HOMES.find((x) => `adv:${x.station}` === next?.id), a = this.actors.find((x) => x.home === home);
    return a ? { x: a.c.x, z: a.c.z } : null;
  }
  private stepGlim(dt: number) {
    const g = this.glim, h = this.hero; let x: number, y: number, z: number, rate = 5;
    if (g.out > 0) {
      g.out -= dt; const k = 1 - g.out / 0.62, reach = Math.sin(Math.min(1, k) * Math.PI) * 6.4;
      x = h.x + g.dx * (0.6 + reach); z = h.z + g.dz * (0.6 + reach); y = h.y + 0.85; rate = 40;
      this.fx.add({ x: g.x, y: g.y, z: g.z, kind: 1, color: this.glimHex, size: 0.42, life: 0.35 });
      if (this.view.world > 1)
        this.fx.add({
          x: g.x + 0.25 * Math.cos(this.t * 25),
          y: g.y + 0.25 * Math.sin(this.t * 25),
          z: g.z,
          kind: 2,
          color: 0xffb334,
          size: 0.36,
          life: 0.49,
        });
      for (const a of this.actors) if (a.data && !g.hit.has(a.c.id) && Math.hypot(a.c.x - g.x, a.c.z - g.z) < 1.1 && Math.abs(a.c.y + a.data.tall / 2 - g.y) < 1.6) { g.hit.add(a.c.id); if (a.c.mode === "sleep") this.bark(a, "Zzz … ikke ennå …"); else { a.c.squash = 0.6; a.c.calm = 0; sfx.bonk(); this.fx.burst(8, g.x, g.y, g.z, 2, { kind: 2, color: 0xffd65c, size: 0.34 }); } }
      for (const c of this.forest.caps.values()) if (!g.hit.has(c.def.id) && Math.hypot(c.def.x - g.x, c.def.z - g.z) < c.def.r && Math.abs(c.def.top - g.y) < 1) { g.hit.add(c.def.id); c.squash = Math.max(c.squash, 0.6); }
    } else if (g.guide) {
      const to = this.guideTo(); if (!to) { this.guide(false); return; }
      const d = Math.hypot(to.x - h.x, to.z - h.z); let gx = to.x, gz = to.z;
      if (d > 9) { const me = nearestOnPath(h.x, h.z), it = nearestOnPath(to.x, to.z); if (Math.abs(me - it) > 6) { const p = pointOnPath(me + Math.sign(it - me) * Math.min(6.5, Math.abs(it - me))); gx = p[0]; gz = p[1]; } else { gx = h.x + ((to.x - h.x) / d) * 5; gz = h.z + ((to.z - h.z) / d) * 5; } }
      else if (d < 3.6) this.guide(false);
      x = gx; z = gz; y = Math.max(this.ground.floor(gx, gz, 99, 0).y, h.y - 1) + 1.7 + 0.25 * Math.sin(this.t * 4); rate = 2.6;
      if (this.t > this.trail) { this.trail = this.t + 0.045; this.fx.add({ x: g.x, y: g.y, z: g.z, vy: -0.25, kind: 1, color: this.glimHex, size: 0.3, life: 1.1 }); }
    } else { const a = this.rig.yaw + 0.9; x = h.x + Math.sin(a) * 0.95 + 0.14 * Math.sin(this.t * 1.9); z = h.z + Math.cos(a) * 0.95 + 0.14 * Math.cos(this.t * 2.2); y = h.y + 1.75 + 0.16 * Math.sin(this.t * 2.8); }
    const k = ease(rate, dt); g.x += (x - g.x) * k; g.y += (y - g.y) * k; g.z += (z - g.z) * k;
    g.group.position.set(g.x, g.y, g.z); g.group.rotation.set(0, g.out > 0 ? this.t * 26 : Math.atan2(h.x - g.x, h.z - g.z), 0.2 * Math.sin(this.t * 23)); g.group.scale.setScalar(1 + (g.out > 0 ? 0.5 : 0.06 * Math.sin(this.t * 5)));
  }

  // ─── Skatter ──────────────────────────────────────────────────────────────
  private stepTreasure(dt: number) {
    const h = this.hero, g = this.glim, hx = h.x, hy = h.y + 0.75, hz = h.z, M = this.tmp;
    let dirty = false;
    this.bellAt.forEach((b, i) => {
      if (b.gone >= 1 && b.gone < 2) { b.gone = 2; M.makeScale(0, 0, 0); this.bells.setMatrixAt(i, M); dirty = true; return; } if (b.gone) return;
      const near = Math.hypot(b.x - hx, (b.y - hy) * 0.8, b.z - hz) < 1.05 || (g.out > 0 && Math.hypot(b.x - g.x, b.y - g.y, b.z - g.z) < 1.1);
      if (near) { b.gone = 1; sfx.bell(); this.fx.burst(12, b.x, b.y, b.z, 2.4, { kind: 2, color: 0x8fc4ff, size: 0.36, life: 0.6 }); this.port.found(`w1:bell:${i}`); const n = this.port.finds().bells.size; this.set({ bells: n }); if (n === 20 || n === 40) this.reward(n); return; }
      if (Math.abs(b.x - hx) + Math.abs(b.z - hz) < 60) { E.set(0.22 * Math.sin(this.t * 2.4 + i), this.t * 1.3 + i, 0); M.makeRotationFromEuler(E); M.setPosition(b.x, b.y + 0.12 * Math.sin(this.t * 2 + i * 0.7), b.z); this.bells.setMatrixAt(i, M); dirty = true; }
    });
    if (dirty) this.bells.instanceMatrix.needsUpdate = true;
    for (const o of this.golds) {
      if (this.showing === o) continue; const def = GOLD.find((x) => x.id === o.id)!; o.mesh.visible = !o.taken && (!def.earned || o.taken < 0 || this.earned.has(o.id));
      if (!o.mesh.visible) continue;
      o.mesh.position.set(o.x, o.y + 0.12 * Math.sin(this.t * 2), o.z); o.mesh.rotation.y = this.t * 1.6;
      if (Math.random() < dt * 5) this.fx.add({ x: o.x + (Math.random() - 0.5), y: o.y + Math.random(), z: o.z + (Math.random() - 0.5), vy: 0.4, kind: 2, color: 0xffe07a, size: 0.26, life: 0.9 });
      if (Math.hypot(o.x - hx, (o.y + 0.4 - hy) * 0.7, o.z - hz) < 1.25) this.takeGold(o, def);
    }
    if (this.run) {
      const before = Math.ceil(this.run.left); this.run.left -= dt; if (Math.ceil(this.run.left) !== before && this.run.left < 6) sfx.tick();
      for (const l of this.lights) if (l.mesh.visible) { l.mesh.position.set(l.x, l.y + 0.14 * Math.sin(this.t * 3 + l.x), l.z); l.mesh.rotation.y = this.t * 2.4; if (Math.hypot(l.x - hx, (l.y - hy) * 0.8, l.z - hz) < 1.2) { l.mesh.visible = false; this.run.got.add(l.id); sfx.hop(this.run.got.size); this.fx.burst(16, l.x, l.y, l.z, 3, { kind: 2, color: 0x9ff8ff, size: 0.4 }); } }
      if (this.run.got.size === this.lights.length) { this.run = null; this.earned.add("lights"); sfx.gold(); this.say("You made it! Grab the golden knight!", 4); const o = this.golds.find((x) => x.id === "lights")!; this.fx.burst(24, o.x, o.y, o.z, 3.4, { kind: 2, color: 0xffd24a, size: 0.4 }); }
      else if (this.run.left <= 0) { this.run = null; for (const l of this.lights) l.mesh.visible = false; sfx.wrong(); this.say("So close! Touch the lantern and try again.", 4); }
      this.set({ timer: this.run ? { left: Math.ceil(this.run.left), got: this.run.got.size, of: this.lights.length } : null });
    }
  }
  private readonly tmp = new THREE.Matrix4();
  private readonly earned = new Set<string>();
  /** Gullspringeren han holder fram akkurat nå. */
  private showing: Orb | null = null;
  private reward(n: number) { const leafy = n === 40; setTimeout(() => sfx.gold(), 200); this.set({ banner: { kind: "bells", title: leafy ? "Bladkappen er din!" : "Sopphatten er din!", sub: `${n} blåklokker funnet. Den ligger i garderoben.` } }); this.play([{ ...wait(3.4), end: () => this.set({ banner: null }) }], false); this.body.wave = 1.5; }
  private takeGold(o: Orb, def: (typeof GOLD)[number]) {
    o.taken = 1; this.port.found(`w1:gold:${o.id}`); const n = this.port.finds().gold.size; this.set({ gold: n }); this.leaveBoard();
    const h = this.hero, a = this.freeView(this.rig.yaw, 5.2); h.vx = h.vz = 0; h.face = a;
    this.fx.burst(40, h.x, h.y + 1.4, h.z, 4.4, { kind: 2, color: 0xffd24a, size: 0.46, life: 1.1 }); sfx.star(); this.pony.visible = false;
    o.mesh.visible = false; const cam = (k: number): Shot => ({ px: h.x + Math.sin(a) * (5.2 - k * 0.5), py: h.y + 2.1, pz: h.z + Math.cos(a) * (5.2 - k * 0.5), lx: h.x, ly: h.y + 1, lz: h.z });
    this.play([{ secs: 3.2, start: () => { this.body.wave = 2.6; this.set({ banner: { kind: "gold", title: `Gullspringer ${n} av ${GOLD.length}`, sub: n === GOLD.length ? "Alle fem! Gullsporet ligger i garderoben." : def.name } }); }, cam, during: () => { this.showing = o; o.mesh.visible = true; o.mesh.position.set(h.x, h.y + 1.85 + 0.06 * Math.sin(this.t * 5), h.z); o.mesh.rotation.y = this.t * 3.4; }, end: () => { this.showing = null; o.mesh.visible = false; this.set({ banner: null }); } }]);
  }

  // ─── Verden rundt ─────────────────────────────────────────────────────────
  private stepWorld(dt: number) {
    for (const c of this.forest.caps.values()) {
      const want = !c.def.gate || this.open.has(c.def.gate) ? 1 : 0; c.grow += (want - c.grow) * ease(want ? 2.4 : 30, dt); c.group.visible = c.grow > 0.02;
      c.squash = Math.max(0, c.squash - dt * 1.7); const w = c.squash > 0 ? Math.sin((1 - c.squash) * 17) * c.squash * 0.3 : 0, breathe = c.def.bounce ? 0.02 * Math.sin(this.t * 2.6 + c.def.x) : 0;
      c.group.scale.set(c.grow * (1 + w * 0.7), Math.max(0.01, c.grow * (1 - w - breathe)), c.grow * (1 + w * 0.7));
    }
    for (const l of this.forest.lilies) { const s = this.ground.solids.find((x) => x.id === l.id)!; const on = this.hero.on === s ? 0.07 : 0; l.mesh.position.set(s.cx, s.cy - 0.06 - on + 0.02 * Math.sin(this.t * 1.7 + s.x), s.cz); l.mesh.rotation.y += dt * 0.12; }
    // Stjernebrua stiger rute for rute.
    this.riseBridge = this.open.has("bridge") ? Math.min(BRIDGE.rows + 2, this.riseBridge + dt * (this.stepped < 0.5 ? 400 : 4.2)) : 0;
    this.forest.bridge.forEach((t, i) => { const k = Math.max(0, Math.min(1, this.riseBridge - i)), e = k < 1 ? 1 - Math.pow(1 - k, 3) + Math.sin(k * Math.PI) * 0.16 : 1; t.position.y = bridgeRow(i).top - (1 - e) * 3.4 + (k >= 1 ? 0.02 * Math.sin(this.t * 1.4 + i * 0.6) : 0); t.visible = k > 0 || this.riseBridge > 0; });
    const door = (g: THREE.Group, open: boolean, y: number, down: number) => { const to = open ? y + down : y; g.position.y += (to - g.position.y) * ease(this.stepped < 0.5 ? 60 : 1.5, dt); g.visible = Math.abs(g.position.y - y) < Math.abs(down) * 0.97; };
    door(this.forest.doors.root, this.open.has("root"), this.forest.doors.rootY, -8.5); door(this.forest.doors.castle, this.open.has("castle"), 8, 6.4);
    // Stjernesløret løser seg opp når porten åpner seg.
    for (const g of GATES) { const m = this.forest.veils[g.id], u = (m.material as THREE.ShaderMaterial).uniforms["uShow"]!, to = this.open.has(g.id) ? 0 : 1; u.value += (to - u.value) * ease(this.stepped < 0.5 ? 60 : 2.2, dt); m.visible = u.value > 0.01; }
    (this.forest.lantern.material as THREE.Material).visible = true;
    // Fossen spruter, og blader daler ned.
    const h = this.hero; if (Math.hypot(h.x + 14, h.z + 28) < 34) for (let i = 0; i < 2; i++) if (Math.random() < dt * 34) this.fx.add({ x: -14 + (Math.random() - 0.5) * 3.8, y: 1.5, z: -30.6 + Math.random() * 0.9, vx: (Math.random() - 0.5) * 1.6, vy: 1 + Math.random() * 1.7, vz: 0.6 + Math.random(), size: 0.8, life: 1.1, color: 0xf2feff, gravity: 1.6, grow: 1.1 });
    if (Math.random() < dt * 5) { const y = h.y + 5 + Math.random() * 3; this.fx.add({ x: h.x + (Math.random() - 0.5) * 20, y, z: h.z + (Math.random() - 0.5) * 20, vx: 0.7, vy: -0.75, vz: 0.35, size: 0.16, life: 6, kind: 3, drag: 0, color: h.y > 12 ? 0xf0a7c4 : h.y > 6 ? 0xf0b040 : 0x9bd34f }); }
    const area = areaAt(h.x, h.z); this.stepMood(area.id, dt);
    if (area.id !== this.lastArea && !this.hud.cinema) {
      const first = !this.lastArea;
      this.lastArea = area.id;
      this.set({ area: area.name });
      if (!first || !this.greeted)
        this.title(
          first ? "Gaffelskogen" : area.name,
          first
            ? `Verden 1 · ${this.view.worlds[0]!.from}–${this.view.worlds[0]!.to} Elo`
            : {
                clearing: "Der eventyret starter",
                mushrooms: "Hopp på de røde soppene",
                heights: "Utsikt over hele skogen",
                ruin: "Soppkongens borg",
              }[area.id],
          3.4,
        );
      this.greeted = true;
    }
    if (this.t > this.hintAt && !this.hud.say && !this.hud.cinema && this.stepped > 1) this.hint();
  }
  private greeted = false;
  /** Hvert område har sitt eget lys: lysningen er klar, soppskogen grønnblå og glødende, høydene gylne, ruinen rosa. */
  private stepMood(id: Area["id"], dt: number) {
    const m = MOODS[id], k = this.stepped < 0.5 ? 1 : ease(0.8, dt), fog = this.scene.fog as THREE.FogExp2;
    this.sun.color.lerp(C1.setHex(m.sun), k); this.sun.intensity += (m.power - this.sun.intensity) * k;
    this.hemi.color.lerp(C1.setHex(m.sky), k); this.hemi.groundColor.lerp(C1.setHex(m.ground), k); this.hemi.intensity += (m.hemi - this.hemi.intensity) * k;
    shared.uSky.value.copy(this.hemi.color);
    fog.color.lerp(C1.setHex(m.fog), k); fog.density += (m.dens - fog.density) * k; this.water.uniforms.fogColor.value.copy(fog.color); this.water.uniforms.fogDensity.value = fog.density;
    this.post.tint.lerp(V1.set(m.tint[0], m.tint[1], m.tint[2]), k); this.post.glow += (m.bloom - this.post.glow) * k;
    shared.uGlow.value += (m.glow - shared.uGlow.value) * k; shared.uCloud.value += (m.cloud - shared.uCloud.value) * k;
  }
  private stepLife(dt: number) {
    const h = this.hero, out = this.lifeEvents; out.length = 0;
    this.life.update(this.t, dt, { x: h.x, y: h.y, z: h.z, speed: Math.hypot(h.vx, h.vz) }, out);
    for (const e of out) {
      const d = Math.hypot(e.x - h.x, e.z - h.z), vol = Math.max(0, 1 - d / 26);
      if (e.type === "splash") { if (d < 40) { this.fx.burst(9, e.x, e.y + 0.05, e.z, 2.6, { kind: 0, color: 0xe6fdff, size: 0.26, gravity: 11, life: 0.6, drag: 0.4 }); this.fx.ring(e.x, e.y - 0.05, e.z, 6, 1.1, 0xd8fbff); } if (vol > 0) sfx.plop(vol); }
      else if (e.type === "flutter") { for (let i = 0; i < 5; i++) this.fx.add({ x: e.x + (Math.random() - 0.5), y: e.y + 0.3 + Math.random() * 0.5, z: e.z + (Math.random() - 0.5), vx: (Math.random() - 0.5) * 2, vy: 1 + Math.random(), vz: (Math.random() - 0.5) * 2, size: 0.13, life: 1.6, kind: 3, drag: 1.2, gravity: 1.5, color: 0xf4f6fa }); if (vol > 0) sfx.flutter(vol); }
      else if (vol > 0.3) sfx.chirp(vol);
    }
  }
  private title(name: string, sub: string, secs: number) { this.titleUntil = this.t + secs; this.set({ title: { name, sub } }); }
  private hints = 0;
  /** Mike småprater – og lærer bort bevegelsene underveis. Mike snakker alltid engelsk. */
  private hint() {
    const list = ["Swipe to look around. Jump three times in a row for a BIG one!", "Throw Glimt in mid-air – it lifts you a little.", "Red mushrooms are trampolines. Hold jump to go higher!", this.view.mike, "Five golden knights are hiding in this forest. Look up. Look behind things.", "Stars open the way. And stars are won at the board."];
    this.say(list[this.hints % list.length]!, 6.5); this.hints++; this.hintAt = this.t + 26 + this.hints * 9;
  }
  private rays(): THREE.Mesh {
    // Lysstråler som siver ned mellom trærne.
    const list: THREE.BufferGeometry[] = [], D = shared.uSun.value;
    for (const [x, z, y, w] of [[-9, 24, 0, 2.4], [12, 33, 0, 2], [3, -13, 1, 2.6], [-11, -20, 1, 2.2], [14, -20, 1, 1.8], [-8, -44, 8, 2.4], [-4, -66, 13, 2.8], [22, 18, 0, 2]] as const) { const g = new THREE.CylinderGeometry(w * 0.55, w * 1.25, 19, 14, 1, true); g.translate(0, 9.5, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(D.x, D.y, D.z))); g.translate(x, y, z); list.push(g); }
    const g = merge(list), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: shared.uTime }, vertexShader: "varying vec2 vUv; varying vec3 vN,vV,vP; void main(){ vUv=uv; vP=position; vec4 v=modelViewMatrix*vec4(position,1.); vV=-v.xyz; vN=normalMatrix*normal; gl_Position=projectionMatrix*v; }", fragmentShader: "varying vec2 vUv; varying vec3 vN,vV,vP; uniform float uTime; void main(){ float e=pow(abs(dot(normalize(vN),normalize(vV))),1.6); float a=e*smoothstep(0.,.28,vUv.y)*(1.-smoothstep(.45,1.,vUv.y))*(.75+.25*sin(uTime*.4+vP.x))*smoothstep(3.,9.,length(vV)); gl_FragColor=vec4(vec3(1.,.88,.56)*a*.083,1.); }" }));
    m.renderOrder = 4; return m;
  }

  // ─── Venner ───────────────────────────────────────────────────────────────
  private stepPals(dt: number) {
    const live = this.port.pals().filter((p) => p.zone === 0), ids = new Set(live.map((p) => p.id));
    for (const [id, p] of this.pals) if (!ids.has(id)) { this.scene.remove(p.rig.group); p.rig.dispose(); p.tag.remove(); this.pals.delete(id); }
    for (const p of live) {
      let q = this.pals.get(p.id);
      if (q && q.hero !== p.hero) { this.scene.remove(q.rig.group); q.rig.dispose(); q.tag.remove(); this.pals.delete(p.id); q = undefined; }
      if (!q) { const tag = document.createElement("div"); tag.className = "adv-tag adv-tag--pal"; this.tags.append(tag); q = { rig: new HeroRig(this.heroes[p.hero], p.hero), tag, x: p.x, y: p.y, z: p.z, face: p.face, vx: 0, vz: 0, hero: p.hero, waved: false }; this.scene.add(q.rig.group); this.pals.set(p.id, q); }
      if (Math.hypot(p.x - q.x, p.z - q.z) > 9) { q.x = p.x; q.y = p.y; q.z = p.z; }
      const ox = q.x, oz = q.z, oy = q.y, k = ease(7, dt); q.x += (p.x - q.x) * k; q.y += (p.y - q.y) * ease(10, dt); q.z += (p.z - q.z) * k; q.face = wrap(q.face + wrap(p.face - q.face) * ease(10, dt));
      q.vx += ((q.x - ox) / dt - q.vx) * ease(12, dt); q.vz += ((q.z - oz) / dt - q.vz) * ease(12, dt);
      if (p.wave && !q.waved) q.rig.wave = 2.2; q.waved = p.wave;
      const air = q.y > this.ground.floor(q.x, q.z, q.y).y + 0.25; q.rig.group.position.set(q.x, q.y, q.z);
      q.rig.update({ vx: q.vx, vz: q.vz, vy: (q.y - oy) / dt, face: q.face, grounded: !air, jumping: air ? 1 : 0, lifted: false, air: 0 }, this.t + 3, dt, { boots: p.boots, crown: p.crown, cloak: p.cloak, style: lookFromCode(p.look) });
      this.pin(q.tag, q.x, q.y + 1.95, q.z, 40, `${p.wave ? "👋 " : ""}${p.name}`, "adv-tag adv-tag--pal");
    }
  }

  // ─── Navneskilt og snakkebobler ───────────────────────────────────────────
  private readonly v3 = new THREE.Vector3();
  private pin(el: HTMLDivElement, x: number, y: number, z: number, far: number, text: string, cls: string): boolean {
    const v = this.v3.set(x, y, z), d = v.distanceTo(this.camera.position); v.project(this.camera);
    const show = v.z < 1 && d < far && Math.abs(v.x) < 1.02 && Math.abs(v.y) < 1.02 && !this.hud.cinema; if (el.hidden === show) el.hidden = !show; if (!show) return false;
    if (el.textContent !== text) el.textContent = text; if (el.className !== cls) el.className = cls;
    el.style.transform = `translate(${((v.x * 0.5 + 0.5) * this.host.clientWidth).toFixed(1)}px, ${((-v.y * 0.5 + 0.5) * this.host.clientHeight).toFixed(1)}px) translate(-50%,-100%) scale(${Math.max(0.72, Math.min(1, 9 / d + 0.3)).toFixed(3)})`; el.style.zIndex = String(Math.max(1, 90 - Math.round(d))); return true;
  }
  private labels(dt: number) {
    void dt;
    for (const a of this.actors) {
      const v = a.view, d = a.data; if (!v || !d || (this.focus && this.focus !== a)) { a.tag.hidden = true; continue; }
      const king = a.c.temper === "king",
        memory = king && this.memoryCrown?.visible,
        top = memory
          ? a.c.y + 2.44
          : a.c.y + a.c.lift + d.hover + d.tall * d.mark * (king ? 1.75 : 1) + 0.28,
        talking = a.bubble && this.t < a.bubbleAt,
        far = Math.hypot(this.hero.x - a.c.x, this.hero.z - a.c.z);
      const text = memory
        ? this.camera.aspect < 1
          ? "★ Omkamp"
          : "★ Soppkongens krone"
        : talking
          ? a.bubble
          : v.state === "locked"
            ? far < 7
              ? "Zzz"
              : ""
            : v.state === "done"
              ? `★ ${v.name}`
              : v.name;
      if (!text || (v.state === "done" && !talking && far > 12)) { a.tag.hidden = true; continue; }
      this.pin(
        a.tag,
        memory ? this.memoryCrown!.position.x : a.c.x,
        top,
        a.c.z,
        talking ? 26 : king ? 34 : 24,
        text,
        `adv-tag${talking ? " adv-tag--say" : ""}${v.state === "done" ? " is-done" : v.state === "locked" ? " is-asleep" : " is-open"}${v.boss ? " is-boss" : ""}`,
      );
    }
  }

  // ─── Det han kan gjøre akkurat her ────────────────────────────────────────
  private findPrompt() {
    if (this.hud.cinema || this.focus || this.board || this.mirrorOn) { this.set({ prompt: this.board ? { id: "leave-board", label: "Gå av brettet" } : null }); return; }
    if (this.gate?.root.visible && nearGate(this.hero.x, this.hero.z)) {
      this.set({
        prompt: { id: "river", label: "Gå gjennom portalen", note: "Bindingselva · Verden 2" },
      });
      return;
    }
    const h = this.hero; let best: Prompt | null = null, near = 9;
    for (const a of this.actors) {
      const v = a.view; if (!v || !a.data) continue;
      const king = a.c.temper === "king",
        d = Math.hypot(
          h.x - (king && this.memoryCrown?.visible ? this.memoryCrown.position.x : a.c.x),
          h.z - a.c.z,
        );
      if (d > this.gap(a) + 1.5 || d > near || Math.abs(h.y - a.c.y) > 2.4) continue;
      near = d;
      best = v.state === "locked"
        ? { id: "", label: king ? "Soppkongen sover" : "Den sover ennå", locked: true, note: king ? this.kingNote() : "Slå de som er våkne først, så våkner den." }
        : { id: v.id, label: v.kind === "puzzle" ? (v.state === "done" ? "Øv på gåten" : "Løs gåten") : v.state === "done" ? `Omkamp mot ${v.name}` : v.boss ? "Utfordre Soppkongen" : `Spill mot ${v.name}` };
    }
    if (!best && Math.hypot(h.x - this.alfRig.x, h.z - this.alfRig.z) < 3.4 && Math.abs(h.y - this.alfRig.y) < 2.5) best = { id: "alf", label: "Hils på Alf", note: `Han ${alfDoing(this.alf)}` };
    if (!best) {
      if (!this.run && !this.port.finds().gold.has("lights") && !this.earned.has("lights") && Math.hypot(h.x - LANTERN.x, h.z - LANTERN.z) < 2) best = { id: "lantern", label: "Tenn lykta", note: `Rekk alle lysene på ${LANTERN.seconds} sekunder` };
      else if (Math.max(Math.abs(h.x - BOARD.x), Math.abs(h.z - BOARD.z)) < 6.6 && Math.abs(h.y - BOARD.y) < 1.6) best = { id: "board", label: "Prøv Springerbrettet", note: "Hopp som en springer og finn gaffelen" };
      else for (const g of GATES) if (!this.open.has(g.id) && (Math.hypot(h.x - g.x, h.z - g.z) < 6 || (this.fence?.gate === g.id && this.t < this.fence.until))) { const left = g.stars - this.stars(); best = { id: "", label: g.name, locked: true, note: `Åpner seg med ${g.stars} ★ – du mangler ${left}. Stjerner vinner du ved brettet.` }; break; }
    }
    this.set({ prompt: best });
  }
  /** Hva som vekker Soppkongen: alle på stien slått – da står Elo-tallet på taket. */
  private kingNote() { const left = this.view.starsTotal - 1 - this.view.stars; return left > 0 ? `Han våkner når alle i skogen er slått – ${left} igjen – eller når du har ${this.view.to} Elo.` : `Han våkner når du har ${this.view.to} Elo. Du har ${this.view.elo}.`; }
  private tapped(taps: { x: number; y: number }[]): boolean {
    if (!taps.length) return false; const r = this.host.getBoundingClientRect(), t = taps[0]!, x = ((t.x - r.left) / r.width) * 2 - 1, y = -((t.y - r.top) / r.height) * 2 + 1;
    if (this.board) { this.tapBoard(x, y); return false; }
    if (this.memoryCrown?.visible && this.hero.z < -61) {
      const pt = this.v3.copy(this.memoryCrown.position).project(this.camera);
      if (pt.z < 1 && Math.hypot((pt.x - x) * this.camera.aspect, pt.y - y) < 0.16) {
        this.rematchKing();
        return false;
      }
    }
    if (this.gate?.root.visible && this.hero.z < -61) {
      const pt = this.v3.copy(this.gate.root.position).project(this.camera);
      if (pt.z < 1 && Math.hypot((pt.x - x) * this.camera.aspect, pt.y - y) < 0.35) {
        this.travelRiver();
        return false;
      }
    }
    let best: Actor | null = null, near = 0.16;
    for (const a of this.actors) { if (!a.data || !a.view || a.view.state === "locked") continue; const v = this.v3.set(a.c.x, a.c.y + a.data.tall * 0.55, a.c.z), d3 = v.distanceTo(this.camera.position); if (d3 > 20) continue; v.project(this.camera); if (v.z > 1) continue; const d = Math.hypot((v.x - x) * this.camera.aspect, v.y - y), reach = Math.max(0.11, (a.data.tall * 1.1) / d3); if (d < reach && d < near + reach) { near = d; best = a; } }
    if (best) { this.seek = { a: best, t: 0 }; return false; }
    for (const [id, p] of this.pals) { const v = this.v3.set(p.x, p.y + 0.8, p.z), d3 = v.distanceTo(this.camera.position); v.project(this.camera); if (v.z < 1 && Math.hypot((v.x - x) * this.camera.aspect, v.y - y) < 1.4 / d3) { this.port.act(`friend:${id}`); return false; } }
    return false;
  }
  rematchKing() {
    const a = this.actors.find((o) => o.home.station === KING);
    if (
      a?.view?.state === "done" &&
      this.memoryCrown?.visible &&
      !this.focus &&
      !this.journey &&
      !this.hud.cinema
    )
      this.meet(a);
  }
  act() {
    const p = this.hud.prompt; if (!p || p.locked) { if (p?.locked) sfx.wrong(); return; }
    if (p.id === "river") {
      this.travelRiver();
      return;
    }
    if (p.id === "lantern") { this.run = { left: LANTERN.seconds, got: new Set() }; for (const l of this.lights) l.mesh.visible = true; sfx.gold(); this.say("Go, go, go! Follow the lights!", 3); return; }
    if (p.id === "board") { this.enterBoard(); return; }
    if (p.id === "alf") { this.wave(); greeted(this.alf); this.alfRig.hop(); sfx.alf(this.alf.song); this.fx.burst(10, this.alfRig.x, this.alfRig.head + 0.2, this.alfRig.z, 1.8, { kind: 2, color: 0xff9fd0, size: 0.3, life: 0.8 }); this.showAlf(); this.keepAlf(); return; }
    if (p.id === "leave-board") { this.leaveBoard(); return; }
    const a = this.actors.find((x) => x.view?.id === p.id); if (a) this.meet(a);
  }
  /** Møtet: kameraet går ned på siden, de ser på hverandre, og så kommer utfordringen. */
  private meet(a: Actor) {
    if (this.focus || !a.view || !a.data) return;
    const h = this.hero, c = a.c, king = c.temper === "king"; this.focus = a; talk(c, true); h.vx = h.vz = 0;
    const dx = c.x - h.x, dz = c.z - h.z, d = Math.hypot(dx, dz) || 1, gap = this.gap(a);
    if (d < gap || d > gap + 1) { const p = this.ground.push(c.x - (dx / d) * gap, c.z - (dz / d) * gap, c.y, FEEL.radius, FEEL.height); if (Math.abs(this.ground.floor(p.x, p.z, c.y + 0.4).y - c.y) < 1.2) { h.x = p.x; h.z = p.z; h.y = this.ground.floor(p.x, p.z, c.y + 0.4).y; h.grounded = true; h.vy = 0; } }
    h.face = Math.atan2(c.x - h.x, c.z - h.z); this.body.wave = 1.1; sfx.notice();
    const mx = (h.x + c.x) / 2, mz = (h.z + c.z) / 2, sx = Math.cos(h.face), sz = -Math.sin(h.face), near = (this.camera.position.x - mx) * sx + (this.camera.position.z - mz) * sz > 0 ? 1 : -1, wide = this.camera.aspect > 1, R = (wide ? 4.6 : 6.4) * (king ? 1.7 : 1) + a.data.tall * 0.5;
    const bx = -Math.sin(h.face) * R * 0.42, bz = -Math.cos(h.face) * R * 0.42,
      // Er det et tre eller en stein i veien på den ene siden, filmes møtet fra den andre.
      room = (s: number) => { const x = sx * R * s + bx, z = sz * R * s + bz, l = Math.hypot(x, z); return this.ground.sight(mx, c.y + 1.3, mz, x / l, 0.08, z / l, l) / l; }, side = room(near) >= Math.min(0.98, room(-near)) ? near : -near, top = c.y + a.data.tall * (king ? 1.1 : 0.62);
    // Arket ligger til høyre på bredt lerret og nederst på smalt; bildet gir plass til det.
    const off = wide ? -1.55 * Math.max(1, Math.min(1.6, 1.5 / this.camera.aspect)) * (king ? 2.2 : 1) * side : 0, px = mx + sx * R * side + bx, pz = mz + sz * R * side + bz;
    this.shot = { px, py: Math.max(this.ground.terrain(px, pz) + 0.7, c.y + (wide ? 1.7 : 1.5)), pz, lx: mx + Math.sin(h.face) * off, ly: top - (wide ? 0 : 1.15), lz: mz + Math.cos(h.face) * off };
    const id = a.view.id; this.pending = null; setTimeout(() => { if (this.focus === a && !this.paused) this.port.act(id); }, 620);
  }

  // ─── Springerbrettet ──────────────────────────────────────────────────────
  private tileXZ(s: Sq): [number, number] { const half = (SIZE * BOARD.tile) / 2; return [BOARD.x - half + (s[0] + 0.5) * BOARD.tile, BOARD.z - half + (s[1] + 0.5) * BOARD.tile]; }
  private enterBoard() { this.board = { round: 0, at: ROUNDS[0]!.start, from: ROUNDS[0]!.start, to: null, t: 0, hops: 0, aim: null, done: 0, shake: 0 }; this.pony.visible = true; this.startRound(0); }
  private startRound(n: number) {
    const b = this.board!, r = ROUNDS[n]!; Object.assign(b, { round: n, at: r.start, from: r.start, to: null, t: 0, hops: 0, aim: null, done: 0 });
    this.pieces.clear(); const dark = (p: THREE.Vector3) => mixed(0x5c1a2c, 0xb23a48, p.y / 3), m = paint({ standard: true, roughness: 0.5 }, { rim: 1 });
    for (const t of r.targets) { const q = new THREE.Mesh(pieceGeometry(t.piece, dark, 0xffc34d), m), [x, z] = this.tileXZ(t.at); q.position.set(x, BOARD.y, z); q.scale.setScalar(0.74); q.castShadow = true; q.name = "target"; this.pieces.add(q); }
    for (const g of r.guards) { const q = new THREE.Mesh(pieceGeometry("bishop", (p) => mixed(0x2b2440, 0x6a5a9a, p.y / 3), 0xff6a5a), m), [x, z] = this.tileXZ(g); q.position.set(x, BOARD.y, z); q.scale.setScalar(0.72); q.castShadow = true; this.pieces.add(q); }
    const [x, z] = this.tileXZ(r.start); Object.assign(this.hero, { x, y: BOARD.y, z, vx: 0, vy: 0, vz: 0, grounded: true }); this.hero.face = Math.PI; this.say(r.say, 8); this.paintBoard(); this.set({ board: { round: n + 1, hops: 0 } });
  }
  private paintBoard() {
    const b = this.board, r = b ? ROUNDS[b.round]! : null, C = new THREE.Color(), can = b && r && !b.to && !b.done ? hops(r, b.at) : [], red = r ? danger(r) : [], M = this.tmp;
    for (let row = 0; row < SIZE; row++) for (let col = 0; col < SIZE; col++) {
      const i = row * SIZE + col, is = (l: readonly Sq[]) => l.some((s) => s[0] === col && s[1] === row), light = !((row + col) % 2);
      C.setHex(light ? 0xf6e7c4 : 0x3f6a8f); if (is(red)) C.setHex(light ? 0xff9a86 : 0xc0483f); if (is(can)) C.lerp(HOP, 0.72 + 0.16 * Math.sin(this.t * 5)); if (b?.aim && b.aim[0] === col && b.aim[1] === row) C.setHex(0xffe45c);
      this.forest.tiles.setColorAt(i, C); const [x, z] = this.tileXZ([col, row]), hole = !!r && is(r.holes); M.makeScale(hole ? 0.001 : 1, hole ? 0.001 : 1, hole ? 0.001 : 1); M.setPosition(x, BOARD.y - 0.16 + (b?.aim && b.aim[0] === col && b.aim[1] === row ? 0.1 : 0), z); this.forest.tiles.setMatrixAt(i, M);
    }
    this.forest.tiles.instanceColor!.needsUpdate = true; this.forest.tiles.instanceMatrix.needsUpdate = true;
  }
  private hopTo(s: Sq) { const b = this.board!; b.from = b.at; b.to = s; b.t = 0; b.aim = null; b.hops++; sfx.hop(b.hops + 2); this.body.kick(3); this.set({ board: { round: b.round + 1, hops: b.hops } }); }
  private tapBoard(x: number, y: number) {
    const b = this.board!; if (b.to || b.done) return; let best: Sq | null = null, near = 0.2;
    for (const s of hops(ROUNDS[b.round]!, b.at)) { const [wx, wz] = this.tileXZ(s), v = this.v3.set(wx, BOARD.y, wz).project(this.camera), d = Math.hypot((v.x - x) * this.camera.aspect, v.y - y); if (d < near) { near = d; best = s; } }
    if (best) this.hopTo(best);
  }
  private stepBoard(f: { right: number; up: number; jump: boolean }, dt: number) {
    const b = this.board!, r = ROUNDS[b.round]!, h = this.hero;
    if (b.to) {
      b.t += dt / 0.5; const k = Math.min(1, b.t), [ax, az] = this.tileXZ(b.from), [bx, bz] = this.tileXZ(b.to), e = k * k * (3 - 2 * k);
      h.x = ax + (bx - ax) * e; h.z = az + (bz - az) * e; h.y = BOARD.y + Math.sin(k * Math.PI) * 1.9; h.face = wrap(h.face + wrap(Math.atan2(bx - ax, bz - az) - h.face) * ease(12, dt));
      if (k >= 1) {
        b.at = b.to; b.to = null; h.y = BOARD.y; this.body.kick(-4); this.fx.ring(h.x, h.y, h.z, 9, 2); sfx.land(8);
        if (isDanger(r, b.at)) { sfx.wrong(); this.fx.burst(18, h.x, h.y + 0.6, h.z, 3.4, { kind: 0, color: 0xff7a66, size: 0.42 }); this.say("Ouch – the bishop saw that square. Again!", 4); b.at = r.start; const [x, z] = this.tileXZ(r.start); h.x = x; h.z = z; b.hops = 0; }
        else if (isFork(r, b.at)) { b.done = 0.001; sfx.star(); this.say(b.hops <= r.par ? "FORK! And with the fewest jumps. Beautiful!" : `FORK! It can be done in ${r.par}.`, 4); for (const t of r.targets) { const [x, z] = this.tileXZ(t.at); for (let i = 0; i <= 12; i++) this.fx.add({ x: h.x + ((x - h.x) * i) / 12, y: BOARD.y + 1 + Math.sin((i / 12) * Math.PI) * 0.8, z: h.z + ((z - h.z) * i) / 12, kind: 1, color: 0xffd24a, size: 0.6, life: 0.6 + i * 0.05 }); } }
        else if (b.hops >= r.par) this.say(["Good jump. Which square attacks both?", "Think backwards: where could a knight hit both of them?"][b.hops % 2]!, 4);
      }
    } else if (b.done) {
      b.done += dt; this.pieces.children.forEach((c) => { if (c.name === "target") { c.rotation.z = 0.12 * Math.sin(this.t * 34) * Math.max(0, 1 - b.done); c.position.y = BOARD.y - Math.max(0, b.done - 0.9) * 3.2; } });
      if (b.done > 1.9) { if (b.round + 1 < ROUNDS.length) this.startRound(b.round + 1); else { const first = !this.port.finds().gold.has("board"); this.leaveBoard(); if (first) { this.earned.add("board"); const o = this.golds.find((x) => x.id === "board")!; Object.assign(o, { x: h.x, y: h.y + 1, z: h.z }); } else this.say("Three forks out of three. That's how a knight thinks!", 5); } return; }
    } else { const d = toWorld(this.rig, f.right, f.up); b.aim = aimHop(r, b.at, d.x, d.z) ?? (Math.hypot(d.x, d.z) < 0.2 ? b.aim : null); if (b.aim) h.face = wrap(h.face + wrap(Math.atan2(b.aim[0] - b.at[0], b.aim[1] - b.at[1]) - h.face) * ease(10, dt)); if (f.jump && b.aim) this.hopTo(b.aim); }
    this.pony.position.set(h.x, h.y, h.z); this.pony.rotation.y = h.face; this.paintBoard();
  }
  private leaveBoard() { if (!this.board) return; this.board = null; this.pony.visible = false; this.pieces.clear(); this.paintBoard(); this.set({ board: null }); this.hero.vy = 4; this.hero.grounded = false; this.hero.bounced = true; }

  /** Nærmeste retning med fri sikt til Mike forfra – ingen stein, stamme eller bakke i veien for feiringen. */
  private freeView(yaw: number, dist: number): number {
    const h = this.hero; let best = yaw, room = -1;
    for (const off of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI]) { const a = yaw + off, d = this.ground.sight(h.x, h.y + 1.05, h.z, Math.sin(a) * 0.97, 0.2, Math.cos(a) * 0.97, dist, true); if (d >= dist) return wrap(a); if (d > room) { room = d; best = a; } }
    return wrap(best);
  }

  // ─── Kamera og små filmer ─────────────────────────────────────────────────
  private play(steps: Step[], cinema = true) { this.script = steps; this.stepAt = 0; this.stepT = 0; this.started = -1; this.shotScript = cinema; this.holding = false; if (cinema) this.set({ cinema: true, prompt: null }); }
  private started = -1; private shotScript = false;
  /** Sant mens stjernen feires: porten skal ikke åpne seg før filmen viser det. */
  private holding = false;
  private runScript(dt: number): boolean {
    const s = this.script[this.stepAt]; if (!s) return false;
    if (this.started !== this.stepAt) { this.started = this.stepAt; s.start?.(); }
    this.stepT += dt; const k = Math.min(1, this.stepT / s.secs); s.during?.(k, dt); this.scripted = s.cam ? s.cam(k) : null;
    if (k >= 1) { s.end?.(); this.stepAt++; this.stepT = 0; if (this.stepAt >= this.script.length) { this.script = []; this.scripted = null; if (this.shotScript) this.set({ cinema: false }); } }
    return this.shotScript;
  }
  private scripted: Shot | null = null;
  private stepCamera(f: { lookX: number; lookY: number }, dt: number) {
    const far = this.board ? (this.camera.aspect < 1 ? 14.5 : 11.5) : this.camera.aspect < 1 ? 10 : 8.6, h = this.hero;
    stepRig(this.rig, h, { x: f.lookX, y: f.lookY }, dt, far, (r, d) => this.ground.sight(r.x, r.y, r.z, Math.sin(r.yaw) * Math.cos(r.tilt), Math.sin(r.tilt), Math.cos(r.yaw) * Math.cos(r.tilt), d));
    if (this.board) { this.rig.tilt += (0.92 - this.rig.tilt) * ease(3, dt); this.rig.x += (BOARD.x - this.rig.x) * 0.6 * ease(4, dt); this.rig.z += (BOARD.z - this.rig.z) * 0.6 * ease(4, dt); }
    const e = eyeOf(this.rig), shot = this.scripted ?? this.shot; e.y = Math.max(e.y, this.ground.terrain(e.x, e.z) + 0.4, this.ground.waterAt(e.x, e.z) + 0.35);
    this.camMix += ((shot ? 1 : 0) - this.camMix) * ease(shot ? 4.6 : 5.5, dt); if (shot) this.lastShot = shot;
    const s = this.lastShot, k = this.camMix * this.camMix * (3 - 2 * this.camMix), px = e.x + ((s?.px ?? e.x) - e.x) * k, py = e.y + ((s?.py ?? e.y) - e.y) * k, pz = e.z + ((s?.pz ?? e.z) - e.z) * k;
    this.camera.position.set(px, Math.max(py, this.ground.terrain(px, pz) + 0.35), pz); this.camera.lookAt(this.rig.x + ((s?.lx ?? 0) - this.rig.x) * (s ? k : 0), this.rig.y + ((s?.ly ?? 0) - this.rig.y) * (s ? k : 0), this.rig.z + ((s?.lz ?? 0) - this.rig.z) * (s ? k : 0)); this.camera.updateMatrixWorld();
  }
  private lastShot: Shot | null = null;

  /** Første gang: et sveip over hele verden, fra ruinen og ned til Mike. */
  intro() {
    const h = this.hero, home = eyeOf(this.rig), P = [[14, 33, -58], [5, 28, -28], [5, 13, 16]], look = [[0, 16, -80], [-6, 8, -52], [0, 5, -10]], lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    this.play([
      {
        secs: this.port.reduced ? 0.1 : 6.2,
        start: () => {
          this.camMix = 1;
          this.title(
            "Gaffelskogen",
            `Verden 1 · ${this.view.worlds[0]!.from}–${this.view.worlds[0]!.to} Elo`,
            5.4,
          );
          this.greeted = true;
        },
        during: () => {
          this.camMix = 1;
        },
        cam: (k) => {
      const pts = [...P, [home.x, home.y, home.z]], ls = [...look, [this.rig.x, this.rig.y, this.rig.z]], u = Math.min(2.999, (k * k * (3 - 2 * k)) * 3), i = Math.floor(u), t = u - i, s = t * t * (3 - 2 * t);
      return { px: lerp(pts[i]![0]!, pts[i + 1]![0]!, s), py: lerp(pts[i]![1]!, pts[i + 1]![1]!, s), pz: lerp(pts[i]![2]!, pts[i + 1]![2]!, s), lx: lerp(ls[i]![0]!, ls[i + 1]![0]!, s), ly: lerp(ls[i]![1]!, ls[i + 1]![1]!, s), lz: lerp(ls[i]![2]!, ls[i + 1]![2]!, s) };
    } }]); void h;
  }
  skip() { if (this.script.length && this.shotScript) { const s = this.script[this.stepAt]; s?.during?.(1, 0); s?.end?.(); this.stepT = 1e9; } }

  /** Tilbake fra brettet: stjerne, mynter, Elo – og kanskje en port som åpner seg. */
  private homecoming(r: LastResult) {
    this.pending = null; this.focus = null; this.shot = null;
    if(r.station.startsWith("w2:")){
      this.goBank(r.station===VARGOTH ? 6 : councilBank(r.station));
      const j=this.journey;
      if(j){
        j.gate=false;
        j.victory=r.station===VARGOTH&&r.openedWorld===3&&j.sunny;
        if(r.station==="w2:knight"&&r.outcome==="win")j.friend=4;
        j.say(r.outcome==="win" ? "Seier · "+r.coins+" mynter · "+r.eloAfter+" Elo" : "Seglene er trygge. Prøv på nytt når du er klar.",5);
        this.emit();
      }
      return;
    }
    const a = this.actors.find((x) => x.c.id === r.station); if (!a) return;
    const h = this.hero, c = a.c; talk(c, false); c.calm = 9;
    if (Math.hypot(h.x - c.x, h.z - c.z) > 7) { const p = this.ground.push(c.x + 1.4, c.z + 2, c.y, FEEL.radius, FEEL.height); this.place({ x: p.x, y: this.ground.floor(p.x, p.z, c.y + 0.5).y, z: p.z, face: Math.atan2(c.x - p.x, c.z - p.z), yaw: 0 }); }
    if (r.outcome !== "win") { this.bark(a, r.outcome === "draw" ? "Så jevnt! En gang til?" : "Godt spilt! Omkamp?", 5); this.say(r.outcome === "draw" ? "A draw. You're this close. One more?" : "Losing costs nothing here. What did it teach you? Go again!", 6); this.sync(); return; }
    if (!r.first) { this.bark(a, "Du er for god!", 4); if (r.coins) this.coins(a, r.coins); this.sync(); return; }
    const before = openGates(this.stars() - 1), after = openGates(this.stars()), gate = GATES.find((g) => after.has(g.id) && !before.has(g.id)), king = c.temper === "king";
    const view = this.freeView(this.rig.yaw + 0.25, 5.6), face = view - 0.25, S = this.starMesh, x0 = c.x, y0 = c.y + 1, z0 = c.z;
    h.face = face; applaud(c, 5.6);
    // Den slåtte stiller seg ved siden av ham og jubler med.
    if (!king && c.temper !== "keeper") for (const s of [-1, 1]) { const p = this.ground.push(h.x + Math.cos(view) * s * 1.95 - Math.sin(view) * 0.5, h.z - Math.sin(view) * s * 1.95 - Math.cos(view) * 0.5, h.y, 0.6, 1.3), y = this.ground.floor(p.x, p.z, h.y + 0.4).y; if (Math.abs(y - h.y) < 0.7 && Math.hypot(p.x - h.x, p.z - h.z) > 1.4) { c.x = p.x; c.z = p.z; c.y = y; break; } }
    const cam = (k: number): Shot => ({ px: h.x + Math.sin(face + 0.25) * (5.6 - k * 0.6), py: h.y + 2.1, pz: h.z + Math.cos(face + 0.25) * (5.6 - k * 0.6), lx: h.x, ly: h.y + 1, lz: h.z });
    const steps: Step[] = [
      wait(0.35),
      { secs: 1.15, start: () => { S.visible = true; sfx.gold(); c.squash = 1; this.bark(a, king ? "Skogen … er din." : "Du vant!", 5); }, cam, during: (k, dt) => { const e = 1 - Math.pow(1 - k, 2); S.position.set(x0 + (h.x - x0) * e, y0 + Math.sin(k * Math.PI) * 2.4 + (h.y + 2.35 - y0) * e, z0 + (h.z - z0) * e); S.rotation.y = this.t * 11; S.scale.setScalar(0.25 + 0.45 * e); if (Math.random() < dt * 60) this.fx.add({ x: S.position.x, y: S.position.y, z: S.position.z, kind: 2, color: 0xffe07a, size: 0.42, life: 0.7 }); } },
      {
        secs: 3.6,
        start: () => {
          sfx.star();
          this.body.wave = 3;
          this.fx.burst(60, h.x, h.y + 2.3, h.z, 5.2, {
            kind: 2,
            color: 0xffd24a,
            size: 0.5,
            life: 1.2,
          });
          this.set({
            banner: {
              kind: "star",
              title: king
                ? "Soppkongen er slått!"
                : a.view?.kind === "puzzle"
                  ? "Gåten er løst!"
                  : `${a.view?.name ?? "Monsteret"} er slått!`,
              sub: king
                ? "Minisjefen i Gaffelskogen"
                : `Stjerne ${this.view.worlds[0]!.stars} av ${this.view.worlds[0]!.starsTotal}`,
              coins: r.coins,
              elo: { before: r.eloBefore, after: r.eloAfter },
            },
          });
          this.coins(a, r.coins);
        },
        cam: (k) => cam(1 - k * 0.5),
        during: (k) => {
          S.position.set(h.x, h.y + 2.35 + 0.07 * Math.sin(this.t * 4), h.z);
          S.rotation.y =
            face +
            0.25 +
            Math.pow(1 - Math.min(1, k * 2.4), 3) * 12 +
            0.28 * Math.sin(this.t * 2.2);
        },
        end: () => {
          this.set({ banner: null });
          S.visible = false;
          this.sync();
        },
      },
    ];
    if (gate) steps.push(
      { secs: 0.3, during: (k) => { this.post.fade = k; } },
      { secs: 4.4, start: () => { this.camMix = 1; this.setOpen(after); this.riseBridge = 0; if (gate.id !== "bridge") sfx.rumble(); this.set({ banner: { kind: "gate", title: `${gate.name} er åpen!`, sub: `${gate.stars} stjerner samlet` } }); }, cam: (k) => gate.id === "bridge" ? { px: 9 - k * 2, py: 5.5, pz: 16 - k * 3, lx: 0, ly: 0.4, lz: 5 - k * 4 } : { px: gate.x - 3 + k * 2, py: (gate.id === "root" ? 9 : 12) + k, pz: gate.z + 12 - k * 2, lx: gate.x, ly: gate.id === "root" ? 8.2 : 11, lz: gate.z - 2 }, during: (k) => { this.camMix = 1; this.post.fade = Math.max(0, 1 - k * 9); const n = Math.floor(this.riseBridge); if (gate.id === "bridge" && n !== this.tileHeard && n > 0 && n <= BRIDGE.rows) { this.tileHeard = n; sfx.tile(n - 1); this.fx.burst(10, BRIDGE.x, 0.2, bridgeRow(n - 1).z, 2.6, { kind: 0, color: 0xe6fdff, size: 0.4, gravity: 8 }); } }, end: () => this.set({ banner: null }) },
      { secs: 0.25, during: (k) => { this.post.fade = k; }, end: () => { this.camMix = 0; } }, { secs: 0.35, during: (k) => { this.post.fade = 1 - k; }, end: () => { this.post.fade = 0; } });
    steps.push({ secs: 0.02, start: () => { this.holding = false; this.setOpen(after); } });
    this.play(steps); this.holding = true; this.setOpen(before);
  }
  private tileHeard = 0;
  private coins(a: Actor, n: number) { const c = a.c; for (let i = 0; i < Math.min(26, Math.ceil(n / 6)); i++) { this.fx.add({ x: c.x, y: c.y + 1.4, z: c.z, vx: (Math.random() - 0.5) * 5, vy: 5 + Math.random() * 4, vz: (Math.random() - 0.5) * 5, kind: 1, color: 0xffc22e, size: 0.62, gravity: 13, life: 1.3, drag: 0.2 }); if (i < 8) sfx.coin(i); } }

  /** Bare for utvikling og tester: kjør tiden framover uten å tegne. */
  skipAhead(secs: number) { for (let i = 0; i < secs * 30; i++) this.step(1 / 30); }
  debug() { return { hero: this.hero, rig: this.rig, view: this.view, open: [...this.open], actors: this.actors.map((a) => ({ id: a.c.id, mode: a.c.mode, clip: a.c.clip, state: a.c.state, x: +a.c.x.toFixed(1), z: +a.c.z.toFixed(1), y: +a.c.y.toFixed(1) })), info: this.gl.info.render, quality: this.quality, board: this.board }; }
  teleport(x: number, z: number, face = Math.PI, y = 99) { this.place({ x, y: this.ground.floor(x, z, y, 0).y, z, face, yaw: wrap(face + Math.PI) }); }
}
type Mood = { sun: number; power: number; sky: number; ground: number; hemi: number; fog: number; dens: number; tint: [number, number, number]; glow: number; bloom: number; cloud: number };
const MOODS: Record<Area["id"], Mood> = {
  clearing: { sun: 0xffdfac, power: 3.65, sky: 0xb9d9ff, ground: 0x93a670, hemi: 1.6, fog: 0x91bed6, dens: 0.0087, tint: [1, 1, 1], glow: 1, bloom: 0.36, cloud: 1 },
  mushrooms: { sun: 0xffe6b5, power: 2.98, sky: 0x98d4eb, ground: 0x668b78, hemi: 1.79, fog: 0x77b8bc, dens: 0.011, tint: [0.96, 1.02, 1.035], glow: 1.8, bloom: 0.49, cloud: 0.8 },
  heights: { sun: 0xffd49a, power: 3.1, sky: 0xd8e6ff, ground: 0xa89a5a, hemi: 1.64, fog: 0xe2c9ad, dens: 0.0066, tint: [1.045, 1, 0.94], glow: 1, bloom: 0.55, cloud: 1.1 },
  ruin: { sun: 0xffc4a8, power: 2.9, sky: 0xd9c9ff, ground: 0xa98aa0, hemi: 1.74, fog: 0xd2b8d5, dens: 0.0076, tint: [1.03, 0.985, 1.02], glow: 1.35, bloom: 0.66, cloud: 0.7 },
};
const C1 = new THREE.Color(), V1 = new THREE.Vector3();
const E = new THREE.Euler(), HOP = new THREE.Color(0x2fe07a);

/** Hvor langt langs hovedstien (i meter) et punkt ligger, og omvendt. */
const LENGTHS = PATH.reduce<number[]>((out, p, i) => { out.push(i ? out[i - 1]! + Math.hypot(p[0] - PATH[i - 1]![0], p[1] - PATH[i - 1]![1]) : 0); return out; }, []);
export function nearestOnPath(x: number, z: number): number {
  let best = 0, near = Infinity;
  for (let i = 1; i < PATH.length; i++) { const [ax, az] = PATH[i - 1]!, [bx, bz] = PATH[i]!, dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < near) { near = d; best = LENGTHS[i - 1]! + (LENGTHS[i]! - LENGTHS[i - 1]!) * t; } }
  return best;
}
export function pointOnPath(s: number): [number, number] { const v = Math.max(0, Math.min(LENGTHS.at(-1)!, s)); let i = 1; while (i < LENGTHS.length - 1 && LENGTHS[i]! < v) i++; const t = (v - LENGTHS[i - 1]!) / (LENGTHS[i]! - LENGTHS[i - 1]!), [ax, az] = PATH[i - 1]!, [bx, bz] = PATH[i]!; return [ax + (bx - ax) * t, az + (bz - az) * t]; }
