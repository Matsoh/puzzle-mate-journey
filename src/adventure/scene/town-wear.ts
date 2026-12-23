// Samme klær og festepunkter som i skogen. Landsbyen bruker flate trekanter
// i sRGB. Gjør om hvert plagg bare én gang, også når flere venner har det på.
import { Color, type BufferGeometry } from "three";
import { lookFromCode } from "@/lib/wardrobe";
import { anchors, gear, gearAnchor, gearSlots, type Kind } from "./wear";

const meshes = new WeakMap<BufferGeometry, Float32Array>();
function vertices(g: BufferGeometry, glass: boolean) {
  const cached = meshes.get(g);
  if (cached) return cached;
  const p = g.getAttribute("position"),
    n = g.getAttribute("normal"),
    c = g.getAttribute("color"),
    glow = g.getAttribute("glow");
  const data = new Float32Array((g.index?.count ?? p.count) * 10),
    rgb = new Color();
  for (let i = 0; i < data.length / 10; i++) {
    const j = g.index?.getX(i) ?? i,
      k = i * 10;
    data[k] = p.getX(j);
    data[k + 1] = p.getY(j);
    data[k + 2] = p.getZ(j);
    data[k + 3] = n.getX(j);
    data[k + 4] = n.getY(j);
    data[k + 5] = n.getZ(j);
    rgb
      .setRGB(c.getX(j), c.getY(j), c.getZ(j))
      .convertLinearToSRGB()
      .toArray(data, k + 6);
    data[k + 9] = glass ? 26 : (glow?.getX(j) ?? 0) > 0.09 ? 7 : 9;
  }
  meshes.set(g, data);
  return data;
}

export function townOutfit(kind: Kind, code: number) {
  const look = lookFromCode(code);
  return gearSlots.flatMap((slot) => {
    const id = look[slot],
      g = id && gear(id, kind);
    if (!g) return [];
    return g.parts.map((part, i) => {
      const at = gearAnchor(g, i);
      const parent =
        kind === "mike"
          ? "mike"
          : at === "left"
            ? "fluffyArm-1"
            : at === "right"
              ? "fluffyArm1"
              : at === "face" || at === "head"
                ? "fluffyHead"
                : "fluffyBody";
      const offset = at === "body" || at === "left" || at === "right" ? [0, 0, 0] : anchors[kind][at];
      return { id, slot, parent, offset, index: i, verts: vertices(part, i === g.glass) };
    });
  });
}
