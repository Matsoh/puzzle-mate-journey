import { useEffect, useRef, type ButtonHTMLAttributes } from "react";
import {
  ArrowLeft,
  Camera,
  ChevronRight,
  FastForward,
  House,
  Sparkles,
  Waves,
  Map,
  X,
  Castle,
  Trees,
  MountainSnow,
  Landmark,
  Anchor,
  Ship,
  LockKeyhole,
} from "lucide-react";
import { RiverQuestHud } from "./RiverQuestHud";
import { bankDone, seals } from "@/lib/river-quests";
import { RiverCombatHud } from "./RiverCombatHud";
import { GUARDS, freed, BANKS } from "@/lib/river-path";
import { setPlace } from "@/adventure/session";
import type { Adventure } from "@/adventure/scene/game";
import type { RiverJourney } from "@/lib/river";
import { MuteToggle } from "@/components/AppHeader";

type Props = {
  game: Adventure;
  journey: RiverJourney;
  press: (name: "glim" | "jump" | "recenter") => ButtonHTMLAttributes<HTMLButtonElement>;
};

export function RiverHud({ game, journey: j, press }: Props) {
  const c = j.chapter,
    stick = game.hud.stick;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.repeat || e.key !== "Escape") return;
      if (j.council || j.gate || j.victory || j.dragon || j.quest) {
        e.preventDefault();
        game.riverAction((v) => {
          if (v.quest) {
            v.quest = null;
            v.hero.z += 1.3;
          } else if (v.dragon) v.visit(6);
          else v.council = v.gate = v.victory = false;
        });
        return;
      }
      if (j.map) {
        e.preventDefault();
        game.riverMap();
        return;
      }
      if (j.landed) game.returnForest();
      else j.skip();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [j, game]);
  if (!j.landed)
    return (
      <div className="adv-hud river-film">
        <button className="river-skip" onClick={() => j.skip()}>
          Hopp over <FastForward size={15} />
        </button>
        {(c === "little" || c === "mike") && (
          <div className="river-line" role="status" key={c}>
            <span>{c === "little" ? "Lillekongen" : "Mike"}</span>
            <p lang={c === "little" ? "no" : "en"}>
              {c === "little"
                ? "«Jeg har aldri våget meg gjennom den porten …»"
                : "“Something is wrong on the other side. Stay close to me.”"}
            </p>
            <button onClick={() => j.advance()}>
              {c === "little" ? "Neste" : "Gå gjennom"}
              <ChevronRight size={17} />
            </button>
          </div>
        )}
        {c === "title" && (
          <div className="river-title" role="status">
            <div>
              <i />
              Verden 2<i />
            </div>
            <h1>Bindingselva</h1>
            <p>1580 – 1660 Elo</p>
          </div>
        )}
      </div>
    );
  const fight = j.fight;
  if (j.progress && j.blocked)
    return (
      <div className="adv-hud river-hud">
        <RiverQuestHud game={game} j={j} />
      </div>
    );
  if (fight?.frozen)
    return (
      <div className="adv-hud river-hud">
        <RiverCombatHud game={game} fight={fight} />
      </div>
    );
  return (
    <div className="adv-hud river-hud" data-fight={!!fight || !!j.dragon}>
      <div className="river-toolbar">
        <button
          className="river-location"
          onClick={() => game.riverMap()}
          aria-label={"Elvekart · " + j.location}
        >
          <Map />
          <span>
            <small>
              Elvekart · {j.seen}/{BANKS.length}
            </small>
            <strong>{j.location}</strong>
          </span>
        </button>
        <div>
          <button onClick={() => game.returnForest()}>
            <ArrowLeft size={17} />
            Gaffelskogen
          </button>
          <button
            aria-label="Landsbyen"
            title="Landsbyen"
            onClick={() => {
              game.returnForest();
              setPlace("village");
            }}
          >
            <House size={18} />
          </button>
          <MuteToggle />
        </div>
      </div>
      {!fight && j.progress && <RiverQuestHud game={game} j={j} />}
      {fight && <RiverCombatHud game={game} fight={fight} />}
      {j.map && <RiverMap game={game} journey={j} />}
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
        <button className="adv-key is-small" {...press("recenter")} aria-label="Se oppover elva">
          <Camera />
        </button>
        <button
          className={
            "adv-key is-glim" +
            (fight?.phase === "open" || (j.dragon?.exposed && j.dragon.aligned) ? " is-ready" : "")
          }
          {...press("glim")}
          aria-label={
            fight ? "Kast Glimt" : j.atPin ? "Vis bindingen med Glimt" : "Send Glimt over elva"
          }
        >
          <Sparkles />
        </button>
        <button className="adv-key is-jump" {...press("jump")}>
          Hopp
        </button>
      </div>
      {j.hint && (
        <div className="river-hint" role="status">
          {j.hint === "wake" ? (
            <>
              <b>Lillekongen</b> Så du det? Under vannet!
            </>
          ) : j.hint === "serpent" ? (
            <>
              <b>Elveormen</b> Skjoldet mitt tar ett treff for deg.
            </>
          ) : j.hint === "spirit" ? (
            <>
              <b>Elveånden</b> Unngå angrepene. Kast Glimt når gullringen vises!
            </>
          ) : j.hint === "path" ? (
            "Følg runesteinene til landsbyen!"
          ) : j.hint === "place" ? (
            BANKS[j.bank]!.clue
          ) : j.hint === "pin" ? (
            "Springeren kan ikke flytte. Da ville løperen gitt sjakk!"
          ) : j.hint === "gate" ? (
            j.count === GUARDS.length ? (
              "Vokterne er frie. Finn alle sju segl og slå Vargoth."
            ) : (
              "Porten er bundet. Du har frigjort " + j.count + " av " + GUARDS.length + " voktere."
            )
          ) : j.hint === "cave" ? (
            "Månegrotta · Følg krystallene mot lyset."
          ) : j.hint === "throw" ? (
            "Send Glimt ut over vannet!"
          ) : (
            "Gå helt ut på brygga."
          )}
        </div>
      )}
    </div>
  );
}

const icons = [Anchor, Ship, Trees, MountainSnow, Waves, Landmark, Castle];
const bends = [29, 59, 37, 54, 31, 65, 47];

function RiverMap({ game, journey: j }: Omit<Props, "press">) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      className="river-map"
      ref={ref}
      aria-label="Elvekart"
      onCancel={(e) => {
        e.preventDefault();
        if (j.map) game.riverMap();
      }}
    >
      <header>
        <div>
          <small>Elvekart · {j.progress ? seals(j.progress) : 0} av 7 segl</small>
          <h2>Bindingselva</h2>
        </div>
        <button aria-label="Lukk kart" onClick={() => game.riverMap()}>
          <X size={20} />
        </button>
      </header>
      <button
        className="river-calm"
        role="switch"
        aria-checked={j.peaceful}
        onClick={() => game.riverAction((v) => v.travelPeacefully(!v.peaceful))}
      >
        <span>Utforsk i fred</span>
        <i />
      </button>
      <div className="river-route">
        <svg viewBox="0 0 96 364" preserveAspectRatio="none" aria-hidden>
          <path
            d="M38 -4 Q13 14 29 26 T59 78 C57 99 22 108 37 130 S72 162 54 182 S12 209 31 234 S66 263 65 286 S28 321 47 338 L62 368"
            stroke="#247396"
            strokeWidth="23"
            fill="none"
          />
          <path
            d="M38 -4 Q13 14 29 26 T59 78 C57 99 22 108 37 130 S72 162 54 182 S12 209 31 234 S66 263 65 286 S28 321 47 338 L62 368"
            stroke="#9fe8e4"
            strokeWidth="2"
            strokeDasharray="4 5"
            fill="none"
          />
        </svg>
        {BANKS.map(({ name }, i) => {
          const Icon = icons[i]!,
            visited = i <= j.furthest;
          const opponent = GUARDS[i - 1];
          const canPractice = opponent && freed(j.allies, i - 1) && !j.peaceful;
          return (
            <div className="river-stop" key={name}>
              <button
                disabled={!visited}
                onClick={() => game.riverMap(i)}
                aria-current={i === j.bank ? "location" : undefined}
              >
                <span style={{ left: bends[i] }}>
                  <Icon size={18} />
                </span>
                <strong>
                  {j.progress && bankDone(j.progress, i) ? "✦ " : ""}
                  {name}
                  {visited && GUARDS[i - 1] && (
                    <small className="river-tag">
                      {GUARDS[i - 1]!.name}
                      {freed(j.allies, i - 1) ? " · fri" : ""}
                    </small>
                  )}
                </strong>
                {visited ? (
                  i === j.bank ? (
                    <small>Her</small>
                  ) : (
                    <ChevronRight size={16} />
                  )
                ) : (
                  <LockKeyhole size={14} />
                )}
              </button>
              {canPractice && (
                <button
                  className="river-practice"
                  aria-label={"Øv mot " + opponent.name}
                  onClick={() => game.riverAction((v) => v.practice(i - 1))}
                >
                  Øv
                </button>
              )}
            </div>
          );
        })}
      </div>
      {j.count > 0 && (
        <label className="river-friend">
          Reisefølge
          <select
            value={j.friend ?? -1}
            onChange={(e) => {
              const id = Number(e.currentTarget.value);
              game.riverAction((v) => {
                v.friend = GUARDS[id] && v.canFollow(id) ? id : null;
              });
            }}
          >
            <option value={-1}>{j.captive ? "Uten følge" : "Bare Lillekongen"}</option>
            {GUARDS.map(
              (g, i) =>
                j.canFollow(i) && (
                  <option value={i} key={g.name}>
                    {g.name}
                  </option>
                ),
            )}
          </select>
        </label>
      )}
      <p>
        {j.sunny
          ? "Vargoth er fri. Reis til porten eller finn de siste perlene."
          : j.peaceful
            ? "Du kan utforske uten kamp. Slå av fredsmodus for å vinne segl."
            : "✦ Segl vunnet. Finn alle sju, nå 1640 Elo og slå Vargoth."}
      </p>
      {j.sunny && (
        <button className="river-calm" onClick={() => game.riverAction((v) => v.toGate())}>
          Kongeveien · Åpen <ChevronRight />
        </button>
      )}
    </dialog>
  );
}
