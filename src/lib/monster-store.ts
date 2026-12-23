// Henter og husker figurene for 3D-verdenen. Eventyret (src/adventure) bruker figurene med skjelettet sitt;
// landsbyens 3D-fil har ingen skjelettmotor og får dem som ferdige positurer gjennom vertsporten (`mesh(navn)`).
import { decodeMonster, posedFrames, type MonsterClip, type MonsterMesh, type Vec3 } from "./monster-mesh";
import { MONSTERS, MONSTER_REV, isMonster, monsterUrl, type MonsterDef, type MonsterName } from "./monsters";

export type MonsterFigure = MonsterMesh & MonsterDef & { name: MonsterName };

const RETRY_MS = 60_000;
const figures = new Map<MonsterName, MonsterFigure | "loading" | "failed">();

async function load(name: MonsterName, fetcher: typeof fetch): Promise<void> {
  try {
    const res = await fetcher(monsterUrl(name));
    if (!res.ok) throw new Error(String(res.status));
    const mesh = decodeMonster(await res.arrayBuffer());
    if (!mesh) throw new Error("ugyldig figurfil");
    figures.set(name, { ...mesh, name, ...MONSTERS[name] });
  } catch {
    // Verden klarer seg uten figuren (utfordreren vises da som merke, slik som før). Prøv igjen senere.
    figures.set(name, "failed");
    setTimeout(() => { if (figures.get(name) === "failed") figures.delete(name); }, RETRY_MS);
  }
}

/** Figuren hvis den er klar, ellers null – og da er hentingen satt i gang. Ukjente navn hentes aldri. */
export function monsterFigure(name: unknown, fetcher: typeof fetch = fetch): MonsterFigure | null {
  if (!isMonster(name)) return null;
  const hit = figures.get(name);
  if (hit === undefined) { figures.set(name, "loading"); void load(name, fetcher); return null; }
  return typeof hit === "string" ? null : hit;
}

/** Mike og Fluffy, til eventyrverdenen. */
export async function heroFigures(fetcher: typeof fetch = fetch): Promise<{ mike: MonsterMesh; fluffy: MonsterMesh }> {
  const get = async (name: string) => { const res = await fetcher(`/monsters/${name}.gmon?v=${MONSTER_REV}-plush1`), mesh = res.ok ? decodeMonster(await res.arrayBuffer()) : null; if (!mesh) throw new Error(`mangler ${name}`); return mesh; };
  const [mike, fluffy] = await Promise.all([get("mike"), get("fluffy")]);
  return { mike, fluffy };
}

/** Figuren slik landsbyens 3D-fil tegner den: hvileklippet som noen få ferdige positurer. */
export type TownFigure = MonsterDef & { name: MonsterName; verts: number; index: Uint16Array; rgb: Uint8Array; frames: Float32Array[]; clips: MonsterClip[]; min: Vec3; max: Vec3; height: number };
const TOWN_POSES = 6;
const town = new Map<MonsterName, TownFigure>();
export function townFigure(name: unknown, fetcher: typeof fetch = fetch): TownFigure | null {
  const f = monsterFigure(name, fetcher);
  const idle = f?.clips[0];
  if (!f || !idle) return null;
  let t = town.get(f.name);
  if (!t) {
    const rgb = new Uint8Array(f.verts * 3);
    for (let v = 0; v < f.verts; v++) for (let k = 0; k < 3; k++) rgb[v * 3 + k] = f.rgba[v * 4 + k]!;
    t = { name: f.name, tall: f.tall, hover: f.hover, mark: f.mark, verts: f.verts, index: f.index, rgb, frames: posedFrames(f, idle, TOWN_POSES), clips: [{ name: idle.name, first: 0, frames: TOWN_POSES, seconds: idle.seconds }], min: f.min, max: f.max, height: f.height };
    town.set(f.name, t);
  }
  return t;
}

/** Bare for tester. */
export function forgetMonsters() { figures.clear(); town.clear(); }
