import { useEffect, useRef, useState, type CSSProperties } from "react";
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import DriftWall from "@/components/DriftWall";
import WarpHeading from "@/components/WarpHeading";
import { HERO_START } from "@/components/Preloader";
import { scrollToSection } from "@/lib/smoothscroll";
import { TAP_THALI_URL } from "@/lib/site";
import "./Hero.css";

// The two things Veltix makes. When the word changes, its projects light up.
// New letters need a shape in WarpHeading.tsx.
const WORDS = ["WEBSITES", "PRODUCTS"];

// The moving wall. Pictures are in frontend/public/hero/wall/ (1080 x 720).
// Add a project: put its picture there and add a line here.
const wall = (file: string, group: string) => ({ image: `/hero/wall/${file}.webp`, group });
const TILES = [
  wall("ember", "WEBSITES"),
  wall("kitchen", "PRODUCTS"),
  wall("stride", "WEBSITES"),
  wall("nivaas", "WEBSITES"),
  wall("order", "PRODUCTS"),
  wall("nexabank", "WEBSITES"),
  wall("scan", "PRODUCTS"),
  wall("ember-shop", "WEBSITES"),
  wall("stride-app", "WEBSITES"),
  wall("nivaas-stays", "WEBSITES"),
  wall("kitchen", "PRODUCTS"),
  wall("order", "PRODUCTS"),
];
const SWAP_EVERY = 5; // seconds each one stays on screen

const GEIST = { fontFamily: "Geist, sans-serif", "--font-sans": "Geist, sans-serif", "--font-display": "Geist, sans-serif", "--app-font-display": "Geist, sans-serif" } as CSSProperties;
const EASE = [0.16, 1, 0.3, 1] as const;

export default function Hero() {
  const still = useReducedMotion();
  const T0 = still ? 0 : HERO_START;
  const ref = useRef<HTMLElement>(null);
  const [play, setPlay] = useState(false);
  const [offer, setOffer] = useState(0);
  const [away, setAway] = useState(false);
  const [wide, setWide] = useState(() => window.matchMedia("(min-width: 1024px)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setWide(mq.matches);
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  useMotionValueEvent(scrollYProgress, "change", (v) => setAway(v > 0.6));
  // Written as a function so it follows the page in every browser.
  const drift = useTransform(scrollYProgress, (v) => (still ? 0 : v * -90));

  useEffect(() => {
    const id = setTimeout(() => setPlay(true), T0 * 1000);
    return () => clearTimeout(id);
  }, [T0]);

  // Change on a timer, but only while the hero is on screen.
  useEffect(() => {
    if (!play || still || away) return;
    const id = setInterval(() => {
      if (!document.hidden) setOffer((o) => (o + 1) % WORDS.length);
    }, SWAP_EVERY * 1000);
    return () => clearInterval(id);
  }, [play, still, away]);

  const arrive = (delay: number) => ({
    initial: still ? (false as const) : { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.7, delay: T0 + delay, ease: EASE },
  });
  return (
    <section ref={ref} id="hero" style={GEIST} className="hero relative z-10 bg-background p-2 lg:p-3.5">
      <div className="hero-panel relative isolate flex min-h-[calc(100svh-16px)] flex-col overflow-hidden rounded-[34px] lg:h-[calc(100svh-28px)] lg:min-h-[560px] lg:rounded-[44px]">
        <div className="container relative z-10 mx-auto flex flex-col px-4 pt-[84px] md:px-12 lg:pointer-events-none lg:flex-1 lg:justify-center lg:pb-4 lg:pt-20">
          <h1 aria-label="We build websites and products that win." className="w-full max-w-[520px] md:max-w-[620px] lg:w-[min(51vw,84svh)] lg:max-w-none">
            <WarpHeading
              before="We build"
              words={WORDS}
              after="that win."
              current={offer}
              play={play}
              className="interactive lg:pointer-events-auto"
              lineClass="text-[clamp(38px,11.3vw,56px)] font-semibold leading-none tracking-[-0.055em] text-white lg:text-[min(5.1vw,8.4svh)]"
            />
          </h1>

          <div className="mt-4 flex flex-col gap-5 lg:mt-[3svh] lg:gap-4 xl:mt-[4.5svh] xl:flex-row-reverse xl:items-center xl:justify-end xl:gap-7">
            <motion.p {...arrive(0.45)} className="max-w-[330px] text-base lg:max-w-none xl:max-w-[330px] font-medium leading-[1.45] tracking-[-0.01em] text-[#0a0a0a] lg:text-[17px]">
              Fast websites for startups and creators. QR&nbsp;ordering for cafes.
            </motion.p>
            <motion.div {...arrive(0.55)} className="flex max-w-[520px] gap-2.5 max-[350px]:gap-2 md:max-w-[620px] lg:pointer-events-auto lg:shrink-0">
              <button
                type="button"
                onClick={() => scrollToSection("#contact")}
                className="interactive group flex h-[54px] flex-1 items-center lg:flex-none justify-center gap-2 whitespace-nowrap rounded-[18px] bg-white px-5 text-base font-semibold max-[350px]:px-3 max-[350px]:text-[15px] tracking-[-0.02em] text-[#0a0a0a] active:scale-[0.98] lg:h-[60px] lg:px-7 lg:text-[17px]"
              >
                Start a project
                <ArrowUpRight className="h-5 w-5 transition-transform duration-300 group-hover:rotate-45" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => scrollToSection("#work")}
                className="interactive flex h-[54px] items-center justify-center whitespace-nowrap rounded-[18px] bg-[#0a0a0a] px-5 text-base font-semibold max-[350px]:px-3 max-[350px]:text-[15px] tracking-[-0.02em] text-white transition-colors hover:bg-[#242424] active:scale-[0.98] lg:h-[60px] lg:px-6 lg:text-[17px]"
              >
                See our work
              </button>
            </motion.div>
          </div>
        </div>

        {/* Right side on desktop, below the buttons on phones: every project on a
            slow moving wall */}
        <motion.div
          style={{ y: drift }}
          initial={still ? false : { opacity: 0 }}
          animate={{ opacity: play ? 1 : 0 }}
          transition={{ duration: 1.1, ease: "easeOut" }}
          className="hero-wall relative mt-6 min-h-[300px] flex-1 lg:absolute lg:inset-y-0 lg:right-0 lg:mt-0 lg:w-[56vw]"
        >
          {/* Runs 92px past the card, so no gap shows when it drifts up on scroll */}
          <div className="hero-wall-fade absolute inset-x-0 -bottom-[92px] top-0">
            <DriftWall
              items={TILES}
              spotlight={WORDS[offer]}
              onPick={(tile) => (tile.group === "PRODUCTS" ? window.open(TAP_THALI_URL, "_blank", "noopener,noreferrer") : scrollToSection("#work"))}
              columns={wide ? 4 : window.innerWidth >= 640 ? 5 : 3}
              tileWidth={wide ? 270 : 168}
              tileHeight={wide ? 180 : 112}
              gap={wide ? 20 : 12}
              radius={wide ? 16 : 12}
              tilt={wide ? 18 : 20}
              turn={wide ? -20 : -12}
              roll={wide ? 7 : 6}
              perspective={wide ? 1300 : 900}
              depth={wide ? 60 : 40}
              speed={wide ? 30 : 20}
              variance={0.35}
              parallax={0.5}
              lift={50}
              dim={0.5}
              overlayColor="#2b62ea"
            />
          </div>
        </motion.div>
      </div>
    </section>
  );
}
