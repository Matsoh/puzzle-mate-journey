// Lager figurene i public/monsters/ fra Quaternius' «Ultimate Monsters» (CC0).
//
//   bun scripts/monsters.ts "<mappa Ultimate Monsters>"
//
// Pakka lastes ned fra https://quaternius.com/packs/ultimatemonsters.html og ligger ikke i repoet –
// bare de ferdige, små .gmon-filene gjør det. Ny figur: legg til en linje i FIGURES under og i
// MONSTERS i src/lib/monsters.ts, og kjør skriptet på nytt.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { dirname, join, resolve } from "node:path";
import { bakeGltf, decodePng, type Atlas, type BakeClip } from "../src/lib/monster-gltf";
import { decodeMonster, encodeMonster } from "../src/lib/monster-mesh";

type Figure = { name: string; file: string; clips: BakeClip[] };
const loop = (name: string, animation: string, frames: number): BakeClip => ({ name, animation, frames });
const once = (name: string, animation: string, frames: number): BakeClip => ({ name, animation, frames, once: true });
// Klippnavnene er felles for alle figurer, så oppførselen (src/adventure/creature.ts) slipper å vite hvem som er hvem.
const BIG: BakeClip[] = [
  loop("idle", "Idle", 12), loop("walk", "Walk", 14), loop("run", "Run", 10), once("jump", "Jump", 6), loop("air", "Jump_Idle", 5),
  once("land", "Jump_Land", 5), once("wave", "Wave", 18), once("yes", "Yes", 16), once("no", "No", 16), once("hit", "HitReact", 8), once("taunt", "Punch", 10),
];
const BLOB: BakeClip[] = [
  loop("idle", "Idle", 14), loop("walk", "Walk", 8), once("jump", "Jump", 7), loop("cheer", "Dance", 10),
  once("wave", "Yes", 12), once("yes", "Yes", 12), once("no", "No", 12), once("hit", "HitRecieve", 6), once("taunt", "Bite_Front", 7),
];
const FLYING: BakeClip[] = [
  loop("idle", "Flying_Idle", 14), loop("walk", "Fast_Flying", 12), once("wave", "Yes", 14), once("yes", "Yes", 14), once("no", "No", 14), once("hit", "HitReact", 7), once("taunt", "Headbutt", 14),
];
const big = (name: string, file: string): Figure => ({ name, file: `Big/glTF/${file}.gltf`, clips: BIG });
const blob = (name: string, file: string): Figure => ({ name, file: `Blob/glTF/${file}.gltf`, clips: BLOB });
const FIGURES: Figure[] = [
  big("ninja", "Ninja"), big("yeti", "Yeti"), blob("wizard", "Wizard"), { name: "ghost", file: "Flying/glTF/Ghost.gltf", clips: FLYING },
  // Eventyret · Gaffelskogen
  blob("mushnub", "Mushnub"), blob("blob", "GreenBlob"), big("bunny", "Bunny"), blob("spiky", "GreenSpikyBlob"), big("frog", "Frog"),
  blob("mushbig", "Mushnub_Evolved"), big("birb", "Birb"), big("orc", "Orc"), big("mushking", "MushroomKing"),
];

const pack = process.argv[2];
if (!pack || !existsSync(pack)) { console.error('Bruk: bun scripts/monsters.ts "<mappa Ultimate Monsters>"'); process.exit(1); }
const only = process.argv.slice(3);
const outDir = resolve(import.meta.dir, "../public/monsters");
mkdirSync(outDir, { recursive: true });

const dataUri = (uri: string) => new Uint8Array(Buffer.from(uri.slice(uri.indexOf(",") + 1), "base64"));
for (const f of FIGURES) {
  if (only.length && !only.includes(f.name)) continue;
  const path = join(pack, f.file);
  const gltf = JSON.parse(readFileSync(path, "utf8")) as { buffers: { uri: string }[]; images?: { uri?: string; bufferView?: number }[]; bufferViews: { buffer: number; byteOffset?: number; byteLength: number }[] };
  const load = (uri: string) => (uri.startsWith("data:") ? dataUri(uri) : new Uint8Array(readFileSync(join(dirname(path), decodeURIComponent(uri)))));
  const buffers = gltf.buffers.map((b) => load(b.uri));
  const atlases = new Map<number, Atlas | null>();
  const atlasOf = (i: number) => {
    if (!atlases.has(i)) {
      const img = gltf.images?.[i];
      let bytes: Uint8Array | null = null;
      if (img?.uri) bytes = load(img.uri);
      else if (img?.bufferView !== undefined) { const v = gltf.bufferViews[img.bufferView]!; bytes = buffers[v.buffer]!.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength); }
      atlases.set(i, bytes ? decodePng(bytes, (d) => new Uint8Array(inflateSync(d))) : null);
    }
    return atlases.get(i) ?? null;
  };
  const { source, info } = bakeGltf(gltf, buffers, atlasOf, f.clips);
  const bin = encodeMonster(source);
  if (!decodeMonster(bin)) throw new Error(`${f.name}: fila lot seg ikke lese tilbake`);
  writeFileSync(join(outDir, `${f.name}.gmon`), bin);
  const r = (a: number[]) => a.map((x) => x.toFixed(2)).join(", ");
  console.log(`${f.name.padEnd(8)} ${String(info.verts).padStart(5)} hjørner ${String(info.tris).padStart(5)} trekanter ${String(info.joints).padStart(2)} ledd  ${(bin.length / 1024).toFixed(0).padStart(4)} kB  fra [${r(info.min)}] til [${r(info.max)}]  ${info.clips.length} klipp`);
}
