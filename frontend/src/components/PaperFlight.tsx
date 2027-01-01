import { useEffect, useRef, useState } from "react";
import { fitText } from "@/lib/fitText";

// What happens after "Send it": the little website folds into a paper plane,
// flies off, and the corner it leaves through fills the card with white and
// a handful of shapes.
const SHAPES = {
  // x, y (part of the card), width, height, radius, colour, tilt
  wide: [
    [0.1, 0.19, 128, 128, 64, "#f6b21a", 0],
    [0.305, 0.17, 176, 176, 46, "#1f52e0", -8],
    [0.53, 0.215, 112, 112, 56, "#f4763c", 0],
    [0.715, 0.13, 196, 112, 56, "#b8f51d", -8],
    [0.91, 0.255, 106, 106, 28, "#0a0a0a", 7],
  ],
  phone: [
    [0.2, 0.13, 82, 82, 41, "#f6b21a", 0],
    [0.6, 0.17, 112, 112, 30, "#1f52e0", -8],
    [0.27, 0.36, 72, 72, 36, "#f4763c", 0],
    [0.74, 0.4, 118, 70, 35, "#b8f51d", -8],
    [0.885, 0.275, 46, 46, 14, "#0a0a0a", 7],
  ],
} as const;

// Seconds since the message was accepted
const FOLD = 0.42;
const FLY = 1.6;
const SENT = 1.8;
const FLOOD = 2.65;
const SETTLED = 4.6;
const BACK = 0.55;

type P = [number, number];
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const part = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const inOut = (v: number) => (v < 0.5 ? 4 * v ** 3 : 1 - (-2 * v + 2) ** 3 / 2);
const out = (v: number) => 1 - (1 - v) ** 3;
const back = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : 1 + 2.4 * (v - 1) ** 3 + 1.4 * (v - 1) ** 2);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const between = (p: P, q: P, k: number): P => [mix(p[0], q[0], k), mix(p[1], q[1], k)];
const flip = (p: P): P => [p[0], -p[1]];
// p mirrored over the line u-v: what folding paper does to a corner
const fold = (p: P, u: P, v: P): P => {
  const dx = v[0] - u[0];
  const dy = v[1] - u[1];
  const l = ((p[0] - u[0]) * dx + (p[1] - u[1]) * dy) / (dx * dx + dy * dy);
  return [2 * (u[0] + l * dx) - p[0], 2 * (u[1] + l * dy) - p[1]];
};

// The sheet at time t, nose pointing right, centred on 0,0. A and B are half
// its length and half its width. The last pieces are on top.
function paper(t: number, A: number, B: number): { pts: P[]; fill: string }[] {
  const f1 = inOut(part(t, 0.45, 0.9)); // corners in
  const f2 = inOut(part(t, 0.82, 1.3)); // sides in
  const f3 = inOut(part(t, 1.25, 1.62)); // opens into a plane
  const wing = B * 0.34;
  const tip: P = [A, 0];
  const tail: P = [-A, -wing];
  if (f3 > 0) {
    const centre: P = [mix(-A, -A * 0.52, f3), mix(0, wing * 0.55, f3)];
    const left: P = [-A * mix(1, 0.86, f3), mix(-wing, -wing * 2.1, f3)];
    const right: P = [mix(-A, -A * 0.7, f3), mix(wing, wing * 1.9, f3)];
    const keel: P = [mix(-A, -A * 0.62, f3), mix(0, wing * 0.95, f3)];
    return [
      { pts: [tip, centre, keel], fill: "#8fa3d6" },
      { pts: [tip, centre, right], fill: "#c3d0f0" },
      { pts: [tip, left, centre], fill: "#ffffff" },
    ];
  }
  const knee: P = [A - Math.min(B, A * 1.2), -B];
  const corner: P = [A, -B];
  const end: P = [-A, -B];
  const c = between(corner, fold(corner, tip, knee), f1);
  const k = between(knee, fold(knee, tip, tail), f2);
  const e = between(end, fold(end, tip, tail), f2);
  const pieces = [{ pts: [tip, tail, flip(tail)], fill: "#ffffff" }];
  for (const far of [false, true]) {
    const side = (pts: P[]) => (far ? pts.map(flip) : pts);
    pieces.push({ pts: side([tip, k, e, tail]), fill: f2 > 0.45 ? (far ? "#c9d6f5" : "#e0e9ff") : "#ffffff" });
    if (f2 < 0.5) pieces.push({ pts: side([tip, knee, c]), fill: f1 > 0.5 ? (far ? "#cfdcfa" : "#dfe8ff") : "#ffffff" });
  }
  return pieces;
}

interface Props {
  state: "idle" | "fly" | "back";
  still: boolean; // reduced motion: go straight to the end
  wide: boolean;
  name: string;
  email: string;
  card: React.RefObject<HTMLDivElement | null>;
  page: React.RefObject<HTMLDivElement | null>; // the website that folds
  onAgain: () => void;
  onBack: () => void; // the card is clear again
}

export default function PaperFlight({ state, still, wide, name, email, card, page, onAgain, onBack }: Props) {
  const white = useRef<HTMLDivElement>(null);
  const shapes = useRef<HTMLDivElement>(null);
  const plane = useRef<SVGGElement>(null);
  const trail = useRef<SVGPolylineElement>(null);
  const again = useRef<HTMLButtonElement>(null);
  const [shown, setShown] = useState(false);
  const [title, setTitle] = useState(90);
  const done = useRef(onBack);
  done.current = onBack;

  // "Sent, Asha." as large as the card allows
  useEffect(() => {
    const el = card.current;
    if (!el || state === "idle") return;
    const fit = () => {
      const w = el.clientWidth - (wide ? 104 : 40);
      const words = name.split(" ");
      // Phones: "Sent," on one line and the name below it
      const longest = words.reduce((a, b) => (b.length > a.length ? b : a), "Sent,");
      setTitle(
        wide
          ? fitText(`Sent, ${name}.`, { width: w, height: Math.min(300, window.innerHeight * 0.3), max: 236, min: 56, leading: 1 })
          : fitText(`${longest}.`, { width: w, height: 999, max: w > 500 ? 150 : 92, min: 36 }),
      );
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [card, name, state, wide]);

  useEffect(() => {
    const el = card.current;
    const site = page.current;
    if (state === "idle" || !el || !site || !white.current || !shapes.current || !plane.current || !trail.current) return;
    const flood = white.current;
    const dots = Array.from(shapes.current.children) as HTMLElement[];
    const pieces = Array.from(plane.current.children) as SVGPolygonElement[];
    const line = trail.current;
    const leaving = Array.from(el.querySelectorAll<HTMLElement>("[data-leave]"));
    const heading = el.querySelector<HTMLElement>("[data-heading]");
    const inside = site.firstElementChild as HTMLElement;
    const spots = SHAPES[wide ? "wide" : "phone"];
    const closing = state === "back";
    let t = still ? SETTLED + 1 : 0;
    let start: { x: number; y: number; w: number; h: number } | null = null;
    let raf = 0;
    let last = 0;
    let visible = true;

    const restore = () => {
      for (const n of [...leaving, site, inside, heading, el]) n?.removeAttribute("style");
    };
    const clear = () => {
      restore();
      flood.style.visibility = "hidden";
      plane.current!.style.visibility = "hidden";
      line.style.opacity = "0";
      for (const d of dots) d.style.visibility = "hidden";
    };

    const drawEnding = (flow: number, when: number) => {
      const cw = el.clientWidth;
      const ch = el.clientHeight;
      const exit: P = wide ? [cw * 0.93, -20] : [cw * 0.95, 40];
      flood.style.visibility = flow > 0 ? "visible" : "hidden";
      flood.style.clipPath = flow >= 1 ? "none" : `circle(${Math.hypot(cw, ch) * 1.08 * flow}px at ${exit[0]}px ${exit[1]}px)`;
      const grow = wide ? Math.min(1.15, cw / 1412) : Math.min(1.7, cw / 374);
      spots.forEach(([px, py, w, h, , , tilt], i) => {
        const d = FLOOD + 0.13 + (spots.length - 1 - i) * 0.07;
        const k = part(when, d, d + 0.95);
        const e = out(k);
        const land = k >= 1 ? 1 : 1 + 1.1 * (k - 1) ** 3 + 0.1 * (k - 1) ** 2;
        const drift = still ? 0 : part(when, d + 0.7, d + 1.6);
        const bob = Math.sin((when - d) * 1.9 + i * 1.3) * (wide ? 10 : 6) * drift;
        const sway = Math.sin((when - d) * 1.3 + i * 2) * 5 * drift;
        const x = mix(exit[0], px * cw, e) - w / 2;
        const y = mix(exit[1] - 60, py * ch, land) + Math.sin(k * Math.PI) * (wide ? 120 : 70) - h / 2 + bob;
        const size = back(part(when, d, d + 0.5)) * grow * (closing ? flow : 1);
        const squash = Math.sin(part(when, d + 0.72, d + 1.15) * Math.PI) * 0.09;
        const turn = tilt + sway + (1 - e) * (i % 2 ? -220 : 220);
        const s = dots[i].style;
        s.visibility = k > 0 ? "visible" : "hidden";
        s.transform = `translate3d(${x}px,${y}px,0) rotate(${turn}deg) scale(${size * (1 + squash)},${size * (1 - squash)})`;
      });
    };

    const draw = () => {
      const away = inOut(part(t, 0, 0.45));
      for (const n of leaving) {
        n.style.transform = `translateY(${-away * 60}px)`;
        n.style.opacity = String(1 - away);
      }
      inside.style.opacity = String(1 - part(t, 0.12, 0.4));
      site.style.transform = `scale(${1 - 0.1 * out(part(t, 0, 0.35))})`;
      site.style.borderRadius = `${mix(wide ? 30 : 22, 2, part(t, 0.2, FOLD))}px`;
      const folding = t >= FOLD;
      site.style.visibility = folding ? "hidden" : "visible";
      if (heading) heading.style.opacity = String(1 - part(t, FLOOD, FLOOD + 0.25));

      const fly = part(t, FLY, FLY + 1.2);
      const showPlane = folding && fly < 1;
      plane.current!.style.visibility = showPlane ? "visible" : "hidden";
      if (folding && !start) {
        const a = el.getBoundingClientRect();
        const b = site.getBoundingClientRect();
        start = { x: b.left - a.left + b.width / 2, y: b.top - a.top + b.height / 2, w: b.width, h: b.height };
      }
      if (start && (showPlane || t < FLY + 1.8)) {
        const { x: cx, y: cy, w, h } = start;
        const tall = h > w;
        const kx = wide ? el.clientWidth / 1412 : el.clientWidth / 374;
        const at = (v: number): P => {
          const u = v * v * (3 - 2 * v);
          return wide
            ? [cx - Math.sin(u * Math.PI) * 430 * kx + u * u * 620 * kx, cy + Math.sin(u * Math.PI * 0.9) * 160 - u ** 2.2 * 860]
            : [cx - Math.sin(u * Math.PI * 1.25) * 95 * kx + u * 260 * kx, cy + Math.sin(u * Math.PI) * 150 - u * u * 620];
        };
        const here = at(fly);
        const a = at(Math.max(0, fly - 0.012));
        const b = at(Math.min(1, fly + 0.012));
        const from = tall ? -Math.PI / 2 : 0;
        let to = Math.atan2(b[1] - a[1], b[0] - a[0]);
        while (to - from > Math.PI) to -= 2 * Math.PI;
        while (to - from < -Math.PI) to += 2 * Math.PI;
        const angle = mix(from, to, inOut(part(t, 1.3, 1.75)));
        const small = mix(1, wide ? 0.5 : 0.62, inOut(part(t, 1.25, 1.62))) * mix(1, 0.6, fly);
        const cos = Math.cos(angle) * small;
        const sin = Math.sin(angle) * small;
        const list = paper(t, Math.max(w, h) / 2, Math.min(w, h) / 2);
        pieces.forEach((p, i) => {
          const piece = list[i];
          if (!piece) return p.setAttribute("points", "");
          p.setAttribute(
            "points",
            piece.pts.map(([x, y]) => `${(here[0] + x * cos - y * sin).toFixed(1)},${(here[1] + x * sin + y * cos).toFixed(1)}`).join(" "),
          );
          p.setAttribute("fill", piece.fill);
          p.setAttribute("stroke", piece.fill);
        });
        if (fly > 0) {
          const dotsOnPath: string[] = [];
          for (let i = 0; i <= 60; i++) dotsOnPath.push(at((fly * i) / 60).map((v) => v.toFixed(1)).join(","));
          line.setAttribute("points", dotsOnPath.join(" "));
        }
        line.style.opacity = String(fly > 0 ? 0.75 * (1 - part(t, 2.7, 3.2)) : 0);
      } else line.style.opacity = "0";

      if (t >= SENT) setShown(true);
      drawEnding(inOut(part(t, FLOOD, FLOOD + 0.8)), t);
    };

    const frame = (now: number) => {
      raf = 0;
      t += last ? Math.min(now - last, 50) / 1000 : 0.016;
      last = now;
      if (closing) {
        // White shrinks back into the corner and the letter returns
        drawEnding(1 - inOut(part(t, 0, BACK)), SETTLED + 9);
        if (t >= BACK) {
          clear();
          done.current();
          return;
        }
      } else draw();
      if (visible || t < SETTLED) raf = requestAnimationFrame(frame);
    };

    if (closing) {
      setShown(false);
      restore(); // the letter is ready underneath the white
      if (still) {
        clear();
        done.current();
        return;
      }
    } else if (still) {
      draw();
      return;
    }
    raf = requestAnimationFrame(frame);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    });
    io.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [state, still, wide, card, page]);

  // Keyboard users land on the one thing left to press.
  useEffect(() => {
    if (shown && state === "fly") again.current?.focus({ preventScroll: true });
  }, [shown, state]);

  const spots = SHAPES[wide ? "wide" : "phone"];
  return (
    <>
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]" aria-hidden="true">
        <div ref={white} className="invisible absolute inset-0 bg-white" />
        <div ref={shapes}>
          {spots.map(([, , w, h, r, color], i) => (
            <div key={i} className="invisible absolute left-0 top-0" style={{ width: w, height: h, borderRadius: r, background: color }} />
          ))}
        </div>
      </div>

      {state !== "idle" && (
        <div className={`flight-end ${shown ? "is-on" : ""} ${still ? "is-still" : ""}`}>
          <p className="flight-title" style={{ fontSize: title }}>
            <span>
              Sent, {!wide && <br />}
              {name}.
            </span>
          </p>
          <div className="flight-note">
            <p role="status">{shown && `We'll write back to ${email} within 24 hours.`}</p>
            <button ref={again} type="button" onClick={onAgain} tabIndex={shown ? 0 : -1} className="interactive">
              Write another
            </button>
          </div>
        </div>
      )}

      <svg className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-visible" aria-hidden="true">
        <polyline
          ref={trail}
          fill="none"
          stroke="#0a0a0a"
          strokeWidth={wide ? 3.5 : 2.5}
          strokeLinecap="round"
          strokeDasharray={wide ? "2 14" : "2 10"}
          style={{ opacity: 0 }}
        />
        <g ref={plane} strokeWidth={1.5} strokeLinejoin="round" style={{ visibility: "hidden" }}>
          {[0, 1, 2, 3, 4].map((i) => (
            <polygon key={i} />
          ))}
        </g>
      </svg>
    </>
  );
}
