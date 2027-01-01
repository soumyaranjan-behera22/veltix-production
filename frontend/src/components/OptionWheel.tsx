// OptionWheel from React Bits (https://reactbits.dev), Copyright (c) 2026
// David Haz, MIT + Commons Clause. Changed for Veltix:
// - The mouse wheel turns it only after you move the mouse onto it, so scrolling
//   past the section never gets stuck. At the first and last item the page scrolls.
// - On a phone, dragging past the first or last item moves the page.
// - Removed the right-hand side, endless loop and sound options.
import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import "./OptionWheel.css";

interface OptionWheelProps {
  items: string[];
  label: string;
  defaultSelected?: number;
  onChange?: (index: number) => void;
  textColor?: string;
  activeColor?: string;
  fontSize?: number; // rem
  spacing?: number;
  curve?: number;
  tilt?: number;
  blur?: number;
  fade?: number;
  minOpacity?: number;
  smoothing?: number;
  inset?: number;
  className?: string;
}

interface LenisLike {
  scroll: number;
  scrollTo: (y: number, options?: { immediate?: boolean; duration?: number }) => void;
}
const pageScroll = (by: number, glide = false) => {
  const lenis = (window as unknown as { lenis?: LenisLike }).lenis;
  if (lenis) lenis.scrollTo(lenis.scroll + by, glide ? { duration: 0.9 } : { immediate: true });
  else window.scrollBy(0, by);
};

export default function OptionWheel({
  items,
  label,
  defaultSelected = 0,
  onChange,
  textColor = "#a6a6a6",
  activeColor = "#ffffff",
  fontSize = 3,
  spacing = 1.4,
  curve = 1,
  tilt = 6,
  blur = 2,
  fade = 0.25,
  minOpacity = 0.05,
  smoothing = 200,
  inset = 80,
  className = "",
}: OptionWheelProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const posRef = useRef(defaultSelected);
  const targetRef = useRef(defaultSelected);
  const rafRef = useRef<number | null>(null);
  const lastRef = useRef(0);
  const selectedRef = useRef(defaultSelected);
  const wheelTimer = useRef<number | undefined>(undefined);
  const dragRef = useRef<{ y: number; start: number; id: number; lastY: number; time: number; speed: number } | null>(null);
  const movedRef = useRef(false);
  const [selected, setSelected] = useState(defaultSelected);
  const [dragging, setDragging] = useState(false);

  const remPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const cfg = { count: items.length, rowH: Math.max(fontSize * spacing * remPx, 1), curve, tilt, blur, fade, minOpacity, smoothing };
  const cfgRef = useRef(cfg);
  cfgRef.current = cfg;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // Eases the wheel toward its target, then lays every option out along the
  // curve based on its distance from the middle.
  const runFrame = useCallback((now: number) => {
    const dt = Math.min((now - lastRef.current) / 1000, 0.05);
    lastRef.current = now;
    const c = cfgRef.current;
    const k = 1 - Math.exp(-dt / (Math.max(c.smoothing, 1) / 1000));
    const target = targetRef.current;
    let next = posRef.current + (target - posRef.current) * k;
    const settled = Math.abs(target - next) < 0.001;
    if (settled) next = target;
    posRef.current = next;

    // Options sit on a circle whose radius keeps the arc length between two
    // neighbours equal to one row, so tilt controls how tightly it curls.
    const tiltRad = (c.tilt * Math.PI) / 180;
    const R = tiltRad > 0.0005 ? c.rowH / tiltRad : 0;
    for (let i = 0; i < c.count; i++) {
      const el = itemRefs.current[i];
      if (!el) continue;
      const d = i - next;
      const dist = Math.abs(d);
      let x = 0;
      let y = d * c.rowH;
      let rot = 0;
      if (R > 0) {
        const ang = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, d * tiltRad));
        y = R * Math.sin(ang);
        x = -R * (1 - Math.cos(ang)) * c.curve;
        rot = (ang * 180) / Math.PI;
      }
      el.style.transform = `translate(${x.toFixed(2)}px, calc(${y.toFixed(2)}px - 50%)) rotate(${rot.toFixed(3)}deg)`;
      el.style.opacity = String(Math.max(c.minOpacity, 1 - dist * c.fade));
      el.style.filter = c.blur > 0 && dist > 0.01 ? `blur(${(dist * c.blur).toFixed(2)}px)` : "none";
      el.style.setProperty("--ow-p", Math.max(0, 1 - Math.min(dist, 1)).toFixed(4));
    }
    rafRef.current = settled ? null : requestAnimationFrame(runFrame);
  }, []);

  const applyTarget = useCallback(
    (value: number, snap: boolean) => {
      let v = Math.min(Math.max(value, 0), cfgRef.current.count - 1);
      if (snap) v = Math.round(v);
      targetRef.current = v;
      const idx = Math.round(v);
      if (idx !== selectedRef.current) {
        selectedRef.current = idx;
        setSelected(idx);
        onChangeRef.current?.(idx);
      }
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
      lastRef.current = performance.now();
      rafRef.current = requestAnimationFrame(runFrame);
    },
    [runFrame],
  );

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    let meant = false; // did the visitor move the mouse here on purpose?
    const onMove = (e: MouseEvent) => {
      if (e.movementX || e.movementY) meant = true;
    };
    const onPageScroll = () => {
      meant = false;
    };
    const onWheel = (e: WheelEvent) => {
      const c = cfgRef.current;
      const delta = e.deltaMode === 1 ? e.deltaY * 24 : e.deltaY;
      const atEnd = delta > 0 ? targetRef.current >= c.count - 1 : targetRef.current <= 0;
      if (!meant || atEnd || e.ctrlKey) return; // the page scrolls as usual
      e.preventDefault();
      e.stopPropagation();
      // At most one option per event, so a notched mouse wheel moves one at a time.
      applyTarget(targetRef.current + Math.max(-1, Math.min(1, delta / c.rowH)), false);
      window.clearTimeout(wheelTimer.current);
      wheelTimer.current = window.setTimeout(() => applyTarget(targetRef.current, true), 140);
    };
    el.addEventListener("mousemove", onMove);
    el.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onPageScroll, { passive: true });
    return () => {
      el.removeEventListener("mousemove", onMove);
      el.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onPageScroll);
      window.clearTimeout(wheelTimer.current);
    };
  }, [applyTarget]);

  const onPointerDown = (e: PointerEvent) => {
    if (e.button > 0) return;
    dragRef.current = { y: e.clientY, start: targetRef.current, id: e.pointerId, lastY: e.clientY, time: performance.now(), speed: 0 };
    movedRef.current = false;
    setDragging(true);
  };

  const onPointerMove = (e: PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || e.pointerId !== drag.id) return;
    const dy = e.clientY - drag.y;
    if (!movedRef.current && Math.abs(dy) > 4) {
      movedRef.current = true;
      // Capture only once a real drag starts, so plain taps still reach the items.
      rootRef.current?.setPointerCapture(drag.id);
    }
    if (!movedRef.current) return;
    const { rowH, count } = cfgRef.current;
    const wanted = drag.start - dy / rowH;
    const step = drag.lastY - e.clientY;
    const now = performance.now();
    drag.lastY = e.clientY;
    if (e.pointerType === "touch" && ((wanted > count - 1 && step > 0) || (wanted < 0 && step < 0))) {
      // Past the first or last item: hand the finger over to the page.
      drag.speed = step / Math.max(now - drag.time, 8);
      drag.y -= step;
      pageScroll(step);
    } else {
      drag.speed = 0;
      applyTarget(wanted, false);
    }
    drag.time = now;
  };

  const onPointerEnd = () => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    setDragging(false);
    if (!movedRef.current) return;
    applyTarget(targetRef.current, true);
    if (Math.abs(drag.speed) > 0.15) pageScroll(Math.max(-700, Math.min(700, drag.speed * 420)), true);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const delta = e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : 0;
    if (!delta) return;
    e.preventDefault();
    applyTarget(Math.round(targetRef.current) + delta, true);
  };

  useEffect(() => {
    applyTarget(targetRef.current, false);
  }, [items, fontSize, spacing, curve, tilt, blur, fade, minOpacity, applyTarget]);

  useEffect(
    () => () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    },
    [],
  );

  return (
    <div
      ref={rootRef}
      role="listbox"
      tabIndex={0}
      aria-label={label}
      aria-activedescendant={`ow-${selected}`}
      className={`option-wheel ${dragging ? "option-wheel--dragging" : ""} ${className}`}
      style={{ "--ow-text-color": textColor, "--ow-active-color": activeColor, "--ow-font-size": `${fontSize}rem`, "--ow-inset": `${inset}px` } as CSSProperties}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onKeyDown={onKeyDown}
    >
      {items.map((text, i) => (
        <div
          key={text}
          id={`ow-${i}`}
          ref={(el) => {
            itemRefs.current[i] = el;
          }}
          role="option"
          aria-selected={selected === i}
          className={`option-wheel__item ${selected === i ? "option-wheel__item--selected" : ""}`}
          onClick={() => {
            if (!movedRef.current) applyTarget(i, true);
          }}
        >
          {text}
        </div>
      ))}
    </div>
  );
}
