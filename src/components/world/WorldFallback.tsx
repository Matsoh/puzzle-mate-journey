import { useMemo } from "react";
import { useProgress } from "@/lib/progress";
import { useRivals } from "@/lib/rivals-store";
import { useTour } from "@/lib/tour-store";
import { liveSnapshot } from "@/lib/world-host";
import type { Card, PlaceKey } from "@/lib/world-game";

const PLACES: [PlaceKey, string][] = [["school", "Mike Skolen"], ["gamehouse", "Spillhuset"], ["hall", "Turneringshallen"], ["cinema", "Kinosalen"], ["post", "Posten"], ["home", "Huset mitt"]];

function Row({ c, act }: { c: Card; act: (id: string) => void }) {
  return (
    <button type="button" onClick={() => act(c.id)} className="quest w-full !grid-cols-[auto_minmax(0,1fr)_auto] text-left" data-act={c.id}>
      <span className="quest__check" aria-hidden>{c.icon}</span>
      <span className="min-w-0"><span className="block font-semibold">{c.title}</span><span className="block text-xs text-muted-foreground">{c.sub}</span></span>
      {c.badge ? <span className="chip text-destructive">{c.badge}</span> : <span aria-hidden className="text-muted-foreground">›</span>}
    </button>
  );
}

/**
 * The same world as a plain list, for a device where the 3D scene cannot
 * start. Built from the same snapshot as the 3D world, so nothing is missing.
 */
export function WorldFallback({ act }: { act: (id: string) => void }) {
  const p = useProgress();
  const rivals = useRivals();
  const tour = useTour();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const s = useMemo(() => liveSnapshot(), [p, rivals, tour]);
  return (
    <main className="page-layout page-narrow" data-testid="world-fallback">
      <p className="eyebrow">Nivå {s.hud.level} av 7 · {s.hud.levelName}</p>
      <h1 className="page-title">Veien til 2000</h1>
      <p className="mt-1 text-sm text-muted-foreground">{s.hud.rating} i rating · {Math.max(0, s.hud.goal - s.hud.rating)} igjen · {s.hud.coins} mynter. 3D-verdenen kunne ikke starte på denne enheten, så stedene vises som en liste.</p>
      <h2 className="eyebrow mt-6 mb-2">I dag</h2>
      <div className="space-y-2">{s.today.map((c) => <Row key={c.id} c={c} act={act} />)}</div>
      {s.challengers.length > 0 && (
        <>
          <h2 className="eyebrow mt-6 mb-2">Utfordrere</h2>
          <div className="space-y-2">{s.challengers.map((c) => <Row key={c.id} c={{ id: c.id, icon: "!", title: c.name, sub: c.sub }} act={act} />)}</div>
        </>
      )}
      {PLACES.map(([key, title]) => (
        <section key={key}>
          <h2 className="eyebrow mt-6 mb-2">{title}</h2>
          <div className="space-y-2">{s.places[key].map((c) => <Row key={`${key}:${c.id}`} c={c} act={act} />)}</div>
        </section>
      ))}
    </main>
  );
}
