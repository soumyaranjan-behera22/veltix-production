import { ArrowUpRight } from "lucide-react";
import PromiseReceipt, { type PromiseItem } from "@/components/PromiseReceipt";
import SectionHeading from "@/components/SectionHeading";
import { AGENCY_EMAIL } from "@/lib/site";

// ---------------------------------------------------------------------------
// Promises: only things you actually commit to. Edit freely.
// "word" is printed on the right side of the bill. Keep it short.
// ---------------------------------------------------------------------------
const PROMISES: PromiseItem[] = [
  {
    title: "A reply within 24 hours",
    detail: "Every brief gets a real answer from a person, not an autoresponder.",
    word: "24h",
  },
  {
    title: "The price we quote is the price you pay",
    detail: "Fixed before we start. No surprise invoices at the end.",
    word: "Fixed",
  },
  {
    title: "A delivery date in writing",
    detail: "14, 21, or 30 days by plan, or 24 hours for an express build, agreed at kickoff.",
    word: "Dated",
  },
  {
    title: "Tested on real phones",
    detail: "Every page is checked on actual devices before it goes live.",
    word: "Real",
  },
];
const LEAD = "We'd rather put our commitments in writing than fill this space with praise. If we break one, tell us.";

// ---------------------------------------------------------------------------
// Real reviews only. Leave empty until you have one; the "What clients say"
// block appears automatically once there's at least one entry:
//   1–2 reviews: shown side by side
//   3 or more:   two sliding rows, one moving left and one moving right
// Always include source: a link where the review can be seen (Google,
// LinkedIn, Clutch...). rating is optional; only add it if the source has one.
// ---------------------------------------------------------------------------
type Review = { quote: string; name: string; role: string; source: string; rating?: number };
const REVIEWS: Review[] = [
  // {
  //   quote: "What the client actually wrote.",
  //   name: "Client name",
  //   role: "Role, Company",
  //   source: "https://g.page/r/your-google-review-link",
  //   rating: 5,
  // },
];

// Preview only: while REVIEWS is empty, these sample cards show on your own
// computer (npm run dev) so you can see the sliding design. They never
// appear on the live site, because Vite's DEV flag is false in the build
// that Vercel deploys. Set to false if you don't want them locally either.
const SHOW_SAMPLES_WHILE_DEVELOPING = true;
const SAMPLE_REVIEWS: Review[] = [1, 2, 3, 4].map((n) => ({
  quote: `Sample review ${n}. Your client's real words go here.`,
  name: `Sample client ${n}`,
  role: "Preview only, not on the live site",
  source: "#",
  rating: 5,
}));
const SHOWN_REVIEWS: Review[] =
  REVIEWS.length > 0
    ? REVIEWS
    : import.meta.env.DEV && SHOW_SAMPLES_WHILE_DEVELOPING
      ? SAMPLE_REVIEWS
      : [];

// Where "Leave a review" points. Swap for your Google review link when you
// have a Google Business Profile.
const REVIEW_LINK = `mailto:${AGENCY_EMAIL}?subject=${encodeURIComponent("A review for Veltix")}`;

// ---------------------------------------------------------------------------
// Reviews
// ---------------------------------------------------------------------------
function Stars({ n }: { n: number }) {
  return (
    <div className="mb-4 flex gap-1" aria-label={`${n} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} viewBox="0 0 20 20" className={`h-4 w-4 ${i <= n ? "text-[#FACC15]" : "text-white/15"}`} fill="currentColor" aria-hidden="true">
          <path d="M9.05 2.93c.3-.92 1.6-.92 1.9 0l1.07 3.29a1 1 0 00.95.69h3.46c.97 0 1.37 1.24.59 1.81l-2.8 2.03a1 1 0 00-.36 1.12l1.07 3.29c.3.92-.76 1.69-1.54 1.12l-2.8-2.03a1 1 0 00-1.18 0l-2.8 2.03c-.78.57-1.84-.2-1.54-1.12l1.07-3.29a1 1 0 00-.36-1.12L2.98 8.72c-.78-.57-.38-1.81.59-1.81h3.46a1 1 0 00.95-.69l1.07-3.29z" />
        </svg>
      ))}
    </div>
  );
}

// Same card as the original testimonials design.
function ReviewCard({ r, className = "" }: { r: Review; className?: string }) {
  return (
    <figure
      className={`flex flex-col rounded-2xl border border-white/5 bg-white/[0.02] p-7 transition-colors hover:bg-white/[0.04] md:p-8 ${className}`}
    >
      {r.rating && <Stars n={r.rating} />}
      <blockquote className="mb-6 font-sans text-base leading-relaxed text-white md:text-lg">"{r.quote}"</blockquote>
      <figcaption className="mt-auto flex items-end justify-between gap-4 font-sans text-sm">
        <span>
          <span className="block font-display font-bold text-white">{r.name}</span>
          <span className="text-muted-foreground">{r.role}</span>
        </span>
        <a
          href={r.source}
          target="_blank"
          rel="noopener noreferrer"
          className="interactive shrink-0 text-[#85B7EB] underline-offset-4 hover:underline"
        >
          View review
        </a>
      </figcaption>
    </figure>
  );
}

// One sliding row. The cards are laid out twice, back to back, in a strip
// that is as wide as its content (w-max). The strip slides by exactly half
// its own width, so copy two lands where copy one started and the loop is
// seamless. The old version squeezed this strip into half the page width,
// which is why its cards overlapped.
function MarqueeRow({ items, direction }: { items: Review[]; direction: "left" | "right" }) {
  // Repeat short lists so one copy is always wider than a large screen.
  const minCards = 6;
  const copy = Array.from({ length: Math.ceil(minCards / items.length) }, () => items).flat();
  const seconds = copy.length * 9; // same speed however many reviews there are

  return (
    <div className="group flex overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_8%,#000_92%,transparent)]">
      <div
        className={`flex w-max gap-6 pr-6 group-hover:[animation-play-state:paused] motion-reduce:animate-none ${
          direction === "left" ? "animate-marquee-left" : "animate-marquee-right"
        }`}
        style={{ animationDuration: `${seconds}s` }}
      >
        {[0, 1].map((half) =>
          copy.map((r, i) => (
            <ReviewCard
              key={`${half}-${i}`}
              r={r}
              className="w-[80vw] shrink-0 sm:w-[380px] lg:w-[400px]"
              // The second copy is only there for the loop; hide it from
              // screen readers so each review is read once.
              {...(half === 1 || i >= items.length ? { "aria-hidden": true } : {})}
            />
          )),
        )}
      </div>
    </div>
  );
}

function Reviews() {
  if (SHOWN_REVIEWS.length === 0) return null;
  return (
    <div className="mb-20 mt-16 md:mb-28">
      {/* Same heading as the original testimonials design */}
      <div className="text-center">
        <div className="mb-6 flex items-center justify-center gap-3">
          <span className="h-px w-8 bg-primary" />
          <span className="font-sans text-xs font-semibold uppercase tracking-[0.2em] text-primary">Client success</span>
          <span className="h-px w-8 bg-primary" />
        </div>
        <SectionHeading className="font-display text-4xl font-bold tracking-tight text-white md:text-6xl">
          WHAT CLIENTS SAY
        </SectionHeading>
      </div>
      {SHOWN_REVIEWS.length < 3 ? (
        <div className="mx-auto mt-14 grid max-w-4xl grid-cols-1 gap-6 md:mt-20 md:grid-cols-2">
          {SHOWN_REVIEWS.map((r) => (
            <ReviewCard key={r.name} r={r} />
          ))}
        </div>
      ) : (
        // Full-bleed: the rows run edge to edge of the screen
        <div className="-mx-5 mt-14 space-y-6 md:-mx-12 md:mt-20">
          <MarqueeRow items={SHOWN_REVIEWS} direction="left" />
          <MarqueeRow items={[...SHOWN_REVIEWS].reverse()} direction="right" />
        </div>
      )}
    </div>
  );
}

export default function Testimonials() {
  return (
    <section className="relative bg-background pt-16 lg:pt-24">
      <PromiseReceipt items={PROMISES} lead={LEAD} />

      <div className="container mx-auto px-6 pb-20 pt-10 md:px-12 md:pb-28">
        <p className="mb-12 max-w-[46ch] text-[17px] font-medium leading-[1.5] tracking-[-0.01em] text-white/75 lg:hidden" style={{ fontFamily: "Geist, sans-serif" }}>
          {LEAD}
        </p>

        {/* Real reviews: appears only once REVIEWS has entries */}
        <Reviews />

        {/* Invitation for past clients */}
        <div className="flex flex-col items-start gap-4 border-t border-white/10 pt-8 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-sans text-base text-muted-foreground">Worked with us? We'd love to hear how it went.</p>
          <a
            href={REVIEW_LINK}
            className="interactive group flex h-12 items-center gap-2 rounded-full border border-white/25 px-6 font-sans text-[15px] font-medium text-white transition-colors hover:border-white"
          >
            Leave a review
            <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:rotate-45" />
          </a>
        </div>
      </div>
    </section>
  );
}
