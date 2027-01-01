import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import BlurText from "@/components/BlurText";
import Counter from "@/components/Counter";

// The opening. The name comes into focus and parts in the middle; a small
// window between the two halves shows a few projects, then turns into a hole
// onto the real hero and grows until it is the hero card.

// Timing, in seconds
const OPEN = [0.62, 1.16]; // the name parts and the window opens
const PHOTOS = 0.66; // first project
const EACH = 0.19; // time per project
const GROW = [1.72, 2.55]; // the window becomes the hero
export const HERO_START = 2.2; // the hero's headline begins to arrive
const DONE_AT = 2.62;

const PROJECTS = ["ember", "order", "stride", "nexabank", "nivaas"].map((f) => `/hero/wall/${f}.webp`);
const CLEAR = PHOTOS + EACH * PROJECTS.length; // the last one slides away
// The counter runs a little ahead, so 100% can be read before it fades
const COUNTS = [0, 24, 58, 86, 100];
const COUNT_FROM = 0.5;
const COUNT_STEP = 0.24;
const DARK = "#050505";

/** True once the hero may begin. Pass seconds to hear about it a little earlier. */
export function useOpened(early = 0) {
  const still = useReducedMotion();
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setOpened(true), still ? 0 : (HERO_START - early) * 1000);
    return () => clearTimeout(id);
  }, [still, early]);
  return opened;
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const part = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const inOut = (v: number) => (v < 0.5 ? 8 * v ** 4 : 1 - (-2 * v + 2) ** 4 / 2);
const out = (v: number) => 1 - (1 - v) ** 4;

export default function Preloader() {
  const still = useReducedMotion();
  const [done, setDone] = useState(false);
  const [count, setCount] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const left = useRef<HTMLDivElement>(null);
  const right = useRef<HTMLDivElement>(null);
  const foot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const c = canvas.current;
    const g = c?.getContext("2d");
    const box = frame.current;
    if (still || !c || !g || !box || !left.current || !right.current || !foot.current) return;
    const [a, b, f] = [left.current, right.current, foot.current];

    // Freeze the page underneath until the hero begins. The smooth-scroll
    // engine starts a moment after this component, hence the setTimeout.
    type Lenis = { stop: () => void; start: () => void };
    const getLenis = () => (window as unknown as { lenis?: Lenis }).lenis;
    const stopTimer = setTimeout(() => getLenis()?.stop(), 0);
    document.documentElement.style.overflow = "hidden";
    window.scrollTo(0, 0);
    const release = () => {
      getLenis()?.start();
      document.documentElement.style.overflow = "";
    };

    let W = 0;
    let T = 0;
    let end = { x: 0, y: 0, w: 0, h: 0, r: 0 };
    const size = () => {
      W = c.clientWidth;
      T = c.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = Math.round(W * dpr);
      c.height = Math.round(T * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const hero = document.querySelector<HTMLElement>("#hero .hero-panel");
      const r = hero?.getBoundingClientRect();
      end = r && hero ? { x: r.left, y: r.top, w: r.width, h: r.height, r: parseFloat(getComputedStyle(hero).borderTopLeftRadius) || 0 } : { x: 0, y: 0, w: W, h: T, r: 0 };
    };
    size();
    window.addEventListener("resize", size);

    const photos = Array.from(box.children) as HTMLElement[];
    const begin = performance.now();
    let shown = 0;
    let raf = 0;
    const draw = (now: number) => {
      const t = (now - begin) / 1000;
      const em = parseFloat(getComputedStyle(a).fontSize);
      // The window stands on the same line as the letters, a little taller
      const small = { w: em * 1.44, h: em * 0.96 };
      const open = inOut(part(t, OPEN[0], OPEN[1]));
      const grow = inOut(part(t, GROW[0], GROW[1]));
      const gap = em * 0.12 * open;
      // Keeps the whole line centred: the two halves are not equally wide
      const middle = W / 2 + ((a.offsetWidth - b.offsetWidth) / 2) * (1 - grow);
      const w = mix(small.w * open, end.w, grow);
      const h = mix(small.h * mix(0.55, 1, open), end.h, grow);
      const x = mix(middle - w / 2, end.x, grow);
      const y = mix(T / 2 - h / 2, end.y, grow);
      const r = Math.min(mix(em * 0.17, end.r, grow), w / 2, h / 2);

      g.clearRect(0, 0, W, T);
      g.fillStyle = DARK;
      g.beginPath();
      g.rect(0, 0, W, T);
      if (w > 0.5) {
        g.moveTo(x + r, y);
        g.arcTo(x + w, y, x + w, y + h, r);
        g.arcTo(x + w, y + h, x, y + h, r);
        g.arcTo(x, y + h, x, y, r);
        g.arcTo(x, y, x + w, y, r);
        g.closePath();
      }
      g.fill("evenodd");

      // The tight letter spacing also pulls in the end of "VEL"; give that back
      a.style.transform = `translate(${x - gap - em * 0.05 * open - a.offsetWidth}px,${T / 2}px) translateY(-50%)`;
      b.style.transform = `translate(${x + w + gap}px,${T / 2}px) translateY(-50%)`;
      f.style.opacity = String(1 - part(t, GROW[0] - 0.1, GROW[0] + 0.2));

      // Each project slides up over the one before; the last slides away
      const away = inOut(part(t, CLEAR, CLEAR + 0.34));
      box.style.visibility = away < 1 && w > 0.5 ? "visible" : "hidden";
      Object.assign(box.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px`, borderRadius: `${r}px` });
      photos.forEach((p, i) => {
        const k = i ? out(part(t, PHOTOS + i * EACH, PHOTOS + i * EACH + 0.42)) : 1;
        p.style.clipPath = `inset(${(1 - k) * 100}% 0 ${away * 100}% 0)`;
        (p.firstElementChild as HTMLElement).style.transform = `scale(${mix(1.28, 1.02, out(part(t, PHOTOS + i * EACH, PHOTOS + i * EACH + 0.9)))}) translateY(${away * -12}%)`;
      });

      const step = clamp(Math.floor((t - COUNT_FROM) / COUNT_STEP) + 1, 0, COUNTS.length - 1);
      if (step !== shown) {
        shown = step;
        setCount(COUNTS[step]);
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    const unlock = setTimeout(release, HERO_START * 1000);
    const remove = setTimeout(() => setDone(true), DONE_AT * 1000);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", size);
      clearTimeout(stopTimer);
      clearTimeout(unlock);
      clearTimeout(remove);
      release();
    };
  }, [still]);

  if (still || done) return null;
  const half = "absolute left-0 top-0 whitespace-nowrap text-[clamp(46px,15.6vw,104px)] font-semibold leading-none tracking-[-0.05em] lg:text-[clamp(110px,10.2vw,180px)]";
  const focus = { animateBy: "letters", trigger: "load", direction: "bottom", delay: 55, stepDuration: 0.3, blur: 16, distance: 18 } as const;
  return (
    <div className="fixed inset-0 z-[300] overflow-hidden text-white" style={{ fontFamily: "Geist, sans-serif" }} aria-hidden="true">
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
      <div ref={frame} className="invisible absolute overflow-hidden">
        {PROJECTS.map((src) => (
          <div key={src} className="absolute inset-0 overflow-hidden">
            <img src={src} alt="" className="h-full w-full object-cover" />
          </div>
        ))}
      </div>
      <div ref={left} className={half}>
        <BlurText text="VEL" staggerFrom="end" {...focus} />
      </div>
      <div ref={right} className={half}>
        <BlurText text="TIX" staggerFrom="start" {...focus} />
      </div>
      <div ref={foot} className="absolute inset-x-6 bottom-[calc(env(safe-area-inset-bottom)+26px)] flex items-end justify-between lg:inset-x-12 lg:bottom-10">
        <p className="max-w-[170px] text-[15px] font-medium leading-[1.3] tracking-[-0.015em] text-white/65 lg:max-w-none lg:text-[17px]">Design and development studio</p>
        <span className="text-[44px] font-medium leading-none tracking-[-0.05em] lg:text-[64px]">
          <Counter value={count} fontSize="1em" fontWeight={500} duration={0.32} bounce={0} direction="up" intro={false} suffix="%" />
        </span>
      </div>
    </div>
  );
}
