import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import OptionWheel from "@/components/OptionWheel";
import SectionHeading from "@/components/SectionHeading";
import { scrollToSection } from "@/lib/smoothscroll";
import { TAP_THALI_URL } from "@/lib/site";

// ---- Edit your questions here ----
// wheel: the question in two to four words, for the wheel. q: the full question.
// short: the answer in a few words, shown very big. more: one or two sentences.
// Prices and days are also in Pricing.tsx. Change them in both places.
interface Faq {
  wheel: string;
  q: string;
  short: string;
  more: string;
  link?: { label: string; href: string };
}
const FAQS: Faq[] = [
  {
    wheel: "Redesign my site?",
    q: "Can you redesign my old website?",
    short: "Yes.",
    more: "We check what is slow or confusing on your current site, then design and build it again.",
  },
  {
    wheel: "I run a cafe",
    q: "I run a cafe. Do you have something ready?",
    short: "Yes, Tap\u00A0Thali.",
    more: "Guests scan a QR code at the table and order from their phone. It handles parcel orders too.",
    link: { label: "See Tap Thali", href: TAP_THALI_URL },
  },
  {
    wheel: "How many changes?",
    q: "How many changes can I ask for?",
    short: "1, 3, or unlimited.",
    more: "Starter includes 1 round of changes, Pro includes 3, and Business has no limit.",
  },
  {
    wheel: "How long?",
    q: "How long will my website take?",
    short: "14 to 30 days.",
    more: "Starter takes 14 days, Pro takes 21, and Business takes 30. In a hurry? A one-page site can go live in 24 hours.",
  },
  {
    wheel: "What does it cost?",
    q: "How much does it cost?",
    short: "From ₹9,999.",
    more: "Pro is ₹15,999 and Business starts at ₹21,999. You get a fixed price before any work begins.",
    link: { label: "See all prices", href: "#pricing" },
  },
  {
    wheel: "Help after launch?",
    q: "Do you help after launch?",
    short: "Yes, every month.",
    more: "Our monthly plans cover maintenance, updates, and improvements.",
  },
  {
    wheel: "Is my idea safe?",
    q: "Will my idea stay private?",
    short: "Always.",
    more: "We can sign your NDA before you share any details.",
  },
  {
    wheel: "How do I start?",
    q: "How do I start?",
    short: "Send one message.",
    more: "Tell us what you need. We reply within 24 hours.",
    link: { label: "Start a project", href: "#contact" },
  },
];

// The question in the middle when the page opens (counting from 0).
const FIRST = 3;
const WHEEL = FAQS.map((f) => f.wheel);

/* ---------- The answer: a few big words first, then the detail ---------- */
function Answer({ item, big }: { item: Faq; big: string }) {
  const still = useReducedMotion();
  const outside = item.link?.href.startsWith("http");
  return (
    <>
      <p className={`font-sans font-medium leading-[0.95] tracking-[-0.055em] text-black ${big}`} style={{ textWrap: "balance" }}>
        {item.short.split(" ").map((word, i) => (
          <motion.span
            key={i}
            className="inline-block whitespace-pre"
            initial={still ? false : { opacity: 0, y: "0.35em" }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: i * 0.05, ease: [0.16, 1, 0.3, 1] }}
          >
            {word}{" "}
          </motion.span>
        ))}
      </p>
      <p className="mt-4 max-w-[460px] font-sans text-base leading-relaxed text-black/70 lg:mt-7 lg:text-lg">{item.more}</p>
      {item.link && (
        <a
          href={item.link.href}
          {...(outside ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          onClick={(e) => {
            if (outside) return;
            e.preventDefault();
            scrollToSection(item.link!.href);
          }}
          className="interactive group mt-5 inline-flex h-12 items-center gap-2 rounded-2xl bg-black px-5 font-sans text-base font-medium text-white lg:mt-7"
        >
          {item.link.label}
          <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:rotate-45" aria-hidden="true" />
        </a>
      )}
    </>
  );
}

export default function FAQ() {
  const [active, setActive] = useState(FIRST);
  const [wide, setWide] = useState(() => window.matchMedia("(min-width: 1024px)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setWide(mq.matches);
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  const big = wide ? "text-[clamp(68px,7.4vw,124px)]" : "text-[clamp(40px,13vw,84px)]";

  return (
    <section id="faq" className="relative z-10 overflow-hidden border-t border-white/5 bg-background py-20 md:py-32">
      <div className="container mx-auto px-5 md:px-12">
        <p className="mb-4 font-sans text-sm text-muted-foreground">Questions</p>
        <SectionHeading className="font-display text-5xl font-medium leading-none tracking-[-0.03em] text-white md:text-7xl">
          Quick answers.
        </SectionHeading>

        <div className="mt-4 grid gap-4 lg:mt-14 lg:grid-cols-[1fr_1.05fr] lg:gap-10">
          <div className="-mx-5 h-[240px] font-sans md:mx-0 lg:-ml-10 lg:h-[580px]">
            <OptionWheel
              items={WHEEL}
              label="Questions"
              defaultSelected={FIRST}
              onChange={setActive}
              textColor="#a6a6a6"
              activeColor="#ffffff"
              fontSize={wide ? Math.min(3.3, window.innerWidth * 0.0026) : Math.min(2.15, window.innerWidth * 0.0055)}
              spacing={wide ? 1.45 : 1.4}
              tilt={6}
              blur={wide ? 1.6 : 1}
              fade={wide ? 0.24 : 0.28}
              smoothing={160}
              inset={wide ? 40 : 20}
            />
          </div>

          {/* Every answer shares one cell, so the card keeps its size as the wheel turns */}
          <div aria-live="polite" className="grid rounded-[28px] bg-white p-5 pb-6 lg:min-h-[580px] lg:rounded-[36px] lg:p-12">
            {FAQS.map((item, i) => (
              <div key={item.q} className={`col-start-1 row-start-1 flex flex-col gap-4 lg:justify-between lg:gap-8 ${i === active ? "" : "invisible"}`}>
                <p className="font-sans text-base text-black/60 lg:text-lg">{item.q}</p>
                <div key={i === active ? "on" : "off"}>
                  <Answer item={item} big={big} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
