import { existsSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { decodeMonster } from "./monster-mesh";
import { forgetMonsters, monsterFigure, townFigure } from "./monster-store";
import { MONSTERS, MONSTER_NAMES, MONSTER_REV, figureFor, isMonster, monsterUrl } from "./monsters";

const file = (name: string) => `public/monsters/${name}.gmon`;
const bytes = (name: string) => { const b = readFileSync(file(name)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };

describe("monstrene i verden", () => {
  it("gir hver type utfordrer sin skapning", () => {
    expect(figureFor("rival")).toBe("ninja");
    expect(figureFor("shadow")).toBe("ghost");
    expect(figureFor("gate")).toBe("wizard");
    expect(figureFor("gym")).toBe("yeti");
  });

  it("kjenner bare sine egne navn", () => {
    expect(MONSTER_NAMES.every(isMonster)).toBe(true);
    for (const bad of ["", "dragon", "../ninja", "ninja.gmon", "constructor", "__proto__", 7, null, undefined]) expect(isMonster(bad)).toBe(false);
    expect(monsterUrl("ninja")).toBe(`/monsters/ninja.gmon?v=${MONSTER_REV}`);
  });

  it("har en gyldig, liten figurfil for hvert monster", () => {
    for (const name of MONSTER_NAMES) {
      expect(existsSync(file(name)), name).toBe(true);
      const raw = readFileSync(file(name));
      expect(raw.length, name).toBeLessThan(400_000);
      const mesh = decodeMonster(new Uint8Array(raw))!;
      expect(mesh, name).not.toBeNull();
      expect(mesh.clips[0], name).toMatchObject({ name: "idle", first: 0 });
      expect(mesh.clips[0]!.frames, name).toBeGreaterThanOrEqual(2);
      // Alt oppførselen i eventyret trenger av bevegelser.
      for (const clip of ["idle", "walk", "wave", "yes", "no", "hit", "taunt"]) expect(mesh.clips.some((c) => c.name === clip), `${name}:${clip}`).toBe(true);
      // Står på bakken, og er omtrent så høy som den er bred (ingen figur ligger eller er skalert feil).
      expect(mesh.min[1], name).toBeCloseTo(0, 5);
      expect(mesh.height, name).toBeGreaterThan(1);
      expect(mesh.index.length / 3, name).toBeLessThan(9000);
    }
  });

  it("har heltene som figurer der hver del er et ledd", () => {
    for (const [hero, joints] of [["mike", 10], ["fluffy", 15]] as const) {
      const mesh = decodeMonster(new Uint8Array(readFileSync(file(hero))))!;
      expect(mesh, hero).not.toBeNull();
      expect(mesh.joints, hero).toBe(joints);
      expect(mesh.clips, hero).toEqual([]);
    }
  });

  it("holder størrelsene i verden innenfor det 3D-fila godtar", () => {
    for (const d of Object.values(MONSTERS)) {
      expect(d.tall).toBeGreaterThan(0.6); expect(d.tall).toBeLessThan(3);
      expect(d.hover).toBeGreaterThanOrEqual(0); expect(d.hover).toBeLessThan(1);
      expect(d.mark).toBeGreaterThanOrEqual(0.5); expect(d.mark).toBeLessThanOrEqual(1.1);
    }
  });

  it("har lisensen liggende ved siden av figurene", () => {
    const text = readFileSync("public/monsters/LISENS.txt", "utf8");
    expect(text).toMatch(/CC0/);
    expect(text).toMatch(/Quaternius/);
  });
});

describe("henting av figurer", () => {
  afterEach(() => { forgetMonsters(); vi.useRealTimers(); });
  const answer = (body: ArrayBuffer, ok = true) => ({ ok, status: ok ? 200 : 404, arrayBuffer: async () => body }) as Response;
  const settle = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };

  it("gir null mens fila hentes, og figuren med størrelsen sin etterpå – med én henting", async () => {
    const fetcher = vi.fn(async () => answer(bytes("wizard")));
    expect(monsterFigure("wizard", fetcher)).toBeNull();
    expect(monsterFigure("wizard", fetcher)).toBeNull();
    await settle();
    const fig = monsterFigure("wizard", fetcher)!;
    expect(fig).toMatchObject({ name: "wizard", ...MONSTERS.wizard });
    expect(fig.clips.length).toBeGreaterThan(5);
    const town = townFigure("wizard", fetcher)!;
    expect(town.frames).toHaveLength(6);
    expect(town).toMatchObject({ name: "wizard", tall: MONSTERS.wizard.tall, clips: [{ name: "idle", first: 0, frames: 6 }] });
    expect(town.rgb).toHaveLength(town.verts * 3);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith(monsterUrl("wizard"));
  });

  it("henter aldri noe for et ukjent navn", () => {
    const fetcher = vi.fn(async () => answer(new ArrayBuffer(0)));
    expect(monsterFigure("../../etc/passwd", fetcher)).toBeNull();
    expect(monsterFigure({ name: "ninja" }, fetcher)).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("tåler at fila mangler eller er ødelagt, og prøver igjen senere", async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn(async () => answer(new TextEncoder().encode("<!doctype html>").buffer as ArrayBuffer));
    expect(monsterFigure("ghost", fetcher)).toBeNull();
    await settle();
    expect(monsterFigure("ghost", fetcher)).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(61_000);
    fetcher.mockImplementation(async () => answer(bytes("ghost")));
    expect(monsterFigure("ghost", fetcher)).toBeNull();
    await settle();
    expect(monsterFigure("ghost", fetcher)?.name).toBe("ghost");
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("tåler at nettet er borte", async () => {
    const fetcher = vi.fn(async () => { throw new Error("offline"); });
    expect(monsterFigure("yeti", fetcher)).toBeNull();
    await settle();
    expect(monsterFigure("yeti", fetcher)).toBeNull();
  });
});
