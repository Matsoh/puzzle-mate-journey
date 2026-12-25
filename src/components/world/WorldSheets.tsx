import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { BookOpen, Hand, Puzzle, Swords, UserPlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BotAvatar } from "@/components/BotAvatar";
import { MuteToggle } from "@/components/AppHeader";
import { LogoutButton, SyncStatus } from "@/components/SyncStatus";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AvatarImage } from "@/components/PlayerAvatar";
import { askRiver, askFor, getPlace, setPlace } from "@/adventure/session";
import { ADV_PREFIX, PUZZLE_PASS, PUZZLE_SET, REMATCH_COINS, adventureOf, bossAwake, ceilingOf, eloOf, playElo, stationOf, stationState } from "@/lib/adventure";
import type { PartKey } from "@/lib/avatar";
import { VARGOTH, VARGOTH_ELO, seals } from "@/lib/river-quests";
import { KING, startingHealth } from "@/lib/king";
import { monsterPortrait } from "@/lib/monsters";
import { TIME_CONTROLS, createChallenge, onlineAvailable, type TimeControlId } from "@/lib/online";
import { refreshOnline, useOnline } from "@/lib/online-store";
import { ratingLabel } from "@/lib/opponents";
import { palName } from "@/lib/world-pals";
import { usePals, wave } from "@/lib/world-pals-store";
import { today, updateProgress, useProgress, withCredit } from "@/lib/progress";
import { celebrateDiff } from "@/lib/celebrate";
import { QUEST_BONUS_XP, allQuestsDone, dailyQuests, questCreditId } from "@/lib/quests";
import { PERSONAS, SHADOW_LINES, gamesOf, h2h, rivalDef, rivalOpponent, rivalbook, shadowOpponent, shadowOpponentId, type Encounter, type Note } from "@/lib/rivals";
import { answerRequest, declineEncounter, markNotesRead, rivalsTick, useRivals } from "@/lib/rivals-store";
import { play } from "@/lib/sound";
import { regionOf } from "@/lib/world";
import { VILLAGE_CHALLENGERS, type Action } from "@/lib/world-game";
import { liveAction, openChestToday } from "@/lib/world-host";

export type WorldController = {
  /** The creature whose sheet is open, if any (the adventure keeps the camera on it). */
  open: string | null;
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
  const [friend, setFriend] = useState<string | null>(null);
  const [adv, setAdv] = useState<string | null>(null);
  const [toast, setToast] = useState<Note | null>(null);
  const rating = useRef(p.rating);
  rating.current = p.rating;

  // The world's heartbeat: a moment after the game opens, then now and again.
  useEffect(() => {
    // Only while challengers are part of the village (world-game.ts): otherwise nobody "spots" him.
    if (!VILLAGE_CHALLENGERS) return;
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
    } else if (a.type === "place") { if (a.open) askFor(a.open); if(a.river!==undefined)askRiver(a.river); setPlace(a.place); }
    else if (a.type === "sheet") {
      if (a.sheet === "encounter" && a.arg) setEnc(a.arg);
      else if (a.sheet === "shadow" && a.arg) setShadow(Number(a.arg));
      else if (a.sheet === "inbox") { setInbox(true); markNotesRead(); }
      else if (a.sheet === "settings") setSettings(true);
      else if (a.sheet === "friend" && a.arg) setFriend(a.arg);
      else if (a.sheet === "adventure" && a.arg) setAdv(a.arg);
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
      {friend && <FriendSheet id={friend} onClose={() => setFriend(null)} />}
      {adv && <AdventureSheet id={adv} onClose={() => setAdv(null)} onPlay={(tc) => { const id = adv; if(id.startsWith("w2:"))setPlace("forest"); setAdv(null); void navigate({ to: "/parti", search: { opp: ADV_PREFIX + id, elo: undefined, tc, color: "r", tour: undefined, round: undefined, enc: undefined } }); }} onSolve={() => { const id = adv; if(id.startsWith("w2:"))setPlace("forest"); setAdv(null); void navigate({ to: "/eventyr", search: { s: id } }); }} />}
    </>
  );
  return { act, ui, open: adv };
}

/** The player's own choice: be seen by friends in the world, or walk around unseen. */
function VisibleToFriends() {
  const hidden = useProgress().worldHidden === true;
  return (
    <div className="flex items-center justify-between gap-3">
      <span>Venner ser meg i verden<span className="block text-xs text-muted-foreground">Bare venner du har lagt til med vennekode.</span></span>
      <Button size="sm" variant={hidden ? "outline" : "default"} aria-pressed={!hidden} onClick={() => updateProgress((s) => ({ ...s, worldHidden: !hidden }))} data-testid="world-visible">{hidden ? "Av" : "På"}</Button>
    </div>
  );
}

/** A friend standing in the world: wave, or ask for a game. No free text. */
function FriendSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const s = useOnline();
  const here = usePals().some((p) => p.id === id);
  const profile = s.profiles[id];
  const name = palName(profile?.name);
  const [sent, setSent] = useState<TimeControlId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [waved, setWaved] = useState(false);
  const ask = async (tc: TimeControlId) => {
    setError(null);
    try { await createChallenge(id, tc, "random"); setSent(tc); void refreshOnline(); play("correct"); }
    catch (e) { setError(e instanceof Error ? e.message : "Fikk ikke sendt utfordringen."); }
  };
  return (
    <Sheet label="Venn" onClose={onClose}>
      <div className="mx-auto w-24">{profile?.avatar ? <AvatarImage parts={profile.avatar as unknown as Record<PartKey, string>} /> : <Hand className="mx-auto size-16 text-primary" />}</div>
      <p className="celebrate__eyebrow">{here ? "Venn i verden" : "Har gått inn i et hus"}</p>
      <h2 className="celebrate__title">{name}</h2>
      {profile && <p className="celebrate__sub">{profile.rating} i rating · nivå {profile.level}</p>}
      <Button className="mt-4 w-full" variant="outline" size="lg" onClick={() => { wave(); setWaved(true); play("correct"); }} data-testid="wave"><Hand /> {waved ? "Du vinket!" : "Vink"}</Button>
      {onlineAvailable() && (sent ? (
        <p className="mt-4 text-sm" data-testid="challenge-sent">Utfordring sendt. Partiet åpner når {name} sier ja.</p>
      ) : (
        <>
          <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Utfordre til parti</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {TIME_CONTROLS.filter((t) => t.id === "5+0" || t.id === "10+0" || t.id === "15+10").map((t) => (
              <Button key={t.id} size="lg" onClick={() => void ask(t.id)} data-testid={`ask-${t.id}`}><Swords /> {t.label}</Button>
            ))}
          </div>
        </>
      ))}
      {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
      <p className="mt-4 text-xs text-muted-foreground">Ekte venn – lagt til med vennekode. Partier mellom venner går som før.</p>
    </Sheet>
  );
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
        <VisibleToFriends />
        <div className="flex items-center justify-between gap-3"><span>Konto</span><LogoutButton /></div>
      </div>
      <Button className="mt-6 w-full" variant="outline" onClick={onClose}>Lukk</Button>
    </Sheet>
  );
}

function Sheet({ label, onClose, children, side }: { label: string; onClose: () => void; children: ReactNode; side?: boolean }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={label} className={side ? "celebrate celebrate--side" : "celebrate"} onClick={onClose}>
      <div className="celebrate__card animate-pop" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="world__close" onClick={onClose} aria-label="Lukk"><X className="size-4" /></button>
        {children}
      </div>
    </div>
  );
}

/** A creature (or a puzzle keeper) in the adventure: who it is, what it teaches, what it pays. */
function AdventureSheet({ id, onClose, onPlay, onSolve }: { id: string; onClose: () => void; onPlay: (tc: import("@/components/GameSetup").TimeControl) => void; onSolve: () => void }) {
  const p = useProgress();
  const s = stationOf(id);
  const figure = s?.def.figure;
  if (!s || !figure) return null;
  const { def, world } = s;
  const a = adventureOf(p);
  const state = stationState(a, id);
  const done = state === "done";
  const boss = def.kind === "boss";
  const puzzle = def.kind === "puzzle";
  const king = id === KING && state !== "locked" && getPlace() === "forest";
  return (
    <Sheet label="Eventyret" onClose={onClose} side={getPlace() === "forest"}>
      <div className="adv-portrait mx-auto grid place-items-center" style={{ height: 150 }}>
        <img src={id === VARGOTH ? "/monsters/vargoth.svg":monsterPortrait(figure)} alt="" width={150} height={150} draggable={false} />
      </div>
      <p className="celebrate__eyebrow">{boss ? `Minisjef · ${world.name}` : `${def.title} · ${world.name}`}</p>
      <h2 className="celebrate__title">{def.name}</h2>
      <p className="celebrate__sub">
        {puzzle ? def.style : `Spiller rundt ${playElo(def, p.rating)} · ${def.style}`}
      </p>
      <p className="mt-3 text-lg italic">«{done && !puzzle ? def.winLine : def.line}»</p>
      <p className="mike-bubble mt-3 text-sm" lang="en">
        {def.mike}
      </p>
      <p className="mt-3 text-xs text-muted-foreground">
        👾 Skapning fra Goblin-verdenen ·{" "}
        {puzzle
          ? `løs ${PUZZLE_PASS} av ${PUZZLE_SET} på første forsøk`
          : def.tc === "15+10"
            ? "15 min + 10 s"
            : "10 min + 5 s"}{" "}
        ·{" "}
        {done
          ? puzzle
            ? "løst – øv så mye du vil"
            : `omkamp gir ${REMATCH_COINS} mynter`
          : `${def.coins} mynter første gang`}
        {boss && !done && id === KING
          ? " · Portalen til Bindingselva våkner ved seier"
          : boss && !done
            ? ` · åpner ${world.n < 6 ? "neste verden" : "tronen"}`
            : ""}
      </p>
      {id === VARGOTH && state === "locked" && (
        <p className="mt-2 text-sm font-medium">
          Du har {seals(a)} av 7 segl og {eloOf(a)} eventyr-Elo. Du trenger alle seglene og minst {VARGOTH_ELO} Elo.
          Fullfør de tre første fasene ved Elveborgen for å spille sluttpartiet.
        </p>
      )}
      {boss && id !== VARGOTH && state === "locked" && (
        <p className="mt-2 text-sm font-medium">
          {def.name} våkner når du har slått alle i {world.name}
          {bossAwake(a)
            ? ""
            : ` – ${world.stations.filter((s) => !a.cleared[s.id]).length} igjen`}{" "}
          – eller når du har {ceilingOf(world)} Elo. Du har {eloOf(a)}.
        </p>
      )}
      {king && (
        <div className="king-invite">
          <p>
            Unngå de røde feltene. Når skjoldet faller, har du tre sekunder på å kaste Glimt. Blir
            du truffet, har du 30 sekunder på en sjakkoppgave.
          </p>
          <button
            type="button"
            onClick={() => {
              askFor("king");
              onClose();
            }}
            data-testid="king-enter"
          >
            ✦{" "}
            {done
              ? "Øv i ruinen"
              : a.kingPhase
                ? `Fortsett fra fase ${a.kingPhase}`
                : "Kjemp i ruinen"}
          </button>
          <small>
            {done
              ? "Fri øving uten myntpremie"
              : `3 hjerter · ${startingHealth(a.kingPhase ?? 1)} treff med Glimt · ca. 1540`}
          </small>
        </div>
      )}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Button variant="outline" size="lg" onClick={onClose}>
          Ikke nå
        </Button>
        {puzzle ? (
          <Button size="lg" className="font-bold" onClick={onSolve} data-testid="adv-solve">
            <Puzzle /> {done ? "Øv igjen" : "Løs gåten"}
          </Button>
        ) : (
          <Button
            size="lg"
            className="font-bold"
            disabled={state === "locked"}
            onClick={() => onPlay(def.tc)}
            data-testid="adv-play"
          >
            <Swords />{" "}
            {king ? "Parti · 1540" : done ? "Omkamp" : boss ? "Utfordre sjefen" : "Spill"}
          </Button>
        )}
      </div>
    </Sheet>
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
