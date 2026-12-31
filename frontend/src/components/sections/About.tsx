import { useRef, type ReactNode } from 'react';
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from 'framer-motion';
import { Smartphone } from 'lucide-react';
import PrinciplesSection from '@/components/Principles';

// ---------------------------------------------------------------------------
// Manifesto: the first thing visitors read after the hero.
// {site} and {phone} are the little image pills inside the sentence.
// The last word is drawn in Veltix blue.
// ---------------------------------------------------------------------------
const MANIFESTO =
  "We don't build websites to look nice. We build them to {site} bring in customers: fast, clear, and made for the phone {phone} in your hand.";

// Short facts under the manifesto. Only things you can stand behind.
const FACTS = [
  { title: "Based in India", detail: "Working with clients worldwide" },
  { title: "Replies within 24\u00a0hours", detail: "From the people who build it" },
  { title: "Live in 14 to 30 days", detail: "Or 24 hours with Express" },
];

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

function Fact({ fact, i, progress }: { fact: (typeof FACTS)[number]; i: number; progress: MotionValue<number> }) {
  const start = FILL_END + 0.04 + i * 0.05;
  const t = useTransform(progress, (p) => clamp01((p - start) / 0.08));
  const y = useTransform(t, (v) => (1 - v) * 16);
  return (
    <motion.div style={{ opacity: t, y }} className="border-t border-white/15 pt-3 md:pt-4">
      <p className="font-display text-lg font-medium text-white md:text-xl">{fact.title}</p>
      <p className="mt-0.5 font-sans text-sm text-muted-foreground">{fact.detail}</p>
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Phone only: the facts as a small panel that fills the rest of the screen.
// It's there from the first word, dimmed. While the sentence fills in, the
// days and hours count along with it, then each card lights up in turn.
// ---------------------------------------------------------------------------
const DAYS = 30;
const FIRST_LAUNCH_DAY = 14;

// Counts from 0 to 1 while the sentence fills.
const counted = (p: number) => clamp01(p / FILL_END);
// 0 to 1 as card i lights up, after the sentence is done.
const lit = (p: number, i: number) => clamp01((p - FILL_END - i * 0.05) / 0.08);

function DayCell({ day, progress }: { day: number; progress: MotionValue<number> }) {
  const opacity = useTransform(progress, (p) => clamp01(counted(p) * DAYS - day + 1));
  const inRange = day >= FIRST_LAUNCH_DAY;
  return (
    <span className="relative min-h-0 overflow-hidden rounded-[4px] bg-white/[0.07]">
      <motion.span style={{ opacity }} className={`absolute inset-0 ${inRange ? "bg-primary" : "bg-white/30"}`} />
    </span>
  );
}

function HourTick({ hour, progress }: { hour: number; progress: MotionValue<number> }) {
  const opacity = useTransform(progress, (p) => 0.15 + 0.85 * clamp01(counted(p) * 24 - hour));
  return (
    <motion.line
      x1="32" y1="4" x2="32" y2="12"
      stroke="#4F8CFF" strokeWidth="2.5" strokeLinecap="round"
      transform={`rotate(${hour * 15} 32 32)`}
      style={{ opacity }}
    />
  );
}

function Route({ d, x, y, progress }: { d: string; x: number; y: number; progress: MotionValue<number> }) {
  const pathLength = useTransform(progress, counted);
  const opacity = useTransform(progress, (p) => clamp01((counted(p) - 0.85) / 0.15));
  return (
    <>
      <path d={d} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
      <motion.path d={d} fill="none" stroke="#4F8CFF" strokeWidth="1.5" style={{ pathLength }} />
      <circle cx={x} cy={y} r="3" fill="#33363d" />
      <motion.circle cx={x} cy={y} r="3" fill="#ffffff" style={{ opacity }} />
    </>
  );
}

function PanelCard({ i, progress, className = "", children }: { i: number; progress: MotionValue<number>; className?: string; children: ReactNode }) {
  const opacity = useTransform(progress, (p) => 0.45 + 0.55 * lit(p, i));
  const borderColor = useTransform(progress, (p) => `rgba(255,255,255,${0.07 + 0.09 * lit(p, i)})`);
  return (
    <motion.div
      style={{ opacity, borderColor }}
      className={`flex min-h-0 flex-col justify-between overflow-hidden rounded-[20px] border bg-[#0c0d10] p-4 ${className}`}
    >
      {children}
    </motion.div>
  );
}

// On very short phones the small cards keep their title and drop the detail.
function CardText({ fact, small }: { fact: (typeof FACTS)[number]; small?: boolean }) {
  return (
    <div>
      <p className="font-display text-[17px] font-medium leading-[1.15] tracking-[-0.01em] text-white">{fact.title}</p>
      <p className={`mt-1 font-sans text-[13px] leading-snug text-[#a0a0a0] ${small ? "[@media(max-height:600px)]:hidden" : ""}`}>{fact.detail}</p>
    </div>
  );
}

function PhoneFacts({ progress }: { progress: MotionValue<number> }) {
  const [india, replies, delivery] = FACTS;
  return (
    <div className="mt-6 grid max-h-[500px] min-h-[256px] [@media(max-height:700px)]:mt-4 flex-1 grid-cols-2 grid-rows-[minmax(0,5fr)_minmax(0,6fr)] gap-2.5 md:hidden">
      {/* Delivery: one square per day, blue from day 14 to day 30 */}
      <PanelCard i={0} progress={progress} className="col-span-2 gap-3">
        <CardText fact={delivery} />
        <div aria-hidden="true" className="grid max-h-[84px] min-h-0 flex-1 grid-cols-[repeat(15,minmax(0,1fr))] grid-rows-2 gap-1">
          {Array.from({ length: DAYS }, (_, d) => (
            <DayCell key={d} day={d + 1} progress={progress} />
          ))}
        </div>
      </PanelCard>

      {/* Replies: one tick per hour */}
      <PanelCard i={1} progress={progress} className="gap-2">
        <svg viewBox="0 0 64 64" aria-hidden="true" className="max-h-[92px] min-h-0 w-fit flex-1">
          {Array.from({ length: 24 }, (_, h) => (
            <HourTick key={h} hour={h} progress={progress} />
          ))}
        </svg>
        <CardText fact={replies} small />
      </PanelCard>

      {/* India, with routes going out to clients elsewhere */}
      <PanelCard i={2} progress={progress} className="gap-2">
        <svg viewBox="0 0 120 64" aria-hidden="true" className="max-h-[92px] min-h-0 w-full flex-1" preserveAspectRatio="xMinYMid meet">
          <Route d="M60 50 Q34 28 8 38" x={8} y={38} progress={progress} />
          <Route d="M60 50 Q56 22 34 10" x={34} y={10} progress={progress} />
          <Route d="M60 50 Q78 14 112 20" x={112} y={20} progress={progress} />
          <circle cx="60" cy="50" r="10" fill="#4F8CFF" opacity="0.22" />
          <circle cx="60" cy="50" r="5" fill="#4F8CFF" />
        </svg>
        <CardText fact={india} small />
      </PanelCard>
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
      <div className={`${reduceMotion ? "py-24" : "sticky top-0 h-[100svh] pb-5 pt-[88px] [@media(max-height:700px)]:pb-3.5 [@media(max-height:700px)]:pt-20 md:!py-0"} flex flex-col justify-center`}>
        <div className="container mx-auto flex min-h-0 flex-1 flex-col px-5 md:block md:flex-none md:px-12">
          <p className="mb-3 font-sans text-sm text-muted-foreground md:mb-8">About</p>
          {/* Screen readers get the sentence once, as plain text */}
          <h2 className="sr-only">{plain}</h2>
          <p
            aria-hidden="true"
            className="max-w-[24ch] font-display text-[clamp(23px,min(8.7vw,4.35svh),38px)] font-medium leading-[1.06] tracking-[-0.03em] md:text-5xl lg:max-w-[21ch] lg:text-[clamp(56px,5.4vw,92px)]"
          >
            {tokens.map((tok, i) =>
              tok === "{site}" || tok === "{phone}" ? (
                <Pill key={i} kind={tok === "{site}" ? "site" : "phone"} i={i} n={n} progress={progress} />
              ) : (
                <Word key={i} text={tok} i={i} n={n} progress={progress} accent={i === n - 1} />
              ),
            )}
          </p>
          <PhoneFacts progress={progress} />
          <div className="hidden md:mt-14 md:grid md:grid-cols-3 md:gap-8">
            {FACTS.map((f, i) => (
              <Fact key={f.title} fact={f} i={i} progress={progress} />
            ))}
          </div>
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
