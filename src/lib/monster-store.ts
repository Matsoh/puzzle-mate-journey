// Henter og husker monsterfigurene for 3D-verdenen. 3D-fila åpner aldri nettverket selv; den spør
// etter en figur gjennom vertsporten (`mesh(navn)`), og får den herfra når den er lastet og kontrollert.
import { decodeMonster, type MonsterMesh } from "./monster-mesh";
import { MONSTERS, isMonster, monsterUrl, type MonsterDef, type MonsterName } from "./monsters";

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

/** Bare for tester. */
export function forgetMonsters() { figures.clear(); }
