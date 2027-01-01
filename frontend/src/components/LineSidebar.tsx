// LineSidebar from React Bits (https://reactbits.dev), Copyright (c) 2026 David Haz,
// MIT + Commons Clause. Changed for Veltix: TypeScript, `active` is set by the
// parent (the page's scroll), and items are buttons so keyboards work too.
import { useCallback, useEffect, useRef, type CSSProperties, type PointerEvent } from "react";
import "./LineSidebar.css";

interface LineSidebarProps {
  items: string[];
  active: number;
  onItemClick?: (index: number) => void;
  accentColor?: string;
  textColor?: string;
  markerColor?: string;
  proximityRadius?: number;
  maxShift?: number;
  markerLength?: number;
  markerGap?: number;
  tickScale?: number;
  itemGap?: string;
  fontSize?: string;
  smoothing?: number;
  className?: string;
}

const smooth = (p: number) => p * p * (3 - 2 * p);

export default function LineSidebar({
  items,
  active,
  onItemClick,
  accentColor = "#4F8CFF",
  textColor = "#c4c4c4",
  markerColor = "#6c6c6c",
  proximityRadius = 100,
  maxShift = 30,
  markerLength = 60,
  markerGap = 0,
  tickScale = 0.5,
  itemGap = "20px",
  fontSize = "1.1rem",
  smoothing = 100,
  className = "",
}: LineSidebarProps) {
  const listRef = useRef<HTMLOListElement>(null);
  const itemRefs = useRef<(HTMLLIElement | null)[]>([]);
  const targets = useRef<number[]>([]);
  const current = useRef<number[]>([]);
  const raf = useRef(0);
  const last = useRef(0);
  const activeRef = useRef(active);
  activeRef.current = active;

  // One loop eases every item's --effect toward its target, so color, shift
  // and line length all move together.
  const start = useCallback(() => {
    cancelAnimationFrame(raf.current);
    last.current = performance.now();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const frame = (now: number) => {
      const dt = Math.min(Math.max(now - last.current, 0) / 1000, 0.05);
      last.current = now;
      const k = reduce ? 1 : 1 - Math.exp(-dt / (Math.max(smoothing, 1) / 1000));
      let moving = false;
      itemRefs.current.forEach((el, i) => {
        if (!el) return;
        const target = Math.max(targets.current[i] || 0, activeRef.current === i ? 1 : 0);
        const from = current.current[i] || 0;
        const next = from + (target - from) * k;
        const settled = Math.abs(target - next) < 0.0015;
        current.current[i] = settled ? target : next;
        el.style.setProperty("--effect", current.current[i].toFixed(4));
        if (!settled) moving = true;
      });
      if (moving) raf.current = requestAnimationFrame(frame);
    };
    raf.current = requestAnimationFrame(frame);
  }, [smoothing]);

  useEffect(() => {
    start();
    return () => cancelAnimationFrame(raf.current);
  }, [active, start]);

  // Items near the pointer lean out a little, but never as far as the active one.
  const onPointerMove = (e: PointerEvent) => {
    const list = listRef.current;
    if (!list) return;
    const y = e.clientY - list.getBoundingClientRect().top;
    itemRefs.current.forEach((el, i) => {
      if (!el) return;
      const distance = Math.abs(y - (el.offsetTop + el.offsetHeight / 2));
      targets.current[i] = smooth(Math.max(0, 1 - distance / proximityRadius)) * 0.6;
    });
    start();
  };
  const onPointerLeave = () => {
    targets.current = [];
    start();
  };

  return (
    <nav
      aria-label="Steps"
      className={`line-sidebar line-sidebar--markers ${className}`}
      style={
        {
          "--accent-color": accentColor,
          "--text-color": textColor,
          "--marker-color": markerColor,
          "--marker-length": `${markerLength}px`,
          "--marker-gap": `${markerGap}px`,
          "--tick-scale": tickScale,
          "--max-shift": `${maxShift}px`,
          "--item-gap": itemGap,
          "--font-size": fontSize,
        } as CSSProperties
      }
    >
      <ol ref={listRef} className="line-sidebar__list" onPointerMove={onPointerMove} onPointerLeave={onPointerLeave} onPointerCancel={onPointerLeave}>
        {items.map((label, i) => (
          <li
            key={label}
            ref={(el) => {
              itemRefs.current[i] = el;
            }}
            className="line-sidebar__item"
          >
            <span className="line-sidebar__marker" aria-hidden="true" />
            <button
              type="button"
              className="interactive line-sidebar__button"
              aria-current={active === i ? "step" : undefined}
              onClick={() => onItemClick?.(i)}
            >
              <span className="line-sidebar__label">
                <span className="line-sidebar__index">{String(i + 1).padStart(2, "0")}</span>
                <span>{label}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
