import { useEffect, useRef, type PointerEvent } from "react";
import { useReducedMotion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";

const ROLL = "cubic-bezier(0.65, 0, 0.2, 1)";

interface Props {
  label: string;
  tone: "light" | "dark";
  arrow?: boolean;
  /** The letters roll by themselves every time this number changes. */
  beat: number;
  onClick: () => void;
  className?: string;
}

/** Letters roll up one after another, the arrow flies off and comes back, and
 *  the opposite colour floods in from the point that is touched. */
export default function HeroButton({ label, tone, arrow, beat, onClick, className = "" }: Props) {
  const ref = useRef<HTMLButtonElement>(null);
  const still = useReducedMotion();
  const timer = useRef(0);

  // Every letter and the arrow exist twice, so each roll ends where it began.
  const roll = () => {
    const el = ref.current;
    if (!el || still) return;
    el.querySelectorAll<HTMLElement>(".hb-letter > span").forEach((letter, i) => {
      if (letter.getAnimations().length) return;
      letter.animate([{ transform: "translateY(0)" }, { transform: "translateY(-50%)" }], { duration: 620, delay: i * 22, easing: ROLL });
    });
    const plane = el.querySelector<HTMLElement>(".hb-arrow > span");
    if (plane && !plane.getAnimations().length) {
      plane.animate([{ transform: "translate(0, 0)" }, { transform: "translate(100%, -100%)" }], { duration: 700, delay: 160, easing: ROLL });
    }
  };

  useEffect(() => {
    if (beat > 0) roll();
  }, [beat]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const flood = (e: PointerEvent, on: boolean) => {
    const el = ref.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    el.style.setProperty("--x", `${e.clientX - box.left}px`);
    el.style.setProperty("--y", `${e.clientY - box.top}px`);
    el.classList.toggle("is-on", on);
  };

  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      onClick={onClick}
      onPointerEnter={(e) => {
        if (e.pointerType !== "mouse") return;
        flood(e, true);
        roll();
      }}
      onPointerLeave={(e) => e.pointerType === "mouse" && flood(e, false)}
      onPointerDown={(e) => {
        if (e.pointerType === "mouse") return;
        flood(e, true);
        roll();
        clearTimeout(timer.current);
        timer.current = window.setTimeout(() => ref.current?.classList.remove("is-on"), 650);
      }}
      className={`hb hb-${tone} interactive ${className}`}
    >
      <span className="hb-flood" aria-hidden="true" />
      <span className="relative flex items-center justify-center gap-2" aria-hidden="true">
        <span className="flex whitespace-pre">
          {label.split("").map((c, i) => (
            <span key={i} className="hb-letter">
              <span>
                <i>{c}</i>
                <i>{c}</i>
              </span>
            </span>
          ))}
        </span>
        {arrow && (
          <span className="hb-arrow">
            <span>
              <ArrowUpRight />
              <ArrowUpRight />
            </span>
          </span>
        )}
      </span>
    </button>
  );
}
