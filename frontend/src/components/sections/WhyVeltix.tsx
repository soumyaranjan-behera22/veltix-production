import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useReducedMotion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import PeelSheet, { type Peel } from "@/components/PeelSheet";
import { scrollToSection } from "@/lib/smoothscroll";

// "Same page. Two builds.": the template is stuck on like a sticker. Scrolling
// peels it off and the page Veltix would build is underneath.
// Pictures: public/compare/{template,veltix}-{phone,wide}.webp

// A callout pops up once its spot on the page is uncovered.
// spot = where that is; the rest places the callout on the page (phone, desktop).
const CALLOUTS = [
  { text: "One clear action", phone: { spot: [0.6, 0.9], at: "right-[-7%] top-[80%] rotate-[4deg]" }, wide: { spot: [0.25, 0.65], at: "left-[24%] top-[69%] rotate-[-3deg]" } },
  { text: "Nothing covering the page", phone: { spot: [0.45, 0.52], at: "left-[-9%] top-[43.5%] rotate-[-4deg]" }, wide: { spot: [0.72, 0.5], at: "right-[-3%] top-[25%] rotate-[3deg]" } },
  { text: "Text you can read", phone: { spot: [0.45, 0.24], at: "right-[-7%] top-[35.5%] rotate-[3deg]" }, wide: { spot: [0.3, 0.3], at: "left-[21%] top-[12.5%] rotate-[-3deg]" } },
];
const ABOUT = "Both pages sell the same coffee. One was assembled from a template, the other was designed for a single brand. That difference is what we build.";
const GEIST = { fontFamily: "Geist, sans-serif", "--app-font-display": "Geist, sans-serif" } as CSSProperties;

// Parts of the scroll: a short hold, the peel, then a rest on the finished page
const FROM = 0.05;
const TO = 0.8;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => (v < 0.5 ? 2 * v * v : 1 - (-2 * v + 2) ** 2 / 2) * 0.55 + v * 0.45;

function Cta({ tone }: { tone: "dark" | "light" }) {
  return (
    <button
      type="button"
      onClick={() => scrollToSection("#contact")}
      className={`interactive group flex h-[54px] w-full items-center justify-center gap-2 rounded-[18px] px-6 text-base font-semibold tracking-[-0.02em] transition-transform active:scale-[0.97] sm:w-fit lg:h-[60px] lg:px-7 lg:text-[17px] ${
        tone === "dark" ? "bg-[#0a0a0a] text-white" : "bg-[#F6B21A] text-[#0a0a0a]"
      }`}
    >
      Get a page like this
      <ArrowUpRight className="h-5 w-5 transition-transform duration-300 group-hover:rotate-45" aria-hidden="true" />
    </button>
  );
}

const Title = () => (
  <h2 className="relative z-20 font-display text-[clamp(38px,11.6vw,64px)] font-semibold leading-[0.95] tracking-[-0.055em] text-[#0a0a0a] lg:text-[clamp(52px,min(5.4vw,10.5svh),96px)]">
    Same page.
    <br />
    Two builds.
  </h2>
);

export default function WhyVeltix() {
  const still = useReducedMotion();
  const [wide, setWide] = useState(() => window.matchMedia("(min-width: 1024px)").matches);
  const [near, setNear] = useState(false); // the sheet is only built when the section comes close
  const [stuck, setStuck] = useState(true); // plain picture of the template, until the sheet is ready
  const [found, setFound] = useState([false, false, false]);
  const [done, setDone] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLButtonElement>(null);
  const plain = useRef<HTMLImageElement>(null);
  const peel = useRef<Peel | null>(null);
  const wake = useRef(() => {});
  const foundRef = useRef(found);
  const size = wide ? "wide" : "phone";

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
    let at = -1;
    let lift = 0;
    let time = 0;
    let visible = false;
    let over = false;
    let gone = false;
    const frame = (now: number) => {
      raf = 0;
      const ms = last ? Math.min(now - last, 50) : 16;
      last = now;
      time += ms / 1000;
      const box = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const goal = clamp((-box.top / Math.max(1, box.height - vh) - FROM) / (TO - FROM));
      at = at < 0 ? goal : at + (goal - at) * (1 - Math.exp(-ms / 75));
      if (Math.abs(goal - at) < 0.0005) at = goal;
      // One corner comes up as the section arrives, and breathes a little while it waits
      const up = box.top < vh * 0.45 ? (over ? 1.5 : 1) : 0;
      lift += (up - lift) * (1 - Math.exp(-ms / 260));
      const waiting = at < 0.02 && visible;
      const amount = ease(at);
      peel.current?.set(amount, lift * (1 + (waiting ? Math.sin(time * 2.1) * 0.09 : 0)));
      if (!peel.current && plain.current) plain.current.style.opacity = String(1 - amount);
      if (gone !== at > 0.97) setDone((gone = at > 0.97));
      if (at !== goal || waiting || Math.abs(up - lift) > 0.004) raf = requestAnimationFrame(frame);
      else last = 0;
    };
    const go = () => {
      if (!raf && visible) raf = requestAnimationFrame(frame);
    };
    wake.current = go;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      go();
    });
    const early = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "120% 0px" });
    io.observe(el);
    early.observe(el);
    const button = page.current;
    const enter = (e: PointerEvent) => {
      over = e.type === "pointerenter" && e.pointerType === "mouse";
      go();
    };
    button?.addEventListener("pointerenter", enter);
    button?.addEventListener("pointerleave", enter);
    window.addEventListener("scroll", go, { passive: true });
    window.addEventListener("resize", go);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      early.disconnect();
      button?.removeEventListener("pointerenter", enter);
      button?.removeEventListener("pointerleave", enter);
      window.removeEventListener("scroll", go);
      window.removeEventListener("resize", go);
    };
  }, [still]);

  // Tap the page: peel it off, or stick it back on.
  const flip = () => {
    const el = track.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const y = top + (el.offsetHeight - window.innerHeight) * (done ? 0 : TO + 0.06);
    const lenis = (window as unknown as { lenis?: { scrollTo: (y: number, o?: object) => void } }).lenis;
    if (lenis) lenis.scrollTo(y, { duration: 2 });
    else window.scrollTo({ top: y, behavior: "smooth" });
  };

  const check = (uncovered: (x: number, y: number) => boolean) => {
    const next = CALLOUTS.map((c) => uncovered(c[size].spot[0], c[size].spot[1]));
    if (next.some((v, i) => v !== foundRef.current[i])) setFound((foundRef.current = next));
  };

  if (still) {
    return (
      <section className="bg-background px-2 py-20 lg:px-3.5" style={GEIST}>
        <div className="rounded-[34px] bg-[#F6B21A] px-5 pb-8 pt-7 lg:p-12">
          <Title />
          <div className="mx-auto mt-8 grid max-w-[1100px] grid-cols-2 gap-3 lg:gap-8">
            {(["template", "veltix"] as const).map((n) => (
              <figure key={n}>
                <img src={`/compare/${n}-${size}.webp`} alt={n === "veltix" ? "The page built by Veltix" : "The same page made from a template"} className="w-full rounded-2xl" />
                <figcaption className="mt-3 font-semibold text-[#0a0a0a]">{n === "veltix" ? "Veltix" : "Template"}</figcaption>
              </figure>
            ))}
          </div>
          <p className="mb-6 mt-8 max-w-[46ch] text-base font-medium leading-relaxed text-[#0a0a0a]">{ABOUT}</p>
          <Cta tone="dark" />
        </div>
      </section>
    );
  }

  const round = wide ? 22 : 26;
  return (
    <section className="relative bg-background pt-16 lg:pt-24" style={GEIST}>
      <div ref={track} className="relative h-[270svh]">
        <div className="sticky top-0 h-[100svh] min-h-[480px] px-2 pb-2 pt-[70px] lg:px-3.5 lg:pb-3.5 lg:pt-[92px]">
          <div className="relative flex h-full flex-col overflow-hidden rounded-[34px] bg-[#F6B21A] px-5 pb-6 pt-6 lg:flex-row lg:gap-10 lg:rounded-[44px] lg:p-12">
            <div className="flex flex-col justify-between lg:w-[34%] lg:shrink-0">
              <Title />
              <div className="relative z-20 hidden lg:block">
                <p className="mb-7 max-w-[34ch] text-[clamp(16px,1.25vw,19px)] font-medium leading-[1.45] tracking-[-0.01em] text-[#0a0a0a]">{ABOUT}</p>
                <Cta tone="dark" />
              </div>
            </div>

            {/* The page, as big as the space allows */}
            <div className="relative mt-5 min-h-0 flex-1 [container-type:size] lg:mt-0">
              <button
                ref={page}
                type="button"
                onClick={flip}
                aria-label={done ? "The page built by Veltix. Show the template again" : "A page made from a template. Peel it off to see the Veltix version"}
                className="interactive absolute left-1/2 top-1/2 h-[min(100cqh,200cqw)] w-[min(100cqw,50cqh)] -translate-x-1/2 -translate-y-1/2 cursor-pointer text-left shadow-[0_30px_60px_-24px_rgba(60,30,0,0.55)] outline-none focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-black lg:h-[min(100cqh,75cqw)] lg:w-[min(100cqw,133.333cqh)]"
                style={{ borderRadius: round }}
              >
                <img src={`/compare/veltix-${size}.webp`} alt="" draggable={false} loading="lazy" className="absolute inset-0 h-full w-full select-none" style={{ borderRadius: round }} />
                {CALLOUTS.map((c, i) => (
                  <span key={c.text} className={`absolute z-10 ${c[size].at}`}>
                    <span
                      className={`block whitespace-nowrap rounded-full bg-white px-[1em] py-[0.55em] text-[length:clamp(9.5px,calc(min(100cqw,50cqh)*0.049),21px)] font-semibold tracking-[-0.02em] text-[#0a0a0a] shadow-[0_10px_24px_-8px_rgba(0,0,0,0.5)] transition-[transform,opacity] lg:text-[length:clamp(13px,calc(min(100cqw,133cqh)*0.0205),21px)] ${
                        found[i] ? "scale-100 opacity-100 duration-500 ease-[cubic-bezier(0.34,1.8,0.5,1)]" : "scale-50 opacity-0 duration-200"
                      }`}
                    >
                      {c.text}
                    </span>
                  </span>
                ))}
                {stuck && <img ref={plain} src={`/compare/template-${size}.webp`} alt="" draggable={false} loading="lazy" className="absolute inset-0 z-20 h-full w-full select-none" style={{ borderRadius: round }} />}
              </button>
            </div>
            {near && (
              <PeelSheet
                key={size}
                src={`/compare/template-${size}.webp`}
                page={page}
                round={round}
                onMove={check}
                onReady={(p) => {
                  peel.current = p;
                  setStuck(!p);
                  if (!p) setFound((foundRef.current = [true, true, true]));
                  wake.current();
                }}
              />
            )}
          </div>
        </div>
      </div>

      {/* Phones: the words come after the picture */}
      <div className="px-6 pb-20 pt-10 md:px-12 lg:hidden">
        <p className="mb-7 max-w-[46ch] text-[17px] font-medium leading-[1.5] tracking-[-0.01em] text-white/75">{ABOUT}</p>
        <Cta tone="light" />
      </div>
      <div className="hidden h-24 lg:block" />
    </section>
  );
}
