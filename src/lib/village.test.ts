import { describe, expect, it } from "vitest";
import { TOWN, STARS, GUESTS, trainingElo, villageHeroOf, withVillageHero, villagePort, readVillage, writeVillage, type VillageProfile } from "./village";

describe("Bondelandsbyen", () => {
  it("defaults to Mike, remembers Fluffy and leaves custom portraits and progress untouched", () => {
    const p = { avatar: { figure: "26", hair: "crop" }, coins: 21, rating: 1678, village: { [TOWN]: "saved" } };
    expect(villageHeroOf(p)).toBe("mike");
    const changed = withVillageHero(p, "fluffy");
    expect(villageHeroOf(changed)).toBe("fluffy");
    expect(changed).toEqual({ ...p, villageHero: "fluffy" });
    expect(withVillageHero(changed, "unknown")).toBe(changed);
    expect(villageHeroOf(withVillageHero(changed, "mike"))).toBe("mike");
  });
  it("keeps an equipped plush portrait in sync and retains the other parts", () => {
    const p = { avatar: { figure: "fluffy", hair: "crop" }, coins: 6 };
    expect(villageHeroOf(p)).toBe("fluffy");
    const back = withVillageHero(p, "mike");
    expect(back.avatar).toEqual({ figure: "mike", hair: "crop" });
    expect(p.avatar.figure).toBe("fluffy");
  });
  it("limits training strength independently from rated games", () => {
    expect(trainingElo(1500, 0)).toBe(1350);
    expect(trainingElo(1850, 1)).toBe(1810);
    expect(trainingElo(2390, 2)).toBe(2400);
  });
  const balance = (coins: number, earned = 10, owned: string[] = []) => JSON.stringify({ coins, earned, day: "2026-12-12", owned, on: [] });
  it("credits, buys and restores with one shared balance", () => {
    let p: VillageProfile = { coins: 3 };
    const port = villagePort(() => p, f => { p = f(p); }, () => {});
    port.getItem(TOWN);
    port.setItem(TOWN, balance(13));
    expect(p.coins).toBe(13);
    const purchase = balance(3, 10, ["boots"]);
    port.setItem(TOWN, purchase);
    port.setItem(TOWN, purchase);
    expect(p.coins).toBe(3);
    expect(port.getItem(TOWN)).toBe(purchase);
    expect(readVillage({ coins: 0 }, STARS)).toBeNull();
  });
  it("rejects overdrafts, unearned coins, duplicate credits above the cap and stale saves", () => {
    const p = { coins: 0 };
    const before = readVillage(p, TOWN);
    for (const data of [balance(-10), balance(55), balance(81, 81), balance(0, 10, ["cloak"])]) {
      expect(() => writeVillage(p, TOWN, data, before)).toThrow();
    }
    expect(() => writeVillage({ coins: 1 }, TOWN, balance(10), before)).toThrow();
    expect(() => readVillage(p, "invalid")).toThrow();
  });
  it("keeps paused games separate from rewards", () => {
    const next = writeVillage({ coins: 7 }, GUESTS, '{"paused":true}', null);
    expect(readVillage(next, GUESTS)).toBe('{"paused":true}');
    expect(next.coins).toBe(7);
  });
});
