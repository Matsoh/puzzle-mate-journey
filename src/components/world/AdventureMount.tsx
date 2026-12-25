import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent as RPointer } from "react";
import { Camera, Compass, Hand, House, Map as MapIcon, Menu, Shirt, Sparkles, RotateCcw, RotateCw, ZoomIn, ZoomOut, X } from "lucide-react";
import type { Adventure, Hud } from "@/adventure/scene/game";
import type { AlfView } from "@/adventure/alf";
import { GOLD } from "@/adventure/gaffelskogen";
import { lastSpot, rememberSpot, setPlace, takeResult, takeWish, takeRiver } from "@/adventure/session";
import "./alf.css";
import { RiverHud } from "./RiverHud";
import { advanceRiver } from "@/lib/vargoth";
import { discoverDock, discoverBank, freeGuardian } from "@/lib/river";
import { KingHud } from "./KingHud";
import { KING, kingVictory, savePhase } from "@/lib/king";
import { MuteToggle } from "@/components/AppHeader";
import { sfx } from "@/adventure/sound";
import { adventureOf, adventureView, findsIn, withFind } from "@/lib/adventure";
import { heroFigures, monsterFigure } from "@/lib/monster-store";
import { getProgress, updateProgress, useProgress, today } from "@/lib/progress";
import { villageHeroOf, villageKit, withVillageHero } from "@/lib/village";
import { SLOTS, buy, has, itemOf, itemsIn, lookCode, lookOf, needText, wear, type Item, type Look, type Slot } from "@/lib/wardrobe";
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
  /** Det han prøver foran speilet i garderoben, før det er kjøpt. */
  const trying = useRef<Look | null>(null);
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
          hero: () => { const x = getProgress(); return { kind: villageHeroOf(x), look: { ...villageKit(x), style: { ...lookOf(x), ...(trying.current ?? {}) } } }; },
          act: (id) => { if (alive) actRef.current(id); },
          me: (s) => { if (alive) reportOwn({ ...s, look: lookCode(lookOf(getProgress())) }); },
          pals: () => currentPals(),
            phase: () => adventureOf(getProgress()).kingPhase ?? 1,
            checkpoint: (phase) => updateProgress((p) => savePhase(p, phase)),
            victory: () => updateProgress((p) => kingVictory(p, today())),
            riverState: () => adventureOf(getProgress()),
            advanceRiver: event => updateProgress(p=>advanceRiver(p,event)),
            hasDock: () => adventureOf(getProgress()).riverDock === true,
            discoverDock: () => updateProgress((p) => discoverDock(p)),
            riverAllies: () => adventureOf(getProgress()).riverAllies ?? 0,
            freeGuardian: (id) => updateProgress((p) => freeGuardian(p, id)),
            lastBank: () => adventureOf(getProgress()).riverBank ?? 0,
            discoverBank: (i) => updateProgress((p) => discoverBank(p, i)),
          takeResult,
          alf: () => getProgress().alf,
          saveAlf: (s) => updateProgress((x) => ({ ...x, alf: s })),
          alfFood: () => getProgress().alfFood ?? 0,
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
    if(active){
      const bank=takeRiver();
      if(bank!==null)game.goBank(bank);
    }
    if (active && !game.journey && !seen() && !document.querySelector(".ward")) { try { localStorage.setItem(INTRO, "1"); } catch { /* privat vindu */ } game.intro(); }
    if (!active) rememberSpot(game.spot());
  }, [game, active]);
  useEffect(() => { if (game && active) game.sync(); }, [game, active, p.adventure, p.villageHero, p.avatar, p.village]);
  // Arket er lukket igjen: kameraet slipper skapningen.
  const was = useRef<string | null>(null);
  useEffect(() => {
    if (was.current && !open) {
      game?.release();
      if (was.current === KING && takeWish() === "king") game?.startKing();
    }
    was.current = open;
  }, [open, game]);
  useEffect(() => { const f = () => { if (game && active) game.pause(document.visibilityState !== "visible"); }; document.addEventListener("visibilitychange", f); return () => document.removeEventListener("visibilitychange", f); }, [game, active]);

  return (
    <section aria-label="Gaffelskogen" aria-hidden={!active} className={`game-world adv${active ? "" : " is-away"}`}>
      <div ref={box} className="adv__stage" />
      {game ? <AdventureHud game={game} busy={!!open} trying={trying} /> : null}
      {!game && <div className="adv__loading" role="status"><span className="adv__loading-star" aria-hidden>★</span><strong>Gaffelskogen</strong><span>Vekker monstrene …</span></div>}
    </section>
  );
}

function AdventureHud({ game, busy, trying }: { game: Adventure; busy: boolean; trying: { current: Look | null } }) {
  useSyncExternalStore(game.subscribe, game.snapshot, () => 0);
  const p = useProgress();
  const hud: Hud = game.hud;
  const [menu, setMenu] = useState(false);
  const [ward, setWard] = useState(() => takeWish() === "wardrobe");
  const pals = usePals().filter((x) => x.zone === 0);
  const reading = !!hud.alf;
  useEffect(() => {
    game.input.enabled = !menu && !busy && !ward && !reading;
    if (menu || ward || reading) game.input.reset();
  }, [menu, busy, ward, game, reading]);
  const press = (name: "jump" | "glim" | "recenter") => ({
    onPointerDown: (e: RPointer<HTMLButtonElement>) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); game.input.button(name, true); },
    onPointerUp: () => game.input.button(name, false), onPointerCancel: () => game.input.button(name, false),
  });
  if (hud.alf) return <AlfCard alf={hud.alf} game={game} />;
  if (game.journey) return <RiverHud game={game} journey={game.journey} press={press} />;
  if (game.battle) return <KingHud game={game} fight={game.battle} press={press} />;
  const v = adventureView(p, p.rating);
  const forest = v.worlds[0]!;
  const quiet = hud.cinema || busy || ward, step = v.toNext ? 100 - v.toNext : 100;
  return (
    <div className={`adv-hud${quiet ? " is-quiet" : ""}`}>
      <div className="adv-hud__top">
        <div className="adv-card" data-testid="adv-card">
          <p className="adv-card__place">
            {forest.name}
            <span>{hud.area}</span>
          </p>
          <p className="adv-card__row">
            <b title="Sjakkstjerner">
              ★ {forest.stars}/{forest.starsTotal}
            </b>
            <b className="is-bell" title="Blåklokker">
              ❀ {hud.bells}/40
            </b>
            <b className="is-gold" title="Gullspringere">
              ♞ {hud.gold}/{GOLD.length}
            </b>
          </p>
          <div className="adv-card__elo">
            <strong>{v.elo}</strong>
            <span className="adv-bar" aria-hidden>
              <i style={{ width: `${step}%` }} />
            </span>
            <small>
              {forest.state === "done"
                ? "Portalen i ruinen er åpen!"
                : v.bossAwake
                  ? `${v.bossName} er våken!`
                  : v.toNext
                    ? `${v.toNext} mynter til +5`
                    : `Mål ${v.goal}`}
            </small>
          </div>
        </div>
        <div className="adv-hud__side">
          {pals.length > 0 && <button type="button" className="adv-round" onClick={() => { wave(); game.wave(); }} aria-label="Vink til vennene dine"><Hand /></button>}
          <button type="button" className="adv-pill" onClick={() => setPlace("village")} data-testid="adv-village"><House /><span>Landsbyen</span></button>
          <span className="adv-pill is-static" title="Mynter"><i className="adv-coin" aria-hidden />{p.coins}</span>
          <button type="button" className="adv-round" onClick={() => setWard(true)} aria-label="Garderoben" title="Garderoben" data-testid="adv-wardrobe"><Shirt /></button>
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
        {hud.prompt?.id === "river" && !quiet && (
          <button className="river-rematch" onClick={() => game.rematchKing()}>
            Omkamp mot Soppkongen
          </button>
        )}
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
      {menu && <AdventureMenu game={game} onClose={() => setMenu(false)} onWardrobe={() => { setMenu(false); setWard(true); }} />}
      {ward && <Wardrobe game={game} trying={trying} onClose={() => setWard(false)} />}
    </div>
  );
}

function AdventureMenu({ game, onClose, onWardrobe }: { game: Adventure; onClose: () => void; onWardrobe: () => void }) {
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
        {a.world > 1 && (
          <button
            type="button"
            className="river-travel"
            onClick={() => {
              onClose();
              game.travelRiver(true);
            }}
          >
            Bindingselva{" "}
            <small>{a.riverDock ? "Reis til Tåkebrygga" : "Gå til portalen i ruinen"}</small>
          </button>
        )}
        <button type="button" className="adv-menu__toggle" onClick={() => { onClose(); game.showAlf(); }}><Sparkles /> Se Alf i skoglysningen</button>
        <button type="button" className="adv-menu__toggle" onClick={onWardrobe}><Shirt /> Garderoben – klær, farger og utstyr</button>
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

// A small swatch of the actual cut and stitching, including when the item isn't owned yet.
function CoatIcon({ id }: { id: string }) {
  const winter = id === "vinter", forest = id === "skogvakt";
  const cloth = winter ? "#d53845" : forest ? "#168a79" : "#7250be";
  const trim = winter ? "#fff3ce" : "#ffcb68", hem = winter ? "#243553" : forest ? "#693727" : "#322258";
  return (
    <svg viewBox="0 0 68 56" aria-hidden className="ward-coat">
      <path d="M23 5 11 10 2 32 14 38 18 29 16 49 Q34 55 52 49 L50 29 54 38 66 32 57 10 45 5Z" stroke="#0b1d2d" strokeWidth="2" fill={cloth} strokeLinejoin="round" />
      <path d="M21 5Q34 20 47 5M16 47Q34 53 52 47M3 31L15 36M53 36 65 31" stroke={hem} strokeWidth="6" fill="none" />
      <path d="M21 8Q34 21 47 8M16 43Q34 49 52 43M5 27L16 32M52 32 63 27" stroke={trim} strokeWidth="2" fill="none" />
      {winter ? <path d="M6 19 16 23H52L62 19 M15 34H53 M16 28.5l4.5-5 4.5 5-4.5 5z M29 28.5l5-5 5 5-5 5z M43 28.5l4.5-5 4.5 5-4.5 5z" fill="none" stroke={trim} strokeWidth="2" /> :
        forest ? <path d="M33 15V46M19 29l6 2 5-2M38 29l6 2 5-2" fill="none" stroke={trim} strokeWidth="2" /> :
        <path d="m34 17 3.5 8 9 1-6.5 6 1.5 8-7.5-4-7.5 4 1.5-8-6.5-6 9-1Z" fill={trim} />}
    </svg>
  );
}

const TAB_ICON: Record<Slot, string> = { body: "🎨", accent: "🖌️", eye: "👁️", head: "🎩", face: "👓", neck: "🧣", back: "🎒", trail: "✨", glimt: "💡", coat: "🧥" };
const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;

/**
 * Garderoben: kameraet står foran helten som et speil. Et trykk på noe han ikke eier, er å prøve det;
 * «Kjøp» trekker myntene (Elo røres aldri) og tar det på. Reglene ligger i src/lib/wardrobe.ts.
 */
function Wardrobe({ game, trying, onClose }: { game: Adventure; trying: { current: Look | null }; onClose: () => void }) {
  const p = useProgress();
  const [slot, setSlot] = useState<Slot>("coat");
  const [closeUp, setCloseUp] = useState(false);
  const drag = useRef<number | null>(null);
  // A preview can span several tabs. Only the current item can be purchased.
  const [preview, setPreview] = useState<Look>({});
  const changePreview = (id?: string) => {
    const next = { ...preview };
    if (id) next[slot] = id;
    else delete next[slot];
    trying.current = next;
    setPreview(next);
  };
  useEffect(() => { game.mirror(true); return () => { trying.current = null; game.mirror(false); }; }, [game, trying]);
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f); }, [onClose]);
  const on = lookOf(p)[slot] ?? null, tried = itemOf(preview[slot]);
  const choose = (it: Item | null) => {
    sfx.pop();
    if (!it) { changePreview(); updateProgress((x) => wear(x, slot, null)); return; }
    if (has(p, it.id)) { changePreview(); updateProgress((x) => wear(x, slot, on === it.id && !tried ? null : it.id)); if (on !== it.id) game.wave(); }
    else changePreview(tried?.id === it.id ? undefined : it.id);
  };
  const purchase = () => { if (!tried || tried.need || p.coins < tried.price) return; updateProgress((x) => buy(x, tried.id)); changePreview(); sfx.buy(); game.wave(); };
  return (
    <div className="ward" role="dialog" aria-label="Garderoben" data-testid="wardrobe">
      <div className="ward-view">
        <div className="ward-drag" aria-hidden="true"
          onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = e.clientX; }}
          onPointerMove={e => { if (drag.current !== null) { game.turnMirror((e.clientX - drag.current) * .015); drag.current = e.clientX; } }}
          onLostPointerCapture={() => { drag.current = null; }} />
        <div className="ward-turn">
          <button type="button" aria-label="Snu til venstre" onClick={() => game.turnMirror(-Math.PI / 2)}><RotateCcw /></button>
          <button type="button" aria-pressed={closeUp} aria-label={closeUp ? "Vis hele figuren" : "Vis nærbilde"} onClick={() => { game.zoomMirror(!closeUp); setCloseUp(!closeUp); }}>{closeUp ? <ZoomOut /> : <ZoomIn />}</button>
          <button type="button" aria-label="Snu til høyre" onClick={() => game.turnMirror(Math.PI / 2)}><RotateCw /></button>
        </div>
      </div>
      <header><h2>Garderoben</h2><span className="ward__who">{(["mike", "fluffy"] as const).map((h) => <button key={h} type="button" aria-pressed={villageHeroOf(p) === h} onClick={() => { sfx.pop(); updateProgress((x) => withVillageHero(x, h)); }}>{h === "mike" ? "Mike" : "Fluffy"}</button>)}</span><span className="adv-pill is-static"><i className="adv-coin" aria-hidden />{p.coins}</span><button type="button" className="adv-round" onClick={onClose} aria-label="Lukk"><X /></button></header>
      <nav>{SLOTS.map((s) => <button key={s.id} type="button" aria-pressed={slot === s.id} data-preview={preview[s.id] ? "" : undefined} onClick={() => setSlot(s.id)}><span aria-hidden>{TAB_ICON[s.id]}</span>{s.name}</button>)}</nav>
      <div key={slot} className={`ward__grid${slot === "coat" ? " ward__grid--coats" : ""}`}>
        <button type="button" className={`ward-tile${!on && !tried ? " is-on" : ""}`} onClick={() => choose(null)}><span className="ward-icon" aria-hidden>{slot === "body" || slot === "accent" || slot === "eye" || slot === "glimt" ? "↺" : "∅"}</span><b>{slot === "body" || slot === "accent" || slot === "eye" || slot === "glimt" ? "Original" : "Ingen"}</b><small>{!on ? (tried ? "Tilbakestill" : "På") : "Ta av"}</small></button>
        {itemsIn(slot).map((it) => { const mine = has(p, it.id), worn = on === it.id && !tried; return (
          <button key={it.id} type="button" className={`ward-tile${worn ? " is-on" : ""}${tried?.id === it.id ? " is-tried" : ""}${mine ? "" : " is-shop"}`} onClick={() => choose(it)} data-testid={`ward-${it.id}`}>
            {it.slot === "coat" ? <CoatIcon id={it.id} /> : it.color !== undefined ? <i className="ward-dot" style={{ background: hex(it.color) }} aria-hidden /> : <span className="ward-icon" aria-hidden>{it.icon}</span>}
            <b>{it.name}</b>
            <small>{worn ? "På" : mine ? "Har" : it.need ? "🔒 Finnes i skogen" : <><i className="adv-coin" aria-hidden /> {it.price}</>}</small>
          </button>); })}
      </div>
      <footer>
        {tried && !has(p, tried.id)
          ? tried.need ? <p><b>{tried.name}</b> kan ikke kjøpes. {needText(tried.need)}.</p>
            : <button type="button" className="ward__buy" disabled={p.coins < tried.price} onClick={purchase} data-testid="ward-buy">{p.coins < tried.price ? `Mangler ${tried.price - p.coins} mynter til ${tried.name}` : <>Kjøp {tried.name} · <i className="adv-coin" aria-hidden /> {tried.price}</>}</button>
          : <p>Prøv flere ting sammen. Du beholder bare det du eier når du lukker garderoben.</p>}
      </footer>
    </div>
  );
}

/** Hjernen til Alf, tegnet slik den er akkurat nå: sansene til venstre, musklene og ferdighetene hans til høyre, og cellene han har grodd selv i midten. */
function AlfBrain({ net }: { net: AlfView["net"] }) {
  const W = 340, H = 336, at = (n: number[]) => [26 + n[0]! * (W - 52), 9 + n[1]! * (H - 18)] as const, senses = net.senses.length;
  return (
    <svg className="alf-brain alf-brain--wide" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Hjernen til Alf: ${net.cells} nerveceller og ${net.links} koblinger`} data-testid="alf-brain">
      {net.edges.map(([f, t, w], i) => { const [x1, y1] = at(net.nodes[f!]!), [x2, y2] = at(net.nodes[t!]!); return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={w! > 0 ? "#ffd98a" : "#7fc8ff"} strokeWidth={0.3 + Math.min(1.4, Math.abs(w!) * 0.5)} opacity={0.08 + Math.min(0.5, Math.abs(w!) * 0.22)} />; })}
      {net.nodes.map((n, i) => { const [x, y] = at(n), kind = n[2]!, on = n[3]!; return <circle key={i} cx={x} cy={y} r={kind === 1 ? 1.5 + on * 1.7 : kind === 0 ? 2.5 : kind === 2 ? 3.8 : 3} fill={kind === 0 ? "#9fe8d0" : kind === 1 ? "#fff3d2" : kind === 2 ? "#ffb86b" : "#ff8fb1"} opacity={0.3 + 0.7 * on} />; })}
      {net.senses.map((name, i) => <text key={name} x={at(net.nodes[i]!)[0] + 6} y={at(net.nodes[i]!)[1] + 2.1} opacity={net.nodes[i]![3] ? 1 : 0.5}>{name}</text>)}
      {net.acts.map((name, i) => <text key={name} x={at(net.nodes[senses + i]!)[0] - 7} y={at(net.nodes[senses + i]!)[1] + 2.1} textAnchor="end">{name}</text>)}
    </svg>
  );
}

/** Kortet om Alf: hvordan han har det, hjernen hans og dagboka. Alt her er noe han selv har gjort. */
function AlfCard({ alf, game }: { alf: AlfView; game: Adventure }) {
  const [zoom, setZoom] = useState(false);
  const drag = useRef<{x: number; id: number} | null>(null);
  useEffect(() => {
    const close = (e: KeyboardEvent) => { if (e.key === "Escape") game.closeAlf(); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [game]);
  const MOOD = { glad: "glad", rolig: "rolig", sulten: "sulten", trøtt: "trøtt", sover: "sover", puppe: "i puppen" } as const;
  return (
    <div className="adv-menu alf-book" role="dialog" aria-modal="true" aria-label="Alf" data-testid="alf-card">
      <div className="alf-glade" onPointerDown={e => {
        if (e.target !== e.currentTarget) return;
        drag.current = { x: e.clientX, id: e.pointerId };
        e.currentTarget.setPointerCapture(e.pointerId);
      }} onPointerMove={e => {
        if (drag.current?.id !== e.pointerId) return;
        game.turnAlf((e.clientX - drag.current.x) * .014);
        drag.current.x = e.clientX;
      }} onLostPointerCapture={() => { drag.current = null; }}>
        <div className="alf-controls">
          <button aria-label="Snu Alf mot venstre" onClick={() => game.turnAlf(-Math.PI / 4)}><RotateCcw /></button>
          <button aria-label={zoom ? "Vis hele Alf" : "Se nærmere på Alf"} aria-pressed={zoom} onClick={() => { game.zoomAlf(!zoom); setZoom(!zoom); }}>
            {zoom ? <ZoomOut /> : <ZoomIn />}
          </button>
          <button aria-label="Snu Alf mot høyre" onClick={() => game.turnAlf(Math.PI / 4)}><RotateCw /></button>
        </div>
      </div>
      <button type="button" className="adv-round alf-close" onClick={() => game.closeAlf()} aria-label="Lukk" autoFocus><X /></button>
      <div className="adv-menu__card alf-card">
        <p className="alf-card__eyebrow">Skogstroll fra Goblin-verdenen</p>
        <h2>Alf</h2>
        <p className="alf-card__now">Dag {alf.day} · {alf.stage ? `${alf.stage}. forvandling` : "nyfødt"} · {MOOD[alf.mood]} · han {alf.doing}</p>
        <div className="alf-card__grid">
          <p><b>{alf.berries}</b><span>stjernebær</span><small>Du gir ham bær ved å vinne i sjakk</small></p>
          <p><b>{alf.growth}/{alf.need}</b><span>til neste forvandling</span><small>{alf.stage ? `Tydeligst nå: ${alf.body}` : "Kroppen formes av det han gjør"}</small></p>
          <p><b>{alf.pieces}/{alf.cap}</b><span>biter i byggverket</span><small>{alf.works > 1 ? `${alf.works} byggverk står i skogen` : "Hans første byggverk"}</small></p>
          <p><b>{alf.net.cells}</b><span>nerveceller</span><small>{alf.net.own} har han grodd selv · {alf.net.links} koblinger</small></p>
        </div>
        <h3><Sparkles /> Hjernen hans akkurat nå</h3>
        <AlfBrain net={alf.net} />
        <p className="alf-card__note">Sansene står til venstre, musklene og ferdighetene hans til høyre. Hver prikk i midten er en celle han har grodd selv: den har lært én ting som kan skje når han bruker en muskel. Gul tråd betyr at sansen må være på, blå at den må være av. Cellene lyser når det de venter på, kan skje akkurat nå.</p>
        <p className="alf-card__note">{alf.brain[1]} % av det han gjør, har han tenkt ut selv, {alf.brain[2]} % er lek og prøving, {alf.brain[0]} % er instinkt. Han har oppdaget {alf.found} ting. Av de {alf.goals} målene han kan sette seg, klarer han {alf.can} når han vil. Han har drømt {alf.dreams} {alf.dreams === 1 ? "gang" : "ganger"}.</p>
        <h3><Sparkles /> Det han vil akkurat nå</h3>
        <p className="alf-card__note alf-card__aim">{alf.aim ? `Han vil ${alf.aim}.` : "Akkurat nå vil han ikke noe bestemt. Han leker og prøver seg fram."}</p>
        {alf.thought.length > 0 && <ul className="alf-card__diary">{alf.thought.map((line, i) => <li key={i}>{line}</li>)}</ul>}
        <h3><Sparkles /> Ferdigheter han har satt sammen selv</h3>
        <ul className="alf-card__diary">{alf.skills.length ? alf.skills.map((line, i) => <li key={i}>Han {line}</li>) : <li>Ingen ennå. De blir til mens han sover, av det som har lyktes.</li>}</ul>
        <h3><Sparkles /> Det han tror han har funnet ut</h3>
        <ul className="alf-card__diary">{alf.theories.length ? alf.theories.map((line, i) => <li key={i}>{line}</li>) : <li>Ingenting sikkert ennå.</li>}</ul>
        <h3><Sparkles /> Dagboka</h3>
        <ul className="alf-card__diary">{alf.diary.length ? alf.diary.map((d, i) => <li key={i}>{d}</li>) : <li>Ingenting har skjedd ennå.</li>}</ul>
        <p className="adv-menu__rule">Alf har bare fått sanser, drifter og ni muskler. Hva som skjer når han bruker dem, hva han vil og hva han kan, har han funnet ut selv. Ingen har trent ham, og ingen bestemmer hva han gjør, blir til eller bygger.</p>
      </div>
    </div>
  );
}
