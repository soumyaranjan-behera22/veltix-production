import { memo, useEffect, useRef, type ReactNode } from "react";

// A stack of cards that is moved directly by the page's scroll. The card in
// front slides away while the ones behind step forward, exactly as far as the
// page has moved. Only transform and opacity change, so nothing is painted
// again while scrolling.

interface Props {
  cards: ReactNode[];
  /** Where the stack should be: 0 = first card in front, 1.5 = halfway from the second to the third. */
  position: () => number;
  /** Tells the deck that position() has changed. */
  subscribe: (wake: () => void) => () => void;
  wide: boolean;
  still: boolean;
  onPick: (index: number) => void;
}

const W = 560;
const H = 400;
const VISIBLE = 4;
const SKEW = 4;
const LENS = 900;
const RADIUS = 26;
const FOLLOW = 70; // ms; evens out jumpy touch scrolling without feeling late

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function ScrollDeck({ cards, position, subscribe, wide, still, onPick }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const slots = useRef<(HTMLDivElement | null)[]>([]);
  const shades = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const n = cards.length;
    const dx = wide ? 44 : 14;
    const dy = wide ? 46 : 40;
    const dz = wide ? 70 : 60;
    const depth = (q: number) => LENS / (LENS + q * dz);

    // The space the whole stack needs, so it can be fitted and centred.
    const slope = (Math.tan((SKEW * Math.PI) / 180) * W) / 2;
    const back = VISIBLE - 1;
    const right = Math.max(W / 2, (back * dx + W / 2) * depth(back));
    const top = Math.max(H / 2 + slope, (back * dy + H / 2 + slope) * depth(back));
    const bottom = H / 2 + slope;
    const pad = 24;

    let fit = 1;
    let cx = 0;
    let cy = 0;
    let away = 0;
    let raf = 0;
    let last = 0;
    let at = position();
    const written: string[] = [];

    const draw = () => {
      for (let i = 0; i < n; i++) {
        const slot = slots.current[i];
        const shade = shades.current[i];
        if (!slot || !shade) continue;
        // 0 = in front, 1..3 = behind it, -1..0 = leaving. Once a card has left,
        // it joins the back of the stack again, out of sight.
        let q = i - at;
        if (q <= -1) q += n;
        let x = 0;
        let y = 0;
        let s = 1;
        let turn = 0;
        let alpha = 1;
        if (q < 0) {
          // Phones: flicked off to the left, so the list below stays clear. Desktop: drops down.
          if (wide) y = -q * away;
          else {
            x = q * away;
            turn = q * 9;
          }
        } else {
          s = depth(q);
          x = q * dx * s;
          y = -q * dy * s;
          alpha = clamp(VISIBLE - q, 0, 1);
        }
        const css = `translate3d(${(cx + x * fit).toFixed(2)}px, ${(cy + y * fit).toFixed(2)}px, 0) rotate(${turn.toFixed(2)}deg) skewY(${SKEW}deg) scale(${(s * fit).toFixed(4)})`;
        const key = css + alpha.toFixed(3);
        if (written[i] === key) continue;
        written[i] = key;
        slot.style.transform = css;
        slot.style.opacity = alpha.toFixed(3);
        slot.style.visibility = alpha < 0.004 ? "hidden" : "visible";
        slot.style.zIndex = String(q < 0 ? 20 : 10 - Math.round(q));
        shade.style.opacity = (0.465 * clamp(q / back, 0, 1)).toFixed(3);
      }
    };

    const frame = (now: number) => {
      const ms = last ? Math.min(now - last, 50) : 16;
      last = now;
      const goal = position();
      at += (goal - at) * (still ? 1 : 1 - Math.exp(-ms / FOLLOW));
      const done = Math.abs(goal - at) < 0.0006;
      if (done) at = goal;
      draw();
      raf = done ? 0 : requestAnimationFrame(frame);
      if (done) last = 0;
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      fit = Math.min(1, w / (W / 2 + right + pad * 2), h / (top + bottom + pad * 2));
      cx = w / 2 - ((right - W / 2) / 2) * fit - W / 2;
      cy = h / 2 + ((top - bottom) / 2) * fit - H / 2;
      // Far enough to be off the screen, whatever its size
      away = wide ? (window.innerHeight * 0.5) / fit + H * 0.75 : (w / 2 + 40) / fit + W * 0.6;
      written.length = 0;
      draw();
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const off = subscribe(wake);
    wake();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      off();
    };
  }, [cards, position, subscribe, wide, still]);

  return (
    <div ref={root} className="relative h-full w-full">
      {cards.map((card, i) => (
        <div
          key={i}
          ref={(el) => {
            slots.current[i] = el;
          }}
          onClick={() => onPick(i)}
          className="absolute left-0 top-0 cursor-pointer select-none [backface-visibility:hidden] [will-change:transform,opacity]"
          style={{ width: W, height: H, borderRadius: RADIUS, boxShadow: "0 24px 44px -20px rgba(0,0,0,0.75)" }}
        >
          {/* The picture of the card, painted once */}
          <div className="h-full w-full overflow-hidden" style={{ borderRadius: RADIUS }}>
            {card}
          </div>
          <span className="pointer-events-none absolute inset-0" aria-hidden="true" style={{ borderRadius: RADIUS, boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.07), inset 0 1px 0 rgba(255,255,255,0.12)" }} />
          <span
            ref={(el) => {
              shades.current[i] = el;
            }}
            className="pointer-events-none absolute inset-0 bg-[#100e15] opacity-0 [will-change:opacity]"
            aria-hidden="true"
            style={{ borderRadius: RADIUS }}
          />
        </div>
      ))}
    </div>
  );
}

export default memo(ScrollDeck);
