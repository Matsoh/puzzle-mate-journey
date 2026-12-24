import { useEffect, type ButtonHTMLAttributes } from "react";
import { ArrowLeft, Camera, ChevronRight, FastForward, House, Sparkles, Waves } from "lucide-react";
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
  return (
    <div className="adv-hud river-hud">
      <div className="river-toolbar">
        <div className="river-location">
          <Waves />
          <div>
            <small>Bindingselva</small>
            <strong>Tåkebrygga</strong>
          </div>
        </div>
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
        <button className="adv-key is-small" {...press("recenter")} aria-label="Se mot Elveborgen">
          <Camera />
        </button>
        <button className="adv-key is-glim" {...press("glim")} aria-label="Send Glimt over elva">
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
