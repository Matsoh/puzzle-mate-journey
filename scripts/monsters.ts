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
const FIGURES: Figure[] = [
  { name: "ninja", file: "Big/glTF/Ninja.gltf", clips: [{ name: "idle", animation: "Idle", frames: 6 }] },
  { name: "yeti", file: "Big/glTF/Yeti.gltf", clips: [{ name: "idle", animation: "Idle", frames: 6 }] },
  { name: "wizard", file: "Blob/glTF/Wizard.gltf", clips: [{ name: "idle", animation: "Idle", frames: 6 }] },
  { name: "ghost", file: "Flying/glTF/Ghost.gltf", clips: [{ name: "idle", animation: "Flying_Idle", frames: 6 }] },
  // Eventyret · Gaffelskogen
  { name: "mushnub", file: "Blob/glTF/Mushnub.gltf", clips: [{ name: "idle", animation: "Idle", frames: 6 }] },
  { name: "blob", file: "Blob/glTF/GreenBlob.gltf", clips: [{ name: "idle", animation: "Idle", frames: 6 }] },
  { name: "bunny", file: "Big/glTF/Bunny.gltf", clips: [{ name: "idle", animation: "Idle", frames: 6 }] },
  { name: "spiky", file: "Blob/glTF/GreenSpikyBlob.gltf", clips: [{ name: "idle", animation: "Idle", frames: 6 }] },
  { name: "frog", file: "Big/glTF/Frog.gltf", clips: [{ name: "idle", animation: "Idle", frames: 6 }] },
  { name: "mushbig", file: "Blob/glTF/Mushnub_Evolved.gltf", clips: [{ name: "idle", animation: "Idle", frames: 6 }] },
  { name: "birb", file: "Big/glTF/Birb.gltf", clips: [{ name: "idle", animation: "Idle", frames: 6 }] },
  { name: "orc", file: "Big/glTF/Orc.gltf", clips: [{ name: "idle", animation: "Idle", frames: 6 }] },
  { name: "mushking", file: "Big/glTF/MushroomKing.gltf", clips: [{ name: "idle", animation: "Idle", frames: 6 }] },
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
  console.log(`${f.name.padEnd(8)} ${String(info.verts).padStart(5)} hjørner ${String(info.tris).padStart(5)} trekanter  ${(bin.length / 1024).toFixed(0).padStart(4)} kB  fra [${r(info.min)}] til [${r(info.max)}]  klipp: ${info.clips.map((c) => `${c.name} ${c.frames}×/${c.seconds.toFixed(2)}s`).join(", ")}`);
}
