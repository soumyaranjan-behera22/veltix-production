import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useReducedMotion } from "framer-motion";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./PromiseReceipt.css";

// The promises come out of a printer like a bill, one line at a time, as the
// page scrolls. When the paper is out it is cut, signed and stamped.
// It prints once: scrolling back up never pulls the paper in again. A refresh
// of the page starts it over.

export interface PromiseItem {
  title: string;
  detail: string;
  /** One word for the right side of the bill. */
  word: string;
}

const GEIST = { fontFamily: "Geist, sans-serif", "--app-font-display": "Geist, sans-serif" } as CSSProperties;

// The signature, stroke by stroke in the order a hand would write it.
// The two numbers: when a stroke starts and how long it takes, as parts of the whole.
const SIGNATURE: [string, number, number][] = [
  ["M8 22 C14 40 20 56 26 60 C30 48 36 30 46 18 C44 40 52 46 60 38 C66 30 58 26 54 34 C50 44 60 54 72 46 C82 36 88 14 84 10 C78 8 76 40 82 52 C86 58 94 54 98 46 C102 38 104 30 106 24", 0, 0.45],
  ["M106 24 C104 40 104 52 112 54 C118 54 122 48 124 44 C126 40 128 48 130 52 C132 56 138 52 140 46", 0.45, 0.16],
  ["M100 34 L116 32", 0.63, 0.05],
  ["M128 34 L128.1 34", 0.69, 0.01], // the dot on the i
  ["M142 40 C150 48 156 54 162 58", 0.72, 0.06],
  ["M162 40 C154 46 148 52 142 60", 0.79, 0.06],
  ["M20 70 C80 64 140 64 200 60", 0.87, 0.13],
];

// Scroll: the paper is fully out after this part of the section
const FROM = 0.02;
const TO = 0.88;
// Seconds after that: cut, sign, stamp
const CUT = [0.05, 0.45];
const SIGN = [0.3, 1.15];
const STAMP = [1.2, 1.34];
const END = 2.2;

/** The parts of the smooth scroll used here. */
interface Smooth {
  isScrolling: boolean | "smooth" | "native";
  targetScroll: number;
  animatedScroll: number;
  resize: () => void;
  scrollTo: (y: number, o?: object) => void;
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const part = (v: number, [a, b]: number[]) => clamp((v - a) / (b - a));
const inOut = (v: number) => (v < 0.5 ? 4 * v ** 3 : 1 - (-2 * v + 2) ** 3 / 2);
const out = (v: number) => 1 - (1 - v) ** 3;

/** The torn zigzag edge, on top and, once it is cut, at the bottom too. */
function zigzag(w: number, h: number, bottom: boolean) {
  const teeth = Math.round(w / (w > 450 ? 18 : 13));
  const step = w / teeth / 2;
  const points: string[] = [];
  for (let i = 0; i <= teeth * 2; i++) points.push(`${(i * step).toFixed(1)}px ${i % 2 ? 0 : 7}px`);
  if (bottom) for (let i = teeth * 2; i >= 0; i--) points.push(`${(i * step).toFixed(1)}px ${i % 2 ? h : h - 7}px`);
  else points.push(`${w}px ${h}px`, `0px ${h}px`);
  return `polygon(${points.join(",")})`;
}

export default function PromiseReceipt({ items, lead }: { items: PromiseItem[]; lead: string }) {
  const still = !!useReducedMotion();
  const [wide, setWide] = useState(() => window.matchMedia("(min-width: 768px)").matches);
  const track = useRef<HTMLDivElement>(null);
  const space = useRef<HTMLDivElement>(null);
  const mover = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const strokes = useRef<(SVGPathElement | null)[]>([]);
  const stamp = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLSpanElement>(null);
  const status = useRef<HTMLSpanElement>(null);
  const replay = useRef(() => {});

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const update = () => setWide(mq.matches);
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const el = track.current;
    const room = space.current;
    const sheet = paper.current;
    const move = mover.current;
    if (!el || !room || !sheet || !move) return;
    let full = 1; // height of the whole bill
    let scale = 1;
    let stops: number[] = [0, 1];
    let at = -1; // how much is printed, 0..1
    let most = 0; // the furthest the scroll has brought it
    let folded = false; // printed, and no longer holding the page
    let after = still ? END : 0; // seconds since the paper was all out
    let raf = 0;
    let last = 0;
    let visible = false;
    let clipped = "";
    let said = "";

    // The paper waits a moment after every line, like a real printer
    const fed = (p: number) => {
      const n = stops.length - 1;
      const u = p * n;
      const k = Math.min(n - 1, Math.floor(u));
      return stops[k] + (stops[k + 1] - stops[k]) * inOut(clamp((u - k) * 1.3));
    };
    const draw = (feeding: boolean) => {
      const done = at >= 1;
      const cut = out(part(after, CUT));
      const loose = Math.max(0, after - CUT[0]);
      const sway = cut * (1 + Math.exp(-4 * loose) * Math.cos(9 * loose) * 0.7);
      const hit = after > STAMP[1] ? Math.exp(-9 * (after - STAMP[1])) * Math.sin(46 * (after - STAMP[1])) : 0;
      const shake = feeding ? (Math.random() - 0.5) * 0.9 : 0;
      const y = (full - fed(at)) * scale - (wide ? 16 : 8) * cut + hit * 5;
      move.style.transform = `translate3d(${shake.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)}) rotate(${(-(wide ? 2.6 : 1.6) * sway).toFixed(3)}deg)`;
      const key = `${sheet.offsetWidth}|${full}|${cut > 0}`;
      if (key !== clipped) sheet.style.clipPath = zigzag(sheet.offsetWidth, full, cut > 0);
      clipped = key;
      const sign = part(after, SIGN);
      strokes.current.forEach((path, i) => {
        if (!path) return;
        const [, from, length] = SIGNATURE[i];
        path.style.strokeDashoffset = String(1 - part(sign, [from, from + length]));
        path.style.opacity = sign > from ? "1" : "0";
      });
      const down = part(after, STAMP);
      if (stamp.current) {
        stamp.current.style.opacity = down ? "1" : "0";
        stamp.current.style.transform = `rotate(-12deg) scale(${(1 + 1.3 * (1 - down) ** 1.5).toFixed(3)})`;
      }
      const word = done ? "Signed" : at > 0.002 ? "Printing" : "Ready";
      if (word !== said && status.current && light.current) {
        status.current.textContent = said = word;
        light.current.style.background = done ? "#b8f51d" : word === "Printing" ? "#f6b21a" : "#55565c";
      }
    };

    const frame = (now: number) => {
      raf = 0;
      const ms = last ? Math.min(now - last, 50) : 16;
      last = now;
      const box = el.getBoundingClientRect();
      most = still ? 1 : Math.max(most, folded ? 1 : part(-box.top / Math.max(1, box.height - window.innerHeight), [FROM, TO]));
      const goal = most;
      const before = at;
      at = at < 0 ? goal : at + (goal - at) * (1 - Math.exp(-ms / 80));
      if (Math.abs(goal - at) < 0.0008) at = goal;
      if (at >= 1) after = Math.min(END, after + ms / 1000);
      draw(Math.abs(at - before) > 0.0004 && at < 1);
      if (at >= 1 && !folded) {
        if (!touching && performance.now() - wheeled < 250) fold();
        else if (before < 1) settle();
      }
      if (at !== goal || (at >= 1 && after < END)) raf = requestAnimationFrame(frame);
      else last = 0;
    };
    const wake = () => {
      if (!raf && visible) raf = requestAnimationFrame(frame);
    };
    const measure = () => {
      full = sheet.offsetHeight;
      const lines = [...sheet.children] as HTMLElement[];
      const ends = lines.map((line) => line.offsetTop + line.offsetHeight);
      stops = [0, ...ends.slice(0, -1), full];
      // On short screens the paper simply runs on past the heading
      scale = Math.max(wide ? 0.62 : 0.84, Math.min(1, room.clientHeight / full));
      move.style.height = `${full}px`;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
    };
    replay.current = () => {
      if (at < 1 || after < END) return;
      after = CUT[1];
      wake();
    };
    // Once printed there is nothing left to scroll through, so the section goes
    // back to one screen and lets the page go, up and down. What is on screen
    // stays exactly where it is: the page is moved by the same amount at once.
    const fold = () => {
      if (folded || still || at < 1) return;
      folded = true;
      const html = document.documentElement;
      const lenis = (window as unknown as { lenis?: Smooth }).lenis;
      const glide = lenis ? lenis.targetScroll - lenis.animatedScroll : 0; // still to go from the last turn of the wheel
      const above = -el.getBoundingClientRect().top;
      const height = el.offsetHeight;
      const from = window.scrollY; // read first: near the end of the page the browser moves it by itself
      html.style.overflowAnchor = "none";
      el.style.height = "auto";
      const y = from - clamp(above, 0, height - el.offsetHeight);
      window.scrollTo({ top: y, behavior: "instant" });
      if (lenis) {
        lenis.resize();
        lenis.scrollTo(y, { immediate: true, force: true });
        if (Math.abs(glide) > 2) lenis.scrollTo(y + glide, { lerp: 0.08 });
      }
      requestAnimationFrame(() => (html.style.overflowAnchor = ""));
      ScrollTrigger.refresh(true);
    };
    // With a mouse wheel that can happen in the middle of a scroll. A finger must
    // be off the screen and the page at rest, or phones would lose the swipe.
    let rest = 0;
    let touching = false;
    let wheeled = -1000;
    const settle = () => {
      if (folded) return;
      clearTimeout(rest);
      rest = window.setTimeout(() => {
        if (touching) return;
        // A menu link is still on its way to another section: let it arrive first
        const lenis = (window as unknown as { lenis?: Smooth }).lenis;
        if (lenis?.isScrolling === "smooth") settle();
        else fold();
      }, 110);
    };
    const wheel = () => {
      wheeled = performance.now();
    };
    const touch = (e: TouchEvent) => {
      touching = e.touches.length > 0;
      settle();
    };
    const onScroll = () => {
      wake();
      settle();
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      wake();
    });
    io.observe(el);
    const ro = new ResizeObserver(measure);
    ro.observe(sheet);
    ro.observe(room);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("wheel", wheel, { passive: true });
    window.addEventListener("touchstart", touch, { passive: true });
    window.addEventListener("touchend", touch, { passive: true });
    window.addEventListener("touchcancel", touch, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      clearTimeout(rest);
      el.style.height = "";
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("wheel", wheel);
      window.removeEventListener("touchstart", touch);
      window.removeEventListener("touchend", touch);
      window.removeEventListener("touchcancel", touch);
    };
  }, [still, wide]);

  return (
    <div ref={track} className={`relative ${still ? "" : "h-[267svh]"}`} style={GEIST}>
      <div className={`h-[100svh] min-h-[500px] px-2 pb-2 pt-[70px] lg:px-3.5 lg:pb-3.5 lg:pt-[92px] ${still ? "" : "sticky top-0"}`}>
        <div className="relative flex h-full flex-col overflow-hidden rounded-[34px] bg-[#ff6f3c] text-[#0a0a0a] lg:flex-row lg:rounded-[44px]">
          <div className="shrink-0 px-5 pt-6 lg:flex lg:w-[42%] lg:flex-col lg:justify-between lg:pb-12 lg:pl-12 lg:pr-0 lg:pt-11">
            <h2 className="font-display text-[clamp(32px,10.3vw,60px)] font-semibold leading-[0.95] tracking-[-0.055em] lg:text-[clamp(56px,min(7vw,13svh),124px)]">
              Promises <br className="hidden lg:block" />
              you can <br />
              hold us to.
            </h2>
            <p className="hidden max-w-[36ch] text-[clamp(16px,1.3vw,20px)] font-medium leading-[1.45] tracking-[-0.01em] lg:block">{lead}</p>
          </div>

          <div className="relative min-h-0 flex-1">
            {/* Room for the paper above the printer */}
            <div ref={space} className="absolute inset-x-0 bottom-[62px] top-4 md:bottom-[80px] md:top-[46px]" />
            <div ref={mover} className="absolute bottom-[54px] left-1/2 -ml-[calc(min(326px,100vw_-_48px)/2)] w-[min(326px,calc(100vw_-_48px))] origin-bottom [will-change:transform] md:bottom-[80px] md:-ml-[300px] md:w-[600px]">
              <div className="[filter:drop-shadow(0_24px_22px_rgba(90,20,0,0.34))]">
                <div ref={paper} className="receipt relative cursor-pointer" onClick={() => replay.current()}>
                  <div className="receipt-head">
                    VELTIX <span>For every client</span>
                  </div>
                  {items.map((item) => (
                    <div key={item.title} className="receipt-row">
                      <div>
                        <h3 className="font-display">{item.title}</h3>
                        <p>{item.detail}</p>
                      </div>
                      <b aria-hidden="true">{item.word}</b>
                    </div>
                  ))}
                  <div className="receipt-total">
                    <p>
                      Surprise
                      <br />
                      charges
                    </p>
                    <b>₹0</b>
                  </div>
                  <div className="receipt-sign">
                    <svg viewBox="0 0 220 80" role="img" aria-label="Signed, Veltix">
                      {SIGNATURE.map(([d], i) => (
                        <path
                          key={d}
                          ref={(p) => {
                            strokes.current[i] = p;
                          }}
                          d={d}
                          pathLength={1}
                          strokeDasharray="1"
                          style={{ strokeDashoffset: 1, opacity: 0 }}
                          fill="none"
                          stroke="#0a0a0a"
                          strokeWidth="2.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      ))}
                    </svg>
                    <div ref={stamp} className="receipt-stamp" style={{ opacity: 0 }} aria-hidden="true">
                      In
                      <br />
                      writing
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* The printer */}
            <div
              aria-hidden="true"
              className="absolute -bottom-10 left-1/2 h-[106px] w-[min(350px,calc(100vw_-_26px))] -translate-x-1/2 rounded-[22px] bg-[#0a0a0a] shadow-[0_-18px_30px_-12px_rgba(90,20,0,0.35)] md:h-[132px] md:w-[min(690px,92%)] md:rounded-[28px]"
            >
              <span className="absolute inset-x-[5%] top-[11px] h-[7px] rounded bg-[#2b2b2e]" />
              <span className="absolute inset-x-6 top-[31px] flex items-center justify-between md:inset-x-[34px] md:top-[43px]">
                <span ref={status} className="text-[14px] font-semibold tracking-[-0.04em] text-white md:text-[17px]" style={{ fontFamily: "'Geist Mono', monospace" }}>
                  Ready
                </span>
                <span ref={light} className="h-3 w-3 rounded-full bg-[#55565c] transition-colors" />
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
