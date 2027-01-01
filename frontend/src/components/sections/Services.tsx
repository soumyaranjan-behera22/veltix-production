import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { useScrollInView } from "@/lib/useScrollInView";
import { scrollToSection } from "@/lib/smoothscroll";
import { DEMO_EVENT, TAP_THALI_URL } from "@/lib/site";
import CircularGallery, { type GalleryControls } from "@/components/CircularGallery";
import FlowingMenu from "@/components/FlowingMenu";
import SectionHeading from "@/components/SectionHeading";

// Edit services here. Images live in frontend/public/services/.
// "included" should list what you actually deliver.
// "product" marks something Veltix made itself: it gets a tag and demo buttons.
interface Service {
  title: string;
  desc: string;
  included: string[];
  image: string;
  product?: boolean;
}
const SERVICES: Service[] = [
  {
    title: "Web design",
    desc: "Interfaces that earn trust in the first five seconds.",
    included: ["Wireframes", "UI design", "Clickable prototype"],
    image: "/services/web-design.webp",
  },
  {
    title: "Web development",
    desc: "React and Next.js builds made for speed and scale.",
    included: ["Front-end build", "CMS setup", "Launch and hosting"],
    image: "/services/web-development.webp",
  },
  {
    title: "Landing pages",
    desc: "One page, one goal, built for a specific campaign.",
    included: ["Page structure", "Design and build", "Analytics setup"],
    image: "/services/landing-pages.webp",
  },
  {
    title: "E-commerce",
    desc: "Shopify and headless stores built to sell.",
    included: ["Store design", "Checkout flow", "Payment integrations"],
    image: "/services/e-commerce.webp",
  },
  {
    title: "SEO",
    desc: "Technical and content SEO so the right people find you.",
    included: ["Technical audit", "On-page fixes", "Content plan"],
    image: "/services/seo.webp",
  },
  {
    title: "Brand identity",
    desc: "Logo, type, and colour that work together.",
    included: ["Logo", "Colour palette", "Type system"],
    image: "/services/brand-identity.webp",
  },
  {
    title: "Website redesign",
    desc: "Turn an outdated site into one that converts.",
    included: ["Site audit", "Redesign", "Content migration"],
    image: "/services/website-redesign.webp",
  },
  {
    title: "AI integrations",
    desc: "Useful AI features built into your product.",
    included: ["Chat assistants", "Smart search", "Workflow automation"],
    image: "/services/ai-integrations.webp",
  },
  {
    title: "Tap Thali",
    desc: "QR ordering for cafes and restaurants. Guests scan, order, and the kitchen sees it live.",
    included: ["QR code for every table", "Live kitchen board", "Table and parcel orders"],
    image: "/services/tap-thali.webp",
    product: true,
  },
];

const startProject = (service: Service) => {
  if (service.product) window.dispatchEvent(new Event(DEMO_EVENT));
  scrollToSection("#contact");
};

function ProductTag() {
  return (
    <p className="mb-4 w-fit rounded-full bg-[#F6B21A] px-3 py-1 font-sans text-[13px] font-medium text-[#15120c]">
      Made by Veltix
    </p>
  );
}

function ProductLink({ className = "" }: { className?: string }) {
  return (
    <a
      href={TAP_THALI_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={`interactive flex h-12 items-center justify-center gap-1 font-sans text-[15px] text-white/80 transition-colors hover:text-white ${className}`}
    >
      See how it works
      <ArrowUpRight className="h-4 w-4" />
    </a>
  );
}

// Phones and tablets: a curved gallery to swipe through, with the service that's
// in the middle described below it. Pictures live in frontend/public/services/cards/.
const GALLERY = SERVICES.map((service) => ({
  image: service.image.replace("/services/", "/services/cards/"),
  alt: service.title,
}));

const hasWebGL = () => {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
};

function ServiceGallery() {
  const reduceMotion = useReducedMotion();
  const controls = useRef<GalleryControls>(null);
  const [active, setActive] = useState(0);
  const [webgl] = useState(hasWebGL);
  const service = SERVICES[active];
  const step = (by: number) => {
    if (webgl) controls.current?.step(by);
    else setActive((i) => (i + by + SERVICES.length) % SERVICES.length);
  };
  const arrow =
    "interactive flex h-12 w-12 items-center justify-center rounded-full border border-white/20 text-white transition-colors hover:border-white";

  return (
    <div>
      <div className="relative left-1/2 h-[clamp(290px,86vw,520px)] w-screen -translate-x-1/2">
        {webgl ? (
          <CircularGallery
            controls={controls}
            items={GALLERY}
            onActiveChange={setActive}
            openOnClick={false}
            showTitles={false}
            bend={2.6}
            wave={1.2}
            itemSize={1.3}
            itemAspect={1.066}
            gap={0.06}
            borderRadius={0.085}
            fadeEdges={0}
            shadow={0}
            scrollSpeed={2.2}
            scrollEase={0.09}
            aria-label="Services. Swipe to see more."
          />
        ) : (
          <img src={GALLERY[active].image} alt="" className="mx-auto h-full rounded-3xl object-contain px-6" />
        )}
      </div>

      <div className="mt-2 flex items-center justify-between">
        <p className="font-sans text-[15px] tabular-nums text-white/60">
          <span className="text-white">{active + 1}</span> / {SERVICES.length}
        </p>
        <div className="flex gap-2">
          <button type="button" aria-label="Previous service" onClick={() => step(-1)} className={arrow}>
            <ArrowLeft className="h-5 w-5" />
          </button>
          <button type="button" aria-label="Next service" onClick={() => step(1)} className={arrow}>
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* All the texts share one grid cell, so the section never changes height */}
      <div className="mt-5 grid" aria-live="polite">
        {SERVICES.map((s, i) => (
          <motion.div
            key={s.title}
            aria-hidden={i !== active}
            className={`col-start-1 row-start-1 ${i === active ? "" : "pointer-events-none"}`}
            initial={false}
            animate={{ opacity: i === active ? 1 : 0, y: i === active || reduceMotion ? 0 : 14 }}
            transition={{ duration: i === active ? 0.35 : 0.12, delay: i === active && !reduceMotion ? 0.1 : 0 }}
          >
            <h3 className="flex flex-wrap items-center gap-x-4 gap-y-2 font-display text-[clamp(34px,10vw,52px)] font-medium leading-[1.05] tracking-[-0.03em] text-white">
              {s.title}
              {s.product && (
                <span className="rounded-full bg-[#F6B21A] px-3 py-1 font-sans text-[13px] font-medium leading-normal tracking-normal text-[#15120c]">
                  Made by Veltix
                </span>
              )}
            </h3>
            <p className="mt-3 max-w-[40ch] font-sans text-base leading-relaxed text-white/75 md:text-lg">{s.desc}</p>
            <p className="mt-2 max-w-[44ch] font-sans text-[15px] leading-relaxed text-[#85B7EB]">{s.included.join(", ")}</p>
          </motion.div>
        ))}
      </div>

      <div className="mt-6 flex flex-col gap-1 md:flex-row md:items-center md:gap-6">
        <button
          type="button"
          onClick={() => startProject(service)}
          className="interactive group flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-primary px-7 font-sans text-[15px] font-medium text-white md:w-fit md:rounded-full"
        >
          {service.product ? "Get a free demo" : "Start this project"}
          <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:rotate-45" />
        </button>
        <ProductLink className={service.product ? "" : "invisible"} />
      </div>
    </div>
  );
}

// Desktop only: the sticky panel beside the list. It shows whichever
// service the mouse is over.
function ServicePanel({ index }: { index: number }) {
  const service = SERVICES[index];
  return (
    <div className="mt-10 overflow-hidden rounded-3xl border border-white/10 bg-[#0c0d10]">
      <div className="relative aspect-[16/10] overflow-hidden border-b border-white/10">
        <AnimatePresence initial={false}>
          <motion.img
            key={service.image}
            src={service.image}
            alt=""
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: [0.76, 0, 0.24, 1] }}
            className="absolute inset-0 h-full w-full object-cover"
          />
        </AnimatePresence>
      </div>
      <div className="p-8">
        {service.product && <ProductTag />}
        <p className="font-sans text-lg leading-relaxed text-white">{service.desc}</p>
        <ul className="mt-5 space-y-2 font-sans text-sm text-white/70">
          {service.included.map((item) => (
            <li key={item} className="flex items-center gap-3">
              <span className="h-px w-4 bg-primary" />
              {item}
            </li>
          ))}
        </ul>
        <div className="mt-8 flex items-center gap-6">
        <button
          type="button"
          onClick={() => startProject(service)}
          className="interactive group flex h-12 items-center gap-2 rounded-full bg-primary px-6 font-sans text-[15px] font-medium text-white"
        >
          {service.product ? "Get a free demo" : "Start this project"}
          <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:rotate-45" />
        </button>
        {service.product && <ProductLink />}
        </div>
      </div>
    </div>
  );
}

export default function Services() {
  const { ref: headerRef, inView: headerInView } = useScrollInView({ threshold: 0.1, triggerOnce: true });
  const [active, setActive] = useState(0);

  // Only build the version this screen needs.
  const [isDesktop, setIsDesktop] = useState(() => window.matchMedia("(min-width: 1024px)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(mq.matches);
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return (
    <section id="services" className="relative overflow-x-clip bg-secondary py-20 md:py-32">
      <div className="container mx-auto px-6 md:px-12">
        <div className="lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          {/* Left: heading, plus the sticky service panel on desktop */}
          <div className="lg:sticky lg:top-28 lg:self-start">
        <div ref={headerRef} className="mb-4 max-w-2xl md:mb-8 lg:mb-0">
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={headerInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.6 }}
            className="mb-4 font-sans text-sm text-muted-foreground"
          >
            Services
          </motion.p>
            <SectionHeading className="font-display text-5xl font-medium leading-none tracking-[-0.03em] text-white md:text-7xl">What we build</SectionHeading>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={headerInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="mt-6 max-w-[42ch] font-sans text-base leading-relaxed text-muted-foreground md:text-lg"
          >
            Eight website services, plus Tap Thali, our own QR ordering product
            for cafes and restaurants.
          </motion.p>
        </div>

            <div className="hidden lg:block">
              <ServicePanel index={active} />
            </div>
          </div>

          {/* Right on desktop: the flowing list */}
          <div className="hidden lg:block lg:h-[774px] lg:border-y lg:border-white/10">
            <FlowingMenu
              items={SERVICES.map((service) => ({
                link: "#contact",
                text: service.title,
                image: service.image,
              }))}
              speed={18}
              textColor="#ffffff"
              bgColor="transparent"
              marqueeBgColor="#4F8CFF"
              marqueeTextColor="#050505"
              borderColor="rgba(255,255,255,0.1)"
              onHover={setActive}
              onSelect={(index) => startProject(SERVICES[index])}
            />
          </div>

          {/* Phones and tablets: the curved gallery */}
          {!isDesktop && <ServiceGallery />}
        </div>
      </div>
    </section>
  );
}
