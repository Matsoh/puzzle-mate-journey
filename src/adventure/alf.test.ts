import { describe, expect, it } from "vitest";
import { withChessCoins } from "@/lib/adventure";
import { ACTS, AWAY_CAP, AWAY_SECONDS, COINS_PER_BERRY, GENES, MAX_CELLS, MAX_LINKS, SENSES, alfFooting, alfOf, alfView, capOf, greeted, judge, likes, needOf, newAlf, piecesOf, prefer, sense, tick, wake, type AlfEvent, type AlfState, type AlfWorld, type Work } from "./alf";
import { ALF_PLACES, AREAS, BELLS, GAFFELSKOGEN, GATES, HOMES, PATH, alfRoad, areaAt, openGates, pathDistance } from "./gaffelskogen";
import { Ground } from "./ground";

/** En flat prøveverden med fire områder på rekke. */
const world = (o: Partial<AlfWorld> = {}): AlfWorld => ({ food: 0, areas: 1, home: [0, 0], hubs: [[0, 0], [0, -40], [0, -80], [0, -120]], sites: [[10, 0, 0], [-10, 4, 0], [6, -44, 1], [5, -80, 2], [0, -125, 3]], road: (_a, b) => [0, -40 * b], walkable: () => true, areaOf: (_x, z) => Math.max(0, Math.min(3, Math.round(-z / 40))), hero: null, night: false, ...o });
/** Lever `n` steg. `income` er mynter vunnet ved brettet per steg (4 = et stjernebær hvert femte steg). */
const live = (s: AlfState, w: AlfWorld, n: number, income = 0, opt: Parameters<typeof tick>[2] = {}) => { const ev: AlfEvent[] = []; for (let i = 0; i < n; i++) { w.food += income; ev.push(...tick(s, w, opt)); } return ev; };
const born = (seed: number, w = world()) => newAlf(seed, w, 0);
const pieces = (s: AlfState) => s.works.reduce((n, w) => n + w.kinds.length, 0);
const sane = (s: AlfState) => { for (const v of [s.energy, s.hunger, s.sleep]) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(100); } expect(alfOf(JSON.parse(JSON.stringify(s)), 5), "lagret tilstand").not.toBeNull(); };

describe("Alf lever", () => {
  it("lever det samme livet om igjen fra samme frø – og et annet liv fra et annet", () => {
    const a = born(7), b = born(7), c = born(8);
    live(a, world({ areas: 4 }), 2500, 4); live(b, world({ areas: 4 }), 2500, 4); live(c, world({ areas: 4 }), 2500, 4);
    expect(a).toEqual(b); expect(c).not.toEqual(a);
  });

  it("dør aldri: uten mat sover han mer og bygger mindre, men han lever og alt han har laget står", () => {
    const hungry = born(3), fed = born(3);
    live(hungry, world(), 6000); live(fed, world(), 6000, 4);
    sane(hungry); sane(fed);
    expect(hungry.tick).toBe(6000); expect(hungry.stage).toBeLessThanOrEqual(fed.stage); expect(fed.stage).toBeGreaterThan(0);
    expect(hungry.stage).toBe(0); expect(pieces(fed)).toBeGreaterThan(pieces(hungry));
    const before = pieces(hungry); live(hungry, world(), 500); expect(pieces(hungry)).toBeGreaterThanOrEqual(before);
  });

  it("får stjernebær bare av mynter vunnet ved brettet – én gang, og aldri flere enn han kan bære", () => {
    const p = withChessCoins({ coins: 0 } as { coins: number; alfFood?: number }, 100); expect(p.alfFood).toBe(100); expect(withChessCoins(p, 60).alfFood).toBe(160); expect(withChessCoins(p, 0).alfFood).toBe(100);
    const w = world({ food: 5 * COINS_PER_BERRY }), s = born(1, w);
    expect(live(s, w, 1).find((e) => e.type === "berries")).toEqual({ type: "berries", n: 6 });
    w.food += 3 * COINS_PER_BERRY; const got = live(s, w, 1).find((e) => e.type === "berries"); expect(got).toEqual({ type: "berries", n: 3 });
    expect(live(s, w, 50).some((e) => e.type === "berries")).toBe(false);
    w.food += 9999 * COINS_PER_BERRY; live(s, w, 1); expect(s.berries).toBeLessThanOrEqual(40);
  });

  it("lever videre mens ingen ser på – saktere, og aldri mer enn en dag på en gang", () => {
    const w = world({ food: 2000 }), s = born(5, w);
    expect(wake(s, 10 * AWAY_SECONDS * 1000, w)).toBe(10); expect(s.tick).toBe(10); expect(s.at).toBe(10 * AWAY_SECONDS * 1000);
    expect(wake(s, s.at + 1e12, w)).toBe(AWAY_CAP); expect(wake(s, s.at - 5000, w)).toBe(0); sane(s);
  });
});

describe("Alf har en hjerne han selv får til å vokse", () => {
  /** Et liv med litt mat (et bær hvert førtiende steg), med eller uten helten i nærheten. */
  const grown = (seed: number, hero = false, ticks = 9000, opt: Parameters<typeof tick>[2] = {}) => { const w = world({ areas: 4, hero: hero ? { x: 2, z: 2 } : null }), s = born(seed, w); live(s, w, ticks, 0.5, opt); return s; };
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length, top = (p: number[]) => ACTS[p.indexOf(Math.max(...p))];
  /** Koblingene går alltid én vei: fra en sans eller en eldre celle, til en yngre celle eller en handling. */
  const wired = (s: AlfState) => s.w.forEach((v, i) => { const f = s.from[i]!, t = s.to[i]!; expect(Math.abs(v)).toBeLessThanOrEqual(3); expect(f < SENSES.length || f >= 17).toBe(true); expect(t).toBeGreaterThanOrEqual(SENSES.length); expect(t).toBeLessThan(s.cells); if (t >= 17) expect(f).toBeLessThan(t); });

  it("blir født med ti sanser, sju handlinger og seks egne celler – med svake, tilfeldige tråder og ingenting lært", () => {
    const s = born(11); expect(SENSES).toHaveLength(10); expect(s.cells).toBe(23); expect(s.w.length).toBeGreaterThanOrEqual(70 + 6 * 6); wired(s);
    expect(Math.max(...s.w.map(Math.abs))).toBeLessThan(0.5); expect(Math.max(...prefer(s, sense(s, world())))).toBeLessThan(0.3); expect(born(12).w).not.toEqual(s.w);
  });

  it("lærer av det som skjer med ham: bygge inn det han bærer, hvile når han er trøtt, spise når han er sulten, hilse når noen kommer", () => {
    const probes: [string, number[], number, boolean][] = [["build", [0, 0.6, 0.2, 0.2, 1, 0, 0, 0.4, 0.3, 1], 55, false], ["rest", [0.5, 0, 0.3, 0.9, 0, 0, 0, 0, 0.2, 1], 45, false], ["eat", [0.2, 0, 0.75, 0.3, 0, 0, 0, 1, 0.2, 1], 47, false], ["greet", [0, 0.8, 0.2, 0.1, 0, 1, 0, 0, 0.3, 1], 109, true]];
    const alone = [0, 1, 2, 3, 4, 5].map((k) => grown(500 + k * 13)), friends = [0, 1, 2, 3, 4, 5].map((k) => grown(700 + k * 13, true));
    for (const [act, x, mask, hero] of probes) expect((hero ? friends : alone).filter((s) => top(prefer(s, x, mask)) === act).length, act).toBeGreaterThanOrEqual(5);
    // Og han har prøvd det selv først: mer og mer avgjøres av vaner han er sikker på.
    for (const s of alone) { expect(s.n[1]).toBeGreaterThan(s.n[2] * 0.3); expect(s.picks).toBeGreaterThan(400); wired(s); }
  });

  it("klarer seg bedre enn en Alf som ikke lærer – og bedre enn da han selv var nyfødt", () => {
    const well = (s: AlfState) => (s.energy - 0.7 * s.hunger - 0.5 * s.sleep) / 100;
    const run = (seed: number, opt: Parameters<typeof tick>[2]) => { const w = world({ areas: 4 }), s = born(seed, w); let sum = 0; for (let i = 0; i < 8000; i++) { w.food += 0.5; tick(s, w, opt); sum += well(s); } return { s, well: sum / 8000 }; };
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8].map((k) => 1000 + k * 7), learns = seeds.map((x) => run(x, {})), frozen = seeds.map((x) => run(x, { learn: false, dream: false }));
    expect(mean(learns.map((r) => r.well))).toBeGreaterThan(mean(frozen.map((r) => r.well)) + 0.02);
    expect(mean(learns.map((r) => r.s.rbar))).toBeGreaterThan(mean(frozen.map((r) => r.s.rbar)));
    expect(mean(learns.map((r) => r.s.stage))).toBeGreaterThan(mean(frozen.map((r) => r.s.stage)));
  });

  it("vokser ved hver forvandling – nye celler, visne koblinger – aldri over 302 celler, og tanken går alltid én vei", () => {
    const w = world({ areas: 4 }), s = born(31, w), cells = [s.cells]; let grew = 0, pruned = 0;
    for (let i = 0; i < 40000; i++) { w.food += 4; for (const e of tick(s, w)) if (e.type === "brain") { grew += e.grew; pruned += e.pruned; cells.push(e.cells); expect(e.cells).toBe(s.cells); } }
    expect(cells.length).toBeGreaterThan(8); expect(cells[1]!).toBeGreaterThan(cells[0]!); expect(grew).toBeGreaterThan(60); expect(pruned).toBeGreaterThan(0);
    expect(Math.max(...cells)).toBeLessThanOrEqual(MAX_CELLS); expect(s.w.length).toBeLessThanOrEqual(MAX_LINKS); wired(s); sane(s);
    expect(s.diary.some((d) => /Hjernen hans vokste: \d+ nye nerveceller, \d+ i alt\./.test(d.text))).toBe(true);
    expect(JSON.stringify(s).length).toBeLessThan(22000);
    const net = alfView(s).net; expect(net.nodes).toHaveLength(s.cells); expect(net.own).toBe(s.cells - 17); expect(net.edges.length).toBeLessThanOrEqual(160);
    for (const [x, y, kind, act] of net.nodes) { expect(x!).toBeGreaterThan(0); expect(x!).toBeLessThan(1); expect(y!).toBeGreaterThan(0); expect(y!).toBeLessThan(1); expect([0, 1, 2]).toContain(kind); expect(act!).toBeGreaterThanOrEqual(0); expect(act!).toBeLessThanOrEqual(1); }
    for (const [f, t] of net.edges) { expect(net.nodes[f!]).toBeTruthy(); expect(net.nodes[t!]).toBeTruthy(); }
  });

  it("drømmer bare når han sover – og drømmene former hjernen", () => {
    const a = born(41), b = born(41), wa = world(), wb = world(); let dreams = 0;
    for (let i = 0; i < 3000; i++) { wa.food += 0.5; wb.food += 0.5; for (const e of tick(a, wa)) if (e.type === "dream") { dreams++; expect(a.doing).toBe("rest"); expect(ACTS).toContain(e.act); } expect(tick(b, wb, { dream: false }).some((e) => e.type === "dream")).toBe(false); }
    expect(dreams).toBeGreaterThan(8); expect(a.dreams).toBe(dreams); expect(b.dreams).toBe(0); expect(a.w).not.toEqual(b.w); expect(a.mem.length).toBeGreaterThan(6); expect(a.mem.length).toBeLessThanOrEqual(48);
    expect(alfView(a).dreams).toBe(dreams);
  });

  it("blir gladere av et hei", () => { const a = born(2); const joy = a.joy, bond = a.bond; greeted(a); expect(a.joy).toBeGreaterThan(joy); expect(a.bond).toBeGreaterThan(bond); expect(sense(a, world({ hero: { x: 0, z: 1 } }))[5]).toBe(1); expect(sense(a, world())[5]).toBe(0); });

  it("tar vare på en Alf fra før han fikk nervesystem, og slipper ikke inn en hjerne som er koblet feil", () => {
    const s = born(51); live(s, world(), 2500, 4); const old = JSON.parse(JSON.stringify(s)) as Record<string, unknown>;
    for (const k of ["cells", "from", "to", "w", "seen", "rbar", "r0", "picks", "mem", "dreams"]) delete old[k];
    Object.assign(old, { v: 1, q: {}, k: {}, habits: {}, plan: null });
    const up = alfOf(old, 5)!; expect(up).not.toBeNull(); expect(up.v).toBe(2); expect(up.cells).toBe(23); expect(up.works).toEqual(s.works); expect(up.gene).toEqual(s.gene); expect(up.song).toEqual(s.song); expect(up.stage).toBe(s.stage);
    expect(up.diary.at(-1)!.text).toBe("Alf fikk et nervesystem."); live(up, world(), 300, 4); sane(up);
    const bad = (change: (x: AlfState) => void) => { const x = JSON.parse(JSON.stringify(s)) as AlfState; change(x); return alfOf(x, 5); };
    expect(bad(() => {})).not.toBeNull(); expect(bad((x) => { x.to[0] = 3; })).toBeNull(); expect(bad((x) => { x.from[0] = 12; })).toBeNull(); expect(bad((x) => { x.w[0] = 9; })).toBeNull(); expect(bad((x) => { x.from.pop(); })).toBeNull();
    expect(bad((x) => { x.cells = 400; })).toBeNull(); expect(bad((x) => { x.from.push(20); x.to.push(18); x.w.push(0.1); })).toBeNull(); expect(bad((x) => { x.mem.push({ x: "12", a: 0, m: 1, r: 0 }); })).toBeNull();
  });
});

describe("Alf forvandles", () => {
  /** Lever fram til neste gang han kommer ut av puppen, med et liv som mest har bestått av én ting. */
  const shaped = (tally: keyof AlfState["life"], amount: number) => {
    const w = world(), s = born(21, w), before = { ...s.gene };
    s.life[tally] = amount; s.growth = needOf(0) - 1; s.berries = 5; s.hunger = 90; s.sleep = 0; s.energy = 80;
    const ev = live(s, w, 30); return { s, before, ev };
  };
  it("spinner seg inn når han har spist nok, og kommer ut med en kropp formet av livet han har levd", () => {
    const walker = shaped("walk", 4000), builder = shaped("build", 60), singer = shaped("sing", 90);
    for (const x of [walker, builder, singer]) { expect(x.ev.some((e) => e.type === "cocoon")).toBe(true); expect(x.s.stage).toBe(1); expect(x.s.growth).toBeLessThan(needOf(1)); }
    expect(walker.ev.find((e) => e.type === "stage")).toEqual({ type: "stage", gene: "legs" }); expect(walker.s.gene.legs).toBeGreaterThan(walker.before.legs + 0.3);
    expect(builder.ev.find((e) => e.type === "stage")).toEqual({ type: "stage", gene: "arms" }); expect(singer.s.gene.crest).toBeGreaterThan(singer.before.crest + 0.3);
    expect(walker.s.gene.arms).toBeLessThan(builder.s.gene.arms); expect(capOf(builder.s)).toBeGreaterThan(capOf(walker.s));
    expect(walker.s.diary.some((d) => /kom ut av puppen for 1\. gang\. Han har fått lengre bein/.test(d.text))).toBe(true); expect(walker.s.diary.at(-1)!.text).toMatch(/^Hjernen hans vokste: \d+ nye nerveceller, \d+ i alt\./); expect(walker.s.cells).toBeGreaterThan(23);
  });
  it("blir til noe annet i hver skog: to liv med samme mat ender med ulik kropp, ulik sang og ulike byggverk", () => {
    const a = born(100), b = born(200), first = a.works[0]!.style.slice();
    live(a, world({ areas: 4 }), 20000, 4); live(b, world({ areas: 4 }), 20000, 4); sane(a); sane(b);
    const apart = (x: AlfState, y: AlfState) => GENES.reduce((n, g) => n + Math.abs(x.gene[g] - y.gene[g]), 0);
    expect(a.stage).toBeGreaterThan(3); expect(apart(a, b)).toBeGreaterThan(0.35);
    // Og den som leker med ham, former ham: samme Alf med helten i nærheten får en annen kropp enn alene.
    const alone = born(100), together = born(100); live(alone, world({ areas: 4 }), 8000, 4); live(together, world({ areas: 4, hero: { x: 2, z: 2 } }), 8000, 4);
    expect(together.gene.eyes).toBeGreaterThan(alone.gene.eyes + 0.3); expect(apart(alone, together)).toBeGreaterThan(1);
    expect(a.song).not.toEqual(b.song); expect(a.song).not.toEqual([0, 2, 4]); expect(a.works.at(-1)!.style).not.toEqual(b.works.at(-1)!.style);
    // Stilen hans flytter seg: det siste byggverket vokser etter andre regler enn det første.
    expect(a.works.at(-1)!.style.reduce((n, v, i) => n + Math.abs(v - first[i]!), 0)).toBeGreaterThan(0.4);
    expect(JSON.stringify(a).length).toBeLessThan(22000);
  });
});

describe("det Alf lager", () => {
  it("kan stå: hver bit hviler på biten under, hva slags regel den enn vokste etter", () => {
    let seed = 5; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let n = 0; n < 300; n++) {
      const w: Work = { seed: (rnd() * 1e9) | 0, style: Array.from({ length: 8 }, rnd), kinds: Array.from({ length: 34 }, () => Math.floor(rnd() * 5)).join(""), site: 0, done: true }, p = piecesOf(w);
      expect(p).toHaveLength(34);
      p.forEach((x, i) => {
        expect(Number.isFinite(x.x + x.y + x.z + x.size)).toBe(true); expect(Math.hypot(x.x, x.z)).toBeLessThan(4.2); expect(x.y).toBeGreaterThan(0);
        if (x.parent >= 0) { const below = p[x.parent]!; expect(x.parent).toBeLessThan(i); expect(Math.hypot(x.x - below.x, x.z - below.z), `bit ${i}`).toBeLessThan(0.5); expect(x.y).toBeGreaterThan(below.y); expect(x.y - below.y).toBeLessThan(1); }
      });
      expect(piecesOf(w, 10)).toEqual(p.slice(0, 10)); expect(judge(w, born(1).gene).height).toBeGreaterThan(0.5);
    }
  });
  it("blir dømt etter smaken hans, og smaken følger kroppen", () => {
    const tower: Work = { seed: 1, style: [0.5, 1, 0, 0, 0, 0.5, 0, 0], kinds: "0".repeat(24), site: 0, done: true }, ring: Work = { ...tower, style: [0.5, 0, 1, 0, 1, 0.2, 0, 0] };
    const g = born(1).gene, tall = { ...g, eyes: 1, round: 0 }, wide = { ...g, eyes: 0, round: 1 };
    expect(judge(tower, tall).score - judge(ring, tall).score).toBeGreaterThan(judge(tower, wide).score - judge(ring, wide).score);
    expect(likes([0, 1, 2, 1, 2, 5], g)).toBeGreaterThan(likes([0, 9, 0, 9, 0, 9], g)); expect(likes([3, 3, 3, 3], g)).toBeLessThan(likes([0, 2, 4], g));
  });
});

describe("Alf i Gaffelskogen", () => {
  const all = new Ground(GAFFELSKOGEN, openGates(12)), foot = alfFooting(all);
  it("har hjem og byggeplasser på flat, tørr grunn – unna stien, monstrene, portene og skattene", () => {
    const spots = [[...ALF_PLACES.home, 0], ...ALF_PLACES.sites];
    for (const [x, z, area] of spots) {
      expect(AREAS.indexOf(areaAt(x!, z!)), `${x},${z}`).toBe(area);
      for (let a = 0; a < 8; a++) expect(foot.walkable(x! + Math.sin(a) * 2.4, z! + Math.cos(a) * 2.4), `${x},${z}`).toBe(true);
      expect(pathDistance(x!, z!)).toBeGreaterThan(4); for (const h of HOMES) expect(Math.hypot(h.x - x!, h.z - z!) - h.roam, h.station).toBeGreaterThan(5);
      for (const q of GATES) expect(Math.hypot(q.x - x!, q.z - z!)).toBeGreaterThan(8); for (const b of BELLS) expect(Math.hypot(b[0] - x!, b[2] - z!)).toBeGreaterThan(2.5);
    }
    ALF_PLACES.hubs.forEach((i, area) => expect(AREAS.indexOf(areaAt(...PATH[i]!))).toBe(area));
    expect(alfRoad(0, 2)).toEqual(PATH.slice(2, 15).flat()); expect(alfRoad(3, 0)).toEqual(PATH.slice(2, 19).reverse().flat());
  });
  it("følger de samme portene som helten: med stengte porter kommer han aldri over elva", () => {
    const shut = new Ground(GAFFELSKOGEN, openGates(0)), f = alfFooting(shut), w: AlfWorld = { food: 0, areas: 1, home: ALF_PLACES.home, hubs: ALF_PLACES.hubs.map((i) => PATH[i]!), sites: ALF_PLACES.sites, road: alfRoad, walkable: f.walkable, areaOf: (x, z) => AREAS.indexOf(areaAt(x, z)), hero: null, night: false }, s = newAlf(9, w, 0);
    for (let i = 0; i < 4000; i++) { w.food += 4; tick(s, w); expect(shut.fenced(s.x, s.z)).toBeNull(); expect(f.height(s.x, s.z)).toBeGreaterThan(shut.waterAt(s.x, s.z)); expect(s.area).toBe(0); }
    expect(pieces(s)).toBeGreaterThan(10); expect(s.works.every((x) => ALF_PLACES.sites[x.site]![2] === 0)).toBe(true);
    // Aldri to byggverk på samme plass, heller ikke når bare lysningen er åpen.
    for (let i = 0; i < 6000; i++) { w.food += 4; tick(s, w); expect(new Set(s.works.map((x) => x.site)).size).toBe(s.works.length); }
  });
  it("finner fram i den ekte skogen: han når byggeplassene i alle fire områder og blir ferdig med byggverk", () => {
    const w: AlfWorld = { food: 0, areas: 4, home: ALF_PLACES.home, hubs: ALF_PLACES.hubs.map((i) => PATH[i]!), sites: ALF_PLACES.sites, road: alfRoad, walkable: foot.walkable, areaOf: (x, z) => AREAS.indexOf(areaAt(x, z)), hero: null, night: false }, s = newAlf(4, w, 0);
    const seen = new Set<number>(), built = new Set<number>(); let works = 0;
    for (let i = 0; i < 30000; i++) { w.food += 4; for (const e of tick(s, w)) { if (e.type === "work") works++; if (e.type === "piece") built.add(s.works[e.work]!.site); } seen.add(s.area); expect(foot.walkable(s.x, s.z) || i < 2, `steg ${i}: ${s.x},${s.z}`).toBe(true); }
    expect(seen.size).toBe(4); expect(works).toBeGreaterThan(4); expect(new Set([...built].map((i) => ALF_PLACES.sites[i]![2])).size).toBeGreaterThan(2);
  }, 30_000);
});
