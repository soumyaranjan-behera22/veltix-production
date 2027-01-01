import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from "react";
import { useInView } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { TAP_THALI_URL } from "@/lib/site";
import "./Founder.css";

// ---- Edit your details here ----
const FOUNDER = {
  name: "Soumya",
  role: "Founder of Veltix",
  // The photo sticker: cut out, black and white, white edge. 1024 x 1180.
  photo: "/founder/soumya.webp",
  line: "I design and build every Veltix project myself, so the person you talk to is the person who makes it.",
  linkedin: "https://www.linkedin.com/in/soumyaranjan-behera007/",
};

// The 3D card loads only when someone gets near this section.
const loadLanyard = () => import("@/components/Lanyard");
const Lanyard = lazy(loadLanyard);

/* ---------- The card is drawn here, so text stays sharp and easy to change ---------- */
const W = 1024;
const H = 1440;
const BLUE = "#4F8CFF";
const LIME = "#92EC0E";

// Geist's own measurements, so guide lines sit exactly on the letters
const CAP = 0.71;
const X_HEIGHT = 0.53;
const BASELINE = 0.855; // from the top of a line with line-height 1

const GEIST = {
  fontFamily: "Geist, sans-serif",
  "--font-sans": "Geist, sans-serif",
  "--font-display": "Geist, sans-serif",
  "--app-font-display": "Geist, sans-serif",
} as CSSProperties;
type Ctx = CanvasRenderingContext2D;

// The Veltix mark, from favicon.svg. size is its width.
function drawMark(ctx: Ctx, x: number, y: number, size: number, ink: string, dot: string) {
  const u = size / 671;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(u, u);
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(192, 0);
  ctx.lineTo(383, 480);
  ctx.lineTo(190, 480);
  ctx.fill();
  ctx.fillRect(383, 384, 96, 96);
  ctx.fillRect(479, 288, 96, 96);
  ctx.fillStyle = dot;
  ctx.fillRect(575, 193, 96, 95);
  ctx.restore();
}

// VELTIX in tall, tightly packed capitals, drawn by hand for the card.
// Each letter is an outline on a 653-high grid: [space before, width, points].
const TALL = 653;
const TALL_VELTIX: [number, number, number[][]][] = [
  [0, 165, [[0, 0], [57, 0], [82.5, 545], [108, 0], [165, 0], [116, TALL], [49, TALL]]],
  [12, 98, [[0, 0], [98, 0], [98, 53], [57, 53], [57, 293], [93, 293], [93, 346], [57, 346], [57, 600], [98, 600], [98, TALL], [0, TALL]]],
  [20, 96, [[0, 0], [57, 0], [57, 600], [96, 600], [96, TALL], [0, TALL]]],
  [-8, 135, [[0, 0], [135, 0], [135, 53], [96, 53], [96, TALL], [39, TALL], [39, 53], [0, 53]]],
  [18, 57, [[0, 0], [57, 0], [57, TALL], [0, TALL]]],
  [12, 165, [[0, 0], [58, 0], [82.5, 212], [107, 0], [165, 0], [114, 326], [165, TALL], [107, TALL], [82.5, 440], [58, TALL], [0, TALL], [51, 326]]],
];

function drawTallVeltix(ctx: Ctx, x: number, y: number, width: number, color: string) {
  const total = TALL_VELTIX.reduce((sum, [gap, w]) => sum + gap + w, 0);
  const u = width / total;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(u, u);
  ctx.fillStyle = color;
  let left = 0;
  for (const [gap, w, points] of TALL_VELTIX) {
    left += gap;
    ctx.beginPath();
    points.forEach(([px, py], i) => (i ? ctx.lineTo(left + px, py) : ctx.moveTo(left + px, py)));
    ctx.fill();
    left += w;
  }
  ctx.restore();
  return TALL * u; // how tall it came out
}

const loadPhoto = (src: string) =>
  new Promise<HTMLImageElement | null>((done) => {
    if (!src) return done(null);
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = src;
  });

function face(paint: (ctx: Ctx) => void, w = W, h = H) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (ctx) paint(ctx);
  return canvas.toDataURL("image/png");
}

async function drawCard() {
  const [photo] = await Promise.all([
    loadPhoto(FOUNDER.photo),
    document.fonts?.load("500 100px Geist"),
  ]);

  const front = face((ctx) => {
    // Blue, lit from behind the head
    ctx.fillStyle = "#1F52E0";
    ctx.fillRect(0, 0, W, H);
    const light = ctx.createRadialGradient(W / 2, 640, 60, W / 2, 640, 820);
    light.addColorStop(0, "#A9C8FF");
    light.addColorStop(0.45, BLUE);
    light.addColorStop(1, "rgba(31,82,224,0)");
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, W, H);

    // Thin grid, like a type specimen sheet
    ctx.strokeStyle = "rgba(255,255,255,.2)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = W / 6; x < W - 1; x += W / 6) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
    }
    for (let y = W / 6; y < H; y += W / 6) {
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
    }
    ctx.stroke();

    // The name towers behind the head, like a magazine cover
    drawTallVeltix(ctx, 36, 196, W - 72, "#0a0a0a");

    drawMark(ctx, 64, 62, 104, "#ffffff", LIME);

    if (photo) {
      // The sticker stands on the bottom edge of the card.
      const h = (photo.height / photo.width) * W;
      ctx.save();
      ctx.shadowColor = "rgba(4,16,48,.42)";
      ctx.shadowBlur = 34;
      ctx.shadowOffsetY = 12;
      ctx.drawImage(photo, 0, H - h, W, h);
      ctx.restore();
    }

    // Name label along the foot of the card
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.roundRect(44, H - 232, W - 88, 188, 40);
    ctx.fill();
    ctx.fillStyle = "#0a0a0a";
    ctx.letterSpacing = "-6px";
    ctx.font = "700 122px Geist, sans-serif";
    ctx.fillText(`${FOUNDER.name}.`, 84, H - 104);
    ctx.letterSpacing = "-0.5px";
    ctx.font = "500 38px Geist, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText("Founder", W - 88, H - 150);
    ctx.fillStyle = "#6a6f7a";
    ctx.fillText("veltix.in", W - 88, H - 100);
  });

  const back = face((ctx) => {
    ctx.fillStyle = "#0a0a0a";
    ctx.fillRect(0, 0, W, H);
    drawMark(ctx, 302, 520, 420, "#ffffff", LIME);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = "600 84px Geist, sans-serif";
    ctx.fillText("veltix.in", W / 2, H - 120);
  });

  // The strap picture runs along the strap, so the mark is drawn on its side.
  const strap = face((ctx) => {
    ctx.fillStyle = "#101114";
    ctx.fillRect(0, 0, 760, 192);
    ctx.translate(380, 96);
    ctx.rotate(-Math.PI / 2);
    drawMark(ctx, -50, -36, 100, "#ffffff", LIME);
  }, 760, 192);

  return { front, back, strap };
}

const hasWebGL = () => {
  try {
    return Boolean(document.createElement("canvas").getContext("webgl2"));
  } catch {
    return false;
  }
};

export default function Founder() {
  const ref = useRef<HTMLElement>(null);
  const near = useInView(ref, { once: true, margin: "900px 0px" });
  const inView = useInView(ref, { once: true, amount: 0.3 });
  const [card, setCard] = useState<{ front: string; back: string; strap: string } | null>(null);
  const [webgl, setWebgl] = useState(true);
  const [wide, setWide] = useState(() => window.matchMedia("(min-width: 1024px)").matches);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setWide(mq.matches);
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!near) return;
    let live = true;
    setWebgl(hasWebGL());
    loadLanyard().catch(() => live && setWebgl(false));
    drawCard().then((c) => live && setCard(c));
    return () => {
      live = false;
    };
  }, [near]);

  return (
    <section
      ref={ref}
      id="founder"
      aria-label="Founder"
      style={GEIST}
      className="relative z-10 flex h-[max(100svh,720px)] max-h-[1000px] flex-col justify-end overflow-hidden border-t border-white/5 bg-background pb-8 lg:pb-[7vh]"
    >
      {/* The card hangs from the top of the section */}
      <div data-cursor="drag" className="absolute inset-0">
        {card && webgl && inView && (
          <Suspense fallback={null}>
            <Lanyard
              frontImage={card.front}
              backImage={card.back}
              strapImage={card.strap}
              cardColor="#4F8CFF"
              strapColor="#101114"
              size={wide ? 0.58 : 0.42}
              strapLength={wide ? 0.38 : 0.22}
              anchor={wide ? "right" : "center"}
              finish="glossy"
              cornerRadius={0.3}
              breeze={wide ? 0.45 : 0.25}
            />
          </Suspense>
        )}
        {card && !webgl && (
          <img src={card.front} alt="" className="absolute left-1/2 top-[13%] h-[44%] -translate-x-1/2 rounded-3xl lg:left-[73%] lg:top-[22%] lg:h-[56%]" />
        )}
      </div>

      {/* Lets a drag pass through the text; links still work */}
      <div className="pointer-events-none relative flex flex-col">
        {/* The name, set like a type specimen: guide lines run the full width */}
        <div className="relative order-1 text-[clamp(70px,22.5vw,150px)] leading-none lg:order-2 lg:text-[clamp(150px,14vw,250px)]">
          {[BASELINE - CAP, BASELINE - X_HEIGHT, BASELINE].map((y) => (
            <span key={y} aria-hidden="true" className="absolute inset-x-0 -z-10 border-t border-dashed border-white/25" style={{ top: `${y}em` }} />
          ))}
          <h2 className="container relative mx-auto px-5 font-semibold leading-none tracking-[-0.06em] text-white md:px-12" style={{ fontSize: "1em" }}>
            <span className="-ml-[0.04em]">{FOUNDER.name}.</span>
          </h2>
        </div>

        <div className="container order-2 mx-auto mt-3 px-5 md:px-12 lg:order-1 lg:mb-[7vh] lg:mt-0">
          <p className="max-w-[420px] text-base leading-relaxed tracking-[-0.01em] text-white/60 lg:text-xl lg:leading-relaxed">
            <span className="text-white">{FOUNDER.role}.</span> {FOUNDER.line}
          </p>
          <div className="mt-2 flex gap-7 text-base font-medium text-white lg:mt-6">
            {[
              { label: "LinkedIn", href: FOUNDER.linkedin },
              { label: "Tap Thali, my product", href: TAP_THALI_URL },
            ].map((l) => (
              <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" className="interactive group pointer-events-auto flex h-11 items-center gap-1.5">
                <span className="border-b border-white/30 pb-px transition-colors group-hover:border-white">{l.label}</span>
                <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:rotate-45" aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
