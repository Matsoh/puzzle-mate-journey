// Pakker delene fra scripts/heroes.mjs til én figurfil: ett ledd per del, like hjørner slått sammen.
import { readFileSync, writeFileSync } from "node:fs";
import { decodeMonster, encodeMonster } from "../src/lib/monster-mesh";

const [src, dst] = process.argv.slice(2) as [string, string];
const { names, parts } = JSON.parse(readFileSync(src, "utf8")) as { names: string[]; parts: number[][] };
const rgba: number[] = [], position: number[] = [], normal: number[] = [], skinIndex: number[] = [], skinWeight: number[] = [], index: number[] = [];
const seen = new Map<string, number>();
const min: [number, number, number] = [9, 9, 9], max: [number, number, number] = [-9, -9, -9];
parts.forEach((v, joint) => {
  for (let i = 0; i < v.length; i += 10) {
    const p = v.slice(i, i + 3), n = v.slice(i + 3, i + 6), c = v.slice(i + 6, i + 9).map((x) => Math.max(0, Math.min(255, Math.round(x * 255)))), kind = v[i + 9]!;
    // Motorens «kind»: 3 lyser helt, 7 lyser litt, 9 er stoff. Verdien 1 er reservert for glass i heltenes materiale.
    const glow = kind === 3 ? 255 : kind === 7 ? 90 : kind === 26 ? 1 : 0;
    const key = `${joint}|${p.map((x) => x.toFixed(3))}|${n.map((x) => x.toFixed(2))}|${c}|${glow}`;
    let k = seen.get(key);
    if (k === undefined) {
      k = position.length / 3; seen.set(key, k);
      position.push(...p); normal.push(...n); rgba.push(...c, glow); skinIndex.push(joint, 0, 0, 0); skinWeight.push(1, 0, 0, 0);
      if (joint === 0) for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a]!, p[a]!); max[a] = Math.max(max[a]!, p[a]!); }
    }
    index.push(k);
    // Landsbyen tegner begge sider. I skogen må viklingen stemme med normalen
    // også på speilvendte ører og på lappene som er sydd utenpå kroppen.
    if (index.length % 3 === 0) {
      const j = index.length - 3, a = index[j]! * 3, b = index[j + 1]! * 3, c = index[j + 2]! * 3;
      const edge = (v: number, l: number) => position[v + l]! - position[a + l]!;
      let dot = 0;
      for (let l = 0; l < 3; l++) {
        const u = (l + 1) % 3, w = (l + 2) % 3;
        dot += normal[a + l]! * (edge(b, u) * edge(c, w) - edge(b, w) * edge(c, u));
      }
      if (dot < 0) [index[j + 1], index[j + 2]] = [index[j + 2]!, index[j + 1]!];
    }
  }
});
const rest = names.flatMap(() => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
const bin = encodeMonster({ rgba, position, normal, skinIndex, skinWeight, joints: names.length, frames: [rest], index, clips: [], min: [min[0], 0, min[2]], max });
if (!decodeMonster(bin)) throw new Error("figuren lot seg ikke lese tilbake");
writeFileSync(dst, bin);
console.log(`${dst}: ${position.length / 3} hjørner, ${index.length / 3} trekanter, ${(bin.length / 1024).toFixed(0)} kB, ledd: ${names.join(", ")}`);
