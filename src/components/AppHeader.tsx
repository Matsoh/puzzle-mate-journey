import { HouseCrest, type House } from "./world/HouseCrest";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Volume2, VolumeX } from "lucide-react";
import { updateProgress, useProgress } from "@/lib/progress";
import { levelFromXp } from "@/lib/rules";
import { Button } from "@/components/ui/button";

export function MuteToggle() {
  const p = useProgress();
  return (
    <Button variant="ghost" size="icon" title={p.muted ? "Slå på lyd" : "Slå av lyd"}
      aria-label={p.muted ? "Slå på lyd" : "Slå av lyd"}
      onClick={() => updateProgress((s) => ({ ...s, muted: !s.muted }))}
      className="size-10 shrink-0 rounded-lg border border-border text-muted-foreground"
    >
      {p.muted ? <VolumeX /> : <Volume2 className="text-primary" />}
    </Button>
  );
}

export function AppHeader({ title, back = true, house }: { title: string; back?: boolean; house?: House }) {
  const p = useProgress();
  const lvl = levelFromXp(p.xp);
  if (house) return (
    <header className="house-header" data-house={house}>
      <HouseCrest house={house} />
      <div>
        <p>Goblin Chess · Nivå {lvl.level}</p>
        <h1>{title}</h1>
      </div>
    </header>
  );
  return (
    <header className="mb-6 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
      <div className="col-span-2 min-w-0"><div className="mb-3 flex items-center justify-between"><p className="eyebrow">Goblin Chess</p><span className="chip shrink-0">Nivå {lvl.level}</span></div><div className="flex min-w-0 items-center gap-3">
      {back && (
        <Link to="/" aria-label="Tilbake til landsbyen" className="grid size-9 shrink-0 place-items-center rounded-lg border border-border text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" />
        </Link>
      )}
      <h1 className="page-title min-w-0 break-words">{title}</h1></div></div>
    </header>
  );
}
