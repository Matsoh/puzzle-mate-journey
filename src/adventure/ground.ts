// Verdens form: terreng (høydekart) og faste ting man kan stå på, gå inn i eller sprette på.
// Rent og testbart – ingen 3D-bibliotek. Terrenget er regnet ut én gang i et rutenett, og både bildet og
// føttene leser det samme rutenettet, så ingen figur svever over eller synker ned i bakken.

export type Solid = {
  id: string;
  shape: "disc" | "box";
  x: number;
  z: number;
  /** Høyden på oversiden, og hvor tykk tingen er nedover. */
  top: number;
  h: number;
  /** disc */
  r?: number;
  /** box: bredde (x), dybde (z) og dreining */
  w?: number;
  d?: number;
  yaw?: number;
  /** Sprettfart når man lander på den (sopper). */
  bounce?: number;
  /** Flytter seg fram og tilbake: utslag og omløpstid i sekunder. */
  move?: { x?: number; y?: number; z?: number; period: number; phase?: number };
  /** Finnes bare når denne porten er åpen (`gate`) eller stengt (`until`). */
  gate?: string;
  until?: string;
  /** Kameraet går ikke gjennom (stammer, store steiner). */
  tall?: boolean;
};
export type Live = Solid & { on: boolean; cx: number; cz: number; cy: number; dx: number; dy: number; dz: number };

export type Water = { level: number; inside: (x: number, z: number) => boolean };
/** Et gjerde uten høyde og uten hull: bak linja kommer ingen før porten er åpen – verken til fots, over fjellet eller gjennom lufta. */
export type Fence = { gate: string; behind: (x: number, z: number) => boolean };
export type LevelShape = {
  minX: number; maxX: number; minZ: number; maxZ: number;
  height: (x: number, z: number) => number;
  water: Water[];
  solids: Solid[];
  fences?: Fence[];
};
export type Floor = { y: number; solid: Live | null };

const CELL = 0.5;
const HASH = 4;
/** Så høyt trinn går man rett opp på. */
export const STEP_UP = 0.45;

export class Ground {
  readonly cols: number;
  readonly rows: number;
  readonly heights: Float32Array;
  readonly solids: Live[];
  private readonly buckets = new Map<number, Live[]>();
  private readonly movers: Live[];
  private readonly wide: Live[];
  private shut: Fence[] = [];

  constructor(readonly level: LevelShape, gates: ReadonlySet<string> = new Set()) {
    this.cols = Math.round((level.maxX - level.minX) / CELL) + 1;
    this.rows = Math.round((level.maxZ - level.minZ) / CELL) + 1;
    this.heights = new Float32Array(this.cols * this.rows);
    for (let j = 0; j < this.rows; j++) for (let i = 0; i < this.cols; i++) this.heights[j * this.cols + i] = level.height(level.minX + i * CELL, level.minZ + j * CELL);
    this.solids = level.solids.map((s) => ({ ...s, on: true, cx: s.x, cz: s.z, cy: s.top, dx: 0, dy: 0, dz: 0 }));
    this.movers = this.solids.filter((s) => s.move);
    this.wide = [];
    for (const s of this.solids) {
      if (s.move) continue;
      const reach = (s.shape === "disc" ? s.r ?? 0 : Math.hypot(s.w ?? 0, s.d ?? 0) / 2) + 1;
      if (reach > 12) { this.wide.push(s); continue; }
      for (let i = Math.floor((s.x - reach) / HASH); i <= Math.floor((s.x + reach) / HASH); i++)
        for (let j = Math.floor((s.z - reach) / HASH); j <= Math.floor((s.z + reach) / HASH); j++) {
          const k = i * 1000 + j, list = this.buckets.get(k);
          if (list) list.push(s); else this.buckets.set(k, [s]);
        }
    }
    this.setGates(gates);
    this.tick(0, 0);
  }

  setGates(open: ReadonlySet<string>) {
    for (const s of this.solids) s.on = (!s.gate || open.has(s.gate)) && (!s.until || !open.has(s.until));
    this.shut = (this.level.fences ?? []).filter((f) => !open.has(f.gate));
  }

  /** Porten som stenger for dette stedet, eller null når man kan være her. */
  fenced(x: number, z: number): string | null {
    for (const f of this.shut) if (f.behind(x, z)) return f.gate;
    return null;
  }

  /** Flytter det som beveger seg til tidspunktet `t`, og husker hvor langt det flyttet seg (så man blir med). */
  tick(t: number, dt: number) {
    for (const s of this.movers) {
      const m = s.move!, a = Math.sin((t / m.period + (m.phase ?? 0)) * Math.PI * 2);
      const x = s.x + (m.x ?? 0) * a, y = s.top + (m.y ?? 0) * a, z = s.z + (m.z ?? 0) * a;
      s.dx = dt > 0 ? x - s.cx : 0; s.dy = dt > 0 ? y - s.cy : 0; s.dz = dt > 0 ? z - s.cz : 0;
      s.cx = x; s.cy = y; s.cz = z;
    }
  }

  near(x: number, z: number): Live[] {
    const list = this.buckets.get(Math.floor(x / HASH) * 1000 + Math.floor(z / HASH)) ?? [];
    return this.movers.length || this.wide.length ? [...list, ...this.movers, ...this.wide] : list;
  }

  /** Terrenghøyden, med samme trekanter som bildet. */
  terrain(x: number, z: number): number {
    const u = Math.max(0, Math.min(this.cols - 1.001, (x - this.level.minX) / CELL));
    const v = Math.max(0, Math.min(this.rows - 1.001, (z - this.level.minZ) / CELL));
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * this.cols + i;
    const h00 = this.heights[k]!, h10 = this.heights[k + 1]!, h01 = this.heights[k + this.cols]!, h11 = this.heights[k + this.cols + 1]!;
    return a + b < 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b);
  }

  /** Hvor bratt terrenget er, og hvilken vei det faller. */
  slope(x: number, z: number): { tan: number; x: number; z: number } {
    const e = 0.3, gx = (this.terrain(x + e, z) - this.terrain(x - e, z)) / (2 * e), gz = (this.terrain(x, z + e) - this.terrain(x, z - e)) / (2 * e), tan = Math.hypot(gx, gz);
    return tan > 1e-5 ? { tan, x: -gx / tan, z: -gz / tan } : { tan: 0, x: 0, z: 0 };
  }

  waterAt(x: number, z: number): number {
    let top = -Infinity;
    for (const w of this.level.water) if (w.level > top && w.inside(x, z)) top = w.level;
    return top;
  }

  /** Det høyeste man kan stå på her uten å løfte seg mer enn `step` over `y`. */
  floor(x: number, z: number, y: number, step = STEP_UP): Floor {
    let best = this.terrain(x, z), solid: Live | null = null;
    for (const s of this.near(x, z)) if (s.on && s.cy > best && s.cy <= y + step && over(s, x, z, 0.12)) { best = s.cy; solid = s; }
    return { y: best, solid };
  }

  /** Undersiden av det som er rett over hodet (Infinity når det er fritt). */
  ceiling(x: number, z: number, y: number): number {
    let low = Infinity;
    for (const s of this.near(x, z)) { const bottom = s.cy - s.h; if (s.on && bottom >= y && bottom < low && over(s, x, z, 0)) low = bottom; }
    return low;
  }

  /** Skyver en sirkel ut av alt som er for høyt til å gå opp på. */
  push(x: number, z: number, y: number, radius: number, height: number, step = STEP_UP): { x: number; z: number; hit: Live | null } {
    let hit: Live | null = null;
    for (let pass = 0; pass < 2; pass++) for (const s of this.near(x, z)) {
      if (!s.on || s.cy <= y + step || s.cy - s.h >= y + height) continue;
      if (s.shape === "disc") {
        const reach = (s.r ?? 0) + radius, dx = x - s.cx, dz = z - s.cz, d = Math.hypot(dx, dz);
        if (d >= reach) continue;
        const k = d > 1e-4 ? reach / d : 0;
        x = k ? s.cx + dx * k : s.cx + reach; z = k ? s.cz + dz * k : s.cz; hit = s;
      } else {
        const c = Math.cos(s.yaw ?? 0), n = Math.sin(s.yaw ?? 0), dx = x - s.cx, dz = z - s.cz;
        const u = dx * c - dz * n, v = dx * n + dz * c, hw = (s.w ?? 0) / 2, hd = (s.d ?? 0) / 2;
        const qu = Math.max(-hw, Math.min(hw, u)), qv = Math.max(-hd, Math.min(hd, v));
        let U = u, V = v;
        if (qu === u && qv === v) {
          // Helt inne: ut den korteste veien.
          const left = u + hw, right = hw - u, back = v + hd, front = hd - v, m = Math.min(left, right, back, front);
          if (m === left) U = -hw - radius; else if (m === right) U = hw + radius; else if (m === back) V = -hd - radius; else V = hd + radius;
        } else {
          const eu = u - qu, ev = v - qv, d = Math.hypot(eu, ev);
          if (d >= radius) continue;
          U = qu + (eu / d) * radius; V = qv + (ev / d) * radius;
        }
        x = s.cx + U * c + V * n; z = s.cz - U * n + V * c; hit = s;
      }
    }
    const L = this.level;
    return { x: Math.max(L.minX + 1, Math.min(L.maxX - 1, x)), z: Math.max(L.minZ + 1, Math.min(L.maxZ - 1, z)), hit };
  }

  /** Hvor langt kameraet kan stå fra (x,y,z) i retningen (dx,dy,dz) før noe er i veien. */
  sight(x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number, all = false): number {
    for (let t = 0.8; t <= far; t += 0.35) {
      const px = x + dx * t, py = y + dy * t, pz = z + dz * t;
      if (py < this.terrain(px, pz) + 0.35) return Math.max(1.2, t - 0.5);
      for (const s of this.near(px, pz)) if (s.on && (s.tall || all) && py < s.cy + 0.2 && py > s.cy - s.h - 0.2 && over(s, px, pz, 0.3)) return Math.max(1.2, t - 0.5);
    }
    return far;
  }
}

function over(s: Live, x: number, z: number, margin: number): boolean {
  if (s.shape === "disc") { const r = (s.r ?? 0) + margin; return (x - s.cx) ** 2 + (z - s.cz) ** 2 <= r * r; }
  const c = Math.cos(s.yaw ?? 0), n = Math.sin(s.yaw ?? 0), dx = x - s.cx, dz = z - s.cz;
  return Math.abs(dx * c - dz * n) <= (s.w ?? 0) / 2 + margin && Math.abs(dx * n + dz * c) <= (s.d ?? 0) / 2 + margin;
}
