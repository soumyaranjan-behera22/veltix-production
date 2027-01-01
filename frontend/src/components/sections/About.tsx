import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform, type MotionValue } from 'framer-motion';
import { Smartphone } from 'lucide-react';
import Folder from '@/components/Folder';
import PrinciplesSection from '@/components/Principles';

// ---------------------------------------------------------------------------
// Manifesto: the first thing visitors read after the hero.
// {site} and {phone} are the little image pills inside the sentence.
// The last word is drawn in Veltix blue.
// ---------------------------------------------------------------------------
const MANIFESTO =
  "We don't build websites to look nice. We build them to {site} bring in customers: fast, clear, and made for the phone {phone} in your hand.";

// How far through the pinned scroll the words finish filling (0 to 1).
const FILL_END = 0.72;

const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1);

// One word. It fills from dark grey to white (or blue) as the scroll
// reaches it. Written as functions, like the hero, so the browser's native
// scroll timeline can't mistime it.
function Word({ text, i, n, progress, accent }: { text: string; i: number; n: number; progress: MotionValue<number>; accent: boolean }) {
  const t = useTransform(progress, (p) => clamp01((p / FILL_END) * n - i));
  const color = useTransform(t, [0, 1], ["#2e2e2e", accent ? "#4F8CFF" : "#ffffff"]);
  return <motion.span style={{ color }}>{text} </motion.span>;
}

function Pill({ kind, i, n, progress }: { kind: "site" | "phone"; i: number; n: number; progress: MotionValue<number> }) {
  const t = useTransform(progress, (p) => clamp01((p / FILL_END) * n - i));
  const scale = useTransform(t, (v) => 0.5 + v * 0.5);
  const opacity = useTransform(t, (v) => v);
  return (
    <motion.span
      aria-hidden="true"
      style={{ scale, opacity }}
      className={`mr-[0.25em] inline-flex h-[0.78em] translate-y-[0.08em] items-center justify-center overflow-hidden rounded-full align-baseline ${
        kind === "site" ? "w-[1.9em] bg-[#15213a]" : "w-[1.25em] bg-primary"
      }`}
    >
      {kind === "site" ? (
        <img src="/hero-visual.webp" alt="" className="h-full w-full object-cover" />
      ) : (
        <Smartphone className="h-[0.5em] w-[0.5em] text-white" strokeWidth={2.2} />
      )}
    </motion.span>
  );
}

// ---------------------------------------------------------------------------
// The folder after the sentence. It stays shut while the words fill in, then
// opens by itself and three papers come out. Tap a paper to see it up close.
// Only put things here that you can stand behind.
// ---------------------------------------------------------------------------
const LAUNCH_DAYS = { first: 14, last: 30 };

// Sizes inside a paper are in em, so they grow with the folder. The drawing is
// on top, so the shut folder never shows half a number.
function Paper({ bg, ink, big, label, children }: { bg: string; ink: string; big: string; label: string; children: ReactNode }) {
  return (
    <div
      className="flex h-full flex-col justify-between"
      style={{ background: bg, color: ink, fontSize: "calc(10px * var(--folder-scale))", padding: "1.2em 1.1em 1em" }}
    >
      {children}
      <div>
        <p className="font-display font-semibold" style={{ fontSize: "2.9em", lineHeight: 1, letterSpacing: "-0.05em" }}>{big}</p>
        <p className="font-sans font-medium" style={{ fontSize: "1.15em", lineHeight: 1.2, marginTop: "0.35em", opacity: 0.78 } as CSSProperties}>{label}</p>
      </div>
    </div>
  );
}

// One square per day; the ones you could launch on are blue.
const LaunchPaper = () => (
  <Paper bg="#ffffff" ink="#0b0d12" big="14–30" label="days to go live">
    <div aria-hidden="true" className="grid grid-cols-6" style={{ gap: "0.32em" }}>
      {Array.from({ length: LAUNCH_DAYS.last }, (_, d) => (
        <span
          key={d}
          style={{ height: "0.95em", borderRadius: "0.22em", background: d + 1 >= LAUNCH_DAYS.first ? "#4F8CFF" : "#dfe2e8" }}
        />
      ))}
    </div>
  </Paper>
);

// One tick per hour of the day.
const ReplyPaper = () => (
  <Paper bg="#F6B21A" ink="#15120c" big="24h" label="to get a reply">
    <svg viewBox="0 0 64 64" aria-hidden="true" style={{ width: "6.1em" }}>
      {Array.from({ length: 24 }, (_, h) => (
        <line key={h} x1="32" y1="3" x2="32" y2={h % 6 === 0 ? 13 : 9} stroke="#15120c" strokeWidth="2.6" strokeLinecap="round" transform={`rotate(${h * 15} 32 32)`} />
      ))}
      <path d="M32 18V32L41 38" fill="none" stroke="#15120c" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </Paper>
);

// India, with routes going out to clients elsewhere.
const PlacePaper = () => (
  <Paper bg="#DCE8FF" ink="#0f1f4a" big="India" label="based, clients worldwide">
    <svg viewBox="0 0 120 62" aria-hidden="true" fill="none" stroke="#2F6BE6" strokeWidth="2.2" className="w-full">
      <path d="M62 48Q34 26 9 34M62 48Q58 18 38 8M62 48Q80 12 111 20" strokeDasharray="1 5" strokeLinecap="round" />
      {[[9, 34], [38, 8], [111, 20]].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="4" fill="#0f1f4a" stroke="none" />
      ))}
      <circle cx="62" cy="48" r="12" fill="#2F6BE6" fillOpacity="0.22" stroke="none" />
      <circle cx="62" cy="48" r="6" fill="#2F6BE6" stroke="none" />
    </svg>
  </Paper>
);

// Room the open folder needs at size 1, papers included.
const OPEN_W = 374;
const OPEN_H = 276;

function FactsFolder({ progress, className = "" }: { progress: MotionValue<number>; className?: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(0);
  const [canDrag] = useState(() => window.matchMedia("(pointer: fine)").matches);
  const [open, setOpen] = useState(() => progress.get() > FILL_END);
  const past = useRef(open);

  // Opens once the sentence is done and shuts again on the way back up. In
  // between, the visitor can open and close it themselves.
  useMotionValueEvent(progress, "change", (p) => {
    const now = p > FILL_END;
    if (now === past.current) return;
    past.current = now;
    setOpen(now);
  });

  // As big as the space allows.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const ro = new ResizeObserver(() => {
      const fit = Math.min(box.clientWidth / OPEN_W, box.clientHeight / OPEN_H);
      setSize(Math.round(Math.min(Math.max(fit, 0.6), 1.7) * 50) / 50);
    });
    ro.observe(box);
    return () => ro.disconnect();
  }, []);

  return (
    <div className={className}>
      <ul className="sr-only">
        <li>Live in 14 to 30 days, or 24 hours with Express</li>
        <li>Replies within 24 hours, from the people who build it</li>
        <li>Based in India, working with clients worldwide</li>
      </ul>
      <div ref={boxRef} className="flex h-full items-end justify-center">
        {size > 0 && (
          <Folder
            label="Veltix in short"
            color="#4F8CFF"
            size={size}
            open={open}
            onOpenChange={setOpen}
            closeOnOutsideClick={false}
            draggable={canDrag} // on touch screens dragging would block scrolling
            spreadGap={7}
            bounce={0.45}
            tilt={0.5}
            tabPosition="left"
            className="font-sans"
            style={{ marginBottom: 14 * size }}
          >
            <LaunchPaper key="launch" />
            <ReplyPaper key="reply" />
            <PlacePaper key="place" />
          </Folder>
        )}
      </div>
    </div>
  );
}

function Manifesto() {
  const reduceMotion = useReducedMotion();
  const pinRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: pinRef, offset: ["start start", "end end"] });
  // Reduced motion: everything shown, fully filled, no pinning.
  const progress = useTransform(scrollYProgress, (p) => (reduceMotion ? 1 : p));

  const tokens = MANIFESTO.split(" ");
  const n = tokens.length;
  const plain = MANIFESTO.replace(/\{(site|phone)\} /g, "");

  return (
    <div ref={pinRef} className={`relative ${reduceMotion ? "" : "h-[210svh] lg:h-[260svh]"}`}>
      <div className={`${reduceMotion ? "py-24" : "sticky top-0 h-[100svh] pb-5 pt-[88px] [@media(max-height:700px)]:pb-3.5 [@media(max-height:700px)]:pt-20 lg:!pb-0 lg:!pt-16"} flex flex-col justify-center`}>
        <div className="container mx-auto flex min-h-0 flex-1 flex-col px-5 md:px-12 lg:grid lg:flex-none lg:grid-cols-[minmax(0,1fr)_minmax(0,clamp(340px,37vw,560px))] lg:items-center lg:gap-10">
          <div>
          <p className="mb-3 font-sans text-sm text-muted-foreground lg:mb-8">About</p>
          {/* Screen readers get the sentence once, as plain text */}
          <h2 className="sr-only">{plain}</h2>
          <p
            aria-hidden="true"
            className="max-w-[24ch] font-display text-[clamp(23px,min(8.7vw,4.35svh),38px)] font-medium leading-[1.06] tracking-[-0.03em] md:text-5xl lg:max-w-[18ch] lg:text-[clamp(44px,min(4.5vw,8.4svh),80px)]"
          >
            {tokens.map((tok, i) =>
              tok === "{site}" || tok === "{phone}" ? (
                <Pill key={i} kind={tok === "{site}" ? "site" : "phone"} i={i} n={n} progress={progress} />
              ) : (
                <Word key={i} text={tok} i={i} n={n} progress={progress} accent={i === n - 1} />
              ),
            )}
          </p>
          </div>
          <FactsFolder progress={progress} className="mt-5 min-h-[190px] flex-1 lg:mt-0 lg:h-[min(560px,64svh)]" />
        </div>
      </div>
    </div>
  );
}

export default function About() {
  return (
    // No overflow-hidden here: it would stop the manifesto from pinning.
    <section id="about" className="relative z-10 bg-background pb-24 md:pb-32">
      <Manifesto />

      <div className="container mx-auto px-5 md:mt-24 md:px-12">
        {/* Principles: pinned list + proof stage on desktop, cards on phones */}
        <PrinciplesSection />
      </div>
    </section>
  );
}
