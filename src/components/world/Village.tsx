import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { getProgress, updateProgress } from "@/lib/progress";
import { destinations, isVillageHero, trainingElo, villageHeroOf, villagePort, withVillageHero } from "@/lib/village";

import { OPPONENTS, isUnlocked, ENGINE_ELO_OFFSET } from "@/lib/opponents";
import { getRivals } from "@/lib/rivals-store";
import { pendingRequests } from "@/lib/rivals";
import { getClip } from "@/data/gotham";

function profile() {
  const p = getProgress();
  const next = OPPONENTS.find((o, i) => isUnlocked(i, p.beaten) && !p.beaten.includes(o.id));
  return { hero: villageHeroOf(p), rating: p.rating, cls: p.schoolClass, beaten: p.beaten.length,
    next: next?.name ?? "", requests: pendingRequests(getRivals()).length };
}

type VillageFrame = HTMLIFrameElement & { goblinVillage?: ReturnType<typeof villagePort> };

function WorldScreen({ close }: { close: () => void }) {
  const frame = useRef<VillageFrame>(null);
  const navigate = useNavigate();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    let active = true;
    const port = villagePort(getProgress, updateProgress, (key) => {
      if (key === "classic") close();
      else if (Object.hasOwn(destinations, key)) void navigate({ to: destinations[key] });
    });
    const services = {
      ...port,
      profile,
      chooseHero(id: unknown) {
        if (!active || !isVillageHero(id)) return false;
        updateProgress(p => withVillageHero(p, id));
        return villageHeroOf(getProgress()) === id;
      },
      watch(id: string) {
        const clip = getClip(id);
        if (active && clip && clip.cls <= getProgress().schoolClass) {
          void navigate({ to: "/kino", search: { klipp: clip.id } });
        }
      },
      async reply(fen: string, level: number) {
        const [{ botMove }, { getEngine }, { maiaInit }] = await Promise.all([
          import("@/lib/bot"), import("@/lib/engine"), import("@/lib/maia"),
        ]);
        if (!active) throw Error("Landsbyen er lukket");
        const rating = getProgress().rating;
        const elo = trainingElo(rating, level);
        maiaInit();
        await getEngine().setStrength(elo + ENGINE_ELO_OFFSET);
        if (!active) throw Error("Partiet er avsluttet");
        return botMove(fen, elo, rating, 370);
      },
    };
    el.goblinVillage = services;
    // Same-origin srcdoc. No browser-wide message listener or anonymous progress imports.
    import("../../data/bondelandsbyen.html?raw").then(({ default: html }) => {
      if (active) el.srcdoc = html;
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; delete el.goblinVillage; };
  }, [close, navigate]);
  return (
    <section aria-label="Bondelandsbyen" className="fixed inset-0 z-50 bg-[#09232a]">
      <iframe title="Mike og Fluffy i Bondelandsbyen" ref={frame} allowFullScreen className="block h-full w-full border-0" />
      {failed && <p className="absolute inset-x-0 top-1/2 text-center text-white">Kunne ikke åpne landsbyen. Prøv den vanlige menyen.</p>}
      <button type="button" className="absolute bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-black/70 px-3 py-1 text-xs text-white" onClick={close}>Vanlig meny</button>
    </section>
  );
}

export function Village({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<boolean | null>(null);
  const close = useCallback(() => {
    try { sessionStorage.setItem("goblin-home", "menu"); } catch { /* Session only */ }
    setOpen(false);
  }, []);
  useEffect(() => {
    try { setOpen(sessionStorage.getItem("goblin-home") !== "menu"); }
    catch { setOpen(true); }
  }, []);
  if (open === null) return <p className="p-6">Åpner Bondelandsbyen …</p>;
  if (open) return <WorldScreen close={close} />;
  return (
    <>
    <button type="button" className="mx-auto mt-3 block max-w-xl mb-5 w-full rounded-xl bg-primary p-4 font-bold text-primary-foreground" onClick={() => {
      try { sessionStorage.removeItem("goblin-home"); } catch { /* Session only */ }
      setOpen(true);
    }}>Åpne Bondelandsbyen</button>
    {children}
    </>
  );
}
