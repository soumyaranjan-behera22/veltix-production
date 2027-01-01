import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { ART } from "@/components/posterArt";

// "How we work": three posters whose big word does what it says.
// Phones: the posters slide over each other as you scroll.
// Desktop: the section stays put while scrolling opens one poster after another.
const POSTERS = [
  {
    word: "CRAFT" as const,
    title: "Obsessive craft",
    desc: "Every micro-interaction is considered. We don't stop when it works; we stop when it feels right.",
    bg: "radial-gradient(ellipse 75% 85% at 62% 42%, #4f8cff 0, #3a74f5 45%, #1f52e0 100%)",
    ink: "#fff",
  },
  {
    word: "SPEED" as const,
    title: "Performance first",
    desc: "Speed is a feature. We build lightweight sites that rank higher and convert better.",
    bg: "#f3f4f6",
    ink: "#0a0a0a",
  },
  {
    word: "CLICK" as const,
    title: "Conversion driven",
    desc: "Beauty without function is art. We design every page to guide visitors to one clear action.",
    bg: "#b8f51d",
    ink: "#0a0a0a",
  },
];
const N = POSTERS.length;
const GEIST = { fontFamily: "Geist, sans-serif", "--app-font-display": "Geist, sans-serif" } as React.CSSProperties;

// Desktop
const STRIP = 150; // width of a closed poster
const GAP = 12;
const CHANGE = 0.72; // part of a step in which the posters are moving
// Phones
const TOP = 70; // where a poster stops, just below the menu

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (v: number) => v * v * (3 - 2 * v);

/** The big word. It plays when its poster comes to the front and rewinds when it leaves. */
function Word({ word, on, still, replay }: { word: keyof typeof ART; on: boolean; still: boolean; replay: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const space = useRef<HTMLDivElement>(null);
  const api = useRef<{ play: (on: boolean) => void; restart: () => void } | null>(null);

  useEffect(() => {
    const c = canvas.current;
    const box = space.current;
    const card = c?.parentElement;
    const g = c?.getContext("2d");
    if (!c || !box || !card || !g) return;
    const art = ART[word];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let at = { x: 0, y: 0, w: 0, h: 0 };
    let t = still ? art.end : 0;
    let idle = 0;
    let going = false;
    let raf = 0;
    let last = 0;
    let odd = false;

    const draw = () => {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, c.width, c.height);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (at.w > 0 && at.h > 0) art.draw(g, at.x, at.y, at.w, at.h, t, idle);
    };
    const measure = () => {
      const w = card.offsetWidth;
      const h = box.offsetTop + box.offsetHeight + 64; // the word, its guides and the pointer
      if (!w || !box.offsetHeight) return;
      c.style.height = `${h}px`;
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      at = { x: box.offsetLeft, y: box.offsetTop, w: box.offsetWidth, h: box.offsetHeight };
      draw();
    };
    const frame = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(now - last, 50) / 1000 : 0.016;
      last = now;
      if (going && t < art.end) t = Math.min(art.end, t + dt);
      else if (going) idle += dt;
      else {
        t = Math.max(0, t - dt * 2.4);
        idle = 0;
      }
      // The quiet loop after the first move only needs every second frame.
      odd = !odd;
      if (!idle || !art.calm || odd) draw();
      if (going ? t < art.end || art.loops : t > 0) raf = requestAnimationFrame(frame);
      else last = 0;
    };
    const wake = () => {
      if (!raf && !still) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    };
    api.current = {
      play: (v) => {
        going = v;
        wake();
      },
      restart: () => {
        t = 0;
        idle = 0;
        wake();
      },
    };
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    measure();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      api.current = null;
    };
  }, [word, still]);

  useEffect(() => api.current?.play(on), [on, word, still]);
  useEffect(() => {
    if (replay) api.current?.restart();
  }, [replay]);

  return (
    <>
      <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute left-0 top-0 w-full" />
      <div ref={space} className="min-h-0 flex-1" />
    </>
  );
}

export default function Principles() {
  const still = !!useReducedMotion();
  const [wide, setWide] = useState(() => window.matchMedia("(min-width: 1024px)").matches);
  const [active, setActive] = useState(-1); // -1 = the section is not on screen
  const [replay, setReplay] = useState([0, 0, 0]);
  const track = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  const texts = useRef<(HTMLDivElement | null)[]>([]);
  const pinned = wide && !still;

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setWide(mq.matches);
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el || still) return;
    let raf = 0;
    let last = 0;
    let at = -1; // where the row of posters is now, 0..2
    let current = -2;
    let near = false;
    let full = 0;
    const tell = (i: number) => {
      if (i !== current) setActive((current = i));
    };

    const placeRow = (box: DOMRect, vh: number, ms: number) => {
      const p = clamp(-box.top / Math.max(1, box.height - vh));
      let goal = 0;
      for (let k = 1; k < N; k++) goal += smooth(clamp((p * N - k) / CHANGE + 0.5));
      at = at < 0 ? goal : at + (goal - at) * (1 - Math.exp(-ms / 70));
      if (Math.abs(goal - at) < 0.0006) at = goal;
      let x = 0;
      cards.current.forEach((card, i) => {
        if (!card) return;
        const open = clamp(1 - Math.abs(i - at));
        const w = STRIP + (full - STRIP) * open;
        card.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
        card.style.width = `${w.toFixed(2)}px`;
        const text = texts.current[i];
        if (text) text.style.opacity = clamp(open * 2.2 - 1.2).toFixed(3);
        x += w + GAP;
      });
      const inView = box.top < vh * 0.45 && box.bottom > vh * 0.55;
      tell(inView ? Math.min(N - 1, Math.floor(p * N)) : -1);
      return at !== goal;
    };

    const placeStack = (vh: number) => {
      let front = -1;
      const tops = cards.current.map((card) => (card?.parentElement ? card.parentElement.getBoundingClientRect() : null));
      tops.forEach((box, i) => {
        if (!box) return;
        if (box.top < vh * 0.58 && box.bottom > vh * 0.4) front = i;
        // How far the next poster has slid over this one
        const next = tops[i + 1];
        const covered = next ? clamp(1 - (next.top - box.top) / box.height) : 0;
        cards.current[i]!.style.transform = covered ? `translate3d(0,${(-14 * covered).toFixed(2)}px,0) scale(${(1 - 0.06 * covered).toFixed(4)})` : "";
      });
      tell(front);
      return false;
    };

    const frame = (now: number) => {
      raf = 0;
      const ms = last ? Math.min(now - last, 50) : 16;
      last = now;
      const vh = window.innerHeight;
      const more = pinned ? placeRow(el.getBoundingClientRect(), vh, ms) : placeStack(vh);
      if (more) raf = requestAnimationFrame(frame);
      else last = 0;
    };
    const wake = () => {
      if (!raf && near) raf = requestAnimationFrame(frame);
    };
    const measure = () => {
      if (pinned && row.current) {
        full = row.current.clientWidth - (N - 1) * (STRIP + GAP);
        row.current.style.setProperty("--open", `${full}px`);
      }
      cards.current.forEach((card) => card?.removeAttribute("style"));
      cards.current.forEach((card, i) => card && (card.style.background = POSTERS[i].bg));
      at = -1;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(
      ([entry]) => {
        near = entry.isIntersecting;
        if (near) wake();
        else tell(-1);
      },
      { rootMargin: "20% 0px" },
    );
    measure();
    io.observe(el);
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", measure);
    };
  }, [pinned, still]);

  const show = (i: number) => {
    const el = track.current;
    if (!el) return;
    const y = el.getBoundingClientRect().top + window.scrollY + (el.offsetHeight - window.innerHeight) * ((i + 0.5) / N);
    const lenis = (window as unknown as { lenis?: { scrollTo: (y: number, o?: object) => void } }).lenis;
    if (lenis) lenis.scrollTo(y, { duration: 1.1 });
    else window.scrollTo({ top: y, behavior: "smooth" });
  };

  const poster = (i: number) => {
    const p = POSTERS[i];
    const open = !pinned || active === i;
    return (
      <div
        ref={(el) => {
          cards.current[i] = el;
        }}
        onClick={() => (open ? setReplay((r) => r.map((v, k) => (k === i ? v + 1 : v))) : show(i))}
        className={
          pinned
            ? `absolute inset-y-0 left-0 overflow-hidden rounded-[44px] [will-change:transform,width] ${open ? "" : "interactive cursor-pointer"}`
            : "h-full origin-top overflow-hidden rounded-[34px] [will-change:transform]"
        }
        style={{ background: p.bg }}
      >
        <div className={`relative flex h-full flex-col ${pinned ? "w-[var(--open)] px-12 pb-11 pt-12" : "px-5 pb-8 pt-7 md:px-9 md:pb-10 md:pt-9"}`}>
          <Word word={p.word} on={active === i} still={still} replay={replay[i]} />
          <div
            ref={(el) => {
              texts.current[i] = el;
            }}
            className={`relative ${pinned ? "mt-12 flex items-end justify-between gap-10" : "mt-8 md:flex md:items-end md:justify-between md:gap-10"}`}
            style={{ color: p.ink }}
          >
            <h3 className="shrink-0 font-display text-[clamp(30px,9.2vw,40px)] font-semibold leading-none tracking-[-0.045em] lg:text-[clamp(38px,3.6vw,56px)]">{p.title}</h3>
            <p className="mt-3.5 max-w-[46ch] text-[clamp(15px,4.3vw,17px)] font-medium leading-[1.42] tracking-[-0.01em] md:mt-0 lg:text-[clamp(16px,1.3vw,19px)]">{p.desc}</p>
          </div>
        </div>
        {pinned && !open && <button type="button" aria-label={`Show ${p.title}`} className="absolute inset-0 rounded-[44px] focus-visible:outline-4 focus-visible:-outline-offset-8 focus-visible:outline-black" />}
      </div>
    );
  };

  return (
    <div ref={track} style={{ ...GEIST, height: pinned ? "290svh" : undefined }} className={`relative ${pinned ? "" : "px-2"}`}>
      <h2 className="sr-only">How we work</h2>
      {pinned ? (
        <div className="sticky top-0 h-[100svh] px-3.5 pb-3.5 pt-[92px]">
          <div ref={row} className="relative h-full min-h-[440px]">
            {POSTERS.map((p, i) => (
              <div key={p.word}>{poster(i)}</div>
            ))}
          </div>
        </div>
      ) : (
        <div className={still ? "space-y-3" : ""}>
          {POSTERS.map((p, i) => (
            <div key={p.word} className={`${still ? "" : "sticky"} ${i && !still ? "mt-[13svh]" : ""}`} style={{ top: TOP, height: `max(440px, calc(100svh - ${TOP + 56}px))` }}>
              {poster(i)}
            </div>
          ))}
          {/* Keeps the last poster in place for a moment */}
          {!still && <div className="h-[22svh]" />}
        </div>
      )}
    </div>
  );
}
