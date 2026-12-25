import { describe, expect, it } from "vitest";
import { withChessCoins } from "@/lib/adventure";
import { ACTS, AWAY_CAP, AWAY_SECONDS, COINS_PER_BERRY, GENES, MAX_CELLS, MAX_LINKS, MAX_SKILLS, MUSCLES, POUCH, REGROW, RIPE, SENSES, alfFooting, alfOf, alfView, alfWay, capOf, expects, feel, greeted, judge, knows, likes, needOf, newAlf, piecesOf, thinks, tick, wake, type AlfEvent, type AlfState, type AlfWorld, type Work } from "./alf";
import { ALF_PLACES, AREAS, BELLS, GAFFELSKOGEN, GATES, HOMES, PATH, alfRoad, areaAt, openGates, pathDistance } from "./gaffelskogen";
import { Ground } from "./ground";
import { ALF_V3_SAVE } from "./alf-v3-save";

/** En flat prøveverden med fire områder på rekke, seksti meter fra hverandre. */
const world = (o: Partial<AlfWorld> = {}): AlfWorld => ({ food: 0, areas: 1, home: [0, 0], hubs: [[0, 0], [0, -60], [0, -120], [0, -180]], sites: [[10, 0, 0], [-10, 4, 0], [6, -64, 1], [5, -120, 2], [0, -185, 3]], bushes: [[4, 9, 0], [-7, -9, 0], [-6, -57, 1], [9, -127, 2], [-7, -178, 3]], road: (_a, b) => [0, -60 * b], walkable: () => true, areaOf: (_x, z) => Math.max(0, Math.min(3, Math.round(-z / 60))), hero: null, night: false, ...o });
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

  it("finner maten sin selv: uten mynter fra sjakken vokser han ikke, men han spiser, lærer og bygger like fullt", () => {
    const count = (ev: AlfEvent[], type: AlfEvent["type"]) => ev.filter((e) => e.type === type).length, alone = born(3), backed = born(3);
    const a = live(alone, world(), 6000), b = live(backed, world(), 6000, 4);
    sane(alone); sane(backed);
    expect(alone.tick).toBe(6000); expect(alone.stage).toBe(0); expect(alone.growth).toBe(0); expect(backed.stage).toBeGreaterThan(0);
    // Sulten har ingenting med spilleren å gjøre: begge spiser bær de har plukket selv, og begge bygger.
    for (const ev of [a, b]) { expect(count(ev, "eat")).toBeGreaterThan(20); expect(count(ev, "piece")).toBeGreaterThan(10); }
    for (const s of [alone, backed]) { expect(s.cells.length).toBeGreaterThan(30); expect(s.berries).toBeLessThanOrEqual(POUCH); expect(new Set(s.works.map((k) => k.site)).size).toBe(s.works.length); }
    expect(pieces(alone) + pieces(backed)).toBeGreaterThan(0);
  });

  it("plukker bare modne bær: en tom busk er ikke noe sted å stå, bærene vokser ut igjen, og sekken har en bunn", () => {
    const w = world(), s = born(5, w), at = SENSES.indexOf("ved bærbusk"), has = SENSES.indexOf("har bær"), bush = w.bushes[0]!;
    live(s, w, 1); expect(s.bush).toHaveLength(w.bushes.length); expect(s.bush.every((v) => v === RIPE)).toBe(true);
    s.x = bush[0] + 1; s.z = bush[1]; s.bush[0] = 0.5; expect(feel(s, w)[at]).toBe(0); s.bush[0] = 1; expect(feel(s, w)[at]).toBe(1);
    s.berries = 0; expect(feel(s, w)[has]).toBe(0); s.berries = 1; expect(feel(s, w)[has]).toBe(1);
    // Langt unna buskene: det han ikke plukker, vokser ut igjen av seg selv – men aldri mer enn busken bærer.
    const far = born(6, w); far.x = 30; far.z = 30; live(far, w, 1); far.bush = far.bush.map(() => 0); far.cocoon = 60;
    live(far, w, 50); for (const v of far.bush) expect(v).toBeCloseTo(50 * REGROW, 2); far.cocoon = 60; far.bush = far.bush.map(() => RIPE - REGROW); live(far, w, 50); expect(far.bush.every((v) => v === RIPE)).toBe(true);
    // Et helt liv: bær i sekken kommer bare fra buskene, og aldri flere enn det er plass til.
    const life = born(8, w); let picked = 0, eaten = 0;
    for (let i = 0; i < 5000; i++) { const bag = life.berries, ripe = life.bush.reduce((a, b) => a + b, 0), ev = tick(life, w); if (life.berries > bag) { picked++; expect(life.bush.reduce((a, b) => a + b, 0)).toBeLessThan(ripe); } if (ev.some((e) => e.type === "eat")) { eaten++; expect(life.berries).toBe(bag - 1); } expect(life.berries).toBeLessThanOrEqual(POUCH); expect(life.berries).toBeGreaterThanOrEqual(0); for (const v of life.bush) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(RIPE); } }
    expect(picked).toBeGreaterThan(30); expect(eaten).toBeGreaterThan(30); expect(eaten).toBeLessThanOrEqual(picked + 3);
  });

  it("får stjernestøv av mynter vunnet ved brettet – én gang hver – og det gir vekst, ikke mat", () => {
    const p = withChessCoins({ coins: 0 } as { coins: number; alfFood?: number }, 100); expect(p.alfFood).toBe(100); expect(withChessCoins(p, 60).alfFood).toBe(160); expect(withChessCoins(p, 0).alfFood).toBe(100);
    // Mynter tjent før han ble født, teller ikke. De som kommer etterpå, blir til vekst – sekken med bær rører de ikke.
    const w = world({ food: 5 * COINS_PER_BERRY }), s = born(1, w);
    expect(live(s, w, 1).some((e) => e.type === "berries")).toBe(false); expect(s.growth).toBe(0);
    w.food += 3 * COINS_PER_BERRY; const bag = s.berries, hunger = s.hunger; expect(live(s, w, 1).find((e) => e.type === "berries")).toEqual({ type: "berries", n: 3 }); expect(s.growth).toBe(3); expect(s.berries).toBeLessThanOrEqual(bag); if (s.berries === bag) expect(s.hunger).toBeGreaterThan(hunger);
    expect(live(s, w, 50).some((e) => e.type === "berries")).toBe(false); expect(s.stage).toBe(0);
    // Nok stjernestøv gir en forvandling, og det som er til overs, spares til den neste.
    w.food += (needOf(0) - 3 + 2) * COINS_PER_BERRY; const ev = live(s, w, 40); expect(ev.some((e) => e.type === "cocoon")).toBe(true); expect(s.stage).toBe(1); expect(s.growth).toBe(2);
    w.food += 9999 * COINS_PER_BERRY; live(s, w, 1); expect(s.growth).toBeLessThanOrEqual(99); sane(s);
  });

  it("lever videre mens ingen ser på – saktere, og aldri mer enn en dag på en gang", () => {
    const w = world({ food: 2000 }), s = born(5, w);
    expect(wake(s, 10 * AWAY_SECONDS * 1000, w)).toBe(10); expect(s.tick).toBe(10); expect(s.at).toBe(10 * AWAY_SECONDS * 1000);
    expect(wake(s, s.at + 1e12, w)).toBe(AWAY_CAP); expect(wake(s, s.at - 5000, w)).toBe(0); sane(s);
  });
});

describe("Alf har en hjerne som finner ut av alt selv", () => {
  /** Et liv med litt mat (et bær hvert førtiende steg) i en skog med fire områder. */
  const grown = (seed: number, ticks = 8000, opt: Parameters<typeof tick>[2] = {}, hero = false) => { const w = world({ areas: 4, hero: hero ? { x: 2, z: 2 } : null }), s = born(seed, w), ev = live(s, w, ticks, 0.5, opt); return { s, w, ev, pieces: ev.filter((e) => e.type === "piece").length }; };
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
  /** Sansene og det som kan skje, ved navn: `up("bærer noe")` er hendelsen at den sansen slår på. */
  const F = (name: string) => { const i = SENSES.indexOf(name); expect(i, name).toBeGreaterThanOrEqual(0); return i; }, up = (name: string) => F(name) * 2 + 1, M = (name: (typeof MUSCLES)[number]) => MUSCLES.indexOf(name);
  const cell = (s: AlfState, muscle: (typeof MUSCLES)[number], event: number, gaze = 8) => knows(s).find((c) => c.action === M(muscle) && c.event === event && c.gaze === gaze);
  const lives = [0, 1, 2, 3, 4, 5].map((k) => grown(300 + k * 19));

  it("blir født med sanser, drifter og ni muskler – og ellers ingenting: ingen celler, ingen ferdigheter, ingen mål", () => {
    const s = born(11), v = alfView(s);
    expect(MUSCLES).toHaveLength(9); expect(SENSES).toHaveLength(48); expect(s.berries).toBe(3); expect(s.growth).toBe(0); expect(s.cells).toEqual([]); expect(s.skills).toEqual([]); expect(s.aim).toBeNull(); expect(knows(s)).toEqual([]);
    expect(v.net.cells).toBe(57); expect(v.net.own).toBe(0); expect(v.net.links).toBe(0); expect(v.skills).toEqual([]); expect(v.theories).toEqual([]); expect(v.aim).toBeNull();
    expect(s.drive).toHaveLength(3); expect(born(12).drive).not.toEqual(s.drive); expect(born(12).temper).not.toEqual(s.temper);
    // Det kroppen ikke vil, kan han aldri komme til å like.
    for (const bad of ["sulten", "trøtt", "sliten", "mistet noe", "lang vei"]) expect(s.temper[up(bad)]).toBe(0);
  });

  it("oppdager selv hva musklene gjør – og reglene han kommer fram til, stemmer med skogen", () => {
    const ok = (test: (s: AlfState) => boolean) => lives.filter((l) => test(l.s)).length, has = (rule: [number, number][] | undefined, name: string, on = 1) => !!rule?.some(([f, v]) => f === F(name) && v === on);
    // Å ta gir noe å bære – men bare ved et funnsted.
    expect(ok((s) => has(cell(s, "ta", up("bærer noe"))?.rule, "ved funnsted"))).toBeGreaterThanOrEqual(5);
    // Å sette ned får et byggverk til å vokse – men bare når han bærer noe og står ved en byggeplass.
    expect(ok((s) => { const r = cell(s, "sette ned", up("byggverket vokste"))?.rule; return has(r, "bærer noe") && has(r, "ved byggeplass"); })).toBeGreaterThanOrEqual(5);
    // Å gå fører dit han ser: mot et funnsted kommer han til et funnsted, innover i skogen blir veien lang.
    expect(ok((s) => (cell(s, "gå", up("ved funnsted"), 1)?.trust ?? 0) > 0.8)).toBe(6); expect(ok((s) => (cell(s, "gå", up("lang vei"), 4)?.trust ?? 0) > 0.7)).toBeGreaterThanOrEqual(5);
    // Og han vet hva han ikke vet: fra hjemmet (uten noe å bære) venter han seg ingenting av å sette ned.
    for (const { s, w } of lives) { s.x = w.home[0]; s.z = w.home[1]; s.area = 0; s.carry = -1; expect(expects(s, M("sette ned"), up("byggverket vokste"), feel(s, w))).toBe(0); expect(s.found).toBeGreaterThan(60); }
  });

  it("tenker seg fram ledd for ledd: fra det han vil, bakover til noe han kan gjøre nå", () => {
    let chains = 0, direct = 0;
    for (const { s, w } of lives) {
      // Tomhendt og ute i skogen, med blikket ut i det blå: skal byggverket vokse, er det flere ting som må skje først – og det første er å se seg om
      // (eller en ferdighet han har satt sammen selv, som tar flere av leddene i ett).
      s.x = 30; s.z = 30; s.area = 0; s.carry = -1; s.look = 5; s.just = 0;
      const far = thinks(s, feel(s, w), up("byggverket vokste"));
      if (far && far.chain[0] === up("byggverket vokste") && far.chain.length >= 2 && (far.a >= MUSCLES.length || (far.chain.length >= 3 && (far.a === M("snu seg mot venstre") || far.a === M("snu seg mot høyre"))))) chains++;
      // Med en stein i hendene, ved et byggverk han holder på med: da er det bare å sette den ned (eller en ferdighet som ender slik).
      const work = s.works.find((k) => k.kinds.length > 0) ?? s.works[0]!, site = w.sites[work.site]!; work.done = false; work.kinds = work.kinds.slice(0, 5);
      s.x = site[0] + 1; s.z = site[1]; s.area = site[2]; s.carry = 0; s.look = 10 + work.site;
      const near = thinks(s, feel(s, w), up("byggverket vokste"));
      if (near && near.chain.length === 1 && near.p > 0.5 && (near.a === M("sette ned") || near.a >= MUSCLES.length)) direct++;
    }
    expect(chains).toBeGreaterThanOrEqual(4); expect(direct).toBeGreaterThanOrEqual(4);
    expect(thinks(born(1), feel(born(1), world()), up("byggverket vokste"))).toBeNull();
  });

  it("setter seg egne mål, når de fleste – og bygger langt mer enn en Alf som ikke tenker eller ikke lærer", () => {
    const thoughtless = [0, 1, 2, 3, 4, 5].map((k) => grown(300 + k * 19, 8000, { plan: false })), frozen = [0, 1, 2, 3, 4, 5].map((k) => grown(300 + k * 19, 8000, { learn: false }));
    for (const { s, ev } of lives) {
      const aims = ev.filter((e) => e.type === "aim"), late = aims.slice(-150);
      expect(aims.length).toBeGreaterThan(200); expect(late.filter((e) => e.type === "aim" && e.won).length / late.length).toBeGreaterThan(0.7);
      const v = alfView(s); expect(v.can).toBeGreaterThan(3); expect(v.goals).toBeGreaterThan(v.can); expect(s.n[1]).toBeGreaterThan(s.n[2]);
    }
    expect(mean(lives.map((l) => l.pieces))).toBeGreaterThan(2 * mean(thoughtless.map((l) => l.pieces))); expect(mean(lives.map((l) => l.pieces))).toBeGreaterThan(3 * mean(frozen.map((l) => l.pieces)));
    for (const { s } of frozen) { expect(s.cells).toEqual([]); expect(s.aim).toBeNull(); expect(s.skills).toEqual([]); }
  });

  it("setter i søvne sammen egne ferdigheter av det som har lyktes – nye handlinger som kan inngå i nye", () => {
    const sleepless = [0, 1, 2].map((k) => grown(300 + k * 19, 8000, { dream: false }));
    for (const { s } of sleepless) { expect(s.skills).toEqual([]); expect(s.dreams).toBe(0); }
    let nested = 0, used = 0;
    for (const { s, ev } of lives) {
      expect(s.skills.length).toBeGreaterThan(0); expect(ev.filter((e) => e.type === "skill").length).toBeGreaterThanOrEqual(s.skills.length);
      for (const k of s.skills) { expect(k.seq.length).toBeGreaterThanOrEqual(2); expect(k.seq.length).toBeLessThanOrEqual(4); expect(new Set(k.seq).size).toBeGreaterThan(1); if (k.seq.some((a) => a >= MUSCLES.length)) nested++; used += k.used; }
      expect(s.diary.every((d) => d.text.length <= 160)).toBe(true);
    }
    expect(used).toBeGreaterThan(100); expect(nested).toBeGreaterThan(0);
  });

  it("har et tak på hodet: aldri flere enn 384 celler og 32 ferdigheter, og lagringen holder seg liten", () => {
    const w = world({ areas: 4 }), s = born(31, w); let stages = 0;
    for (let i = 0; i < 30000; i++) { w.food += 4; for (const e of tick(s, w)) if (e.type === "brain") { stages++; expect(e.cells).toBe(alfView(s).net.cells); } expect(s.cells.length).toBeLessThanOrEqual(MAX_CELLS); expect(s.skills.length).toBeLessThanOrEqual(MAX_SKILLS); }
    expect(stages).toBeGreaterThan(8); expect(s.cells.length).toBeGreaterThan(150); expect(alfView(s).net.links).toBeLessThanOrEqual(MAX_LINKS + 200); expect(JSON.stringify(s).length).toBeLessThan(60000); sane(s);
    const v = alfView(s); expect(v.net.nodes).toHaveLength(v.net.cells); for (const [f, t] of v.net.edges) { expect(v.net.nodes[f!]).toBeDefined(); expect(v.net.nodes[t!]).toBeDefined(); }
    expect(v.theories.length).toBeGreaterThan(0); for (const line of [...v.theories, ...v.skills, ...v.thought, ...v.diary]) expect(line).not.toMatch(/undefined|NaN/);
    // Og fullt blir det aldri: den cellen som er minst verdt, viker plassen, så han alltid kan lære noe nytt.
    expect(s.cells.length).toBe(MAX_CELLS); const found = s.found, best = knows(s).filter((c) => c.trust > 0.9 && c.seen > 40).map((c) => `${c.action}|${c.gaze}|${c.event}`);
    live(s, w, 4000, 4); expect(s.found).toBeGreaterThan(found); expect(s.cells.length).toBeLessThanOrEqual(MAX_CELLS); expect(best.length).toBeGreaterThan(10);
    const left = new Set(knows(s).map((c) => `${c.action}|${c.gaze}|${c.event}`)); expect(best.filter((k) => left.has(k)).length).toBeGreaterThan(best.length * 0.9); sane(s);
  });

  it("drømmer bare når han sover", () => {
    const w = world({ areas: 4 }), s = born(13, w); let n = 0;
    for (let i = 0; i < 6000; i++) { w.food += 0.5; w.night = i % 400 > 300; for (const e of tick(s, w)) if (e.type === "dream") { n++; expect(s.last).toBe(0); expect(ACTS).toContain(e.act); } }
    expect(n).toBeGreaterThan(20); expect(s.dreams).toBe(n);
  });

  it("blir gladere av et hei – og kjenner at det skjedde", () => {
    const a = born(2), w = world({ hero: { x: 1, z: 1 } }), joy = a.joy, bond = a.bond; greeted(a);
    expect(a.joy).toBeGreaterThan(joy); expect(a.bond).toBeGreaterThan(bond); expect(feel(a, w)[SENSES.indexOf("ble hilst på")]).toBe(1); expect(feel(a, w)[SENSES.indexOf("helten er nær")]).toBe(1);
  });

  it("tar vare på en Alf fra før han fikk muskler og egne mål – og slipper ikke inn en hjerne som ikke henger sammen", () => {
    const { s } = lives[0]!, old = { ...JSON.parse(JSON.stringify(s)), v: 2, cells: 23, from: [0, 1], to: [10, 11], w: [0.1, -0.2], seen: [0, 0, 0, 0, 0, 0, 0, 0, 0, 1], rbar: 0.2, r0: 0.1, picks: 900, mem: [], plan: null, last: 2, streak: 1, temper: [0, 0, 0.1, 0, 0.2, 0, -0.1], n: [1, 2, 3], dreams: 7 } as Record<string, unknown>;
    for (const k of ["skills", "aim", "stack", "run", "tried", "traces", "gt", "gw", "gf", "gs", "drive", "itch", "look"]) delete old[k];
    const kept = alfOf(JSON.parse(JSON.stringify(old)), 5)!;
    expect(kept.v).toBe(4); expect(kept.works).toEqual(s.works); expect(kept.gene).toEqual(s.gene); expect(kept.stage).toBe(s.stage); expect(kept.song).toEqual(s.song); expect(kept.cells).toEqual([]); expect(kept.skills).toEqual([]);
    expect(kept.diary.some((d) => /ny og større hjerne/.test(d.text))).toBe(true); expect(kept.diary.length).toBeLessThanOrEqual(24); expect(kept.high).toBeGreaterThan(0); sane(kept);
    expect(alfOf({ ...JSON.parse(JSON.stringify(old)), v: 1, q: [], habits: [] }, 5)?.v).toBe(4); live(kept, world({ areas: 4 }), 3000, 0.5); sane(kept); expect(kept.cells.length).toBeGreaterThan(30);
    const copy = () => JSON.parse(JSON.stringify(s)) as AlfState, broken = (change: (a: AlfState) => void) => { const a = copy(); change(a); return alfOf(a, 5); };
    expect(alfOf(copy(), 5)).not.toBeNull(); expect(alfOf(null, 5)).toBeNull(); expect(alfOf({ ...copy(), v: 5 }, 5)).toBeNull();
    expect(broken((a) => { a.cells[0] = a.cells[0]!.slice(1); })).toBeNull(); expect(broken((a) => { a.cells[0] = "!" + a.cells[0]!.slice(1); })).toBeNull(); expect(broken((a) => { a.cells = Array.from({ length: MAX_CELLS + 1 }, () => a.cells[0]!); })).toBeNull();
    expect(broken((a) => { a.skills.push({ id: 40, seq: [1, 39], used: 0, born: 0 }); })).toBeNull(); expect(broken((a) => { a.skills[0]!.seq = [a.skills[0]!.id, 1]; })).toBeNull(); expect(broken((a) => { a.stack = [{ id: 41, i: 0, x: a.seen, j: 0 }]; })).toBeNull();
    expect(broken((a) => { a.look = 7; })).toBeNull(); expect(broken((a) => { a.temper = a.temper.slice(1); })).toBeNull(); expect(broken((a) => { a.works[0]!.site = 5; })).toBeNull(); expect(broken((a) => { a.aim = { e: 999, t: 0, n: 0, did: "", seen: [] }; })).toBeNull();
  });

  it("tar vare på alt en Alf fra før bærbuskene har lært – og han finner buskene selv, også med fullt hode", () => {
    const raw = () => JSON.parse(ALF_V3_SAVE) as { v: number; cells: string[]; skills: unknown[]; works: unknown[]; berries: number; growth: number; gene: unknown; stage: number; song: number[]; gt: number[]; temper: number[] }, old = raw(), s = alfOf(raw(), 5)!;
    expect(old.v).toBe(3); expect(s).not.toBeNull(); expect(s.v).toBe(4); sane(s);
    // Alt han kunne, kan han fremdeles: like mange celler, de samme reglene, de samme ferdighetene, byggverkene, kroppen og dagboka.
    expect(s.cells).toHaveLength(old.cells.length); expect(s.skills).toEqual(old.skills); expect(s.works).toEqual(old.works); expect(s.gene).toEqual(old.gene); expect(s.stage).toBe(old.stage); expect(s.song).toEqual(old.song); expect(s.gt.slice(0, 92)).toEqual(old.gt); expect(s.temper.slice(0, 92)).toEqual(old.temper);
    const pick = knows(s).find((c) => c.action === M("ta") && c.event === up("bærer noe"))!; expect(pick.rule).toEqual([[F("ved funnsted"), 1]]); expect(pick.trust).toBeGreaterThan(0.9);
    expect(knows(s).filter((c) => c.rule.length > 0).length).toBeGreaterThan(20); expect(knows(s).some((c) => c.event >> 1 >= 46)).toBe(false); expect(alfView(s).theories.length).toBeGreaterThan(0);
    // Stjernebærene han hadde spart, er blitt stjernestøv. I sekken ligger tre bær, og dagboka sier hva som har skjedd.
    expect(s.growth).toBe(old.growth + old.berries); expect(s.berries).toBe(3); expect(s.bush).toEqual([]); expect(s.diary.at(-1)!.text).toMatch(/vokse bær på buskene/);
    // Så lever han videre i en skog med busker: han lærer seg selv å plukke, og blir ikke gående sulten.
    const fed = (a: AlfState, w: AlfWorld, n: number) => { let eats = 0, starving = 0; for (let i = 0; i < n; i++) { if (tick(a, w).some((e) => e.type === "eat")) eats++; if (a.hunger >= 100) starving++; } return { eats, starving: starving / n }; };
    const w = world({ areas: 4 }); fed(s, w, 3000); const later = fed(s, w, 3000); sane(s);
    expect(cell(s, "ta", up("har bær"))?.rule.some(([f, v]) => f === F("ved bærbusk") && v)).toBe(true); expect(later.eats).toBeGreaterThan(30); expect(later.starving).toBeLessThan(0.3);
    // Det samme gjelder en gammel Alf med hodet fullt av celler: det nye får plass.
    // (Hodet fylles med det han kan, tillagt feil muskel: «når han vinker ved et funnsted, bærer han noe». Det må han selv finne ut at ikke stemmer.)
    const full = alfOf(raw(), 5)!, own = full.cells.slice(), keys = new Set(own.map((c) => c.slice(0, 4)));
    for (const m of [7, 8, 0, 6, 5, 4]) for (const c of own) { const twin = m + c.slice(1); if (full.cells.length < MAX_CELLS && !keys.has(twin.slice(0, 4))) { keys.add(twin.slice(0, 4)); full.cells.push(twin); } }
    expect(full.cells).toHaveLength(MAX_CELLS);
    expect(alfOf(JSON.parse(JSON.stringify(full)), 5)).not.toBeNull(); fed(full, world({ areas: 4 }), 4000); const end = fed(full, world({ areas: 4 }), 3000);
    expect(full.cells.length).toBeLessThanOrEqual(MAX_CELLS); expect(cell(full, "ta", up("har bær"))?.trust ?? 0).toBeGreaterThan(0.8); expect(end.eats).toBeGreaterThan(30);
    // En lagring som ikke henger sammen, slipper ikke inn.
    for (const bad of [{ cells: old.cells.map((c) => c.slice(1)) }, { gt: [0] }, { temper: null }, { berries: -1 }, { growth: 400 }]) expect(alfOf({ ...raw(), ...bad }, 5)).toBeNull();
  });
});

describe("Alf forvandles", () => {
  /** Lever fram til neste gang han kommer ut av puppen, med et liv som mest har bestått av én ting. */
  const shaped = (tally: keyof AlfState["life"], amount: number) => {
    const w = world(), s = born(21, w), before = { ...s.gene };
    s.life[tally] = amount; s.growth = needOf(0); s.sleep = 0; s.energy = 80;
    const ev = live(s, w, 30); return { s, before, ev };
  };
  it("spinner seg inn når han har spist nok, og kommer ut med en kropp formet av livet han har levd", () => {
    const walker = shaped("walk", 4000), builder = shaped("build", 60), singer = shaped("sing", 90);
    for (const x of [walker, builder, singer]) { expect(x.ev.some((e) => e.type === "cocoon")).toBe(true); expect(x.s.stage).toBe(1); expect(x.s.growth).toBeLessThan(needOf(1)); }
    expect(walker.ev.find((e) => e.type === "stage")).toEqual({ type: "stage", gene: "legs" }); expect(walker.s.gene.legs).toBeGreaterThan(walker.before.legs + 0.3);
    expect(builder.ev.find((e) => e.type === "stage")).toEqual({ type: "stage", gene: "arms" }); expect(singer.s.gene.crest).toBeGreaterThan(singer.before.crest + 0.3);
    expect(walker.s.gene.arms).toBeLessThan(builder.s.gene.arms); expect(capOf(builder.s)).toBeGreaterThan(capOf(walker.s));
    expect(walker.s.diary.some((d) => /kom ut av puppen for 1\. gang\. Han har fått lengre bein/.test(d.text))).toBe(true); expect(walker.s.diary.some((d) => /^Hjernen hans har \d+ nerveceller nå: \d+ nye siden sist/.test(d.text))).toBe(true);
  });
  it("blir til noe annet i hver skog: to liv med samme mat ender med ulik kropp, ulik sang og ulike byggverk", () => {
    const a = born(100), b = born(200), first = a.works[0]!.style.slice();
    live(a, world({ areas: 4 }), 20000, 4); live(b, world({ areas: 4 }), 20000, 4); sane(a); sane(b);
    const apart = (x: AlfState, y: AlfState) => GENES.reduce((n, g) => n + Math.abs(x.gene[g] - y.gene[g]), 0);
    expect(a.stage).toBeGreaterThan(3); expect(apart(a, b)).toBeGreaterThan(0.12);
    // Og den som hilser på ham, former ham: samme Alf får en annen kropp når helten stadig sier hei, enn alene.
    const alone = born(100), together = born(100), near = world({ areas: 4, hero: { x: 2, z: 2 } }); live(alone, world({ areas: 4 }), 8000, 4);
    for (let i = 0; i < 80; i++) { live(together, near, 100, 4); greeted(together); }
    expect(together.gene.eyes).toBeGreaterThan(alone.gene.eyes + 0.15); expect(apart(alone, together)).toBeGreaterThan(0.4);
    expect(a.song).not.toEqual(b.song); expect(a.song).not.toEqual([0, 2, 4]); expect(a.works.at(-1)!.style).not.toEqual(b.works.at(-1)!.style);
    // Stilen hans flytter seg: det siste byggverket vokser etter andre regler enn det første.
    expect(a.works.at(-1)!.style.reduce((n, v, i) => n + Math.abs(v - first[i]!), 0)).toBeGreaterThan(0.4);
    expect(JSON.stringify(a).length).toBeLessThan(60000);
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
    const spots = [[...ALF_PLACES.home, 0], ...ALF_PLACES.sites, ...ALF_PLACES.bushes];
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
    const shut = new Ground(GAFFELSKOGEN, openGates(0)), f = alfFooting(shut), w: AlfWorld = { food: 0, areas: 1, home: ALF_PLACES.home, hubs: ALF_PLACES.hubs.map((i) => PATH[i]!), sites: ALF_PLACES.sites, bushes: ALF_PLACES.bushes, road: alfRoad, walkable: f.walkable, areaOf: (x, z) => AREAS.indexOf(areaAt(x, z)), hero: null, night: false }, s = newAlf(9, w, 0);
    let placed = 0;
    for (let i = 0; i < 4000; i++) { w.food += 0.1; placed += tick(s, w).filter((e) => e.type === "piece").length; expect(shut.fenced(s.x, s.z)).toBeNull(); expect(f.height(s.x, s.z)).toBeGreaterThan(shut.waterAt(s.x, s.z)); expect(s.area).toBe(0); }
    expect(s.works.every((x) => ALF_PLACES.sites[x.site]![2] === 0)).toBe(true);
    // Aldri to byggverk på samme plass, heller ikke når bare lysningen er åpen.
    for (let i = 0; i < 6000; i++) { w.food += 0.1; placed += tick(s, w).filter((e) => e.type === "piece").length; expect(new Set(s.works.map((x) => x.site)).size).toBe(s.works.length); }
    expect(placed).toBeGreaterThan(5); expect(s.works.every((x) => ALF_PLACES.sites[x.site]![2] === 0)).toBe(true); expect(s.area).toBe(0);
  });
  const forest = (won: number, areas: number): AlfWorld => { const f = alfFooting(new Ground(GAFFELSKOGEN, openGates(won))); return { food: 0, areas, home: ALF_PLACES.home, hubs: ALF_PLACES.hubs.map((i) => PATH[i]!), sites: ALF_PLACES.sites, bushes: ALF_PLACES.bushes, road: alfRoad, walkable: f.walkable, areaOf: (x, z) => AREAS.indexOf(areaAt(x, z)), hero: null, night: false }; };
  it("har kart i beina: til hver busk og hver byggeplass i de åpne områdene finnes det en vei – fram og tilbake, og på kryss og tvers", () => {
    for (const [won, areas] of [[0, 1], [3, 2], [6, 3], [9, 4], [12, 4]] as const) {
      const w = forest(won, areas), spots = [...ALF_PLACES.bushes.map((b) => [...b, 1.3] as const), ...ALF_PLACES.sites.map((b) => [...b, 1.9] as const)].filter((b) => b[2] < areas);
      for (const [x, z, area, r] of spots) for (let k = 0; k < 8; k++) {
        const hub = w.hubs[area]!, p = [Math.round((x + Math.sin(k * 0.8) * r) * 100) / 100, Math.round((z + Math.cos(k * 0.8) * r) * 100) / 100];
        expect(alfWay(w, hub, p), `seire ${won}: fra stien til ${x},${z}`).not.toBeNull(); expect(alfWay(w, p, hub), `seire ${won}: fra ${x},${z} til stien`).not.toBeNull();
      }
      for (const a of spots) for (const b of spots) if (a !== b && a[2] === b[2]) { const way = alfWay(w, [a[0] + a[3], a[1]], [b[0], b[1] + b[3]]); expect(way, `seire ${won}: ${a[0]},${a[1]} → ${b[0]},${b[1]}`).not.toBeNull(); expect(way!.length).toBeLessThanOrEqual(60); }
      expect(alfWay(w, ALF_PLACES.home, w.hubs[0]!)).not.toBeNull();
    }
    // Rett fram er veien ett punkt. Er det noe i veien, går den rundt – og dit ingen kan stå, går det ingen vei.
    const flat = world(); expect(alfWay(flat, [0, 0], [12, 5])).toEqual([12, 5]);
    const wall = world({ walkable: (x, z) => !(Math.abs(x - 6) < 1 && Math.abs(z) < 8) }), round = alfWay(wall, [0, 0], [12, 0])!;
    expect(round.length).toBeGreaterThan(2); expect(round.slice(-2)).toEqual([12, 0]); expect(alfWay(wall, [0, 0], [6, 0])).toBeNull();
    const island = world({ walkable: (x, z) => Math.hypot(x - 30, z - 30) < 3 || Math.hypot(x - 30, z - 30) > 6 }); expect(alfWay(island, [0, 0], [30, 30])).toBeNull();
  });
  it("blir aldri stående fast: en Alf som står et sted beina ikke finner vei fra, kravler inn på trygg grunn igjen", () => {
    // En øy uten bro, midt i en flat skog: dit går han aldri – og settes han der, kommer han seg ut.
    const w = world({ walkable: (x, z) => Math.hypot(x - 20, z - 20) < 2 || Math.hypot(x - 20, z - 20) > 5 }), s = born(4, w);
    s.x = 20; s.z = 20; expect(alfWay(w, [s.x, s.z], w.hubs[0]!)).toBeNull();
    live(s, w, 12); expect(Math.hypot(s.x - 20, s.z - 20)).toBeGreaterThan(5); expect(alfWay(w, [s.x, s.z], w.hubs[0]!)).not.toBeNull();
    for (let i = 0; i < 4000; i++) { tick(s, w); expect(Math.hypot(s.x - 20, s.z - 20), `steg ${i}`).toBeGreaterThan(4.9); } sane(s);
    // I den ekte skogen: tusenvis av steg, og fra der han står finnes det alltid en vei tilbake til stien.
    const real = forest(12, 4), a = newAlf(11, real, 0);
    for (let i = 0; i < 12000; i++) { tick(a, real); if (i % 50 === 0) expect(alfWay(real, [a.x, a.z], real.hubs[a.area]!), `steg ${i}: ${a.x},${a.z}`).not.toBeNull(); }
  }, 30_000);
  it("finner maten sin selv i den ekte skogen: han oppdager buskene, lærer å plukke og spiser seg mett uten en eneste mynt", () => {
    for (const [seed, won, areas] of [[21, 0, 1], [22, 12, 4]] as const) {
      const w = forest(won, areas), s = newAlf(seed, w, 0); let eats = 0, starving = 0, placed = 0;
      for (let i = 0; i < 14000; i++) { for (const e of tick(s, w)) { if (i >= 7000 && e.type === "eat") eats++; if (e.type === "piece") placed++; } if (i >= 7000 && s.hunger >= 100) starving++; }
      const pick = knows(s).find((c) => c.action === MUSCLES.indexOf("ta") && c.event === SENSES.indexOf("har bær") * 2 + 1);
      expect(pick?.rule.some(([f, v]) => f === SENSES.indexOf("ved bærbusk") && v), `frø ${seed}`).toBe(true); expect(pick!.trust).toBeGreaterThan(0.9);
      expect(eats, `frø ${seed}`).toBeGreaterThan(60); expect(starving / 7000, `frø ${seed}`).toBeLessThan(0.35); expect(placed, `frø ${seed}`).toBeGreaterThan(10); expect(s.growth).toBe(0); expect(s.stage).toBe(0);
    }
  }, 30_000);
  it("finner fram i den ekte skogen: han kommer seg rundt i alle fire områder, bygger i flere av dem og blir ferdig med byggverk", () => {
    const w: AlfWorld = { food: 0, areas: 4, home: ALF_PLACES.home, hubs: ALF_PLACES.hubs.map((i) => PATH[i]!), sites: ALF_PLACES.sites, bushes: ALF_PLACES.bushes, road: alfRoad, walkable: foot.walkable, areaOf: (x, z) => AREAS.indexOf(areaAt(x, z)), hero: null, night: false }, s = newAlf(4, w, 0);
    const seen = new Set<number>(), built = new Set<number>(); let works = 0;
    for (let i = 0; i < 30000; i++) { w.food += 4; for (const e of tick(s, w)) { if (e.type === "work") works++; if (e.type === "piece") built.add(s.works[e.work]!.site); } seen.add(s.area); expect(foot.walkable(s.x, s.z) || i < 2, `steg ${i}: ${s.x},${s.z}`).toBe(true); }
    expect(seen.size).toBe(4); expect(works).toBeGreaterThan(2); expect(new Set([...built].map((i) => ALF_PLACES.sites[i]![2])).size).toBeGreaterThan(1);
  }, 30_000);
});
