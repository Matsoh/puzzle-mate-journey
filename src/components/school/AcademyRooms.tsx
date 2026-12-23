import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { BookOpen, Castle, ChessKnight, Clock3, Crown, FlaskConical, ArrowLeft, ChevronRight, Swords } from "lucide-react";
import { getOpening } from "@/data/openings";
import { getMasterGame } from "@/data/master-games";
import { THEMES } from "@/lib/adaptive";
import { classOf, getBoss, grade, HOMEWORK_THEME, pickItems, type Subject } from "@/lib/curriculum";
import { LESSONS, topPatterns } from "@/lib/notebook";
import type { Progress } from "@/lib/progress";
import { sayMike, primeMikeVoice } from "@/lib/mike-voice";
import { OpeningDrill } from "./OpeningDrill";
import { MasterGame } from "./MasterGame";
import { PuzzleSet } from "./PuzzleSet";

const rooms = [
  ["tactic", "Taktikkarenaen", "Finn motivet", Swords],
  ["opening", "Biblioteket", "Øv på åpninger", BookOpen],
  ["strategy", "Strategisalen", "Gjett mesterens trekk", ChessKnight],
  ["endgame", "Kongesalen", "Spill sluttspill", Crown],
  ["game", "Klokketårnet", "Tren med klokke", Clock3],
  ["lab", "Mikes laboratorium", "Fra egne partier", FlaskConical],
] as const;
type Room = Subject | "lab";
const topic = (id: string) => THEMES.mike.find((theme) => theme.id === id)?.label ?? id;

/** Freely revisit the current curriculum. The regular timetable stays mounted
 * and is the only one which can give a period credit or unlock an exam. */
export function AcademyRooms({ p, day, repertoire }: { p: Progress; day: string; repertoire: string[] }) {
  const [room, setRoom] = useState<Room | null>(null);
  const [activity, setActivity] = useState<{ ref: string; branch: number } | null>(null);
  const cls = classOf(p);
  const patterns = room === "lab" ? topPatterns(p) : [];
  const current = rooms.find(([id]) => id === room);
  const start = (ref: string, branch = 0) => {
    primeMikeVoice();
    setActivity({ ref, branch });
  };
  const back = () => {
    if (activity) setActivity(null);
    else setRoom(null);
  };
  return (
    <section className="academy mb-4" aria-label="Rom i akademiet">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h2 className="flex items-center gap-2 font-bold"><Castle className="size-5 text-primary" />{current?.[1] ?? "Utforsk akademiet"}</h2>
        {current ? <button type="button" className="chip min-h-9" onClick={back}><ArrowLeft className="size-4" />{activity ? "Velg øvelse" : "Alle rom"}</button> :
          <span className="text-xs text-muted-foreground">Fri øving · uten timepoeng</span>}
      </div>
      {!room ? (
        <div className="academy-doors">
          {rooms.map(([id, title, note, Icon]) => (
            <button key={id} type="button" onClick={() => setRoom(id)} data-room={id}>
              <span className="academy-seal"><Icon aria-hidden /></span>
              <strong>{title}</strong><small>{note}</small>
            </button>
          ))}
        </div>
      ) : activity ? (
        <Practice room={room} day={day} choice={activity} elo={cls.botElo} />
      ) : (
        <div className="grid gap-2">
          {room !== "lab" && <p className="text-xs text-muted-foreground">{cls.name} · {grade(p, room).pct === null ? "Karakteren vises etter tre vurderinger i faget." : `Karakter ${grade(p, room).letter} · ${grade(p, room).pct} % på vurderte øvelser`}</p>}
          {room === "opening" && [...new Set([...repertoire, ...cls.openings])].map(getOpening).map((o) => o && (
            <div className="academy-book" key={o.id}>
              <h3 className="font-bold">{o.name} · {o.side === "white" ? "Hvit" : "Svart"}</h3>
              <p className="my-2 text-sm">{o.summary}</p>
              <div className="flex flex-wrap gap-2">{o.branches.map((variation, i) => <button type="button" className="chip min-h-10" key={variation.id} onClick={() => start(o.id, i)}>{variation.name} <ChevronRight className="size-4" /></button>)}</div>
            </div>
          ))}
          {room === "strategy" && cls.games.map(getMasterGame).map((g) => g && (
            <button className="academy-book" key={g.id} onClick={() => start(g.id)}><strong>{g.title}</strong><br />{g.white} – {g.black} · {g.year}</button>
          ))}
          {room === "tactic" && cls.tactics.map((key) => (
            <button className="academy-book" key={key} onClick={() => start(key)}>{topic(key)} · Løs tre stillinger</button>
          ))}
          {room === "endgame" && cls.endgames.map(getBoss).map((b) => b && (
            <Link className="academy-book" key={b.id} to="/treningsparti" search={{ fen: b.fen, side: b.side, elo: cls.botElo, tc: "none", goal: b.goal, src: `Kongesalen · ${b.name}` }}>
              <strong>{b.name} · {b.goal === "win" ? "Spill for seier" : "Hold remis"}</strong><br />{b.tip}
            </Link>
          ))}
          {room === "game" && <>
            <p className="text-sm">Tren mot en bot på {cls.botElo} med hjelp fra Mike. Etter partiet kan du gå gjennom valgene dine.</p>
            {(["10+0", "15+10"] as const).map((tc) => (
              <div key={tc} className="academy-book">
                <strong>{tc === "10+0" ? "10 minutter uten tillegg" : "15 minutter og 10 sekunder ekstra per trekk"}</strong>
                <div className="mt-2 flex gap-2">
                  {(["w", "b"] as const).map((side) => <Link key={side} className="chip min-h-10" to="/treningsparti" search={{ side, elo: cls.botElo, tc, src: "Klokketårnet" }}>Spill med {side === "w" ? "hvit" : "svart"}</Link>)}
                </div>
              </div>
            ))}
          </>}
          {room === "lab" && <>
            <p className="text-sm">{patterns.length ? "Disse temaene går igjen i notatboken. Prøv nye stillinger med samme tema." : "Når Mike finner et mønster i partiene dine, kan du øve på det her."}</p>
            {patterns.map(({ id, count }) => <button className="academy-book" key={id} onClick={() => start(HOMEWORK_THEME[id])}><strong>{LESSONS[id].label} · {count} funn</strong><br />Øv på {topic(HOMEWORK_THEME[id]).toLocaleLowerCase("nb")}</button>)}
            <Link to="/partier" className="btn-game btn-primary justify-center">Åpne partiarkivet</Link>
          </>}
        </div>
      )}
    </section>
  );
}

function Practice({ choice, room, day, elo }: { choice: { ref: string; branch: number }; room: Room; day: string; elo: number }) {
  const [again, setAgain] = useState(0);
  const [score, setScore] = useState("");
  const items = useMemo(() => room === "tactic" || room === "lab" ? pickItems(choice.ref, 3, day, `academy-${again}`) : [], [choice.ref, room, day, again]);
  return (
    <div key={again}>
      {room === "opening" ? <OpeningDrill openingId={choice.ref} branchIdx={choice.branch} botElo={elo} onDone={(mistakes) => setScore(`Varianten er ferdig · ${mistakes} feil`)} /> :
        room === "strategy" ? <MasterGame gameId={choice.ref} onMike={(text) => void sayMike(text, true)} onDone={(hits, n) => setScore(`${hits} av ${n} mestertrekk`)} /> :
        <PuzzleSet title={topic(choice.ref)} items={items} onDone={(ok, n) => setScore(`${ok} av ${n} riktige`)} />}
      {score && <div className="mt-2 flex items-center justify-between gap-2"><strong role="status">{score}</strong><button className="chip min-h-10" onClick={() => { setScore(""); setAgain(again + 1); }}>Øv igjen</button></div>}
    </div>
  );
}
