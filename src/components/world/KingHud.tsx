import { useEffect, type PointerEventHandler } from "react";
import { Crown, Heart, Sparkles, X, Timer } from "lucide-react";
import { Board } from "@/components/Board";
import { MuteToggle } from "@/components/AppHeader";
import { KING_XP, PHASES, PIECES, WINDOW, type KingFight } from "@/lib/king";
import type { Adventure } from "@/adventure/scene/game";
import { WORLDS } from "@/lib/adventure";

type Props = { game: Adventure; fight: KingFight };
type Press = (name: "glim" | "jump") => {
  onPointerDown: PointerEventHandler<HTMLButtonElement>;
  onPointerUp: () => void;
  onPointerCancel: () => void;
};

function Duel({ game, fight: b }: Props) {
  const q = b.puzzle!,
    current = q.line[b.cursor]!,
    next = q.line[b.cursor + 1];
  const playing = b.mode === "duel",
    ok = b.outcome === "correct" || b.outcome === "fast";
  const answer = playing
    ? null
    : ok
      ? b.final
        ? "Kronen er din!"
        : b.outcome === "fast"
          ? "Superglimt!"
          : "Skjoldet er ditt"
      : b.outcome === "timeout"
        ? "Tiden gikk ut"
        : "Prøv en annen løsning";
  useEffect(() => {
    if (!playing) return;
    // Start after the board is mounted. Re-renders or the next move in the
    // same combination must never award another 30 seconds.
    const frame = requestAnimationFrame(() => b.ready(performance.now()));
    return () => cancelAnimationFrame(frame);
  }, [b, playing, q.id]);
  return (
    <div className="king-screen" role="dialog" aria-modal="true" aria-label="Sjakkduell">
      <div className="king-duel">
        <div className="king-board">
          <Board
            key={q.id + (playing ? "play" : "answer")}
            fen={current.fen}
            orientation={q.white ? "white" : "black"}
            canMove={playing}
            lastMove={[current.from, current.to]}
            arrows={
              !playing && !ok && next
                ? [{ startSquare: next.from, endSquare: next.to, color: "#1a956c" }]
                : []
            }
            onMove={(from, to) => {
              let accepted = false;
              game.kingAction((f) => {
                accepted = f.move(from, to, performance.now());
              });
              return accepted;
            }}
          />
        </div>
        <div className="king-copy">
          {!b.conquered && (
            <button
              className="king-exit"
              aria-label="Forlat kampen"
              title="Forlat kampen"
              onClick={() => game.endKing()}
            >
              <X size={18} />
            </button>
          )}
          <span className="king-label">
            {b.piece === "final" ? "Kongens siste utfordring" : PIECES[b.piece] + " traff deg"} ·{" "}
            {q.rating}
          </span>
          <h2>
            {answer ??
              (b.final ? "Vinn dronningen" : q.white ? "Hvit i trekket" : "Svart i trekket")}
          </h2>
          {playing ? (
            <>
              <div className={"king-clock" + (b.seconds <= 8 ? " danger" : "")}>
                <Timer size={19} /> 0:{String(b.seconds).padStart(2, "0")}
                <span>
                  <i style={{ width: (100 * b.seconds) / 30 + "%" }} />
                </span>
              </div>
              <p>
                {b.final
                  ? (q.white ? "Hvit" : "Svart") + " spiller. Finn springergaffelen."
                  : b.cursor
                    ? "Fortsett kombinasjonen."
                    : "Finn beste trekk. Motstanderen svarer automatisk."}
              </p>
              <small>
                {b.final
                  ? "«Uten kronen min blir jeg jo bare en liten sopp!»"
                  : "Løs på 10 sekunder for å gi Glimt dobbel kraft."}
              </small>
            </>
          ) : (
            <>
              <p role="status">
                {ok ? (
                  b.final ? (
                    "Du vant en springer!"
                  ) : b.outcome === "fast" ? (
                    "Dobbelt treff! Skjoldet varer i 5,5 sekunder fra neste angrep."
                  ) : (
                    "Du beholder hjertet. Skjoldet varer i 5,5 sekunder fra neste angrep."
                  )
                ) : (
                  <>
                    Ett hjerte tapt. {b.hearts} igjen.{" "}
                    {next && (
                      <strong>
                        Prøv {next.from}–{next.to}.
                      </strong>
                    )}
                  </>
                )}
              </p>
              <small>{q.lesson}</small>
              <button className="king-action" onClick={() => game.kingAction((f) => f.resume())}>
                {!b.hearts
                  ? "Se resultatet"
                  : b.final
                    ? ok
                      ? "Knus kronen"
                      : "Prøv igjen"
                    : ok
                      ? "Tilbake · kast Glimt"
                      : "Tilbake til kampen"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function KingHud({ game, fight: b, press }: Props & { press: Press }) {
  const { mode, hearts, phase, elapsed } = b;
  const open = mode === "open",
    intro = mode === "intro",
    play = !b.frozen && !intro && mode !== "finish";
  const a = b.attacks[0],
    stick = game.hud.stick;
  useEffect(() => {
    game.input.enabled = !b.frozen;
    if (b.frozen) game.input.reset();
    return () => {
      game.input.enabled = true;
    };
  }, [b, game, mode]);
  return (
    <div className="adv-hud king-hud">
      {!b.frozen && mode !== "finish" && (
        <>
          <div className="king-head">
            <div className="king-life">
              <span className="king-label">Fase {phase} av 3</span>
              <div aria-label={hearts + " hjerter igjen"}>
                {[1, 2, 3].map((i) => (
                  <Heart
                    key={i}
                    fill={i <= hearts ? "#ff5062" : "#312239"}
                    color={i <= hearts ? "#ff9498" : "#826077"}
                  />
                ))}
              </div>
            </div>
            <div className="king-hp">
              <strong>
                <Crown size={19} /> Soppkongen <small>{b.hp}/9</small>
              </strong>
              <div aria-label={b.hp + " av 9 liv"}>
                {Array.from({ length: 9 }, (_, i) => (
                  <i key={i} className={i < b.hp ? "live" : ""} />
                ))}
              </div>
            </div>
            <div className="king-controls">
              <MuteToggle />
              <button
                className="adv-round"
                aria-label="Forlat kampen"
                title="Forlat kampen"
                onClick={() => game.endKing()}
              >
                <X />
              </button>
            </div>
          </div>
          {intro ? (
            <div className="king-cue king-intro">
              <span className="king-label">Gaffelskogen · {PHASES[phase - 1]}</span>
              <h2>
                «
                {phase === 1
                  ? "Tror du at du kan slå meg?"
                  : phase === 2
                    ? "Du husker vel hvordan springeren hopper?"
                    : "Mindre plass. Flere brikker. Din tur!"}
                »
              </h2>
              <p lang="en">Mike · “Watch the red squares. Throw Glimt when the shield drops!”</p>
              <button onClick={() => game.kingAction((f) => f.begin())}>Start nå</button>
            </div>
          ) : (
            <div className={"king-cue" + (open ? " exposed" : "")} role="status">
              <span className="king-label">
                {b.shield > 0
                  ? open || mode === "shot" || mode === "hit"
                    ? "Skjold klart"
                    : "Skjold · " + Math.ceil(b.shield) + " s"
                  : PHASES[phase - 1]}
              </span>
              <strong>
                {open
                  ? (b.power === 2 ? "Kast Superglimt!" : "Kast Glimt nå!") +
                    " · " +
                    Math.ceil(WINDOW - elapsed) +
                    " s"
                  : mode === "shot"
                    ? "Glimt på vei!"
                    : mode === "hit"
                      ? b.hp === 0
                        ? "«Én siste gåte, da!»"
                        : phase === 1 && b.hp <= 6
                          ? "«Slipp løs springerne!»"
                          : phase === 2 && b.hp <= 3
                            ? "«Steng flankene!»"
                            : b.damage === 2
                              ? "Dobbelt treff!"
                              : "Treff!"
                      : a
                        ? PIECES[a.kind] +
                          " · " +
                          (a.kind === "knight"
                            ? "Unngå sirkelen"
                            : a.kind === "spore"
                              ? "Løp ut av skyen"
                              : "Unngå rødt")
                        : ""}
              </strong>
            </div>
          )}
        </>
      )}
      {play && (
        <>
          {stick ? (
            <div className="adv-stick" style={{ left: stick.x, top: stick.y }} aria-hidden>
              <i style={{ transform: `translate(${stick.dx}px,${stick.dy}px)` }} />
            </div>
          ) : (
            <div className="adv-stick is-ghost" aria-hidden>
              <i />
            </div>
          )}
          <div className="adv-keys">
            <button
              type="button"
              className={"adv-key is-glim" + (open ? " lit" : "")}
              {...press("glim")}
              aria-label="Kast Glimt"
              aria-disabled={!open}
              data-testid="king-glim"
            >
              <Sparkles />
              <span>Glimt</span>
            </button>
            <button type="button" className="adv-key is-jump" {...press("jump")}>
              Hopp
            </button>
          </div>
          <div className="king-keys">WASD · Flytt &nbsp; Mellomrom · Hopp &nbsp; F · Glimt</div>
        </>
      )}
      {(mode === "duel" || mode === "answer") && <Duel game={game} fight={b} />}
      {mode === "finish" && (
        <div className="king-cue">
          <h2>{elapsed < 1.3 ? "Den siste gaffelen" : "Kronen knuses!"}</h2>
        </div>
      )}
      {(mode === "lost" || mode === "won") && (
        <div className="king-screen">
          <div className="king-result" role="dialog" aria-modal="true" aria-label="Resultat">
            <Crown size={40} className="mx-auto" color="#ffd875" />
            <span className="king-label">Gaffelskogen · {PHASES[phase - 1]}</span>
            {mode === "won" ? (
              <>
                <h2>Soppkongen er slått!</h2>
                <p>«Jeg liker meg bedre som liten. Kan jeg bli med deg?»</p>
                {!game.kingPractice && (
                  <strong>
                    +{WORLDS[0]!.boss.coins} mynter · +{KING_XP} XP
                  </strong>
                )}
                <p>
                  Pokalen står hjemme. Kronen og soppkappen finner du i garderoben. Lillekongen
                  følger deg i skogen.
                </p>
                <small>Portalen bak tronen fører til Bindingselva.</small>
                <button className="king-action" onClick={() => game.endKing()}>
                  Bli med, Lillekongen!
                </button>
              </>
            ) : (
              <>
                <h2>Du er tom for hjerter</h2>
                <p>
                  Du kan starte på nytt fra fase {phase} med tre hjerter. Du mister ingen mynter
                  eller Elo.
                </p>
                <button className="king-action" onClick={() => game.kingAction((f) => f.retry())}>
                  Prøv fase {phase} igjen
                </button>
                <button className="king-leave" onClick={() => game.endKing()}>
                  Tilbake til ruinen
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
