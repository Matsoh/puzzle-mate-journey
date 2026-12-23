import { describe, expect, it } from "vitest";
import { HEIGHT_LIMIT, LOOK_MAX, MAX_PALS, SEND_IDLE_MS, SEND_MIN_MS, SEND_MOVING_MS, STALE_MS, WORLD_LIMIT, audience, decode, dueToSend, encode, livePals, palName, prune, sanitizeOwn, worldFriends, worldTopic, wrapAngle, type PalState, type Seen } from "./world-pals";

const me: PalState = { zone: 2, x: 1.23, y: 2.5, z: -4.56, face: 0.5, moving: true, hero: "fluffy", boots: true, crown: false, cloak: true, lantern: false, wave: false, away: false, look: 4660 };
const A = "11111111-1111-1111-1111-111111111111", B = "22222222-2222-2222-2222-222222222222", C = "33333333-3333-3333-3333-333333333333";

describe("what goes over the wire", () => {
  it("is eight integers and comes back the same", () => {
    const wire = encode(me);
    expect(wire).toHaveLength(8);
    expect(wire.every(Number.isInteger)).toBe(true);
    expect(decode(wire)).toEqual(me);
    expect(decode(JSON.parse(JSON.stringify(wire)))).toEqual(me);
  });

  it("carries every look, one flag each", () => {
    for (const key of ["moving", "boots", "crown", "cloak", "lantern", "wave", "away"] as const) {
      const s = { ...me, moving: false, boots: false, crown: false, cloak: false, lantern: false, wave: false, away: false, [key]: true };
      expect(decode(encode(s))).toEqual(s);
    }
    expect(decode(encode({ ...me, hero: "mike" }))!.hero).toBe("mike");
  });

  it("drops anything that is not exactly a position", () => {
    const ok = encode(me);
    const put = (i: number, v: unknown) => ok.map((n, k) => (k === i ? v : n));
    const bad: unknown[] = [
      null, undefined, "hei", {}, [], [1, 2, 3], [...ok, 0], ok.slice(0, 7), ok.map(String), put(7, -1), put(7, LOOK_MAX), put(7, 1.5),
      put(0, 1), put(1, 3), put(1, -1), put(2, 1.5), put(2, WORLD_LIMIT * 100 + 1), put(4, -WORLD_LIMIT * 100 - 1),
      put(3, HEIGHT_LIMIT * 100 + 1), put(3, -501), put(5, 400), put(6, 256), put(6, -1), put(2, NaN), put(3, Infinity),
      { 0: 3, 1: 2, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, length: 8 }, ["<img src=x onerror=alert(1)>", 2, 0, 0, 0, 0, 0, 0],
    ];
    for (const raw of bad) expect(decode(raw), JSON.stringify(raw)).toBeNull();
  });

  it("keeps angles in one turn", () => {
    expect(wrapAngle(7)).toBeCloseTo(7 - 2 * Math.PI);
    expect(wrapAngle(-7)).toBeCloseTo(-7 + 2 * Math.PI);
    expect(wrapAngle(NaN)).toBe(0);
    expect(decode(encode({ ...me, face: 40 }))).not.toBeNull();
  });
});

describe("what the 3D file reports about me", () => {
  it("accepts a normal report and fills in safe defaults", () => {
    expect(sanitizeOwn({ zone: 2, x: 1, z: 2, face: 0.3, moving: true, hero: "fluffy", boots: true })).toEqual({ zone: 2, x: 1, y: 0, z: 2, face: 0.3, moving: true, hero: "fluffy", boots: true, crown: false, cloak: false, lantern: false, wave: false, away: false, look: 0 });
    expect(sanitizeOwn({ zone: 0, x: 0, z: 0, look: 77 })!.look).toBe(77);
    for (const bad of [-1, 1.5, LOOK_MAX, "7", NaN]) expect(sanitizeOwn({ zone: 0, x: 0, z: 0, look: bad })!.look).toBe(0);
    expect(sanitizeOwn({ zone: 0, x: 0, z: 0, hero: "dragon", moving: "yes" })).toMatchObject({ hero: "mike", moving: false, face: 0 });
    // The 3D file cannot make me wave or disappear – only the app decides that.
    expect(sanitizeOwn({ zone: 2, x: 0, z: 0, wave: true, away: true })).toMatchObject({ wave: false, away: false });
  });

  it("refuses a report without a real place", () => {
    for (const raw of [null, 5, {}, { zone: 2, x: NaN, z: 0 }, { zone: 2, x: 0, z: 1e9 }, { zone: 7, x: 0, z: 0 }, { zone: "2", x: 0, z: 0 }]) expect(sanitizeOwn(raw)).toBeNull();
  });
});

describe("when to send", () => {
  it("sends at once the first time and when the look changes", () => {
    expect(dueToSend(null, me, 0)).toBe(true);
    expect(dueToSend(me, { ...me, moving: false }, SEND_MIN_MS)).toBe(true);
    expect(dueToSend(me, { ...me, zone: 0 }, SEND_MIN_MS)).toBe(true);
    expect(dueToSend(me, { ...me, wave: true }, SEND_MIN_MS)).toBe(true);
    expect(dueToSend(me, { ...me, hero: "mike" }, SEND_MIN_MS)).toBe(true);
  });

  it("never floods, even when everything changes", () => {
    expect(dueToSend(me, { ...me, zone: 0, wave: true }, SEND_MIN_MS - 1)).toBe(false);
  });

  it("sends five times a second while walking and a slow heartbeat while standing", () => {
    const next = { ...me, x: me.x + 0.3 };
    expect(dueToSend(me, next, SEND_MOVING_MS - 1)).toBe(false);
    expect(dueToSend(me, next, SEND_MOVING_MS)).toBe(true);
    const still = { ...me, moving: false };
    expect(dueToSend(still, still, SEND_IDLE_MS - 1)).toBe(false);
    expect(dueToSend(still, still, SEND_IDLE_MS)).toBe(true);
  });

  it("says once that I went into a house, then stays quiet", () => {
    const away = { ...me, moving: false, away: true };
    expect(dueToSend({ ...me, moving: false }, away, SEND_MIN_MS)).toBe(true);
    expect(dueToSend(away, away, SEND_IDLE_MS * 10)).toBe(false);
    expect(dueToSend(away, { ...away, away: false }, SEND_MIN_MS)).toBe(true);
  });
});

describe("who sees whom", () => {
  const friendships = [
    { requester: A, addressee: B, status: "accepted" },
    { requester: C, addressee: A, status: "pending" },
    { requester: B, addressee: C, status: "accepted" },
  ];

  it("counts accepted friends only, in both directions", () => {
    expect(worldFriends(friendships, A)).toEqual([B]);
    expect(worldFriends(friendships, B)).toEqual([A, C]);
    expect(worldFriends(friendships, C)).toEqual([B]);
    expect(worldFriends([{ requester: A, addressee: A, status: "accepted" }], A)).toEqual([]);
  });

  it("listens only to friends who are online", () => {
    expect(audience([A, C], new Set([C, "stranger"]))).toEqual([C]);
    expect(audience([A, C], new Set())).toEqual([]);
  });

  it("gives each player their own channel", () => {
    expect(worldTopic(A)).toBe(`world:${A}`);
  });
});

describe("the friends that are drawn", () => {
  const seen = (...ids: [string, number][]): Map<string, Seen> => new Map(ids.map(([id, at]) => [id, { state: me, at }]));

  it("shows a friend heard from recently, with the name from their profile", () => {
    const pals = livePals(seen([B, 1000]), (id) => (id === B ? "  Mathilde\n" : "?"), 2000);
    expect(pals).toEqual([{ ...me, id: B, name: "Mathilde" }]);
  });

  it("forgets a friend who has gone quiet", () => {
    const map = seen([B, 1000], [C, 1000 + STALE_MS]);
    expect(livePals(map, () => "x", 1000 + STALE_MS + 1).map((p) => p.id)).toEqual([C]);
    prune(map, 1000 + STALE_MS + 1);
    expect([...map.keys()]).toEqual([C]);
  });

  it("removes a friend at once when they go into a house", () => {
    const map = new Map<string, Seen>([[B, { state: { ...me, away: true }, at: 1000 }], [C, { state: me, at: 1000 }]]);
    expect(livePals(map, () => "x", 1001).map((p) => p.id)).toEqual([C]);
    prune(map, 1001);
    expect([...map.keys()]).toEqual([C]);
  });

  it("never draws more than the limit, and keeps a stable order", () => {
    const ids = Array.from({ length: MAX_PALS + 3 }, (_, i) => `id-${String(i).padStart(2, "0")}`);
    const pals = livePals(seen(...ids.map((id) => [id, 5] as [string, number])), () => "x", 10);
    expect(pals.map((p) => p.id)).toEqual(ids.slice(0, MAX_PALS));
  });

  it("shows names as one short line and never as nothing", () => {
    expect(palName(null)).toBe("Venn");
    expect(palName("   ")).toBe("Venn");
    expect(palName("a".repeat(40))).toHaveLength(16);
    expect(palName("Tobias\u0000\n den  store")).toBe("Tobias den store");
  });
});
