import { describe, expect, it } from "vitest";
import { adventureOf, eloOf, emptyAdventure, withChessCoins, withFind, type AdventureState } from "./adventure";
import { HERO_PARTS, LOOK_LIMIT, SLOTS, WARDROBE, buy, closetOf, has, itemsIn, lookCode, lookFromCode, lookOf, recolor, toneOf, unlocked, wear, type Closet } from "./wardrobe";
import { LOOK_MAX } from "./world-pals";

const me = (coins = 500, extra: { closet?: Closet; adventure?: AdventureState } = {}) => ({ coins, adventure: emptyAdventure(), ...extra });
const bells = (n: number) => { let p = me(); for (let i = 0; i < n; i++) p = withFind(p, `w1:bell:${i}`); return p; };

describe("katalogen", () => {
  it("har unike ting med navn, og plass til alle i tallet venner får", () => {
    expect(new Set(WARDROBE.map((x) => x.id)).size).toBe(WARDROBE.length);
    for (const x of WARDROBE) { expect(x.name.length, x.id).toBeGreaterThan(2); expect(x.price >= 0 && Number.isInteger(x.price), x.id).toBe(true); expect(!!x.need || x.price > 0, x.id).toBe(true); expect(x.color !== undefined || x.icon !== "", x.id).toBe(true); }
    for (const s of SLOTS) expect(itemsIn(s.id).length, s.id).toBeLessThan(2 ** s.bits);
    expect(LOOK_LIMIT).toBe(LOOK_MAX);
  });
  it("endrer aldri rekkefølgen (den er tallet venner får): nye ting legges sist i gruppa", () => {
    expect(SLOTS.map((s) => `${s.id}:${itemsIn(s.id).map((x) => x.id).join(",")}`)).toEqual([
      "body:kb-bla,kb-lilla,kb-rod,kb-oransje,kb-rosa,kb-gul,kb-turkis,kb-natt,kb-sno,kb-gull", "accent:ka-gul,ka-bla,ka-gronn,ka-lilla,ka-hvit,ka-rosa", "eye:ke-gronn,ke-rav,ke-lilla,ke-rod,ke-bla",
      "head:sopphatt,nisse,lue,caps,krans,trollhatt,viking,soppkrone",
      "face:briller,solbriller,bart",
      "neck:sloyfe,skjerf,medalje",
      "back:bladkappe,sekk,ballong,vinger,soppkappe,elvekappe",
      "trail:blader,bobler,stjerner,regnbue,gull",
      "glimt:kg-bla,kg-rosa,kg-gronn,kg-drage",
      "coat:vinter,skogvakt,stjernefrakk,dragerustning",
    ]);
  });
});

describe("kjøp og bruk", () => {
  it("tar på en genser uten å erstatte hatt og sekk eller ta betalt to ganger", () => {
    const before = buy(buy(me(), "lue"), "sekk");
    const after = buy(before, "vinter");
    expect(lookOf(after)).toEqual({ head: "lue", back: "sekk", coat: "vinter" });
    expect(after.coins).toBe(before.coins - 60);
    expect(buy(after, "vinter")).toBe(after);
    expect(lookOf(wear(after, "coat", null))).toEqual(lookOf(before));
    expect(eloOf(after.adventure)).toBe(eloOf(before.adventure));
  });

  it("beholder gamle utseendekoder når klær legges i de to øverste bitene", () => {
    const old = { head: "lue", back: "sekk", glimt: "kg-gronn" };
    const code = 3 * 2 ** 10 + 2 * 2 ** 18 + 3 * 2 ** 24;
    expect(lookFromCode(code)).toEqual(old);
    expect(lookCode({ ...old, coat: "stjernefrakk" })).toBe(code + 3 * 2 ** 26);
  });

  it("trekker mynter fra saldoen – men aldri fra Elo", () => {
    const rich = withChessCoins(me(0), 250), bought = buy(rich, "lue");
    expect(bought.coins).toBe(170); expect(closetOf(bought)).toEqual({ owned: ["lue"], on: { head: "lue" } });
    expect(bought.adventure).toEqual(rich.adventure); expect(eloOf(adventureOf(bought))).toBe(eloOf(adventureOf(rich))); expect(eloOf(adventureOf(bought))).toBe(1510);
  });
  it("selger ikke det samme to ganger, ikke uten nok mynter, og ikke det som må finnes", () => {
    const p = buy(me(100), "lue"); expect(buy(p, "lue")).toBe(p); expect(buy(p, "caps")).toBe(p); expect(p.coins).toBe(20);
    for (const id of ["sopphatt", "medalje", "gull", "finnes-ikke", "__proto__"]) { const q = me(9999); expect(buy(q, id), id).toBe(q); }
    expect(buy({ ...me(), coins: NaN }, "lue").closet).toBeUndefined();
  });
  it("tar på og av bare det han har", () => {
    let p = buy(buy(me(), "lue"), "caps"); expect(lookOf(p).head).toBe("caps");
    p = wear(p, "head", "lue"); expect(lookOf(p).head).toBe("lue"); p = wear(p, "head", null); expect(lookOf(p).head).toBeUndefined(); expect(has(p, "lue")).toBe(true);
    expect(wear(p, "head", "viking")).toBe(p); expect(wear(p, "face", "lue")).toBe(p); expect(wear(p, "head", "tull")).toBe(p);
  });
  it("låser opp skattene i eventyret: blåklokker, gullspringere og en slått sjef", () => {
    expect(has(bells(19), "sopphatt")).toBe(false); const p = bells(20); expect(has(p, "sopphatt")).toBe(true); expect(has(p, "bladkappe")).toBe(false);
    expect(lookOf(wear(p, "head", "sopphatt")).head).toBe("sopphatt"); expect(wear(bells(3), "head", "sopphatt").closet).toBeUndefined();
    expect(unlocked({ adventure: { ...emptyAdventure(), world: 2 } }, { world: 2 })).toBe(true); expect(unlocked(me(), { world: 2 })).toBe(false); expect(unlocked(me(), { gold: 5 })).toBe(false);
  });
  it("rydder i en ødelagt eller oppdiktet lagring", () => {
    const bad = { owned: ["lue", "lue", "tull", 7, "sopphatt"], on: { head: "viking", face: "lue", body: "kb-bla", neck: "medalje", trail: 3 } } as unknown as Closet;
    expect(closetOf({ closet: bad })).toEqual({ owned: ["lue"], on: {} });
    expect(closetOf({ closet: { owned: ["lue"], on: { head: "lue" } } }).on).toEqual({ head: "lue" });
    for (const junk of [null, 5, "x", [], { owned: "lue" }]) expect(closetOf({ closet: junk as unknown as Closet })).toEqual({ owned: [], on: {} });
  });
  it("lar drakten fra den første skogen følge med", () => {
    const old = { ...bells(20), adventure: { ...bells(20).adventure, wear: "hat" as const } };
    expect(lookOf(old).head).toBe("sopphatt"); expect(lookOf(wear(old, "head", null)).head).toBeUndefined();
  });
});

describe("utseendet som ett tall", () => {
  it("kommer likt tilbake, for hver ting og for alt på en gang", () => {
    for (const x of WARDROBE) expect(lookFromCode(lookCode({ [x.slot]: x.id })), x.id).toEqual({ [x.slot]: x.id });
    const all = { coat: "skogvakt", body: "kb-gull", accent: "ka-rosa", eye: "ke-bla", head: "viking", face: "bart", neck: "medalje", back: "vinger", trail: "gull", glimt: "kg-gronn" };
    expect(lookFromCode(lookCode(all))).toEqual(all); expect(lookCode(all)).toBeLessThan(LOOK_LIMIT); expect(lookCode({})).toBe(0);
  });
  it("blir til «ingenting» når det ikke er et gyldig tall, og hopper over ukjente valg", () => {
    for (const bad of [-1, 1.5, NaN, Infinity, LOOK_LIMIT, "12", null, undefined, {}]) expect(lookFromCode(bad)).toEqual({});
    expect(lookFromCode(15)).toEqual({}); expect(lookCode({ head: "tull" })).toBe(0);
  });
  it("kan plukke ut bare fargene", () => {
    const code = lookCode({ body: "kb-rod", accent: "ka-bla", eye: "ke-rav", head: "lue", trail: "gull" });
    expect(lookFromCode(toneOf(code))).toEqual({ body: "kb-rod", accent: "ka-bla", eye: "ke-rav" }); expect(toneOf(-4)).toBe(0); expect(toneOf(1.5)).toBe(0);
  });
});

describe("omfarging", () => {
  const red = { body: "kb-rod", accent: "ka-bla", eye: "ke-rav" };
  it("farger Mikes filt, ører og øye – og lar sømmer, munn og føtter være", () => {
    const body = recolor("mike", 0, 0x22, 0x77, 0x44, red)!; expect(body[0]).toBeGreaterThan(body[1] * 2);
    const seam = recolor("mike", 0, 0x22, 0x66, 0x44, red)!; expect(seam[0]).toBeLessThan(body[0]);
    const ear = recolor("mike", 0, 0xe0, 0x44, 0x44, red)!; expect(ear[2]).toBeGreaterThan(ear[0]);
    expect(recolor("mike", 1, 0x66, 0xaa, 0xee, red)![0]).toBeGreaterThan(150);
    for (const [part, r, g, b] of [[0, 0, 0x22, 0x22], [0, 0xff, 0xdd, 0x77], [1, 0xff, 0xee, 0xdd], [2, 0, 0x11, 0x22], [4, 0x66, 0x33, 0x22]] as const) expect(recolor("mike", part, r, g, b, red), `${part}`).toBeNull();
    expect(recolor("mike", 0, 0x22, 0x77, 0x44, {})).toBeNull(); expect(recolor("mike", 0, 0x22, 0x77, 0x44, { head: "lue" })).toBeNull();
  });
  it("farger Fluffys mørke pels, det rosa og øynene – og lar det hvite og pupillene være", () => {
    const fur = recolor("fluffy", 0, 0x11, 0x11, 0x22, red)!; expect(fur[0]).toBeGreaterThan(fur[1] * 2);
    expect(recolor("fluffy", 10, 0x22, 0x22, 0x33, red)).not.toBeNull(); expect(recolor("fluffy", 1, 0xff, 0x88, 0x77, red)![2]).toBeGreaterThan(150); expect(recolor("fluffy", 2, 0xee, 0x99, 0x44, red)).not.toBeNull();
    for (const [part, r, g, b] of [[0, 0xff, 0xee, 0xcc], [2, 0, 0, 0x11], [1, 0x44, 0x22, 0x22], [11, 0x33, 0xee, 0xee]] as const) expect(recolor("fluffy", part, r, g, b, red), `${part}`).toBeNull();
  });
  it("kjenner delene i samme rekkefølge som figurfilene", () => { expect(HERO_PARTS.mike).toHaveLength(10); expect(HERO_PARTS.fluffy).toHaveLength(15); expect(HERO_PARTS.mike[1]).toBe("eye"); expect(HERO_PARTS.fluffy[2]).toBe("fluffyEyes"); });
});
