import { describe, expect, it } from "vitest";
import { RIG, eyeOf, newRig, recenter, stepRig, toWorld } from "./camera-rig";
import { FEEL, newHero, runHero, wrap, type HeroEvent, type HeroInput } from "./controller";
import { Ground, type LevelShape } from "./ground";

const flat = (extra: Partial<LevelShape> = {}): LevelShape => ({ minX: -40, maxX: 40, minZ: -40, maxZ: 40, height: () => 0, water: [], solids: [], ...extra });
const still: HeroInput = { x: 0, z: 0, jump: false, hold: false, glim: false };
/** Kjører `seconds` med samme styring; `at` kan endre den underveis. */
function run(h: ReturnType<typeof newHero>, g: Ground, seconds: number, input: (t: number) => Partial<HeroInput> = () => ({}), fps = 60) {
  const ev: HeroEvent[] = []; let top = h.y;
  for (let i = 0; i < Math.round(seconds * fps); i++) { g.tick(i / fps, 1 / fps); ev.push(...runHero(h, { ...still, ...input(i / fps) }, g, 1 / fps)); top = Math.max(top, h.y); }
  return { ev, top };
}

describe("løping", () => {
  it("kommer raskt opp i fart, og stopper raskt", () => {
    const g = new Ground(flat()), h = newHero(0, 0, 0);
    run(h, g, 0.12, () => ({ z: -1 }));
    expect(-h.vz).toBeGreaterThan(3.5);
    run(h, g, 0.2, () => ({ z: -1 }));
    expect(-h.vz).toBeCloseTo(FEEL.run, 1);
    const z = h.z; run(h, g, 0.4);
    expect(h.vz).toBe(0); expect(z - h.z).toBeLessThan(0.7);
  });

  it("snur kroppen dit man peker med en gang, og blir stående slik han stoppet", () => {
    const g = new Ground(flat()), h = newHero(0, 0, 0, Math.PI);
    run(h, g, 0.2, () => ({ x: 1 }));
    expect(Math.abs(wrap(h.face - Math.PI / 2))).toBeLessThan(0.15);
    const face = h.face; run(h, g, 6);
    expect(h.face).toBe(face);
  });

  it("går sakte når stikken bare dyttes litt", () => {
    const g = new Ground(flat()), h = newHero(0, 0, 0);
    run(h, g, 0.6, () => ({ x: 0.4 }));
    expect(h.vx).toBeCloseTo(FEEL.run * 0.4, 1);
  });

  it("er lik på 60 og 120 bilder i sekundet", () => {
    const a = newHero(0, 0, 0), b = newHero(0, 0, 0), g = new Ground(flat());
    const input = (t: number) => ({ x: 0.7, z: -0.7, jump: Math.abs(t - 0.5) < 0.004, hold: t < 0.8 });
    run(a, g, 1.5, input, 60); run(b, g, 1.5, input, 120);
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.25);
  });
});

describe("hopp", () => {
  const jumpAt = (times: number[], hold = 0.35) => (t: number) => ({ z: -1, jump: times.some((x) => Math.abs(t - x) < 0.008), hold: times.some((x) => t >= x && t < x + hold) });

  it("blir høyere når knappen holdes inne", () => {
    const long = run(newHero(0, 0, 0), new Ground(flat()), 1, (t) => ({ jump: t === 0, hold: true })).top;
    const short = run(newHero(0, 0, 0), new Ground(flat()), 1, (t) => ({ jump: t === 0, hold: t < 0.05 })).top;
    expect(long).toBeGreaterThan(1.6); expect(long).toBeLessThan(2);
    expect(short).toBeLessThan(long * 0.65); expect(short).toBeGreaterThan(0.5);
  });

  it("gir et stort tredje hopp når man hopper i rytme", () => {
    const g = new Ground(flat()), h = newHero(0, 0, 30);
    const seen: number[] = []; let tops: number[] = []; let top = 0; let pressed = true;
    for (let i = 0; i < 60 * 5 && seen.length < 4; i++) {
      const ev = runHero(h, { ...still, z: -1, jump: pressed, hold: true }, g, 1 / 60);
      pressed = ev.some((e) => e.type === "land"); top = Math.max(top, h.y);
      for (const e of ev) { if (e.type === "jump") seen.push(e.n); if (e.type === "land") { tops = [...tops, top]; top = 0; } }
    }
    expect(seen).toEqual([1, 2, 3, 1]);
    expect(tops[1]!).toBeGreaterThan(tops[0]!); expect(tops[2]!).toBeGreaterThan(3);
  });

  it("tilgir et hopp rett etter kanten, og et trykk rett før landing", () => {
    const g = new Ground(flat({ solids: [{ id: "p", shape: "box", x: 0, z: 0, w: 4, d: 4, top: 3, h: 1 }] }));
    const h = newHero(0, 3, 0);
    let off = -1; const ev: HeroEvent[] = [];
    for (let i = 0; i < 90; i++) { if (off < 0 && !h.grounded) off = i; ev.push(...runHero(h, { ...still, z: -1, jump: off >= 0 && i === off + 3, hold: true }, g, 1 / 60)); }
    expect(ev.some((e) => e.type === "jump")).toBe(true);
    const early = run(newHero(0, 0, 0), new Ground(flat()), 1.4, jumpAt([0, 0.66])).ev.filter((e) => e.type === "jump");
    expect(early).toHaveLength(2);
  });

  it("løfter ham én gang per svev når Glimt kastes i lufta", () => {
    const { ev } = run(newHero(0, 0, 0), new Ground(flat()), 0.8, (t) => ({ jump: t === 0, hold: true, glim: t > 0.4 }));
    expect(ev.filter((e) => e.type === "lift")).toHaveLength(1);
  });
});

describe("det man står på og går inn i", () => {
  it("spretter høyt på en sopp", () => {
    const g = new Ground(flat({ solids: [{ id: "s", shape: "disc", x: 0, z: 0, r: 1.5, top: 1, h: 0.6, bounce: 15 }] })), h = newHero(0, 2, 0); h.grounded = false;
    const r = run(h, g, 1.2);
    expect(r.ev.some((e) => e.type === "bounce")).toBe(true); expect(r.top).toBeGreaterThan(5);
  });

  it("stopper ved vegger og glir langs dem", () => {
    const g = new Ground(flat({ solids: [{ id: "w", shape: "box", x: 0, z: -5, w: 20, d: 1, top: 4, h: 5, yaw: 0 }] })), h = newHero(0, 0, 0);
    run(h, g, 2, () => ({ x: 0.6, z: -0.8 }));
    expect(h.z).toBeGreaterThan(-4.5 + FEEL.radius - 0.05); expect(h.x).toBeGreaterThan(5);
  });

  it("går opp lave trinn, men ikke opp en klippe", () => {
    const g = new Ground(flat({ height: (_, z) => (z < -10 ? 6 : 0), solids: [{ id: "t", shape: "box", x: 0, z: -4, w: 6, d: 2, top: 0.4, h: 1 }] })), h = newHero(0, 0, 0);
    let y = 0; for (let i = 0; i < 200; i++) { runHero(h, { ...still, z: -1 }, g, 1 / 60); if (Math.abs(h.z + 4) < 0.5) y = h.y; }
    expect(y).toBeCloseTo(0.4, 2); expect(h.y).toBeLessThan(1); expect(h.z).toBeGreaterThan(-10.5);
  });

  it("tar ham med på det som flytter seg", () => {
    const g = new Ground(flat({ height: () => -5, solids: [{ id: "lily", shape: "disc", x: 0, z: 0, r: 1.5, top: 0, h: 0.4, move: { x: 5, period: 4 } }] })), h = newHero(0, 0, 0); h.on = g.solids[0]!;
    run(h, g, 1);
    expect(h.x).toBeCloseTo(5, 0); expect(h.y).toBeCloseTo(0, 2);
  });

  it("gir et plask og setter ham tilbake på land, uten straff", () => {
    const g = new Ground(flat({ height: (_, z) => (z < -5 ? -4 : 0), water: [{ level: -0.8, inside: (_, z) => z < -5 }] })), h = newHero(0, 0, 0);
    const { ev } = run(h, g, 1.6, (t) => (t < 1.2 ? { z: -1 } : {}));
    expect(ev.some((e) => e.type === "splash")).toBe(true); expect(h.y).toBeCloseTo(0, 1); expect(h.z).toBeGreaterThan(-5.2);
  });
});

describe("kameraet", () => {
  const far = 7.4, clear = (_: unknown, d: number) => d;
  it("gjør «opp på stikken» til «dit kameraet ser»", () => {
    expect(toWorld({ yaw: 0 }, 0, 1).z).toBeCloseTo(-1); expect(toWorld({ yaw: 0 }, 1, 0).x).toBeCloseTo(1);
    const east = toWorld({ yaw: -Math.PI / 2 }, 0, 1);
    expect(east.x).toBeCloseTo(1); expect(east.z).toBeCloseTo(0);
  });

  it("ser til høyre når man sveiper til høyre, og opp når man sveiper opp", () => {
    const h = newHero(0, 0, 0), r = newRig(h);
    stepRig(r, h, { x: 0.5, y: 0 }, 1 / 60, far, clear);
    expect(toWorld(r, 0, 1).x).toBeGreaterThan(0.4);
    const tilt = r.tilt; stepRig(r, h, { x: 0, y: 0.2 }, 1 / 60, far, clear);
    expect(r.tilt).toBeLessThan(tilt);
  });

  it("svinger etter når han løper sideveis, men lar ham være når spilleren ser seg rundt selv", () => {
    const g = new Ground(flat()), h = newHero(0, 0, 0), r = newRig(h);
    for (let i = 0; i < 120; i++) { const d = toWorld(r, 1, 0); runHero(h, { ...still, ...d }, g, 1 / 60); stepRig(r, h, { x: 0, y: 0 }, 1 / 60, far, clear); }
    // Tydelig, men rolig: rundt en halv omdreining i sekundet ville gitt sjøsyke.
    expect(Math.abs(wrap(r.yaw))).toBeGreaterThan(0.8); expect(Math.abs(wrap(r.yaw))).toBeLessThan(1.8);
    const yaw = r.yaw;
    for (let i = 0; i < 40; i++) { const d = toWorld(r, 1, 0); runHero(h, { ...still, ...d }, g, 1 / 60); stepRig(r, h, { x: 0.0001, y: 0 }, 1 / 60, far, clear); }
    expect(Math.abs(wrap(r.yaw - yaw))).toBeLessThan(0.05);
  });

  it("snur aldri når han løper rett mot kameraet, og stiller seg bak ham når man ber om det", () => {
    const g = new Ground(flat()), h = newHero(0, 0, 0), r = newRig(h);
    for (let i = 0; i < 180; i++) { const d = toWorld(r, 0, -1); runHero(h, { ...still, ...d }, g, 1 / 60); stepRig(r, h, { x: 0, y: 0 }, 1 / 60, far, clear); }
    expect(Math.abs(wrap(r.yaw))).toBeLessThan(0.05);
    recenter(r, h);
    for (let i = 0; i < 60; i++) stepRig(r, h, { x: 0, y: 0 }, 1 / 60, far, clear);
    expect(Math.abs(wrap(r.yaw - h.face - Math.PI))).toBeLessThan(0.05);
    const e = eyeOf(r); expect(e.y).toBeGreaterThan(h.y + RIG.above);
  });

  it("vipper ikke for hvert lite hopp", () => {
    const g = new Ground(flat()), h = newHero(0, 0, 0), r = newRig(h); let low = 9, high = -9;
    for (let i = 0; i < 60; i++) { runHero(h, { ...still, jump: i === 0, hold: true }, g, 1 / 60); stepRig(r, h, { x: 0, y: 0 }, 1 / 60, far, clear); low = Math.min(low, r.y); high = Math.max(high, r.y); }
    expect(high - low).toBeLessThan(0.75);
  });
});

describe("bratte skrenter", () => {
  /** En bakke som stiger nordover (mot −z) med fast helning fra z = 0. */
  const hill = (tan: number) => new Ground(flat({ height: (_x, z) => Math.max(0, -z) * tan }));
  it("går fint opp en slak bakke, også hoppende", () => {
    for (const jump of [false, true]) { const g = hill(0.6), h = newHero(0, 0, 3); run(h, g, 4, () => ({ z: -1, jump: jump && h.grounded, hold: true })); expect(h.y).toBeGreaterThan(8); }
  });
  it("kommer ikke opp en skrent som er for bratt til å stå i – verken løpende, hoppende eller med Glimt", () => {
    for (const tan of [1.4, 2, 4, 8]) for (const mode of [0, 1, 2]) {
      const g = hill(tan), h = newHero(0, 0, 3);
      const { top } = run(h, g, 8, () => ({ z: -1, jump: mode > 0 && h.grounded, hold: true, glim: mode === 2 && !h.grounded && h.vy < -3, boost: 1.08 }));
      // Høyere enn det beste hoppet hans kommer han aldri, og han blir ikke stående der oppe.
      expect(top, `helning ${tan}, måte ${mode}`).toBeLessThan(5.2); expect(h.y, `helning ${tan}, måte ${mode}`).toBeLessThan(3.2);
    }
  });
  it("sklir ned og får ikke satset mens han står i skrenten", () => {
    const g = hill(2), h = newHero(0, 4, -2);
    const { ev } = run(h, g, 0.25, () => ({ jump: true, hold: true }));
    expect(ev.some((e) => e.type === "jump")).toBe(false); expect(h.y).toBeLessThan(2);
    run(h, g, 1.5); expect(h.y).toBeCloseTo(0, 1); expect(h.slip).toBe(false);
  });
  it("blir aldri skjøvet inn i fjellet av det som henger over hodet", () => {
    // En helle 3 meter over bakken, helt inntil en loddrett vegg. Han hopper under den, fra alle kanter.
    const g = new Ground(flat({ height: (x) => (x < -2 ? 9 : 0), solids: [{ id: "roof", shape: "box", x: 0, z: 0, w: 5, d: 6, top: 4.5, h: 1.5 }] }));
    for (const [x, z] of [[-1.4, 0], [0, 0], [1.5, 2], [-1.5, -2.5]] as const) {
      const h = newHero(x, 0, z);
      const { top } = run(h, g, 3, (t) => ({ x: -Math.sin(t * 3), z: Math.cos(t * 2), jump: h.grounded, hold: true, boost: 1.08 }));
      expect(top, `${x},${z}`).toBeLessThan(4.6); expect(h.y).toBeLessThan(4.6); expect(h.x).toBeGreaterThan(-2.2);
    }
  });
});
