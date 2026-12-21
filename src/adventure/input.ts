// Fingre, mus, tastatur og håndkontroll → én enkel styring. Berøring: venstre side styrer (stikken dukker opp
// der tommelen lander), høyre side ser seg rundt, og et raskt trykk er et trykk på det man traff.
export type Frame = { right: number; up: number; lookX: number; lookY: number; jump: boolean; hold: boolean; glim: boolean; act: boolean; recenter: boolean; taps: { x: number; y: number }[]; pad: boolean };
type Finger = { kind: "stick" | "look"; x0: number; y0: number; x: number; y: number; at: number; far: number };
const REACH = 56;

export class Input {
  private readonly keys = new Set<string>(); private readonly fingers = new Map<number, Finger>();
  private lookX = 0; private lookY = 0; private pressed = { jump: false, glim: false, act: false, recenter: false }; private holds = new Set<string>(); private taps: { x: number; y: number }[] = []; private padBefore: boolean[] = []; private off: (() => void)[] = [];
  /** Snur sveipet opp/ned for den som vil ha det slik. */
  flipY = false;
  /** For tegningen av stikken: hvor den er, og hvor langt den er dyttet. */
  onStick: (s: { x: number; y: number; dx: number; dy: number } | null) => void = () => {};
  enabled = true;

  constructor(private readonly el: HTMLElement) {
    const on = <K extends keyof WindowEventMap>(t: EventTarget, type: K, f: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions) => { t.addEventListener(type, f as EventListener, o); this.off.push(() => t.removeEventListener(type, f as EventListener, o)); };
    on(window, "keydown", (e) => {
      if (!this.enabled || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement | null)?.tagName ?? "")) return;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
      if (!e.repeat) { if (e.code === "Space") this.pressed.jump = true; if (e.code === "KeyF" || e.code === "ShiftLeft") this.pressed.glim = true; if (e.code === "KeyE" || e.code === "Enter") this.pressed.act = true; if (e.code === "KeyC") this.pressed.recenter = true; }
      this.keys.add(e.code);
    });
    on(window, "keyup", (e) => { this.keys.delete(e.code); });
    on(window, "blur", () => this.reset());
    on(el, "pointerdown", (e) => {
      if (!this.enabled) return;
      try { el.setPointerCapture(e.pointerId); } catch { /* fingeren er allerede løftet */ }
      const touch = e.pointerType !== "mouse", stick = touch && e.clientX < window.innerWidth * 0.46 && ![...this.fingers.values()].some((f) => f.kind === "stick");
      this.fingers.set(e.pointerId, { kind: stick ? "stick" : "look", x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, at: performance.now(), far: 0 });
      if (stick) this.onStick({ x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
    });
    on(el, "pointermove", (e) => {
      const f = this.fingers.get(e.pointerId); if (!f) return;
      const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY; f.far = Math.max(f.far, Math.hypot(f.x - f.x0, f.y - f.y0));
      if (f.kind === "look") { const k = (e.pointerType === "mouse" ? 3.4 : 4.6) / Math.max(420, Math.min(window.innerWidth, 1100)); this.lookX += dx * k; this.lookY += (this.flipY ? 1 : -1) * dy * k * 0.72; }
      else {
        // Drar man lenger enn stikken rekker, følger den med – så snur han seg med en gang når tommelen snur.
        const d = Math.hypot(f.x - f.x0, f.y - f.y0); if (d > REACH) { f.x0 += ((f.x - f.x0) / d) * (d - REACH); f.y0 += ((f.y - f.y0) / d) * (d - REACH); }
        this.onStick({ x: f.x0, y: f.y0, dx: f.x - f.x0, dy: f.y - f.y0 });
      }
    });
    const up = (e: PointerEvent) => {
      const f = this.fingers.get(e.pointerId); if (!f) return;
      this.fingers.delete(e.pointerId); if (f.kind === "stick") this.onStick(null);
      if (e.type === "pointerup" && f.far < 12 && performance.now() - f.at < 320) this.taps.push({ x: e.clientX, y: e.clientY });
    };
    on(el, "pointerup", up); on(el, "pointercancel", up);
    on(el, "contextmenu", (e) => e.preventDefault());
  }
  /** Knappene på skjermen. */
  button(name: "jump" | "glim" | "act" | "recenter", down: boolean) { if (!this.enabled) return; if (down) { this.pressed[name] = true; this.holds.add(name); } else this.holds.delete(name); }
  reset() { this.keys.clear(); this.fingers.clear(); this.holds.clear(); this.lookX = this.lookY = 0; this.taps = []; this.pressed = { jump: false, glim: false, act: false, recenter: false }; this.onStick(null); }

  read(dt: number): Frame {
    const k = (...c: string[]) => (c.some((x) => this.keys.has(x)) ? 1 : 0);
    let right = k("KeyD", "ArrowRight") - k("KeyA", "ArrowLeft"), up = k("KeyW", "ArrowUp") - k("KeyS", "ArrowDown");
    for (const f of this.fingers.values()) if (f.kind === "stick") { const x = (f.x - f.x0) / REACH, y = (f.y - f.y0) / REACH, d = Math.hypot(x, y); if (d > 0.14) { const s = Math.min(1, (d - 0.14) / 0.72) / d; right += x * s; up -= y * s; } }
    this.lookX += (k("KeyX") - k("KeyZ")) * dt * 2.4;
    let pad = false, hold = this.keys.has("Space") || this.holds.has("jump");
    const g = typeof navigator !== "undefined" && navigator.getGamepads ? [...navigator.getGamepads()].find((x) => x?.connected && x.axes.length >= 2) : null;
    if (g) {
      const ax = (i: number) => { const v = g.axes[i] ?? 0; return Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84; }, b = (i: number) => !!g.buttons[i]?.pressed, was = this.padBefore, edge = (i: number) => b(i) && !was[i];
      const px = ax(0) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0), py = -ax(1) + (b(12) ? 1 : 0) - (b(13) ? 1 : 0); right += px; up += py;
      this.lookX += ax(2) * dt * 2.7; this.lookY += (this.flipY ? 1 : -1) * ax(3) * dt * 1.7; if (px || py || ax(2) || ax(3) || g.buttons.some((x) => x.pressed)) pad = true;
      if (edge(0) || edge(1)) this.pressed.jump = true; if (edge(2)) this.pressed.glim = true; if (edge(3) || edge(9)) this.pressed.act = true; if (edge(4) || edge(6) || edge(11)) this.pressed.recenter = true; hold ||= b(0) || b(1); this.padBefore = g.buttons.map((x) => x.pressed);
    }
    const l = Math.hypot(right, up); if (l > 1) { right /= l; up /= l; }
    const out: Frame = { right, up, lookX: this.lookX, lookY: this.lookY, ...this.pressed, hold: hold || this.pressed.jump, taps: this.taps, pad };
    this.lookX = this.lookY = 0; this.taps = []; this.pressed = { jump: false, glim: false, act: false, recenter: false };
    if (!this.enabled) return { ...out, right: 0, up: 0, lookX: 0, lookY: 0, jump: false, hold: false, glim: false, act: false, recenter: false, taps: [] };
    return out;
  }
  dispose() { this.off.forEach((f) => f()); this.fingers.clear(); }
}
