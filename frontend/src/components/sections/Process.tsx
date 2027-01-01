import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from "framer-motion";
import { Check, MousePointer2 } from "lucide-react";
import LineSidebar from "@/components/LineSidebar";
import CardSwap, { Card, type CardSwapHandle } from "@/components/CardSwap";

// "gets" should name the real deliverable at the end of each step.
const STEPS = [
  { title: "Discover", desc: "We dig into your goals, audience, and competitors.", gets: "A project brief and sitemap" },
  { title: "Design", desc: "Wireframes, moodboards, and a clickable prototype.", gets: "A prototype you can click through" },
  { title: "Develop", desc: "We build it, testing on real phones as we go.", gets: "A private staging link" },
  { title: "Launch", desc: "QA, speed tuning, and going live.", gets: "Your live site" },
  { title: "Grow", desc: "Analytics, improvements, and updates.", gets: "Monthly reports" },
];
const COUNT = STEPS.length;
const num = (i: number) => String(i + 1).padStart(2, "0");
const TITLES = STEPS.map((s) => s.title);

// This section's headings use Bricolage Grotesque (loaded in LineSidebar.css).
const FONT = "'Bricolage Grotesque', 'Space Grotesk', sans-serif";
const sectionFont = { "--app-font-display": FONT, "--font-display": FONT } as CSSProperties;
const EASE = [0.76, 0, 0.24, 1] as const;

/* ---------------- The five cards: what the client gets at each step ---------------- */
const CARD_W = 560;
const CARD_H = 400;

function Sheet({ i, name, bg, ink, children }: { i: number; name: string; bg: string; ink: string; children: ReactNode }) {
  return (
    <Card style={{ background: bg, color: ink }}>
      <div className="flex h-full flex-col p-8">
        <div className="flex items-center justify-between font-display text-[22px] font-medium tracking-[-0.01em]">
          {name}
          <span className="opacity-50">{num(i)}</span>
        </div>
        <div className="relative mt-6 min-h-0 flex-1">{children}</div>
      </div>
    </Card>
  );
}

const PAPER = "#f3f4f6";
const INK = "#0b0d12";

function BriefCard() {
  const rows = [
    ["Goal", "More table bookings"],
    ["Audience", "Locals on their phones"],
    ["Main action", "Book a table"],
  ];
  return (
    <Sheet i={0} name="Project brief" bg={PAPER} ink={INK}>
      <dl className="space-y-3">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline gap-4 border-b border-black/10 pb-3">
            <dt className="w-32 shrink-0 font-sans text-[17px] text-black/55">{label}</dt>
            <dd className="font-display text-[23px] font-medium tracking-[-0.01em]">{value}</dd>
          </div>
        ))}
      </dl>
      {/* Sitemap */}
      <div className="absolute inset-x-0 bottom-0">
        <svg viewBox="0 0 496 104" className="w-full" fill="none" stroke="#4F8CFF" strokeWidth="2">
          <path d="M248 36V54M56 68V54H440V68M184 54V68M312 54V68" />
          <rect x="196" y="2" width="104" height="34" rx="9" fill="#4F8CFF" />
          {[0, 128, 256, 384].map((x) => (
            <rect key={x} x={x + 1} y="68" width="110" height="34" rx="9" fill="#fff" />
          ))}
          <g stroke="none" textAnchor="middle" fontSize="16" fontFamily="Inter, sans-serif" fontWeight="500">
            <text x="248" y="25" fill="#fff">Home</text>
            {["Menu", "Gallery", "About", "Book"].map((t, k) => (
              <text key={t} x={56 + k * 128} y="91" fill={INK}>{t}</text>
            ))}
          </g>
        </svg>
      </div>
    </Sheet>
  );
}

function PrototypeCard() {
  const bar = "rounded bg-[#85B7EB]/35";
  return (
    <Sheet i={1} name="Clickable prototype" bg="linear-gradient(140deg,#14224a,#0c1530)" ink="#fff">
      <div className="flex h-full items-stretch gap-14">
        <div className="relative flex-1 rounded-xl border border-[#85B7EB]/40 p-5">
          <div className={`h-6 w-4/5 ${bar}`} />
          <div className={`mt-2.5 h-6 w-3/5 ${bar}`} />
          <div className={`mt-5 h-2.5 w-full ${bar}`} />
          <div className={`mt-2 h-2.5 w-3/4 ${bar}`} />
          <div className="relative mt-7 w-fit">
            <span className="block rounded-full bg-primary px-6 py-3 font-sans text-[17px] font-medium">Book a table</span>
            <span className="absolute -inset-2 border-2 border-primary">
              {["-left-1.5 -top-1.5", "-right-1.5 -top-1.5", "-bottom-1.5 -left-1.5", "-bottom-1.5 -right-1.5"].map((p) => (
                <span key={p} className={`absolute h-2.5 w-2.5 border-2 border-primary bg-[#0c1530] ${p}`} />
              ))}
            </span>
            <MousePointer2 className="absolute -bottom-7 right-2 h-8 w-8 fill-white text-[#0c1530]" />
          </div>
        </div>
        <div className="flex flex-1 flex-col rounded-xl border border-[#85B7EB]/40 p-5">
          <div className={`h-6 w-3/5 ${bar}`} />
          <div className="mt-5 grid flex-1 grid-cols-4 gap-2">
            {Array.from({ length: 16 }, (_, k) => (
              <span key={k} className={`rounded ${k === 9 ? "bg-primary" : "bg-[#85B7EB]/20"}`} />
            ))}
          </div>
          <div className={`mt-4 h-9 w-full ${bar}`} />
        </div>
      </div>
      {/* The link between the two screens */}
      <svg viewBox="0 0 496 288" className="absolute inset-0 h-full w-full" fill="none" stroke="#4F8CFF" strokeWidth="2.5">
        <path d="M178 196C250 196 220 110 272 110" />
        <path d="M263 102L273 110L263 118" />
      </svg>
    </Sheet>
  );
}

function StagingCard() {
  const code: [string, string][] = [
    ["<Hero", ' title="Dinner, sorted" />'],
    ["<Menu", " items={dishes} />"],
    ["<Booking", " tables={12} />"],
    ["<Footer", " />"],
  ];
  return (
    <Sheet i={2} name="Staging link" bg="#101218" ink="#fff">
      <div className="space-y-3.5 pt-1 font-mono text-[18px]">
        {code.map(([tag, rest], k) => (
          <p key={tag} className="whitespace-nowrap">
            <span className="mr-5 text-white/30">{k + 1}</span>
            <span className="text-[#85B7EB]">{tag}</span>
            <span className="text-white/75">{rest}</span>
          </p>
        ))}
      </div>
      <p className="absolute bottom-0 left-0 flex items-center gap-2.5 rounded-full border border-white/15 px-5 py-2.5 font-sans text-[17px]">
        <span className="h-2.5 w-2.5 rounded-full bg-[#F6B21A]" />
        staging.yoursite.com
      </p>
      {/* The build on a phone */}
      <div className="absolute -bottom-16 right-0 h-[310px] w-[150px] rounded-[26px] border-[5px] border-[#2a2e38] bg-[#f6f1e7] p-3 text-[#15120c]">
        <div className="h-24 rounded-xl bg-[#d9622b]" />
        <p className="mt-3 font-display text-[19px] font-semibold leading-[1.05]">Dinner, sorted</p>
        <div className="mt-2.5 h-2 w-full rounded bg-black/15" />
        <div className="mt-1.5 h-2 w-2/3 rounded bg-black/15" />
        <p className="mt-4 rounded-lg bg-[#15120c] py-2 text-center font-sans text-[13px] font-medium text-white">Book a table</p>
      </div>
    </Sheet>
  );
}

function LiveCard() {
  return (
    <Sheet i={3} name="Live site" bg="#4F8CFF" ink="#fff">
      <p className="flex items-center gap-3 rounded-full bg-white px-5 py-3 font-sans text-[19px] font-medium text-[#0b0d12]">
        <span className="h-3 w-3 rounded-full bg-[#22b455]" />
        yoursite.com
      </p>
      <p className="mt-7 font-display text-[68px] font-medium leading-none tracking-[-0.04em]">You're live.</p>
      <ul className="absolute inset-x-0 bottom-0 grid grid-cols-2 gap-x-6 gap-y-3 font-sans text-[18px]">
        {["Tested on phones", "Forms working", "Speed tuned", "Ready for Google"].map((t) => (
          <li key={t} className="flex items-center gap-2.5">
            <Check className="h-5 w-5" strokeWidth={3} />
            {t}
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

function ReportCard() {
  return (
    <Sheet i={4} name="Monthly report" bg={PAPER} ink={INK}>
      <div className="flex gap-6 font-sans text-[17px] text-black/60">
        <span className="flex items-center gap-2"><i className="h-1 w-5 rounded bg-primary" />Visits</span>
        <span className="flex items-center gap-2"><i className="h-1 w-5 rounded bg-[#F6B21A]" />Enquiries</span>
      </div>
      <svg viewBox="0 0 496 170" className="mt-3 w-full" fill="none">
        {[10, 60, 110, 160].map((y) => (
          <path key={y} d={`M0 ${y}H496`} stroke="#0b0d12" strokeOpacity="0.09" />
        ))}
        <path d="M0 138C70 132 96 112 160 108S260 84 320 62S430 32 496 18V160H0Z" fill="#4F8CFF" fillOpacity="0.12" />
        <path d="M0 138C70 132 96 112 160 108S260 84 320 62S430 32 496 18" stroke="#4F8CFF" strokeWidth="4" strokeLinecap="round" />
        <path d="M0 152C90 150 130 140 200 134S350 112 496 84" stroke="#F6B21A" strokeWidth="4" strokeLinecap="round" />
      </svg>
      <p className="absolute inset-x-0 bottom-0 flex items-center justify-between border-t border-black/10 pt-4 font-display text-[21px] font-medium">
        What we improve next
        <span className="font-sans text-[16px] font-normal text-black/55">Every month</span>
      </p>
    </Sheet>
  );
}

// What happens in a step and what the client gets, changing with the list.
function StepDetail({ step }: { step: number }) {
  const reduceMotion = useReducedMotion();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={step}
        initial={{ opacity: 0, y: reduceMotion ? 0 : 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: reduceMotion ? 0 : -8 }}
        transition={{ duration: 0.2, ease: EASE }}
      >
        <p className="font-sans text-[clamp(13px,3.9vw,15px)] leading-snug text-white/75 lg:text-lg">{STEPS[step].desc}</p>
        <p className="mt-2 font-sans text-[clamp(13px,3.6vw,14px)] leading-snug text-[#85B7EB] lg:text-base">You get: {STEPS[step].gets}</p>
      </motion.div>
    </AnimatePresence>
  );
}

export default function Process() {
  const reduceMotion = useReducedMotion();
  const trackRef = useRef<HTMLDivElement>(null);
  const swapRef = useRef<CardSwapHandle>(null);
  const [step, setStep] = useState(0);

  // On phones the cards stack upward instead of sideways, so each can be bigger.
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setWide(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // The section is pinned while you scroll through the five steps.
  const { scrollYProgress } = useScroll({ target: trackRef, offset: ["start start", "end end"] });
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    if (!reduceMotion) setStep(Math.min(COUNT - 1, Math.floor(p * COUNT)));
  });

  // Bring the card on top in line with the step, one swap at a time.
  const shown = useRef(0);
  useEffect(() => {
    const move = () => {
      if (shown.current === step) return false;
      const forward = step > shown.current;
      if (forward) swapRef.current?.next();
      else swapRef.current?.prev();
      shown.current += forward ? 1 : -1;
      return true;
    };
    move();
    const id = setInterval(() => {
      if (!move()) clearInterval(id);
    }, 110);
    return () => clearInterval(id);
  }, [step]);

  const goTo = (i: number) => {
    const track = trackRef.current;
    if (reduceMotion || !track) return setStep(i);
    const top = track.getBoundingClientRect().top + window.scrollY;
    const y = top + ((track.offsetHeight - window.innerHeight) * (i + 0.5)) / COUNT;
    const lenis = (window as unknown as { lenis?: { scrollTo: (y: number) => void } }).lenis;
    if (lenis) lenis.scrollTo(y);
    else window.scrollTo({ top: y, behavior: "smooth" });
  };

  return (
    <section id="process" style={sectionFont} className="border-y border-white/5 bg-[#050505]">
      <div ref={trackRef} className={reduceMotion ? "" : "h-[320svh]"}>
        <div className={`flex flex-col overflow-hidden ${reduceMotion ? "py-24" : "sticky top-0 h-[100svh] pb-5 pt-[84px] lg:py-0"}`}>
          <div className="container mx-auto flex min-h-0 flex-1 flex-col px-5 md:px-12 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-12">
            {/* Heading, and on desktop the list of steps */}
            <div className="lg:pt-16">
              <p className="mb-4 hidden font-sans text-sm text-muted-foreground lg:block">Process</p>
              <h2 className="max-w-[15ch] font-display text-[clamp(28px,min(9vw,5svh),44px)] font-semibold leading-[1.05] tracking-[-0.035em] text-white lg:text-[clamp(40px,min(4.2vw,7.4svh),64px)]">
                First call to launch in <span className="whitespace-nowrap text-primary">14 to 30 days.</span>
              </h2>
              <p className="mt-5 hidden max-w-[44ch] font-sans text-base leading-relaxed text-muted-foreground lg:block">
                Your plan sets the date, and we put it in writing. In a hurry? Express goes live in 24 hours.
              </p>

              <div className="mt-[clamp(24px,4.5svh,44px)] hidden lg:block">
                <LineSidebar
                  items={TITLES}
                  active={step}
                  onItemClick={goTo}
                  textColor="#8a8d94"
                  markerColor="#4a4d55"
                  fontSize="clamp(26px, 4.2svh, 38px)"
                  itemGap="clamp(8px, 1.5svh, 14px)"
                  markerLength={64}
                  markerGap={18}
                  maxShift={26}
                  className="font-display font-semibold tracking-[-0.03em]"
                />
                <div className="mt-[clamp(18px,3.4svh,32px)] min-h-[84px]">
                  <StepDetail step={step} />
                </div>
              </div>
            </div>

            {/* The card stack */}
            <div className={`relative -mx-4 min-h-0 flex-1 lg:mx-0 lg:h-[min(640px,80svh)] lg:flex-none lg:pt-10 ${reduceMotion ? "h-[340px] flex-none" : ""}`}>
              <CardSwap
                ref={swapRef}
                width={CARD_W}
                height={CARD_H}
                cardDistance={wide ? 44 : 14}
                verticalDistance={wide ? 46 : 40}
                depth={wide ? 70 : 60}
                skewAmount={4}
                visibleCards={4}
                hoverSpread={0.15}
                parallax={0.3}
                dim={0.75}
                cardRadius={26}
                autoplay={false}
                draggable={false}
                intro={false}
                controlled
                onCardClick={goTo}
              >
                <BriefCard />
                <PrototypeCard />
                <StagingCard />
                <LiveCard />
                <ReportCard />
              </CardSwap>
            </div>

            {/* Phone and tablet: the same list, with the step's detail beside it */}
            <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 pb-1 sm:gap-5 lg:hidden">
              <LineSidebar
                items={TITLES}
                active={step}
                onItemClick={goTo}
                textColor="#8a8d94"
                markerColor="#4a4d55"
                fontSize="clamp(19px, 3.1svh, 25px)"
                itemGap="clamp(6px, 1.3svh, 12px)"
                markerLength={22}
                markerGap={10}
                maxShift={10}
                className="w-[min(172px,43vw)] font-display font-semibold tracking-[-0.02em]"
              />
              <div className="min-h-[104px] border-l border-white/10 pl-4">
                <StepDetail step={step} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
