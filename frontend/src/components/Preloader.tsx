import { useEffect, useState } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from "framer-motion";

// Timing, in seconds. The hero reads HERO_START so its headline begins
// rising exactly as the curtain lifts.
const COUNT_TIME = 1.5; // counter runs 000 -> 100, then holds so it can be read
const EXIT_AT = 2.0; // everything on the loader fades out together
const EXIT_TIME = 0.25; // fully gone before the curtain moves
const CURTAIN_AT = 2.25; // columns start lifting
export const HERO_START = 2.45;
const DONE_AT = 3.3; // loader removed from the page

const WORDS = ["Strategy", "Design", "Development", "Launch"];
const COLUMNS = 5;
const EASE = [0.76, 0, 0.24, 1] as const;

// Text that rises and fades in. It is never masked, so letters are always whole.
function Appear({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.span
      className={`block ${className}`}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay, ease: EASE }}
    >
      {children}
    </motion.span>
  );
}

export default function Preloader() {
  const reduceMotion = useReducedMotion();
  const [done, setDone] = useState(false);
  const [word, setWord] = useState(0);

  const count = useMotionValue(0);
  const digits = useTransform(count, (v) => String(Math.round(v)).padStart(3, "0"));
  const bar = useTransform(count, (v) => v / 100);

  // Change the word as the counter passes each quarter.
  useMotionValueEvent(count, "change", (v) => {
    setWord(Math.min(WORDS.length - 1, Math.floor(v / (100 / WORDS.length))));
  });

  useEffect(() => {
    if (reduceMotion) return;

    // Quick at first, slowing near 100, like a real load.
    const counter = animate(count, 100, { duration: COUNT_TIME, delay: 0.15, ease: [0.65, 0, 0.35, 1] });

    // Freeze the page underneath until the curtain lifts. The smooth-scroll
    // engine starts a moment after this component, hence the setTimeout.
    type Lenis = { stop: () => void; start: () => void };
    const getLenis = () => (window as unknown as { lenis?: Lenis }).lenis;
    const stopTimer = setTimeout(() => getLenis()?.stop(), 0);
    document.documentElement.style.overflow = "hidden";
    window.scrollTo(0, 0);

    const unlock = setTimeout(() => {
      getLenis()?.start();
      document.documentElement.style.overflow = "";
    }, CURTAIN_AT * 1000);
    const remove = setTimeout(() => setDone(true), DONE_AT * 1000);

    return () => {
      counter.stop();
      clearTimeout(stopTimer);
      clearTimeout(unlock);
      clearTimeout(remove);
      getLenis()?.start();
      document.documentElement.style.overflow = "";
    };
  }, [reduceMotion, count]);

  if (reduceMotion || done) return null;

  return (
    <div className="fixed inset-0 z-[300]" aria-hidden="true">
      {/* Two curtains of columns: dark on top, blue behind it. The dark one
          lifts first, the blue one follows, then the site shows through. */}
      {[
        { color: "#4F8CFF", lag: 0.12 },
        { color: "#050505", lag: 0 },
      ].map((layer) => (
        <div key={layer.color} className="absolute inset-0 flex">
          {Array.from({ length: COLUMNS }).map((_, i) => (
            <motion.div
              key={i}
              className="-mr-px h-full flex-1"
              style={{ background: layer.color }}
              initial={{ y: "0%" }}
              animate={{ y: "-100%" }}
              transition={{
                duration: 0.75,
                delay: CURTAIN_AT + layer.lag + i * 0.05,
                ease: EASE,
              }}
            />
          ))}
        </div>
      ))}

      {/* Content sits on the dark curtain */}
      <motion.div
        className="absolute inset-0 flex flex-col justify-between px-6 pb-[calc(env(safe-area-inset-bottom)+2rem)] pt-7 text-white md:px-12 md:pb-10 md:pt-9"
        initial={{ opacity: 1 }}
        animate={{ opacity: 0 }}
        transition={{ duration: EXIT_TIME, delay: EXIT_AT, ease: "easeOut" }}
      >
        {/* Top row */}
        <div className="flex items-start justify-between font-sans text-[13px] text-white/55">
          <Appear className="font-display text-lg font-bold tracking-[0.12em] text-white md:text-xl">
            VELTIX<span className="text-primary">.</span>
          </Appear>
          <Appear delay={0.08} className="hidden text-right sm:block">
            Design and development studio
          </Appear>
        </div>

        {/* Middle: logo mark that slowly turns */}
        <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <motion.img
            src="/veltix-main-logo.png"
            alt=""
            className="h-[72px] w-[72px] object-contain md:h-16 md:w-16"
            initial={{ opacity: 0, scale: 0.6, rotate: -90 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            transition={{ duration: 0.6, ease: EASE }}
          />
        </div>

        {/* Bottom: big counter with the changing word. On phones the word sits
            above the number, so long words like "Development" always fit. */}
        <div>
          <div className="flex flex-col-reverse items-start gap-7 md:flex-row md:items-end md:justify-between md:gap-4">
            <Appear delay={0.05} className="leading-[0.8]">
              <span className="font-display text-[clamp(96px,35vw,260px)] md:text-[clamp(96px,26vw,260px)] font-medium tabular-nums tracking-[-0.05em]">
                <motion.span>{digits}</motion.span>
              </span>
            </Appear>

            <div className="font-sans text-[15px] md:text-right md:mb-6 md:text-base">
              <Appear delay={0.12} className="text-white/65">
                Now loading
              </Appear>
              <Appear delay={0.15}>
                <motion.span
                  key={word}
                  className="mt-1 block font-display text-[34px] font-medium leading-tight tracking-[-0.02em] text-white md:text-[32px]"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, ease: "easeOut" }}
                >
                  {WORDS[word]}
                </motion.span>
              </Appear>
            </div>
          </div>

          {/* Progress line */}
          <div className="mt-7 h-0.5 w-full overflow-hidden rounded-full bg-white/10 md:mt-4 md:h-px">
            <motion.div className="h-full origin-left bg-primary" style={{ scaleX: bar }} />
          </div>
        </div>
      </motion.div>
    </div>
  );
}
