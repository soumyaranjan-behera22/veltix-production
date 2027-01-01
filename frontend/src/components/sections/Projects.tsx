import { createRef, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import {
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import SectionHeading from "@/components/SectionHeading";
import { scrollToSection } from "@/lib/smoothscroll";
import { TAP_THALI_URL } from "@/lib/site";

// ---------------------------------------------------------------------------
// Your projects. Add one object per real project, in the order you want.
// Put each screenshot in frontend/public/work/ (about 1600px wide).
// url is optional: leave it out and the card simply has no "Visit site" link.
// ---------------------------------------------------------------------------
type Project = {
  title: string;
  summary: string;
  category: string;
  year: string;
  tech: string[];
  image: string;
  url?: string;
  accent?: { bg: string; ink: string }; // strip colour; otherwise picked in order
};

const PROJECTS: Project[] = [
  {
    title: "Tap Thali",
    summary: "QR ordering for cafes and restaurants, designed, built, and run by Veltix",
    category: "Our product",
    year: "2026",
    tech: ["React", "Supabase", "Cloudflare"],
    image: "/work/tap-thali.webp",
    url: TAP_THALI_URL,
    accent: { bg: "#F6B21A", ink: "#15120c" },
  },
  {
    title: "NexaBank",
    summary: "Digital banking platform",
    category: "Fintech",
    year: "2024",
    tech: ["React", "Node.js", "Stripe"],
    image: "/work/nexabank.webp",
  },
  // Concept work: self-initiated designs, labelled "concept" so visitors
  // know they aren't client projects. Replace them as real work comes in.
  {
    title: "Ember",
    summary: "Concept: coffee subscription store",
    category: "E-commerce concept",
    year: "2026",
    tech: ["React", "Shopify"],
    image: "/work/ember.webp",
  },
  {
    title: "Stride",
    summary: "Concept: fitness app landing page",
    category: "App landing concept",
    year: "2026",
    tech: ["Next.js", "Framer Motion"],
    image: "/work/stride.webp",
  },
  {
    title: "Nivaas",
    summary: "Concept: homestay booking site",
    category: "Booking concept",
    year: "2026",
    tech: ["React", "Node.js"],
    image: "/work/nivaas.webp",
  },
  // {
  //   title: "Project name",
  //   summary: "One line on what you built",
  //   category: "E-commerce",
  //   year: "2025",
  //   tech: ["Next.js", "Shopify"],
  //   image: "/work/project-name.webp",
  //   url: "https://example.com",
  // },
];

// Same stacking feel as React Bits ScrollStack, built on the page's own
// scroll instead of starting a second smooth-scroll engine.
const STACK = {
  topDesktop: 104, // where the first card sticks, in px from the top
  topPhone: 84,
  bandDesktop: 52, // height of each card's coloured strip...
  bandPhone: 44,
  peekDesktop: 42, // ...and how much of it stays visible in the finished pile
  peekPhone: 35,
  baseScale: 0.88, // how small the back card gets; later ones shrink less
};
const TOTAL = PROJECTS.length + 1; // the projects, plus the closing card

const EASE = [0.76, 0, 0.24, 1] as const;

// Strip colours, in order. They repeat if you have more projects.
// ink is the text colour that reads on that strip.
const ACCENTS = [
  { bg: "#4F8CFF", ink: "#ffffff" }, // Veltix blue
  { bg: "#F3EFE6", ink: "#1a1a1a" }, // paper, same as the Pricing receipt
  { bg: "#1E3A8A", ink: "#ffffff" }, // deep navy
  { bg: "#1F5745", ink: "#ffffff" }, // hill green
];

// One sticky layer of the pile. It shrinks while the next layer slides over it.
function Layer({
  i,
  selfRef,
  nextRef,
  pull,
  isDesktop,
  reduceMotion,
  children,
}: {
  i: number;
  selfRef: RefObject<HTMLDivElement | null>;
  nextRef: RefObject<HTMLDivElement | null>;
  pull: { before: number; after: number };
  isDesktop: boolean;
  reduceMotion: boolean | null;
  children: ReactNode;
}) {
  const top = topFor(i, isDesktop);
  const isLast = i === TOTAL - 1;
  // 0 when the next card enters the bottom of the screen, 1 when it lands.
  const { scrollYProgress: next } = useScroll({
    target: isLast ? selfRef : nextRef,
    offset: ["start end", `start ${topFor(i + 1, isDesktop)}px`],
  });
  // Written as a function for the same reason as the hero (native scroll
  // timelines misfire on sticky elements).
  const size = STACK.baseScale + (i / (TOTAL - 1)) * (1 - STACK.baseScale);
  const scale = useTransform(next, (v) =>
    reduceMotion || isLast ? 1 : 1 - Math.min(Math.max(v, 0), 1) * (1 - size),
  );
  return (
    <div
      ref={selfRef}
      className="sticky"
      style={{ top, marginTop: i === 0 ? 0 : `calc(14svh - ${pull.before}px)`, marginBottom: pull.after }}
    >
      <motion.article
        style={{ scale }}
        className="relative origin-top overflow-hidden rounded-3xl bg-[#0c0d10] shadow-[0_-10px_30px_rgba(0,0,0,0.35)]"
      >
        {children}
      </motion.article>
    </div>
  );
}

const topFor = (i: number, isDesktop: boolean) =>
  isDesktop ? STACK.topDesktop + i * STACK.peekDesktop : STACK.topPhone + i * STACK.peekPhone;

function ProjectCard({ project, i, isDesktop }: { project: Project; i: number; isDesktop: boolean }) {
  const band = isDesktop ? STACK.bandDesktop : STACK.bandPhone;
  const accent = project.accent ?? ACCENTS[(i - 1 + ACCENTS.length) % ACCENTS.length];
  const num = String(i + 1).padStart(2, "0");

  return (
    <>
        {/* Coloured strip: stays visible when later cards stack on top */}
        <div
          className="flex items-center justify-between gap-4 px-6 font-sans text-sm font-medium md:px-10"
          style={{ height: band, background: accent.bg, color: accent.ink }}
        >
          <span className="flex items-center gap-3 truncate">
            <span className="opacity-60">{num}</span>
            <span className="truncate">{project.title}</span>
          </span>
          <span className="shrink-0 opacity-70">
            {project.category}
            <span className="max-[374px]:hidden">, {project.year}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 border-x border-b border-white/10 lg:h-[min(480px,calc(100svh-400px))] lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] rounded-b-3xl">
          {/* Screenshot: on top on phones, on the right on desktop */}
          <div className="relative order-1 aspect-[16/10] overflow-hidden border-b border-white/10 lg:order-2 lg:aspect-auto lg:h-full lg:border-b-0 lg:border-l">
            <img
              src={project.image}
              alt={`${project.title}, ${project.summary}`}
              loading="lazy"
              className="h-full w-full object-cover object-left-top"
            />
          </div>

          {/* Details */}
          <div className="order-2 flex flex-col p-6 md:p-10 lg:order-1">
            <h3 className="font-display text-[34px] font-medium leading-none tracking-[-0.03em] text-white md:text-5xl lg:mt-auto lg:text-6xl">
              {project.title}
            </h3>
            <p className="mt-3 font-sans text-base text-muted-foreground md:text-lg">{project.summary}</p>
            <div className="mt-6 flex flex-wrap items-center gap-2">
              {project.tech.map((t) => (
                <span key={t} className="rounded-full border border-white/15 px-3 py-1 font-sans text-xs text-white/85">
                  {t}
                </span>
              ))}
            </div>
            {project.url && (
              <a
                href={project.url}
                target="_blank"
                rel="noopener noreferrer"
                className="interactive group mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-white/25 font-sans text-[15px] font-medium text-white transition-colors hover:border-white md:w-fit md:rounded-full md:px-6"
              >
                Visit site
                <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:rotate-45" />
              </a>
            )}
          </div>
        </div>
    </>
  );
}

// The last card lands on the finished pile: the visitor's own project.
function YoursCard({ isDesktop, minHeight }: { isDesktop: boolean; minHeight: number }) {
  const reduceMotion = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const landed = useInView(ref, { once: true, amount: 0.6 });
  const on = landed || !!reduceMotion;
  const corner = "absolute h-2.5 w-2.5 border-2 border-white bg-primary md:h-3 md:w-3";
  return (
    <div ref={ref} style={{ minHeight }} className="bg-primary text-white">
      <div
        className="flex items-center justify-between gap-4 px-6 font-sans text-sm font-medium md:px-10"
        style={{ height: isDesktop ? STACK.bandDesktop : STACK.bandPhone }}
      >
        <span className="flex items-center gap-3">
          <span className="opacity-70">{String(TOTAL).padStart(2, "0")}</span>
          Your project
        </span>
        <span className="opacity-80">Next</span>
      </div>
      <div className="flex flex-col items-start px-6 pb-7 pt-6 md:px-10 md:pb-10 lg:h-[min(440px,calc(100svh-400px))] lg:justify-between lg:pt-10">
        <h3 className="font-display text-[clamp(44px,13.5vw,64px)] font-medium leading-[1.08] tracking-[-0.04em] lg:text-[clamp(56px,min(7.4vw,10.5svh),112px)] lg:leading-[1]">
          Next up:
          <br />
          <span className="relative ml-[0.1em] mt-[0.14em] inline-block px-[0.14em] pb-[0.14em]">
            {/* Masked only while it rises, so no letter is ever cut */}
            <motion.span
              className="inline-block"
              initial={{ opacity: 0, y: "45%" }}
              animate={on ? { opacity: 1, y: "0%" } : {}}
              transition={{ duration: reduceMotion ? 0 : 0.6, ease: EASE }}
            >
              yours.
            </motion.span>
            <motion.span
              aria-hidden="true"
              className="absolute inset-0 border-2 border-white"
              initial={{ opacity: 0, scaleX: 0.3 }}
              animate={on ? { opacity: 1, scaleX: 1 } : {}}
              style={{ originX: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.55, delay: reduceMotion ? 0 : 0.35, ease: EASE }}
            >
              {["-left-1.5 -top-1.5", "-right-1.5 -top-1.5", "-bottom-1.5 -left-1.5", "-bottom-1.5 -right-1.5"].map((c) => (
                <span key={c} className={`${corner} ${c}`} />
              ))}
            </motion.span>
          </span>
        </h3>
        <div className="mt-6 flex w-full flex-col gap-5 md:flex-row md:items-center md:justify-between lg:mt-0">
          <p className="max-w-[38ch] font-sans text-base leading-snug text-white/90 md:text-lg">
            Tell us what you need. You'll have a reply within 24 hours.
          </p>
          <button
            type="button"
            onClick={() => scrollToSection("#contact")}
            className="interactive group flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-white font-sans text-[15px] font-medium text-[#0b0d12] md:w-fit md:shrink-0 md:rounded-full md:px-7"
          >
            Start a project
            <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:rotate-45" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Projects() {
  const reduceMotion = useReducedMotion();
  const [isDesktop, setIsDesktop] = useState(false);
  // One ref per card, so each card can watch the one after it.
  const cardRefs = useRef(Array.from({ length: TOTAL }, () => createRef<HTMLDivElement>()));

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Every card gets a bottom margin that lines their bottom edges up in the
  // finished pile. Without it each card lets go at a different moment, and the
  // pile falls apart as the section scrolls away.
  const [pulls, setPulls] = useState<number[]>(() => Array(TOTAL).fill(0));
  const [lastHeight, setLastHeight] = useState(0);
  useLayoutEffect(() => {
    const cards = cardRefs.current.map((ref) => ref.current);
    const measure = () => {
      const bottoms = cards.map((card, i) => topFor(i, isDesktop) + (card?.offsetHeight ?? 0));
      const lowest = Math.max(...bottoms);
      const next = bottoms.map((b) => lowest - b);
      // Tall enough that no earlier card shows below the closing one.
      setLastHeight(Math.max(...bottoms.slice(0, -1)) - topFor(TOTAL - 1, isDesktop));
      setPulls((old) => (old.every((v, i) => v === next[i]) ? old : next));
    };
    measure();
    const ro = new ResizeObserver(measure);
    cards.forEach((card) => card && ro.observe(card));
    return () => ro.disconnect();
  }, [isDesktop]);

  const layer = (i: number) => ({
    i,
    selfRef: cardRefs.current[i],
    nextRef: cardRefs.current[i + 1] ?? cardRefs.current[i],
    pull: { before: pulls[i - 1] ?? 0, after: pulls[i] },
    isDesktop,
    reduceMotion,
  });

  return (
    <section id="work" className="relative z-10 bg-background py-24 md:py-32">
      <div className="container mx-auto px-5 md:px-12">
        <div className="mb-12 md:mb-20">
          <p className="mb-4 font-sans text-sm text-muted-foreground">Work</p>
          <SectionHeading className="font-display text-5xl font-medium leading-none tracking-[-0.03em] text-white md:text-7xl">
            Selected work
          </SectionHeading>
        </div>

        <div>
          {PROJECTS.map((project, i) => (
            <Layer key={project.title} {...layer(i)}>
              <ProjectCard project={project} i={i} isDesktop={isDesktop} />
            </Layer>
          ))}
          <Layer {...layer(TOTAL - 1)}>
            <YoursCard isDesktop={isDesktop} minHeight={lastHeight} />
          </Layer>
          {/* Room for the finished pile to rest before the page moves on */}
          {!reduceMotion && <div aria-hidden="true" className="h-[45svh]" />}
        </div>
      </div>
    </section>
  );
}
