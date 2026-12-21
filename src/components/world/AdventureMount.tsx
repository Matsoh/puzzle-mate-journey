import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent as RPointer } from "react";
import { Camera, Compass, Hand, House, Map as MapIcon, Menu, Shirt, Sparkles, X } from "lucide-react";
import type { Adventure, Hud } from "@/adventure/scene/game";
import { GOLD } from "@/adventure/gaffelskogen";
import { lastSpot, rememberSpot, setPlace, takeResult } from "@/adventure/session";
import { MuteToggle } from "@/components/AppHeader";
import { OUTFITS, adventureOf, adventureView, canWear, findsIn, withFind, withWear } from "@/lib/adventure";
import { heroFigures, monsterFigure } from "@/lib/monster-store";
import { getProgress, updateProgress, useProgress } from "@/lib/progress";
import { villageHeroOf, villageKit } from "@/lib/village";
import { currentPals, reportOwn, usePals, wave } from "@/lib/world-pals-store";

const INTRO = "goblin.adv.intro";
const seen = () => { try { return localStorage.getItem(INTRO) === "1"; } catch { return true; } };

/**
 * Gaffelskogen: the adventure world. The scene (three.js) is loaded the first time he walks through the gate,
 * stays alive while a game or a puzzle is open on top of it, and is thrown away when he goes back to the village.
 * All rules come from src/lib/adventure.ts through the port below; the scene only shows and reports.
 */
export function AdventureMount({ active, act, open, onFail }: { active: boolean; act: (id: string) => void; open: string | null; onFail: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [game, setGame] = useState<Adventure | null>(null);
  const actRef = useRef(act); actRef.current = act;
  const failRef = useRef(onFail); failRef.current = onFail;
  const p = useProgress();
  // iPad kan ta grafikken fra en app som har ligget i bakgrunnen: da bygges skogen opp igjen der han sto.
  const [round, setRound] = useState(0);
  const lostAt = useRef(-1e9);
  // Åpnes appen midt i et parti, venter skogen med å bygge seg til han går ut i den.
  const [awake, setAwake] = useState(active);
  useEffect(() => { if (active) setAwake(true); }, [active]);

  useEffect(() => {
    const el = box.current;
    if (!el || !awake) return;
    let alive = true, g: Adventure | null = null;
    void (async () => {
      try {
        const [{ Adventure: Scene }, heroes] = await Promise.all([import("@/adventure/scene/game"), heroFigures()]);
        if (!alive) return;
        g = new Scene(el, {
          view: () => adventureView(getProgress(), getProgress().rating),
          finds: () => findsIn(adventureOf(getProgress()), 1),
          found: (id) => updateProgress((x) => withFind(x, id)),
          figure: (name) => monsterFigure(name),
          hero: () => { const x = getProgress(); return { kind: villageHeroOf(x), look: { ...villageKit(x), wear: adventureOf(x).wear ?? null } }; },
          act: (id) => { if (alive) actRef.current(id); },
          me: (s) => { if (alive) reportOwn(s); },
          pals: () => currentPals(),
          takeResult,
          reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
        }, heroes, lastSpot());
        g.onLost = () => { const now = performance.now(), again = now - lostAt.current < 60_000; lostAt.current = now; if (again) failRef.current(); else setRound((n) => n + 1); };
        if (import.meta.env.DEV) (window as unknown as { __adventure?: Adventure }).__adventure = g;
        setGame(g);
      } catch (e) { console.error(e); if (alive) failRef.current(); }
    })();
    return () => { alive = false; if (g) { rememberSpot(g.spot()); g.dispose(); } setGame(null); };
  }, [round, awake]);

  useEffect(() => {
    if (!game) return;
    game.pause(!active);
    if (active && !seen()) { try { localStorage.setItem(INTRO, "1"); } catch { /* privat vindu */ } game.intro(); }
    if (!active) rememberSpot(game.spot());
  }, [game, active]);
  useEffect(() => { if (game && active) game.sync(); }, [game, active, p.adventure, p.villageHero, p.avatar, p.village]);
  // Arket er lukket igjen: kameraet slipper skapningen.
  const was = useRef<string | null>(null);
  useEffect(() => { if (was.current && !open) game?.release(); was.current = open; }, [open, game]);
  useEffect(() => { const f = () => { if (game && active) game.pause(document.visibilityState !== "visible"); }; document.addEventListener("visibilitychange", f); return () => document.removeEventListener("visibilitychange", f); }, [game, active]);

  return (
    <section aria-label="Gaffelskogen" aria-hidden={!active} className={`game-world adv${active ? "" : " is-away"}`}>
      <div ref={box} className="adv__stage" />
      {game ? <AdventureHud game={game} busy={!!open} /> : null}
      {!game && <div className="adv__loading" role="status"><span className="adv__loading-star" aria-hidden>★</span><strong>Gaffelskogen</strong><span>Vekker monstrene …</span></div>}
    </section>
  );
}

function AdventureHud({ game, busy }: { game: Adventure; busy: boolean }) {
  useSyncExternalStore(game.subscribe, game.snapshot, () => 0);
  const p = useProgress();
  const hud: Hud = game.hud;
  const v = adventureView(p, p.rating);
  const [menu, setMenu] = useState(false);
  const pals = usePals().filter((x) => x.zone === 0);
  useEffect(() => { game.input.enabled = !menu && !busy; if (menu) game.input.reset(); }, [menu, busy, game]);
  const press = (name: "jump" | "glim" | "recenter") => ({
    onPointerDown: (e: RPointer<HTMLButtonElement>) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); game.input.button(name, true); },
    onPointerUp: () => game.input.button(name, false), onPointerCancel: () => game.input.button(name, false),
  });
  const quiet = hud.cinema || busy, step = v.toNext ? 100 - v.toNext : 100;
  return (
    <div className={`adv-hud${quiet ? " is-quiet" : ""}`}>
      <div className="adv-hud__top">
        <div className="adv-card" data-testid="adv-card">
          <p className="adv-card__place">{v.name}<span>{hud.area}</span></p>
          <p className="adv-card__row"><b title="Sjakkstjerner">★ {v.stars}/{v.starsTotal}</b><b className="is-bell" title="Blåklokker">❀ {hud.bells}/40</b><b className="is-gold" title="Gullspringere">♞ {hud.gold}/{GOLD.length}</b></p>
          <div className="adv-card__elo"><strong>{v.elo}</strong><span className="adv-bar" aria-hidden><i style={{ width: `${step}%` }} /></span><small>{v.bossAwake ? `${v.bossName} er våken!` : v.toNext ? `${v.toNext} mynter til +5` : `Mål ${v.goal}`}</small></div>
        </div>
        <div className="adv-hud__side">
          {pals.length > 0 && <button type="button" className="adv-round" onClick={() => { wave(); game.wave(); }} aria-label="Vink til vennene dine"><Hand /></button>}
          <button type="button" className="adv-pill" onClick={() => setPlace("village")} data-testid="adv-village"><House /><span>Landsbyen</span></button>
          <span className="adv-pill is-static" title="Mynter"><i className="adv-coin" aria-hidden />{p.coins}</span>
          <span className="adv-round adv-round--mute"><MuteToggle /></span>
          <button type="button" className="adv-round" onClick={() => setMenu(true)} aria-label="Meny" data-testid="adv-menu"><Menu /></button>
        </div>
      </div>

      {hud.timer && <div className="adv-timer" role="timer"><strong className={hud.timer.left < 6 ? "is-low" : ""}>{hud.timer.left}</strong><span>{hud.timer.got} av {hud.timer.of} lys</span></div>}
      {hud.board && <div className="adv-timer"><strong>♞</strong><span>Springerbrettet · runde {hud.board.round} av 3 · {hud.board.hops} hopp</span></div>}
      {hud.title && <div key={hud.title.name} className="adv-title"><strong>{hud.title.name}</strong><span>{hud.title.sub}</span></div>}
      {hud.banner && (
        <div className={`adv-banner is-${hud.banner.kind}`} role="status" data-testid="adv-banner">
          <span className="adv-banner__icon" aria-hidden>{hud.banner.kind === "star" ? "★" : hud.banner.kind === "gold" ? "♞" : hud.banner.kind === "bells" ? "❀" : "★"}</span>
          <strong>{hud.banner.title}</strong><span>{hud.banner.sub}</span>
          {hud.banner.coins ? <p><b className="is-coins"><i className="adv-coin" aria-hidden /> +{hud.banner.coins}</b>{hud.banner.elo && <b>Elo {hud.banner.elo.before}{hud.banner.elo.after > hud.banner.elo.before ? <> → <em>{hud.banner.elo.after}</em></> : null}</b>}</p> : null}
        </div>
      )}

      <div className="adv-hud__low">
        {hud.say && !quiet && <p className="adv-say" lang="en"><b>Mike</b>{hud.say}</p>}
        {hud.prompt && !quiet && (hud.prompt.locked
          ? <p className="adv-prompt is-locked"><strong>{hud.prompt.label}</strong>{hud.prompt.note && <small>{hud.prompt.note}</small>}</p>
          : <button type="button" className="adv-prompt" onClick={() => game.act()} data-testid="adv-prompt"><strong>{hud.prompt.label}</strong>{hud.prompt.note && <small>{hud.prompt.note}</small>}<kbd>E</kbd></button>)}
      </div>

      {hud.stick ? <div className="adv-stick" style={{ left: hud.stick.x, top: hud.stick.y }} aria-hidden><i style={{ transform: `translate(${hud.stick.dx}px, ${hud.stick.dy}px)` }} /></div> : !quiet && <div className="adv-stick is-ghost" aria-hidden><i /></div>}
      {!quiet && (
        <div className="adv-keys">
          <button type="button" className={`adv-key is-small${hud.guiding ? " is-on" : ""}`} onClick={() => game.guide()} aria-label="Vis vei" title="Vis vei"><Compass /></button>
          <button type="button" className="adv-key is-small" {...press("recenter")} aria-label="Se bak Mike" title="Se bak Mike (C)"><Camera /></button>
          <button type="button" className="adv-key is-glim" {...press("glim")} aria-label="Kast Glimt" title="Kast Glimt (F)" data-testid="adv-glim"><Sparkles /></button>
          <button type="button" className="adv-key is-jump" {...press("jump")} aria-label="Hopp" title="Hopp (mellomrom)" data-testid="adv-jump">Hopp</button>
        </div>
      )}
      {hud.cinema && !hud.banner && <button type="button" className="adv-skip" onClick={() => game.skip()}>Hopp over</button>}
      {menu && <AdventureMenu game={game} onClose={() => setMenu(false)} />}
    </div>
  );
}

function AdventureMenu({ game, onClose }: { game: Adventure; onClose: () => void }) {
  const p = useProgress(), a = adventureOf(p), finds = findsIn(a, 1);
  const [flip, setFlip] = useState(game.input.flipY);
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f); }, [onClose]);
  return (
    <div className="adv-menu" role="dialog" aria-modal="true" aria-label="Meny" onClick={onClose}>
      <div className="adv-menu__card" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="adv-round adv-menu__close" onClick={onClose} aria-label="Lukk"><X /></button>
        <h2>Gaffelskogen</h2>
        <h3><MapIcon /> Reis til</h3>
        <div className="adv-menu__grid">{game.areas().map((x) => <button key={x.id} type="button" disabled={!x.open} onClick={() => { game.travel(x.id); onClose(); }}>{x.open ? x.name : "???"}<small>{x.open ? "Åpen" : "Vinn flere stjerner"}</small></button>)}</div>
        <h3><Shirt /> Drakter</h3>
        <div className="adv-menu__grid">
          <button type="button" aria-pressed={!a.wear} onClick={() => updateProgress((x) => withWear(x, null))}>Vanlig<small>Slik du er</small></button>
          {OUTFITS.map((o) => <button key={o.id} type="button" disabled={!canWear(a, o.id)} aria-pressed={a.wear === o.id} onClick={() => updateProgress((x) => withWear(x, o.id))}>{o.name}<small>{canWear(a, o.id) ? (a.wear === o.id ? "På" : "Ta på") : `${finds.bells.size} av ${o.bells} blåklokker`}</small></button>)}
        </div>
        <h3>♞ Gullspringere</h3>
        <ul>{GOLD.map((g) => <li key={g.id} className={finds.gold.has(g.id) ? "is-found" : ""}><b>{finds.gold.has(g.id) ? "♞" : "?"}</b>{finds.gold.has(g.id) ? g.name : g.hint}</li>)}</ul>
        <h3>Styring</h3>
        <p><b>Berøring:</b> venstre tommel går, høyre side ser seg rundt. Trykk på et monster for å møte det.<br /><b>Tastatur:</b> WASD eller piler, mellomrom hopper, F kaster Glimt, E møter, C stiller kameraet. Dra med musa for å se.<br /><b>Håndkontroll:</b> venstre stikke går, høyre ser, A hopper, X kaster Glimt, Y møter.</p>
        <button type="button" className="adv-menu__toggle" aria-pressed={flip} onClick={() => { game.setFlip(!flip); setFlip(!flip); }}>Snu kamera opp/ned: {flip ? "På" : "Av"}</button>
        <p className="adv-menu__rule">Mynter og Elo vinnes bare ved brettet. Skattene i skogen gir drakter.</p>
      </div>
    </div>
  );
}
