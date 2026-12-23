import { describe, expect, it } from "vitest";
import { HERO_PARTS, itemsIn, lookCode } from "@/lib/wardrobe";
import { gear, gearSlots } from "./wear";
import { townOutfit } from "./town-wear";

describe.each(["mike", "fluffy"] as const)("3D-garderoben til %s", (kind) => {
  it("tegner alle plagg med endelige koordinater og gyldige festepunkter i begge verdener", () => {
    for (const slot of gearSlots)
      for (const item of itemsIn(slot)) {
        const g = gear(item.id, kind)!;
        const parts = townOutfit(kind, lookCode({ [slot]: item.id }));
        expect(parts.length, item.id).toBeGreaterThan(0);
        expect(parts, item.id).toHaveLength(g.parts.length);
        for (const { index, parent, verts } of parts) {
          const shape = g.parts[index]!;
          expect(HERO_PARTS[kind]).toContain(parent);
          expect(verts.length % 30).toBe(0);
          expect(verts.length / 10).toBe(shape.index?.count ?? shape.getAttribute("position").count);
          expect(verts.every(Number.isFinite), item.id).toBe(true);
        }
      }
  });

  it("lar ermer følge potene og deler plagg mellom venner med ulike farger", () => {
    for (const it of itemsIn("coat")) {
      const look = { coat: it.id, head: "lue", back: "sekk" };
      const a = townOutfit(kind, lookCode(look));
      const b = townOutfit(kind, lookCode({ ...look, body: "kb-bla" }));
      expect(a.filter((p) => p.slot === "coat").map((p) => p.parent)).toEqual(
        kind === "fluffy" ? ["fluffyBody", "fluffyArm-1", "fluffyArm1"] : ["mike"],
      );
      expect(a.some((p) => p.parent === (kind === "mike" ? "mike" : "fluffyHead") && p.slot === "head")).toBe(true);
      for (const part of a)
        expect(part.verts).toBe(b.find((p) => p.slot === part.slot && p.index === part.index)!.verts);
    }
  });
});
