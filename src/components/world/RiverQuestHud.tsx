import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { X, Swords, Diamond, ChevronRight, ShieldCheck, LockKeyhole } from "lucide-react";
import { Board } from "@/components/Board";
import type { Adventure } from "@/adventure/scene/game";
import type { RiverJourney } from "@/lib/river";
import { BANKS, GUARDS, freed } from "@/lib/river-path";
import {
  COUNCILS,
  DRAGON_LINE,
  RUNES,
  VARGOTH,
  VARGOTH_ELO,
  bankDone,
  canFaceDragon,
  dragon,
  firstMissing,
  hasRune,
  readyBank,
  seals,
} from "@/lib/river-quests";
import { ADV_PREFIX, eloOf, stationState, type StationDef, type BossDef } from "@/lib/adventure";
import "./river-quest.css";

type Props = { game: Adventure; j: RiverJourney };
function RuneBoard({ game, j }: Props) {
  const { index, q } = j.quest!;
  const { puzzle, current, next, seconds, result, solved } = q;
  const rune = RUNES[index]!;
  useEffect(() => {
    const frame = requestAnimationFrame(() => q.ready(performance.now()));
    return () => cancelAnimationFrame(frame);
  }, [q]);
  return (
    <div className="king-screen river-duel" role="dialog" aria-modal="true" aria-label={rune.title}>
      <div className="king-duel">
        <div className="king-board">
          <Board
            key={puzzle.id + (result ?? "play")}
            fen={current.fen}
            orientation={puzzle.white ? "white" : "black"}
            canMove={!result}
            lastMove={[current.from, current.to]}
            arrows={
              result && !solved && next
                ? [{ startSquare: next.from, endSquare: next.to, color: "#1a956c" }]
                : []
            }
            onMove={(from, to) => {
              let ok = false;
              game.riverAction((v) => {
                if (v.quest?.q === q) ok = q.move(from, to, performance.now());
              });
              return ok;
            }}
          />
        </div>
        <div className="king-copy">
          <button
            className="king-exit"
            aria-label="Avbryt oppgave"
            onClick={() =>
              game.riverAction((v) => {
                v.quest = null;
                v.hero.z += 1.3;
              })
            }
          >
            <X size={18} />
          </button>
          <span className="king-label">
            {rune.title} · {puzzle.rating}
          </span>
          <h2>
            {result
              ? solved
                ? "Runen lyser!"
                : result === "timeout"
                  ? "Tiden gikk ut"
                  : "Se på pila"
              : puzzle.white
                ? "Hvit i trekket"
                : "Svart i trekket"}
          </h2>
          {result ? (
            <>
              <p>{q.lesson}</p>
              <button
                className="king-action"
                onClick={() =>
                  game.riverAction((v) => {
                    v.finishRune();
                    if (!solved) v.startRune(index);
                  })
                }
              >
                {solved
                  ? index === 1
                    ? "Befri Lillekongen"
                    : index >= 7
                      ? "Bryt lenken"
                      : index >= 2 && index <= 4
                        ? "Reis brospennet"
                        : "Fortsett"
                  : "Prøv igjen"}
              </button>
            </>
          ) : (
            <>
              <div className={"king-clock" + (seconds <= 8 ? " danger" : "")}>
                0:{String(seconds).padStart(2, "0")}
                <span>
                  <i style={{ width: (seconds / 30) * 100 + "%" }} />
                </span>
              </div>
              <p>{q.cursor ? "Fortsett kombinasjonen." : rune.clue}</p>
              <small>Finn beste trekk. Motstanderen svarer automatisk.</small>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function RiverQuestHud({ game, j }: Props) {
  const navigate = useNavigate();
  const a = j.progress!;
  const elo = eloOf(a),
    i = j.bank,
    castle = i === 6,
    ready = readyBank(a, i),
    done = bankDone(a, i);
  const missing = firstMissing(a);
  const challenge = castle && !j.peaceful && canFaceDragon(a, elo);
  const match = stationState(a, VARGOTH) === "open";
  const phase = a.vargothPhase ?? 1;
  const start = (s: StationDef | BossDef) => {
    if (stationState(a, s.id) === "locked") return;
    game.riverAction((v) => {
      v.council = false;
    });
    if (s.kind === "puzzle") void navigate({ to: "/eventyr", search: { s: s.id } });
    else
      void navigate({
        to: "/parti",
        search: {
          opp: ADV_PREFIX + s.id,
          tc: s.tc,
          color: "r",
          elo: undefined,
          tour: undefined,
          round: undefined,
          enc: undefined,
        },
      });
  };
  const d = j.dragon;
  if (j.quest) return <RuneBoard game={game} j={j} />;
  if (d) {
    if (d.frozen)
      return (
        <div className="river-resolve" role="dialog">
          <section>
            <small>Vargoth · Fase {d.phase} av 4</small>
            <h2>{d.cue}</h2>
            <p>
              {d.mode === "lost"
                ? "Du beholder alle seglene."
                : d.phase === 1
                  ? "Broen synker. Bruk hopp og styr i lufta."
                  : "Tre sjakkbindinger holder deg fast. Du har 30 sekunder per lenke."}
            </p>
            <div>
              <button onClick={() => game.riverAction((v) => v.resolvePhase())}>
                {d.mode === "lost" ? "Prøv igjen" : d.phase === 1 ? "Til steinene" : "Bryt lenkene"}
              </button>
              {d.mode === "lost" && (
                <button onClick={() => game.riverAction((v) => v.visit(6))}>Til borgen</button>
              )}
            </div>
          </section>
        </div>
      );
    return (
      <>
        <div className="guard-health dragon-health">
          <span>{"♥".repeat(d.hearts)}</span>Vargoth · {d.phase}/4{" "}
          <b>
            {d.hits}/{d.phase === 1 ? 3 : 4}
          </b>
        </div>
        <div role="status" className={"guard-hint " + (d.exposed ? "ready" : "warning")}>
          {d.feedback && <small>{d.feedback}</small>}
          {d.cue}
          {(d.mode === "fire" || d.mode === "jump") && (
            <i className="vargoth-time" style={{ transform: "scaleX(" + (1 - d.fraction) + ")" }} />
          )}
        </div>
      </>
    );
  }
  if (j.victory || j.gate)
    return (
      <div className="river-resolve dawn" role="dialog">
        <section>
          <small>
            {j.victory ? "Bindingselva · Forbannelsen er brutt" : "Verden 3 · 1660 – 1750 Elo"}
          </small>
          <h2>{j.victory ? "Vargoth er fri" : "Kongeveien"}</h2>
          <p>
            {j.victory
              ? "«" + DRAGON_LINE + "»"
              : "En gyllen vei leder mot fjellene. Porten er åpen. Neste kapittel kommer senere."}
          </p>
          {j.victory && (
            <p>
              500 mynter · 200 XP · Dragerustning, elvekappe og Drageglimt i garderoben. Gå langs
              elva for å klekke egget!
            </p>
          )}
          <div>
            <button
              onClick={() =>
                game.riverAction((v) => {
                  v.victory = v.gate = false;
                })
              }
            >
              Utforsk elva
            </button>
            {j.victory && (
              <button onClick={() => game.riverAction((v) => v.toGate())}>Til Kongeveien</button>
            )}
          </div>
        </section>
      </div>
    );
  const rune = RUNES.find((r, n) => r.bank === i && n < 7 && !hasRune(a, n));
  const guard = GUARDS[i - 1];
  const guide =
    rune && (!guard || freed(j.allies, i - 1) || i === 5)
      ? i === 0
        ? "Følg lyset til Elveånden"
        : "Finn stien · " + rune.title
      : guard && !freed(j.allies, i - 1)
        ? "Finn " + guard.name
        : i === 5
          ? "Slå ridderen ved brettet"
          : "Velg et parti eller en gåte";
  const objective = j.peaceful
    ? "Utforsk i fred · Slå av i kartet for å kjempe"
    : !ready
      ? guide
      : !done
        ? i === 5
          ? "Slå Den falne ridderen"
          : "Vinn ett parti eller løs én gåteserie"
        : castle
          ? j.sunny
            ? "Porten til Kongeveien er åpen"
            : missing >= 0
              ? "Mangler segl · " + BANKS[missing]!.name
              : elo < VARGOTH_ELO
                ? "Vinn flere mynter ved brettet"
                : "Vargoth · Fase " + phase + " av 4"
          : "Segl vunnet · Følg elva videre";
  if (j.council)
    return (
      <div className="river-book" role="dialog" aria-modal="true" aria-label="Elveoppdrag">
        <section>
          <button
            className="book-close"
            aria-label="Lukk oppdrag"
            onClick={() =>
              game.riverAction((v) => {
                v.council = false;
              })
            }
          >
            <X size={20} />
          </button>
          <small>
            {seals(a)}/7 segl　·　{elo} Elo　·　{j.pearls}/75 perler
          </small>
          <h2>{BANKS[i]!.name}</h2>
          <p>{objective}</p>
          {castle && !j.sunny && (
            <div className="river-require">
              <b>Vargoth · 1640 Elo</b>
              <p>Sju segl og minst 1640 eventyr-Elo. Bare seier i sluttpartiet åpner Kongeveien.</p>
              {missing >= 0 && missing <= j.furthest && missing !== i && (
                <button onClick={() => game.riverAction((v) => v.visit(missing))}>
                  Reis til {BANKS[missing]!.name} <ChevronRight />
                </button>
              )}
              {challenge && (
                <button
                  onClick={() => (match ? start(dragon) : game.riverAction((v) => v.challenge()))}
                >
                  {match ? "Spill sluttpartiet · 15 + 10" : "Utfordre Vargoth · Fase " + phase}
                  <Swords />
                </button>
              )}
            </div>
          )}
          {j.peaceful && (
            <button
              onClick={() =>
                game.riverAction((v) => {
                  v.travelPeacefully(false);
                  v.visit(i);
                })
              }
            >
              Fortsett eventyret <ChevronRight />
            </button>
          )}
          {COUNCILS[i]!.map((s) => {
            const cleared = !!a.cleared[s.id],
              locked = j.peaceful || stationState(a, s.id) === "locked";
            return (
              <button key={s.id} disabled={locked} onClick={() => start(s)}>
                {cleared ? (
                  <ShieldCheck />
                ) : locked ? (
                  <LockKeyhole />
                ) : s.kind === "puzzle" ? (
                  <Diamond />
                ) : (
                  <Swords />
                )}
                <span>
                  <strong>{s.name}</strong>
                  <small>
                    {s.kind === "puzzle" ? "Gåter · 4 av 5" : "Parti · " + s.elo + " Elo"} ·{" "}
                    {cleared ? "Fullført" : s.coins + " mynter"}
                  </small>
                </span>
                <ChevronRight />
              </button>
            );
          })}
          {castle && j.sunny && (
            <button onClick={() => game.riverAction((v) => v.toGate())}>
              Til Kongeveien <ChevronRight />
            </button>
          )}
        </section>
      </div>
    );
  if (j.moored)
    return (
      <button className="river-task lit" onClick={() => game.riverAction((v) => v.sail())}>
        <small>Hemmelig brygge · {j.pearls}/75</small>
        <b>{j.moored.name} · Ro videre</b>
        <ChevronRight size={18} />
      </button>
    );
  const special = j.urgent >= 0;
  const go = challenge && !special;
  const click = () => {
    if (go && match) {
      start(dragon);
      return;
    }
    game.riverAction((v) => {
      if (special) v.startRune(v.urgent);
      else if (go) v.challenge();
      else if (castle && v.sunny) v.toGate();
      else v.council = true;
    });
  };
  const hint =
    j.feedback ||
    (j.atBarrier && ready && !done ? "Trykk på oppdraget for å vinne et segl." : j.warning) ||
    (j.boating ? "Styr med A og D eller stikka. Se etter lyktene langs bredden!" : "");
  return (
    <>
      <button
        className={"river-task" + ((ready && !done) || special || go ? " lit" : "")}
        onClick={click}
      >
        <small>
          {seals(a)}/7 segl　·　{elo} Elo　·　{j.pearls}/75
        </small>
        <b>
          {go && match
            ? "Sluttparti · 1640 · 15 + 10"
            : special
              ? RUNES[j.urgent]!.title
              : objective}
        </b>
        <ChevronRight size={18} />
      </button>
      {go && (
        <button
          className="other-tasks"
          onClick={() =>
            game.riverAction((v) => {
              v.council = true;
            })
          }
        >
          Flere utfordringer
        </button>
      )}
      {hint && (
        <div role="status" className="river-hint">
          {hint}
        </div>
      )}
    </>
  );
}
