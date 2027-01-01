import { useEffect, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useInView, useReducedMotion } from "framer-motion";
import { AppWindow, ArrowUpRight, Blocks, Check, Files, type LucideIcon } from "lucide-react";
import { scrollToSection } from "@/lib/smoothscroll";
import GridDistortion from "@/components/GridDistortion";
import SectionHeading from "@/components/SectionHeading";
import { PLAN_EVENT } from "@/lib/site";

// ---- Edit your offers here ----

// The 24-hour express build. Leave price as "" to hide it until decided.
const EXPRESS = {
  price: "",
  title: "Live in 24 hours",
  scope: "One landing page, designed, built, and launched in a day.",
  note: "The 24-hour clock starts once we have your content and logo.",
};

// The plan in the middle card: bigger, lifted, and in colour.
const FEATURED = "Pro";
// The small label on that card.
const CHIP = "Our pick";
// "white" or "black": the colour of that middle card.
const MIDDLE: string = "white";
// Each plan has two pictures in frontend/public/pricing/: starter.webp for desktop,
// starter-phone.webp for phones, and the same for pro and business.
const picture = (name: string, phone: boolean) => `/pricing/${name.toLowerCase()}${phone ? "-phone" : ""}.webp`;

// Items are copied from the original plan cards; nothing added.
interface Plan {
  name: string;
  icon: LucideIcon;
  forWhom: string;
  price: string;
  delivery: string;
  pages: string;
  revisions: string;
  items: string[];
}
const PLANS: Plan[] = [
  {
    name: "Starter",
    icon: AppWindow,
    forWhom: "One page that does one job",
    price: "₹9,999",
    delivery: "14 days",
    pages: "1 landing page",
    revisions: "1 round",
    items: ["Landing page", "Mobile responsive", "5 sections", "Basic SEO", "1 revision round"],
  },
  {
    name: "Pro",
    icon: Files,
    forWhom: "A complete site for your brand",
    price: "₹15,999",
    delivery: "21 days",
    pages: "Up to 10",
    revisions: "3 rounds",
    items: ["Custom web design", "Up to 10 pages", "Advanced SEO", "CMS integration", "Analytics setup", "3 revision rounds", "Priority support"],
  },
  {
    name: "Business",
    icon: Blocks,
    forWhom: "Stores, platforms, and web apps",
    price: "₹21,999+",
    delivery: "30 days",
    pages: "Unlimited",
    revisions: "Unlimited",
    items: ["Full custom platform", "Unlimited pages", "E-commerce / SaaS", "AI integrations", "Performance optimization", "Unlimited revisions", "Dedicated PM"],
  },
];

// Featured plan in the middle, the other two either side of it.
const SIDES = PLANS.filter((p) => p.name !== FEATURED);
const ORDER = [SIDES[0], PLANS.find((p) => p.name === FEATURED)!, SIDES[1]];

const EASE = [0.76, 0, 0.24, 1] as const;

/* ---------- Express card: the only solid-blue block in the section ---------- */
function Clock({ className }: { className: string }) {
  const reduceMotion = useReducedMotion();
  return (
    <svg viewBox="0 0 90 90" aria-hidden="true" className={`shrink-0 ${className}`}>
      <circle cx="45" cy="45" r="36" fill="none" stroke="rgba(255,255,255,.25)" strokeWidth="6" />
      <motion.circle
        cx="45" cy="45" r="36" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round"
        strokeDasharray="60 166"
        style={{ rotate: -90, transformOrigin: "50% 50%" }}
        animate={reduceMotion ? undefined : { strokeDashoffset: [0, -226] }}
        transition={{ duration: 8, ease: "linear", repeat: Infinity }}
      />
      <text x="45" y="53" textAnchor="middle" fill="#fff" fontSize="23" fontWeight="600" fontFamily="Inter, sans-serif">
        24h
      </text>
    </svg>
  );
}

// Tells the Contact chat which offer the visitor chose, then glides there.
function goToContact(plan: string) {
  window.dispatchEvent(new CustomEvent(PLAN_EVENT, { detail: plan }));
  scrollToSection("#contact");
}

function ExpressCard() {
  return (
    <div className="grid grid-cols-[56px_minmax(0,1fr)] items-center gap-x-4 gap-y-4 rounded-[24px] bg-primary p-4 text-white md:p-8 lg:grid-cols-[96px_minmax(0,1fr)_auto] lg:gap-x-8">
      <Clock className="h-14 w-14 lg:h-24 lg:w-24" />
      <div>
        <h3 className="font-sans text-xl font-medium leading-tight tracking-[-0.02em] lg:text-4xl">{EXPRESS.title}</h3>
        <p className="mt-1 font-sans text-[15px] leading-snug text-white/95 lg:mt-2 lg:text-lg">{EXPRESS.scope}</p>
      </div>
      <div className="col-span-2 flex flex-col gap-3 lg:col-span-1 lg:items-end">
        {EXPRESS.price && <p className="font-sans text-3xl font-semibold">{EXPRESS.price}</p>}
        <button
          type="button"
          onClick={() => goToContact("Express 24-hour build")}
          className="interactive group flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-white px-7 font-sans text-[15px] font-medium text-[#0b0d12] lg:w-fit"
        >
          Book an express build
          <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:rotate-45" />
        </button>
        <p className="text-center font-sans text-[13px] leading-snug text-white/90 lg:max-w-[34ch] lg:text-right">{EXPRESS.note}</p>
      </div>
    </div>
  );
}

/* ---------- Price: small rupee sign, big number that counts up when it appears ---------- */
function Price({ value, className }: { value: string; className: string }) {
  const reduceMotion = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.8 });
  const shown = useRef(0);
  const amount = Number(value.replace(/\D/g, ""));
  const suffix = value.endsWith("+") ? "+" : "";
  const write = (n: number) => Math.round(n).toLocaleString("en-IN");

  useEffect(() => {
    const el = ref.current;
    if (!el || reduceMotion || !inView) return;
    const from = shown.current || amount * 0.6;
    const run = animate(from, amount, {
      duration: 0.7,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (n) => {
        shown.current = n;
        el.textContent = write(n);
      },
    });
    return () => run.stop();
  }, [amount, inView, reduceMotion]);

  return (
    <span className={`block whitespace-nowrap font-sans font-medium leading-none tracking-[-0.045em] tabular-nums ${className}`}>
      <span className="sr-only">{value}</span>
      <span aria-hidden="true" className="mr-[0.14em] text-[max(0.42em,13px)] font-normal tracking-normal opacity-60">₹</span>
      <span ref={ref} aria-hidden="true">{write(amount)}</span>
      {suffix && <span aria-hidden="true" className="ml-[0.1em] text-[0.5em] font-normal tracking-normal opacity-60">{suffix}</span>}
    </span>
  );
}

const WHITE = MIDDLE === "white";
// Colours for the middle card, then for the two side cards.
const LIGHT = { card: "bg-white text-black", soft: "text-black/60", panel: "bg-[#f1f1f1]", item: "text-black/85", tick: "text-black", button: "bg-black text-white hover:bg-[#262626]", ring: "border-black/35", on: "border-black bg-black text-white" };
const DARK = { card: "bg-[#0d0d0d] text-white", soft: "text-white/60", panel: "bg-black", item: "text-white/85", tick: "text-white/50", button: "bg-[#1a1a1a] text-white hover:bg-[#262626]", ring: "border-white/35", on: "border-white bg-white text-black" };
const MID = WHITE ? LIGHT : { ...DARK, button: "bg-white text-black hover:bg-white/90", tick: "text-[#85B7EB]" };

/* ---------- The picture you can smudge. On dark cards it melts into the card ---------- */
function Picture({ src, melt, className }: { src: string; melt: boolean; className: string }) {
  const fade = melt ? "linear-gradient(to bottom, #000 30%, transparent 76%)" : undefined;
  return (
    <span className={`block overflow-hidden ${className}`}>
      <span className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${src})`, maskImage: fade, WebkitMaskImage: fade }}>
        <GridDistortion imageSrc={src} grid={26} radius={0.22} strength={0.22} relaxation={0.95} softness={1} chroma={0.35} idle={0.35} clickRipple />
      </span>
    </span>
  );
}

const chip = "pointer-events-none absolute z-10 rounded-full bg-black font-sans font-medium text-white";

// The middle card rises and the side cards slide out from behind it, once.
const enter = (i: number, still: boolean | null) => ({
  initial: still ? (false as const) : i === 1 ? { x: "0%", y: 36 } : { x: i === 0 ? "40%" : "-40%", y: 20 },
  whileInView: { x: "0%", y: 0 },
  viewport: { once: true, amount: 0.3 },
  transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] as const },
});

/* ---------- Phone and tablet: all three prices side by side, details below ---------- */
function Podium({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  const still = useReducedMotion();
  const active = ORDER.findIndex((p) => p.name === value);

  return (
    <div className="mx-auto max-w-[640px]">
      {/* touch-pan-y: a sideways finger smudges the picture instead of going back a page */}
      <div role="radiogroup" aria-label="Plans" className="-mx-2 flex touch-pan-y items-stretch sm:mx-0">
        {ORDER.map((p, i) => {
          const mid = i === 1;
          const on = i === active;
          const c = mid ? MID : DARK;
          return (
            <motion.button
              key={p.name}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(p.name)}
              {...enter(i, still)}
              className={`interactive relative flex flex-col text-left ${c.card} ${
                mid
                  ? `z-10 w-[43%] rounded-[24px] p-1.5 shadow-[0_18px_50px_rgba(0,0,0,.9)] ${WHITE ? "" : "ring-1 ring-white/20"}`
                  : `mb-4 mt-10 w-[32.5%] justify-end rounded-[22px] border py-3.5 ${on ? "border-white/60" : "border-white/12"} ${
                      i === 0 ? "-mr-[4%] pl-3 pr-[6%]" : "-ml-[4%] pl-[6%] pr-2"
                    }`
              }`}
            >
              <Picture
                src={picture(p.name, true)}
                melt={!mid || !WHITE}
                className={mid ? "relative h-[112px] w-full rounded-[19px] sm:h-[180px]" : "absolute inset-x-0 top-0 h-[108px] rounded-t-[21px] sm:h-[170px]"}
              />
              {mid && <span className={`${chip} right-3.5 top-3.5 px-2.5 py-1 text-xs`}>{CHIP}</span>}
              <span className={`relative block w-full ${mid ? "px-2 pb-3 pt-4 sm:px-4 sm:pb-5" : ""}`}>
                <span className={`block font-sans font-medium leading-none tracking-[-0.03em] ${mid ? "text-[21px] sm:text-3xl" : "text-base sm:text-2xl"}`}>{p.name}</span>
                <span className={`block ${mid ? "mt-3" : "mt-2.5"}`}>
                  <Price value={p.price} className={mid ? "text-[clamp(27px,8.9vw,62px)]" : "text-[clamp(17px,5.6vw,40px)]"} />
                </span>
                <span className="mt-3 flex items-center justify-between">
                  <span className={`whitespace-nowrap font-sans text-[13px] leading-none sm:text-base ${c.soft}`}>{p.delivery}</span>
                  <span aria-hidden="true" className={`grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border max-[350px]:hidden ${on ? c.on : c.ring}`}>
                    {on && <Check className="h-3 w-3" strokeWidth={3} />}
                  </span>
                </span>
              </span>
            </motion.button>
          );
        })}
      </div>

      <div className="relative mt-5 rounded-[24px] border border-white/12 bg-[#0d0d0d] p-1.5">
        {/* Pointer under the chosen card */}
        <span
          aria-hidden="true"
          className="absolute -top-[7px] h-3 w-3 -translate-x-1/2 rotate-45 border-l border-t border-white/12 bg-[#0d0d0d]"
          style={{ left: ["15%", "50%", "85%"][active] }}
        />
        {/* All three lists share one cell, so switching never moves the page */}
        <div className="grid" aria-live="polite">
          {ORDER.map((p, i) => (
            <div key={p.name} className={`col-start-1 row-start-1 ${i === active ? "" : "invisible"}`}>
              <p className="px-3.5 py-2.5 font-sans text-[15px] leading-snug text-white/70 sm:text-base">{p.forWhom}</p>
            </div>
          ))}
        </div>
        <div className="rounded-[19px] bg-black p-1.5">
          <div className="grid px-2 pb-4 pt-3.5">
            {ORDER.map((p, i) => (
              <ul key={p.name} className={`col-start-1 row-start-1 grid grid-cols-[1.12fr_1fr] content-start gap-x-2 gap-y-2 ${i === active ? "" : "invisible"}`}>
                {p.items.map((item) => (
                  <li key={item} className="flex items-start gap-2 font-sans text-sm leading-snug text-white/85 sm:text-base">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-white/50" strokeWidth={2} aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            ))}
          </div>
          <button
            type="button"
            onClick={() => goToContact(`${value} plan`)}
            className="interactive group flex h-[52px] w-full items-center justify-center gap-2 rounded-[15px] bg-white font-sans text-base font-medium text-black"
          >
            Start with {value}
            <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:rotate-45" />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Desktop: the same trio as full cards ---------- */
function PlanCard({ plan, index }: { plan: Plan; index: number }) {
  const still = useReducedMotion();
  const mid = index === 1;
  const c = mid ? MID : DARK;
  return (
    <motion.article
      {...enter(index, still)}
      className={`relative flex flex-col p-2 ${c.card} ${
        mid
          ? `z-10 rounded-[34px] shadow-[0_30px_90px_rgba(0,0,0,.95)] ${WHITE ? "" : "ring-1 ring-white/20"}`
          : `mb-7 mt-14 rounded-[32px] border border-white/12 ${index === 0 ? "-mr-6 pr-8" : "-ml-6 pl-8"}`
      }`}
    >
      <Picture
        src={picture(plan.name, false)}
        melt={!mid || !WHITE}
        className={mid ? "relative h-[clamp(160px,23svh,215px)] w-full shrink-0 rounded-[26px]" : "absolute inset-x-0 top-0 h-[clamp(200px,28svh,260px)] rounded-t-[31px]"}
      />
      {/* Keeps the side cards' text below their picture */}
      {!mid && <span aria-hidden="true" className="block h-[clamp(110px,16svh,150px)] shrink-0" />}
      <span className={`pointer-events-none absolute top-5 z-10 grid h-14 w-14 place-items-center rounded-2xl bg-black text-white ${index === 2 ? "left-12" : "left-5"}`}>
        <plan.icon className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
      </span>
      {mid && <span className={`${chip} right-5 top-5 px-3.5 py-1.5 text-[13px]`}>{CHIP}</span>}
      <div className={`relative px-5 pb-6 ${mid ? "pt-6" : "pt-8"}`}>
        <h3 className={`font-sans font-medium leading-none tracking-[-0.04em] ${mid ? "text-[34px]" : "text-[30px]"}`}>{plan.name}</h3>
        <p className={`mt-2.5 font-sans text-base leading-snug lg:min-h-[2.75em] xl:min-h-0 ${c.soft}`}>{plan.forWhom}</p>
        <div className="mt-6 flex items-end justify-between gap-3">
          <Price value={plan.price} className={mid ? "text-[clamp(50px,5.4vw,80px)]" : "text-[clamp(36px,3.6vw,54px)]"} />
          <p className={`whitespace-nowrap text-right font-sans text-[15px] leading-tight ${c.soft}`}>
            Live in
            <br />
            {plan.delivery}
          </p>
        </div>
      </div>
      <div className={`relative flex flex-1 flex-col rounded-[26px] p-2 ${c.panel}`}>
        <ul className="grid gap-3 px-3.5 pb-6 pt-5">
          {plan.items.map((item) => (
            <li key={item} className={`flex items-center gap-3 font-sans text-base leading-snug ${c.item}`}>
              <Check className={`h-[18px] w-[18px] shrink-0 ${c.tick}`} strokeWidth={2} aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => goToContact(`${plan.name} plan`)}
          className={`interactive group mt-auto flex h-14 w-full items-center justify-center gap-2 rounded-[20px] font-sans text-base font-medium transition-colors ${c.button}`}
        >
          Start with {plan.name}
          <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:rotate-45" />
        </button>
      </div>
    </motion.article>
  );
}

/* ---------- Comparison table: only rows every plan states ---------- */
function Compare({ active }: { active: string }) {
  const rows: [string, (p: Plan) => string][] = [
    ["Price", (p) => p.price],
    ["Pages", (p) => p.pages],
    ["Delivery", (p) => p.delivery],
    ["Revisions", (p) => p.revisions],
    ["Includes", (p) => p.items.join(", ")],
  ];
  return (
    <div className="-mx-6 overflow-x-auto px-6 md:mx-0 md:px-0">
      <table className="w-full min-w-[560px] table-fixed border-collapse font-sans text-sm">
        <thead>
          <tr>
            <th className="w-28" />
            {PLANS.map((p) => (
              <th key={p.name} className={`px-4 py-3 text-left font-sans text-lg font-medium ${p.name === active ? "bg-white/10 text-white" : "text-white/80"}`}>
                {p.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, get]) => (
            <tr key={label} className="border-t border-white/10">
              <th className="py-3 pr-4 text-left align-top font-normal text-muted-foreground">{label}</th>
              {PLANS.map((p) => (
                <td key={p.name} className={`px-4 py-3 align-top ${p.name === active ? "bg-white/10 text-white" : "text-white/70"}`}>
                  {get(p)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Pricing() {
  const [plan, setPlan] = useState(FEATURED);
  const [compareOpen, setCompareOpen] = useState(false);

  // Only build the cards this screen shows, so only three pictures run, not six.
  const [isDesktop, setIsDesktop] = useState(() => window.matchMedia("(min-width: 1024px)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(mq.matches);
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return (
    <section id="pricing" className="relative z-10 bg-background py-20 md:py-32">
      <div className="container mx-auto px-5 md:px-12">
        <p className="mb-4 font-sans text-sm text-muted-foreground">Pricing</p>
        <SectionHeading className="font-display text-5xl font-medium leading-none tracking-[-0.03em] text-white md:text-7xl">
          Clear prices.
        </SectionHeading>

        {isDesktop ? (
          <div className="mt-14 grid grid-cols-[1fr_1.12fr_1fr]">
            {ORDER.map((p, i) => (
              <PlanCard key={p.name} plan={p} index={i} />
            ))}
          </div>
        ) : (
          <div className="mt-7">
            <Podium value={plan} onChange={setPlan} />
          </div>
        )}

        <div className="relative z-20 mx-auto mt-4 max-w-[640px] lg:mt-8 lg:max-w-none"><ExpressCard /></div>

        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={() => setCompareOpen((o) => !o)}
            aria-expanded={compareOpen}
            className="interactive flex h-11 items-center font-sans text-base text-white"
          >
            <span className="border-b border-white/30 pb-px">{compareOpen ? "Hide comparison" : "Compare all plans"}</span>
          </button>
        </div>
        <AnimatePresence initial={false}>
          {compareOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.45, ease: EASE }}
              className="overflow-hidden"
            >
              <div className="pt-4"><Compare active={plan} /></div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
