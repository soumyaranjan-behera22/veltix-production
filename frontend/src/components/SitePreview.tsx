import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { fitText } from "@/lib/fitText";

// The little website that builds itself from the visitor's answers.
// Everything is placed on a page 720 wide, which is then scaled to fit.
type Block = [x: number, y: number, w: number, h: number, r: number, color: string];
export type Spot = "title" | "layout" | "tag" | "button" | "text" | null;

const X = 390; // left edge of the picture side
const LAYOUTS: Record<string, Block[]> = {
  "Landing Page": [
    [X, 104, 290, 300, 34, "#1f52e0"],
    [X + 120, 140, 130, 130, 65, "#f6b21a"],
    [X + 30, 300, 230, 70, 20, "#b8f51d"],
  ],
  "Web Design": [
    [X, 104, 290, 164, 34, "#f4763c"],
    [X, 282, 138, 184, 30, "#1f52e0"],
    [X + 152, 282, 138, 85, 42, "#f6b21a"],
    [X + 152, 381, 138, 85, 26, "#0a0a0a"],
    [X + 28, 132, 108, 108, 54, "#ffe3cf"],
  ],
  "Web Development": [
    [X, 104, 290, 300, 34, "#10173a"],
    [X + 28, 140, 150, 24, 12, "#4f8cff"],
    [X + 56, 180, 190, 24, 12, "#b8f51d"],
    [X + 56, 220, 110, 24, 12, "#f6b21a"],
    [X + 28, 260, 170, 24, 12, "#3a4576"],
    [X + 28, 340, 90, 34, 17, "#f4763c"],
  ],
  "E-Commerce": [
    [X, 104, 138, 174, 26, "#ffe3cf"],
    [X + 152, 104, 138, 174, 26, "#d9e6ff"],
    [X, 292, 138, 174, 26, "#eefbc4"],
    [X + 152, 292, 138, 174, 26, "#ffe9b0"],
    [X + 34, 128, 70, 70, 35, "#f4763c"],
    [X + 186, 128, 70, 70, 18, "#8fb4ff"],
    [X + 34, 316, 70, 70, 35, "#7db500"],
    [X + 186, 316, 70, 70, 18, "#f6b21a"],
    [X + 22, 226, 94, 32, 16, "#0a0a0a"],
    [X + 174, 226, 94, 32, 16, "#0a0a0a"],
    [X + 22, 414, 94, 32, 16, "#0a0a0a"],
    [X + 174, 414, 94, 32, 16, "#0a0a0a"],
  ],
  Other: [
    [X, 120, 150, 150, 75, "#f6b21a"],
    [X + 130, 180, 160, 160, 40, "#1f52e0"],
    [X + 10, 310, 130, 130, 65, "#f4763c"],
    [X + 110, 380, 180, 84, 42, "#b8f51d"],
  ],
  // A menu on a phone, next to the QR code on the table
  "Tap Thali demo": [
    [X, 104, 290, 362, 34, "#ffe3cf"],
    [X + 24, 132, 130, 306, 26, "#0a0a0a"],
    [X + 42, 160, 42, 42, 21, "#f4763c"],
    [X + 94, 174, 42, 14, 7, "#ffffff"],
    [X + 42, 220, 42, 42, 21, "#f6b21a"],
    [X + 94, 234, 42, 14, 7, "#ffffff"],
    [X + 42, 280, 42, 42, 21, "#7db500"],
    [X + 94, 294, 42, 14, 7, "#ffffff"],
    [X + 42, 384, 94, 32, 16, "#b8f51d"],
    [X + 170, 232, 100, 100, 22, "#ffffff"],
    [X + 184, 246, 30, 30, 8, "#0a0a0a"],
    [X + 226, 246, 30, 30, 8, "#0a0a0a"],
    [X + 184, 288, 30, 30, 8, "#0a0a0a"],
    [X + 226, 288, 30, 30, 15, "#f4763c"],
  ],
  // Messages that bring a customer back
  "Repeat customers (early access)": [
    [X, 104, 220, 84, 28, "#1f52e0"],
    [X + 70, 202, 220, 84, 28, "#b8f51d"],
    [X, 300, 180, 84, 28, "#1f52e0"],
    [X + 110, 398, 180, 66, 33, "#f6b21a"],
    [X + 24, 136, 130, 20, 10, "#ffffff"],
    [X + 94, 234, 150, 20, 10, "#0a0a0a"],
    [X + 24, 332, 100, 20, 10, "#ffffff"],
  ],
};

const POP = { type: "spring", stiffness: 420, damping: 24 } as const;

function Dashed({ x, y, w, h, r, on }: { x: number; y: number; w: number; h: number; r: number; on?: boolean }) {
  return (
    <div className={`site-gap ${on ? "is-next" : ""}`} style={{ left: x, top: y, width: w, height: h, borderRadius: r }} />
  );
}

interface Props {
  title: string;
  layout: string;
  tag: string;
  button: string;
  text: string;
  next: Spot; // the part the visitor is filling in now
}

export default function SitePreview({ title, layout, tag, button, text, next }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ s: 0, h: 500 });
  const [, fontReady] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const s = el.clientWidth / 720;
      if (s) setSize({ s, h: el.clientHeight / s });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    // Measure the headline again once the real font is in.
    document.fonts?.load("650 100px Geist").then(() => fontReady(true), () => {});
    return () => ro.disconnect();
  }, []);

  const blocks = LAYOUTS[layout];
  const below = Math.max(200, size.h - 546);
  const fontSize = title ? fitText(title, { width: 336, height: 146, max: 148, min: 30 }) : 0;

  return (
    <div ref={box} className="absolute inset-0" aria-hidden="true">
      <div className="site-page" style={{ height: size.h, transform: `scale(${size.s})` }}>
        <div className="site-bar">
          <i />
          <i />
          <i />
          <p>yoursite.com</p>
        </div>

        {title ? (
          <p className="site-title" style={{ fontSize }}>
            {title}
          </p>
        ) : (
          <Dashed x={40} y={104} w={320} h={130} r={16} on={next === "title"} />
        )}
        {text ? <p className="site-text">{text}</p> : <Dashed x={40} y={262} w={300} h={96} r={16} on={next === "text"} />}
        {button ? (
          <motion.p
            className="site-button"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={POP}
          >
            <span>{button}</span>
          </motion.p>
        ) : (
          <Dashed x={40} y={404} w={300} h={58} r={29} on={next === "button"} />
        )}

        {!blocks && <Dashed x={X} y={104} w={290} h={362} r={34} on={next === "layout"} />}
        <AnimatePresence>
          {blocks && (
            <motion.div key={layout} exit={{ opacity: 0, scale: 0.94 }} transition={{ duration: 0.14 }} className="absolute inset-0">
              {blocks.map(([x, y, w, h, r, color], i) => (
                <motion.div
                  key={i}
                  initial={{ scale: 0, rotate: -20 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ ...POP, delay: 0.05 + i * 0.03 }}
                  className="absolute"
                  style={{ left: x, top: y, width: w, height: h, borderRadius: r, background: color }}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {[0, 1, 2].map((i) =>
          blocks ? (
            <motion.div
              key={`card${i}`}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ ...POP, delay: 0.18 + i * 0.05 }}
              className="absolute rounded-[22px] bg-[#e9edf5]"
              style={{ left: 40 + i * 220, top: 506, width: 200, height: below }}
            />
          ) : (
            <Dashed key={`gap${i}`} x={40 + i * 220} y={506} w={200} h={below} r={22} />
          ),
        )}

        <AnimatePresence>
          {tag && (
            <motion.p
              key={tag}
              className="site-tag"
              initial={{ scale: 2, rotate: 38, opacity: 0 }}
              animate={{ scale: 1, rotate: 8, opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              transition={{ ...POP, opacity: { duration: 0.1 } }}
            >
              {tag}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
