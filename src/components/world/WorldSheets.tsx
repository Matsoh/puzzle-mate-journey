import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { BookOpen, Swords, UserPlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BotAvatar } from "@/components/BotAvatar";
import { MuteToggle } from "@/components/AppHeader";
import { LogoutButton, SyncStatus } from "@/components/SyncStatus";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ratingLabel } from "@/lib/opponents";
import { today, updateProgress, useProgress, withCredit } from "@/lib/progress";
import { celebrateDiff } from "@/lib/celebrate";
import { QUEST_BONUS_XP, allQuestsDone, dailyQuests, questCreditId } from "@/lib/quests";
import { PERSONAS, SHADOW_LINES, gamesOf, h2h, rivalDef, rivalOpponent, rivalbook, shadowOpponent, shadowOpponentId, type Encounter, type Note } from "@/lib/rivals";
import { answerRequest, declineEncounter, markNotesRead, rivalsTick, useRivals } from "@/lib/rivals-store";
import { play } from "@/lib/sound";
import { regionOf } from "@/lib/world";
import type { Action } from "@/lib/world-game";
import { liveAction, openChestToday } from "@/lib/world-host";

export type WorldController = {
  /** A tap in the world (3D or the plain list): go somewhere, or open a sheet here. */
  act: (id: string) => void;
  ui: ReactNode;
};

/**
 * The world's behaviour outside the 3D scene: where a tap leads, the sheets
 * for a challenger, Skyggen, the post and the settings, the toast when someone
 * spots him, and the heartbeat that lets new faces appear while he plays.
 * Lives in the game shell, so it works from every level and every house.
 */
export function useWorldSheets(): WorldController {
  const navigate = useNavigate();
  const p = useProgress();
  const rivals = useRivals();
  const [enc, setEnc] = useState<string | null>(null);
  const [shadow, setShadow] = useState<number | null>(null);
  const [inbox, setInbox] = useState(false);
  const [settings, setSettings] = useState(false);
  const [toast, setToast] = useState<Note | null>(null);
  const rating = useRef(p.rating);
  rating.current = p.rating;

  // The world's heartbeat: a moment after the game opens, then now and again.
  useEffect(() => {
    const first = window.setTimeout(() => rivalsTick(rating.current), 3500);
    const beat = window.setInterval(() => rivalsTick(rating.current), 45_000);
    return () => { window.clearTimeout(first); window.clearInterval(beat); };
  }, []);

  // Bonus for clearing all three quests – paid once per day, also across devices.
  const [day, setDay] = useState("");
  useEffect(() => {
    const refresh = () => setDay(today());
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, []);
  const complete = !!day && allQuestsDone(dailyQuests(p, day));
  useEffect(() => {
    if (day && complete) updateProgress((s) => { const n = withCredit(s, questCreditId(day), QUEST_BONUS_XP); celebrateDiff(s, n); return n; });
  }, [day, complete]);

  // Something new happened while he was playing: say so.
  const seen = useRef<number | null>(null);
  const toastTimer = useRef<number | null>(null);
  useEffect(() => {
    const n = rivals.notes.length;
    const latest = rivals.notes[n - 1];
    if (seen.current !== null && n > seen.current && latest && !latest.read) {
      setToast(latest);
      play("check");
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
      toastTimer.current = window.setTimeout(() => setToast(null), 6000);
    }
    seen.current = n;
  }, [rivals.notes]);
  useEffect(() => () => { if (toastTimer.current) window.clearTimeout(toastTimer.current); }, []);

  const run = (a: Action) => {
    if (a.type === "go") {
      if (a.to === "/stigen") void navigate({ to: "/stigen", search: { boss: a.boss } });
      else if (a.to === "/kino") void navigate({ to: "/kino", search: { klipp: undefined } });
      else void navigate({ to: a.to });
    } else if (a.type === "sheet") {
      if (a.sheet === "encounter" && a.arg) setEnc(a.arg);
      else if (a.sheet === "shadow" && a.arg) setShadow(Number(a.arg));
      else if (a.sheet === "inbox") { setInbox(true); markNotesRead(); }
      else if (a.sheet === "settings") setSettings(true);
      else if (a.sheet === "chest") openChestToday();
    }
  };
  const act = (id: string) => run(liveAction(id));
  const active = rivals.encounters.find((e) => e.id === enc);

  const ui = (
    <>
      {toast && (
        <button type="button" className="world__toast" onClick={() => { setToast(null); if (toast.enc && rivals.encounters.some((e) => e.id === toast.enc)) setEnc(toast.enc); else { setInbox(true); markNotesRead(); } }} data-testid="world-toast">
          <span className="world__bang" aria-hidden>!</span><span className="min-w-0 truncate">{toast.text}</span>
        </button>
      )}
      {active && <EncounterSheet e={active} onClose={() => setEnc(null)} onPlay={() => { setEnc(null); void navigate({ to: "/parti", search: { opp: `rival:${active.rival}`, elo: undefined, tc: active.tc, color: active.color, tour: undefined, round: undefined, enc: active.id } }); }} onDecline={() => { declineEncounter(active.id); setEnc(null); }} />}
      {shadow !== null && <ShadowSheet region={shadow} beaten={rivals.shadow.includes(shadow)} onClose={() => setShadow(null)} onPlay={() => { const n = shadow; setShadow(null); void navigate({ to: "/parti", search: { opp: shadowOpponentId(n), elo: undefined, tc: "15+10", color: "r", tour: undefined, round: undefined, enc: undefined } }); }} />}
      {inbox && <InboxSheet onClose={() => setInbox(false)} onOpen={(id) => { setInbox(false); setEnc(id); }} />}
      {settings && <SettingsSheet onClose={() => setSettings(false)} />}
    </>
  );
  return { act, ui };
}

/** What used to sit in the side menu: sound, theme, saving and signing out. */
function SettingsSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet label="Innstillinger" onClose={onClose}>
      <p className="celebrate__eyebrow">Huset mitt</p>
      <h2 className="celebrate__title">Innstillinger</h2>
      <div className="mt-5 space-y-4 text-left text-sm">
        <div className="flex items-center justify-between gap-3"><span>Spillyd</span><MuteToggle /></div>
        <div className="flex items-center justify-between gap-3"><span>Tema</span><ThemeToggle /></div>
        <div className="flex items-center justify-between gap-3"><span>Lagring</span><SyncStatus /></div>
        <div className="flex items-center justify-between gap-3"><span>Konto</span><LogoutButton /></div>
      </div>
      <Button className="mt-6 w-full" variant="outline" onClick={onClose}>Lukk</Button>
    </Sheet>
  );
}

function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={label} className="celebrate" onClick={onClose}>
      <div className="celebrate__card animate-pop" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="world__close" onClick={onClose} aria-label="Lukk"><X className="size-4" /></button>
        {children}
      </div>
    </div>
  );
}

function EncounterSheet({ e, onClose, onPlay, onDecline }: { e: Encounter; onClose: () => void; onPlay: () => void; onDecline: () => void }) {
  const p = useProgress();
  const rivals = useRivals();
  const def = rivalDef(e.rival);
  if (!def) return null;
  const rec = rivals.recs[e.rival];
  const opp = rivalOpponent(e.rival, rec, p.rating, e.day);
  const known = gamesOf(rec) > 0;
  return (
    <Sheet label="Utfordring" onClose={onClose}>
      <div className="mx-auto grid place-items-center" style={{ height: 150 }}>{opp && <BotAvatar opponent={opp} mood="smug" size={130} quips={false} />}</div>
      <p className="celebrate__eyebrow">{known ? (e.kind === "rematch" ? "Omkamp" : "Dere møtes igjen") : "En mystisk spiller har fått øye på deg!"}</p>
      <h2 className="celebrate__title">{known ? def.alias : "???"}</h2>
      <p className="celebrate__sub">{opp ? ratingLabel(opp) : "??"} · {known ? PERSONAS[def.persona].style : "Ukjent stil"}{known ? ` · dere står ${h2h(rec)}` : ""}</p>
      <p className="mt-3 text-lg italic">«{e.text}»</p>
      <p className="mt-3 text-xs text-muted-foreground">👾 Spiller fra Goblin-verdenen · {e.tc === "15+10" ? "15 min + 10 s" : "10 min"} · du har {e.color === "w" ? "hvit" : "svart"} · teller på ratingen</p>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Button variant="outline" size="lg" onClick={onDecline}>Ikke nå</Button>
        <Button size="lg" className="font-bold" onClick={onPlay} data-testid="accept-rival"><Swords /> Ta utfordringen</Button>
      </div>
    </Sheet>
  );
}

function ShadowSheet({ region, beaten, onClose, onPlay }: { region: number; beaten: boolean; onClose: () => void; onPlay: () => void }) {
  const opp = shadowOpponent(shadowOpponentId(region));
  const lines = SHADOW_LINES[region - 1];
  if (!opp || !lines) return null;
  return (
    <Sheet label="Skyggen" onClose={onClose}>
      <div className="mx-auto grid place-items-center" style={{ height: 150 }}><BotAvatar opponent={opp} mood={beaten ? "lose" : "smug"} size={130} quips={false} /></div>
      <p className="celebrate__eyebrow">Skyggen · {regionOf(region).name}</p>
      <h2 className="celebrate__title">{beaten ? "Skyggen er beseiret her" : "Skyggen venter"}</h2>
      <p className="mt-3 text-lg italic">«{beaten ? lines.fall : lines.taunt}»</p>
      <p className="mt-3 text-xs text-muted-foreground">{beaten ? `Skyggens segl ${region}/7 er ditt. Du kan møte den igjen når du vil.` : "Ingen vet hvor sterk den er. 15 min + 10 s · teller på ratingen · første seier her gir +40 XP og +20 🪙."}</p>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Button variant="outline" size="lg" onClick={onClose}>Ikke ennå</Button>
        <Button size="lg" className="font-bold" onClick={onPlay} data-testid="meet-shadow"><Swords /> {beaten ? "Møt den igjen" : "Møt Skyggen"}</Button>
      </div>
    </Sheet>
  );
}

function InboxSheet({ onClose, onOpen }: { onClose: () => void; onOpen: (encId: string) => void }) {
  const rivals = useRivals();
  const notes = [...rivals.notes].reverse();
  const book = rivalbook(rivals);
  return (
    <Sheet label="Varsler" onClose={onClose}>
      <p className="celebrate__eyebrow">Varsler</p>
      <h2 className="celebrate__title">Hva skjer i verden</h2>
      <div className="mt-4 max-h-[50vh] space-y-2 overflow-y-auto text-left">
        {notes.length === 0 && <p className="text-center text-sm text-muted-foreground">Ingenting ennå. Noen får nok øye på deg snart …</p>}
        {notes.map((n) => {
          const def = rivalDef(n.rival);
          const rec = rivals.recs[n.rival];
          const open = n.enc ? rivals.encounters.find((e) => e.id === n.enc) : undefined;
          const hidden = n.kind === "spotted" && !rec;
          return (
            <div key={n.id} className="quest !min-h-0 !grid-cols-[auto_minmax(0,1fr)] !items-start !py-2.5" data-testid="note">
              <span className={`world__face world__face--sm ${hidden ? "is-unknown" : ""}`}><img src={`/figures/${def?.figure ?? 1}.png`} alt="" draggable={false} /></span>
              <span className="min-w-0">
                <span className="block text-sm font-medium leading-snug">{n.text}</span>
                <span className="block text-xs text-muted-foreground">{new Date(n.t).toLocaleTimeString("nb-NO", { hour: "2-digit", minute: "2-digit" })}</span>
                {n.kind === "request" && rec?.friend === "asked" && (
                  <span className="mt-2 flex gap-2"><Button size="sm" variant="outline" onClick={() => answerRequest(n.rival, false)}>Nei takk</Button><Button size="sm" onClick={() => { answerRequest(n.rival, true); play("correct"); }} data-testid="accept-request"><UserPlus /> Godta</Button></span>
                )}
                {n.kind !== "request" && open && <Button size="sm" className="mt-2" onClick={() => onOpen(open.id)}><Swords /> Se utfordringen</Button>}
              </span>
            </div>
          );
        })}
      </div>
      <Link to="/rivaler" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-primary underline-offset-4 hover:underline" onClick={onClose}><BookOpen className="size-4" /> Rivalboken · {book.met}/{book.total} møtt</Link>
    </Sheet>
  );
}
