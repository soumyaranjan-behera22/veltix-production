import { memo, useEffect, useRef, type ReactNode } from "react";

// The picture beside the services list. The same 14 blocks fly into a new
// shape for every service: a page, code, a shopping bag, a thali.
//
// To change a picture, edit its blocks below. The canvas is 480 x 400.
// A block is [x, y, width, height, corner radius, colour, rotation].
// Blocks at the end of a list lie on top of the ones before them.
const INK = "#0a0a0a";
const WHITE = "#ffffff";
const BLUE = "#4f8cff";
const DEEP = "#1f52e0";
const LIME = "#b8f51d";
const YELLOW = "#f6b21a";
const ORANGE = "#f4763c";
const GREY = "#c9cfdb";
const SLATE = "#3a4576";
const CREAM = "#f1e7d8";

type Block = [number, number, number, number, number, string, number?];
const dot = (x: number, y: number, size: number, colour: string): Block => [x, y, size, size, size / 2, colour];
const pill = (x: number, y: number, w: number, h: number, colour: string): Block => [x, y, w, h, h / 2, colour];

const Pointer = ({ x, y, size }: { x: number; y: number; size: number }) => (
  <path transform={`translate(${x} ${y}) scale(${size})`} d="M0 0L7.5 24L12 14.5L22 10.5Z" fill={INK} stroke="#fff" strokeWidth="2.4" strokeLinejoin="round" paintOrder="stroke" />
);
const Words = ({ x, y, size, fill = WHITE, children }: { x: number; y: number; size: number; fill?: string; children: ReactNode }) => (
  <text x={x} y={y} fontSize={size} fill={fill} textAnchor="middle" fontWeight="600" letterSpacing="-0.03em" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
    {children}
  </text>
);

interface Scene {
  bg: string;
  blocks: Block[];
  /** Small extras that fade in once the blocks are in place. */
  extra?: ReactNode;
}

// Same order as the services list.
const SCENES: Scene[] = [
  // Web design: a page, with its button being placed
  {
    bg: BLUE,
    blocks: [
      [66, 48, 348, 304, 24, WHITE], [90, 74, 156, 164, 16, DEEP], dot(188, 92, 40, YELLOW), pill(268, 82, 122, 22, INK), pill(268, 114, 88, 22, INK), pill(268, 154, 122, 9, GREY),
      pill(268, 172, 92, 9, GREY), pill(268, 204, 104, 34, LIME), [90, 256, 93, 72, 13, "#e4eaf7"], [193, 256, 93, 72, 13, "#e4eaf7"], [296, 256, 94, 72, 13, "#e4eaf7"],
    ],
    extra: (
      <>
        <g fill="#fff" stroke={INK} strokeWidth="2">
          <rect x="258" y="194" width="124" height="54" fill="none" />
          {[[253, 189], [377, 189], [253, 243], [377, 243]].map(([x, y]) => <rect key={`${x}${y}`} x={x} y={y} width="10" height="10" />)}
        </g>
        <Pointer x={384} y={250} size={1.7} />
      </>
    ),
  },
  // Web development: lines of code
  {
    bg: "#10173a",
    blocks: [
      pill(56, 62, 92, 26, BLUE), pill(158, 62, 150, 26, SLATE), pill(96, 102, 74, 26, LIME), pill(180, 102, 58, 26, SLATE), pill(248, 102, 126, 26, YELLOW), pill(136, 142, 164, 26, BLUE),
      pill(310, 142, 86, 26, SLATE), pill(136, 182, 66, 26, ORANGE), pill(212, 182, 170, 26, SLATE), pill(96, 222, 120, 26, LIME), pill(56, 262, 92, 26, BLUE), pill(56, 312, 212, 26, WHITE), [278, 308, 5, 34, 2, LIME],
    ],
  },
  // Landing pages: a funnel that ends in one button
  {
    bg: LIME,
    blocks: [
      pill(50, 42, 380, 50, WHITE), pill(84, 102, 312, 50, WHITE), pill(118, 162, 244, 50, WHITE), pill(152, 222, 176, 50, WHITE), [106, 292, 268, 76, 38, INK],
      dot(92, 57, 20, BLUE), dot(150, 57, 20, ORANGE), dot(238, 57, 20, DEEP), dot(330, 57, 20, YELLOW), dot(186, 117, 20, BLUE), dot(282, 117, 20, ORANGE), dot(230, 177, 20, DEEP), dot(230, 237, 20, BLUE),
    ],
    extra: (
      <>
        <Words x={226} y={340} size={28}>Book a call</Words>
        <Pointer x={322} y={336} size={2.1} />
      </>
    ),
  },
  // E-commerce: a full shopping bag
  {
    bg: ORANGE,
    blocks: [
      [112, 74, 92, 120, 16, YELLOW], [192, 40, 100, 150, 16, DEEP], [286, 82, 88, 110, 16, LIME], dot(222, 64, 40, YELLOW), pill(132, 96, 50, 12, INK), [104, 150, 272, 214, 30, WHITE],
      dot(334, 128, 62, INK), pill(132, 300, 92, 40, INK), pill(236, 300, 112, 40, "#eceff4"),
    ],
    extra: (
      <>
        <path d="M186 186v10a54 54 0 0 0 108 0v-10" fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" />
        <Words x={365} y={169} size={28}>3</Words>
        <Words x={178} y={327} size={19}>₹1,499</Words>
      </>
    ),
  },
  // SEO: first in the search results
  {
    bg: "#eef0f4",
    blocks: [
      pill(44, 34, 392, 62, INK), dot(380, 40, 50, BLUE), pill(72, 58, 150, 14, "#8a8d94"), [44, 114, 392, 96, 24, BLUE], dot(62, 136, 52, WHITE), pill(132, 142, 170, 16, WHITE), pill(132, 170, 246, 11, "#a9c8ff"),
      [44, 222, 392, 68, 20, WHITE], pill(70, 244, 140, 11, "#b9bec9"), pill(70, 262, 220, 8, "#dde1e8"), [44, 302, 392, 68, 20, WHITE], pill(70, 324, 110, 11, "#b9bec9"), pill(70, 342, 190, 8, "#dde1e8"),
    ],
    extra: (
      <>
        <Words x={88} y={172} size={29} fill={DEEP}>1</Words>
        <g fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round">
          <circle cx="403" cy="63" r="8" />
          <path d="M409.5 69.5L416 76" />
        </g>
      </>
    ),
  },
  // Brand identity: shapes and colours that belong together
  {
    bg: CREAM,
    blocks: [
      dot(75, 35, 110, ORANGE), [185, 35, 110, 110, 0, INK], [295, 35, 110, 220, 55, BLUE], [75, 145, 220, 110, 55, YELLOW], [75, 255, 110, 110, 0, DEEP], dot(185, 255, 110, INK), [295, 255, 110, 110, 0, LIME],
      dot(213, 63, 54, CREAM), dot(323, 63, 54, WHITE), dot(103, 173, 54, INK), [103, 283, 54, 54, 0, CREAM], dot(323, 283, 54, INK), dot(213, 173, 54, WHITE), dot(227, 297, 26, YELLOW),
    ],
  },
  // Website redesign: from a messy page to a clean one
  {
    bg: "#d5e3ff",
    blocks: [
      [34, 62, 128, 70, 4, "#b9b4a9", -11], [86, 122, 104, 40, 4, "#8b6b38", 9], [32, 184, 142, 78, 4, "#cfcabf", 7], [76, 282, 98, 42, 4, "#9d4a2a", -13], [262, 40, 178, 320, 26, WHITE], [280, 58, 142, 124, 15, BLUE],
      dot(372, 72, 34, YELLOW), pill(280, 200, 128, 17, INK), pill(280, 226, 92, 17, INK), pill(280, 258, 134, 9, GREY), pill(280, 275, 104, 9, GREY), pill(280, 306, 142, 38, LIME), dot(192, 172, 60, INK),
    ],
    extra: <path d="M209 202h25M225 193l9 9-9 9" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />,
  },
  // AI integrations: a helpful chat
  {
    bg: DEEP,
    blocks: [
      [196, 44, 240, 68, 28, WHITE], pill(222, 64, 150, 12, INK), pill(222, 84, 96, 8, "#b9c3dd"), [44, 132, 300, 122, 30, LIME], pill(72, 160, 212, 14, INK), pill(72, 184, 236, 10, "#6f9414"),
      pill(72, 202, 180, 10, "#6f9414"), pill(72, 222, 120, 10, "#6f9414"), [44, 276, 140, 72, 32, WHITE], dot(74, 302, 20, INK), dot(104, 302, 20, INK), dot(134, 302, 20, INK),
    ],
    extra: <path d="M392 222c4 38 14 48 52 52-38 4-48 14-52 52-4-38-14-48-52-52 38-4 48-14 52-52z" fill="#fff" />,
  },
  // Tap Thali: a thali with the corners of a QR code
  {
    bg: YELLOW,
    blocks: [
      dot(52, 12, 376, WHITE), [124, 84, 100, 100, 24, INK], [141, 101, 66, 66, 13, WHITE], [156, 116, 36, 36, 8, INK], [256, 84, 100, 100, 24, INK], [273, 101, 66, 66, 13, WHITE], [288, 116, 36, 36, 8, INK],
      [124, 216, 100, 100, 24, INK], [141, 233, 66, 66, 13, WHITE], [156, 248, 36, 36, 8, INK], dot(252, 212, 62, ORANGE), dot(322, 226, 42, LIME), dot(304, 276, 48, DEEP), dot(258, 282, 34, INK),
    ],
  },
];

const COUNT = Math.max(...SCENES.map((s) => s.blocks.length));
const rgb = (hex: string) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
const paint = (c: number[]) => `rgb(${c.map((v) => Math.max(0, Math.min(255, Math.round(v)))).join(",")})`;
/** x, y, width, height, radius, rotation, red, green, blue. Spare blocks shrink away in the middle. */
const pose = (scene: Scene, i: number) => {
  const b = scene.blocks[i];
  return b ? [b[0], b[1], b[2], b[3], b[4], b[6] ?? 0, ...rgb(b[5])] : [240, 200, 0, 0, 0, 0, ...rgb(scene.bg)];
};

function ServiceBlocks({ index, still, className = "" }: { index: number; still: boolean; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const rects = useRef<(SVGRectElement | null)[]>([]);
  const extras = useRef<(SVGGElement | null)[]>([]);
  const show = useRef<(i: number) => void>(() => {});
  const first = useRef(index);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let at = first.current;
    let changed = -10; // seconds, when the last change began
    let time = 0;
    let last = 0;
    let raf = 0;
    let visible = false;
    let back = rgb(SCENES[at].bg);
    const blocks = Array.from({ length: COUNT }, (_, i) => ({ now: pose(SCENES[at], i), speed: new Array<number>(9).fill(0), from: pose(SCENES[at], i), to: pose(SCENES[at], i) }));

    const draw = () => {
      el.style.background = paint(back);
      blocks.forEach(({ now }, i) => {
        const r = rects.current[i];
        if (!r) return;
        const [x, y, rawW, rawH, round, turn] = now;
        const w = Math.max(0, rawW);
        const h = Math.max(0, rawH);
        // Small blocks float a little, so the picture is never quite still
        const bob = still || w > 290 ? 0 : Math.sin(time * 1.1 + i * 0.9) * 1.6;
        r.setAttribute("x", x.toFixed(2));
        r.setAttribute("y", (y + bob).toFixed(2));
        r.setAttribute("width", w.toFixed(2));
        r.setAttribute("height", h.toFixed(2));
        r.setAttribute("rx", Math.max(0, Math.min(round, w / 2, h / 2)).toFixed(2));
        r.setAttribute("fill", paint(now.slice(6)));
        r.setAttribute("transform", `rotate(${turn.toFixed(2)} ${(x + w / 2).toFixed(2)} ${(y + h / 2).toFixed(2)})`);
      });
    };
    const reveal = (on: boolean) => extras.current.forEach((g, i) => g && (g.style.opacity = on && i === at ? "1" : "0"));

    const frame = (ms: number) => {
      raf = 0;
      const dt = last ? Math.min((ms - last) / 1000, 0.05) : 0.016;
      last = ms;
      time += dt;
      const since = time - changed;
      if (since > 0.34) reveal(true);
      const target = rgb(SCENES[at].bg);
      back = back.map((c, k) => c + (target[k] - c) * (1 - Math.exp(-dt * 16)));
      const steps = Math.ceil(dt / 0.004);
      const h = dt / steps;
      blocks.forEach((b, i) => {
        const goal = since > i * 0.014 ? b.to : b.from; // one after another
        for (let s = 0; s < steps; s++) {
          for (let k = 0; k < 9; k++) {
            const [pull, drag] = k > 5 ? [900, 60] : [170, 17.5];
            b.speed[k] += (pull * (goal[k] - b.now[k]) - drag * b.speed[k]) * h;
            b.now[k] += b.speed[k] * h;
          }
        }
      });
      draw();
      if (visible) raf = requestAnimationFrame(frame);
      else last = 0;
    };

    show.current = (i) => {
      if (i === at || !SCENES[i]) return;
      at = i;
      if (still) {
        back = rgb(SCENES[i].bg);
        blocks.forEach((b, k) => (b.now = pose(SCENES[i], k)));
        draw();
        reveal(true);
        return;
      }
      changed = time;
      blocks.forEach((b, k) => {
        b.from = b.to;
        b.to = pose(SCENES[i], k);
      });
      reveal(false);
    };
    draw();
    reveal(true);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting && !still;
      if (visible && !raf) raf = requestAnimationFrame(frame);
    });
    io.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [still]);

  useEffect(() => {
    first.current = index;
    show.current(index);
  }, [index]);

  return (
    <div ref={box} aria-hidden="true" className={`overflow-hidden ${className}`}>
      <svg viewBox="0 0 480 400" className="block h-full w-full">
        {Array.from({ length: COUNT }, (_, i) => (
          <rect
            key={i}
            ref={(r) => {
              rects.current[i] = r;
            }}
          />
        ))}
        {SCENES.map((s, i) => (
          <g
            key={i}
            ref={(g) => {
              extras.current[i] = g;
            }}
            style={{ opacity: 0, transition: "opacity 0.18s" }}
          >
            {s.extra}
          </g>
        ))}
      </svg>
    </div>
  );
}

export default memo(ServiceBlocks);
