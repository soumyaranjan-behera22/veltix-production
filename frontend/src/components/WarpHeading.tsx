// Warp shader based on WarpText from React Bits (https://reactbits.dev),
// Copyright (c) 2026 David Haz, MIT + Commons Clause. Changed for Veltix:
// - It bends the whole headline: two normal lines and one very tall word.
// - The tall word changes: a wave of glass crosses the headline and leaves the
//   next word behind it.
// - The real text stays in the page for layout, search engines and screen readers.
import { useEffect, useRef, useState } from "react";
import { Mesh, Program, Renderer, Texture, Triangle } from "ogl";

// ---- The tall capitals, drawn for Veltix, the same style as the founder card ----
// Each letter: [width, shapes on a 653-high grid].
// "p" shapes are filled outlines, "s" shapes are 56-wide strokes.
const H = 653;
const STEM = "M28 0V653";
type Shape = { p?: string; s?: string };
const GLYPHS: Record<string, [number, Shape[]]> = {
  W: [245, [{ p: "0,0 57,0 76,455 103,0 142,0 169,455 188,0 245,0 207,653 146,653 122.5,235 99,653 38,653" }]],
  E: [98, [{ p: "0,0 98,0 98,53 57,53 57,293 93,293 93,346 57,346 57,600 98,600 98,653 0,653" }]],
  B: [148, [{ s: STEM }, { s: "M28 28H76Q120 28 120 74V258Q120 306 84 319" }, { s: "M28 319H84Q120 332 120 382V578Q120 625 76 625H28" }]],
  S: [148, [{ s: "M120 205V80Q120 28 74 28Q28 28 28 80V196Q28 246 56 290L92 348Q120 394 120 446V573Q120 625 74 625Q28 625 28 573V446" }]],
  I: [57, [{ p: "0,0 57,0 57,653 0,653" }]],
  T: [135, [{ p: "0,0 135,0 135,53 96,53 96,653 39,653 39,53 0,53" }]],
  P: [146, [{ s: STEM }, { s: "M28 28H74Q118 28 118 74V312Q118 360 74 360H28" }]],
  R: [150, [{ s: STEM }, { s: "M28 28H76Q120 28 120 74V284Q120 332 80 340H28" }, { s: "M78 340Q121 348 121 400V653" }]],
  O: [148, [{ s: "M74 28Q28 28 28 80V573Q28 625 74 625Q120 625 120 573V80Q120 28 74 28Z" }]],
  D: [148, [{ s: "M28 28H74Q120 28 120 80V573Q120 625 74 625H28Z" }]],
  U: [148, [{ s: "M28 0V573Q28 625 74 625Q120 625 120 573V0" }]],
  C: [146, [{ s: "M118 222V80Q118 28 73 28Q28 28 28 80V573Q28 625 73 625Q118 625 118 573V430" }]],
};
// Space before a letter, where the usual 21 looks too wide.
const KERN: Record<string, number> = { SI: 20, IT: 14, TE: 14, CT: 6, TS: 6, WE: 14 };

function layout(word: string) {
  let x = 0;
  const letters = word.split("").map((c, i) => {
    if (i) x += KERN[word[i - 1] + c] ?? 21;
    const at = x;
    x += GLYPHS[c][0];
    return { c, at, mid: at + GLYPHS[c][0] / 2 };
  });
  return { letters, width: x };
}


function drawTall(ctx: CanvasRenderingContext2D, word: string, x: number, y: number, w: number, h: number) {
  const plan = layout(word);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / plan.width, h / H);
  ctx.lineWidth = 56;
  for (const { c, at } of plan.letters) {
    ctx.save();
    ctx.translate(at, 0);
    for (const shape of GLYPHS[c][1]) {
      if (shape.s) ctx.stroke(new Path2D(shape.s));
      else ctx.fill(new Path2D(`M${shape.p}Z`));
    }
    ctx.restore();
  }
  ctx.restore();
}

const vertex = `#version 300 es
in vec2 position;
in vec2 uv;
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 0.0, 1.0);
}`;

const fragment = `#version 300 es
precision highp float;
uniform sampler2D uNow;
uniform sampler2D uNext;
uniform vec2 uResolution;
uniform vec2 uPointer;
uniform float uPointerActive;
uniform float uTime;
uniform float uMotion;
uniform float uIntro;
uniform float uReveal;
uniform float uSwap;
uniform vec4 uClicks[4];
in vec2 vUv;
out vec4 fragColor;

const float WARP = 0.08;
const float SCALE = 1.7;
const float RADIUS = 0.42;
const float STRENGTH = 0.38;
const float REFRACTION = 0.018;
const float CHROMA = 0.35;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) { v += a * noise(p); p *= 2.02; a *= 0.5; }
  return v;
}

void main() {
  vec2 uv = vUv;
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 drift = vec2(uTime * 0.055, -uTime * 0.045);
  float n1 = fbm(uv * SCALE * 3.1 + drift);
  float n2 = fbm((uv + 19.17) * SCALE * 3.4 - drift.yx);
  vec2 ambient = (vec2(n1, n2) - 0.44) * (WARP * 0.06 * uMotion + uIntro * 0.18);

  // Lens that follows the mouse or finger
  vec2 pd = uv - uPointer;
  vec2 ad = vec2(pd.x * aspect, pd.y);
  float dist = length(ad);
  float t = clamp(dist / RADIUS, 0.0, 1.0);
  float lens = smoothstep(RADIUS, 0.0, dist) * uPointerActive;
  float bulge = t * (1.0 - t) * (1.0 - t) * 6.75 * uPointerActive;
  vec2 dir = dist > 0.0001 ? vec2(ad.x / aspect, ad.y) / dist : vec2(0.0);
  vec2 bend = dir * sin(dist * 28.0 - uTime * 4.2) * 0.5 * bulge * STRENGTH * 0.016;
  bend -= dir * bulge * STRENGTH * 0.06;

  // Rings from clicks and taps
  for (int i = 0; i < 4; i++) {
    vec4 click = uClicks[i];
    if (click.w <= 0.0) continue;
    vec2 cd = vec2((uv.x - click.x) * aspect, uv.y - click.y);
    float r = length(cd);
    float offset = (r - click.z * 0.9) / (0.06 + click.z * 0.06);
    float energy = exp(-offset * offset) * (1.0 - smoothstep(0.0, 1.6, click.z)) * smoothstep(0.0, 0.08, click.z) * click.w;
    bend -= (r > 0.0001 ? vec2(cd.x / aspect, cd.y) / r : vec2(0.0)) * offset * energy * 0.07;
  }

  // The change: a slanted wave of glass moving left to right. Ahead of it is the
  // old word, behind it the new one. Inside it everything swells like a lens.
  float swapping = uSwap > 0.0 ? 1.0 : 0.0;
  float q = uv.x + (uv.y - 0.5) * 0.16 + (n2 - 0.44) * 0.16;
  // Starts and ends well outside the headline, so nothing jumps at either end
  float d = (q - mix(-0.6, 1.6, uSwap)) / 0.17;
  float glass = exp(-d * d) * swapping;
  bend.x -= d * glass * 0.04;
  bend.y -= (uv.y - 0.5) * glass * 0.075 + sin(d * 2.2 + uv.y * 6.0) * glass * 0.006;
  float next = (1.0 - smoothstep(-0.16, 0.16, d)) * swapping;

  vec2 rest = uv + ambient;
  vec2 total = ambient + bend;
  float len = length(total);
  vec2 way = len > 0.00001 ? total / len : vec2(0.7071);
  vec2 split = way * REFRACTION * 0.16 * (0.35 + lens * 1.65 + uIntro * 3.0 + glass * 1.1);

  vec3 ink = vec3(0.0);
  vec3 cover = vec3(0.0);
  vec3 weight = vec3(0.0);
  for (int i = 0; i < 7; i++) {
    float k = 1.0 - float(i) / 3.0;
    vec2 at = clamp(rest + bend * (1.0 + CHROMA * (0.5 - glass * 0.3) * k) + split * k, 0.0, 1.0);
    vec4 tap = texture(uNow, at);
    if (next > 0.0) tap = mix(tap, texture(uNext, at), next);
    vec3 band = vec3(max(k, 0.0), 1.0 - abs(k), max(-k, 0.0));
    ink += tap.rgb * band;
    cover += tap.a * band;
    weight += band;
  }
  ink /= weight;
  cover /= weight;
  float a = max(max(cover.r, cover.g), cover.b);
  // Dark letters get a thin coloured edge, as through real glass
  vec3 color = min(ink + (a - cover) * 0.8 + glass * 0.04 * a, vec3(a));
  fragColor = vec4(color, a) * uReveal;
}`;

const SWAP_MS = 1800;
const INTRO_MS = 1600;
const smooth = (v: number) => v * v * (3 - 2 * v);
const swapEase = (v: number) => 0.5 - Math.cos(Math.PI * v) / 2;

interface Props {
  before: string;
  words: string[];
  after: string;
  current: number;
  play: boolean;
  className?: string;
  lineClass: string;
}

/** A headline of three lines: before, one very tall word that changes, after. */
export default function WarpHeading({ before, words, after, current, play, className = "", lineClass }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLSpanElement>(null);
  const tall = useRef<HTMLSpanElement>(null);
  const last = useRef<HTMLSpanElement>(null);
  const api = useRef<{ start: () => void; show: (i: number) => void } | null>(null);
  const shown = useRef(current);
  const [plain, setPlain] = useState(false); // no WebGL: show the normal text

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let renderer: Renderer;
    try {
      renderer = new Renderer({ webgl: 2, alpha: true, premultipliedAlpha: true, antialias: false, dpr: Math.min(window.devicePixelRatio || 1, 2) });
      if (!renderer.isWebgl2) throw new Error("WebGL 2 is missing");
    } catch {
      setPlain(true);
      return;
    }
    const gl = renderer.gl;
    gl.clearColor(0, 0, 0, 0);
    const canvas = gl.canvas as HTMLCanvasElement;
    canvas.setAttribute("aria-hidden", "true");
    Object.assign(canvas.style, { position: "absolute", pointerEvents: "none", maxWidth: "none" });
    el.appendChild(canvas);

    const textures = words.map(() => new Texture(gl, { generateMipmaps: false, premultiplyAlpha: true, minFilter: gl.LINEAR, magFilter: gl.LINEAR, wrapS: gl.CLAMP_TO_EDGE, wrapT: gl.CLAMP_TO_EDGE }));
    const clicks = Array.from({ length: 4 }, () => [0.5, 0.5, 0, 0]);
    const program = new Program(gl, {
      vertex,
      fragment,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uNow: { value: textures[shown.current] },
        uNext: { value: textures[shown.current] },
        uResolution: { value: [1, 1] },
        uPointer: { value: [0.5, 0.5] },
        uPointerActive: { value: 0 },
        uTime: { value: 0 },
        uMotion: { value: still ? 0 : 1 },
        uIntro: { value: 0 },
        uReveal: { value: 0 },
        uSwap: { value: 0 },
        uClicks: { value: clicks },
      },
    });
    const geometry = new Triangle(gl);
    const mesh = new Mesh(gl, { geometry, program });
    const u = program.uniforms;

    let ready = false;
    let started = false;
    let visible = true;
    let dead = false;
    let raf = 0;
    let lastFrame = 0;
    let time = 0;
    let intro = still ? 1 : 0;
    let swap = 0; // 0 = at rest
    let sharp = Math.min(window.devicePixelRatio || 1, 2); // drops on slow phones, see loop
    let slow = 0;
    let target = shown.current;
    const size = { w: 1, h: 1, padX: 0, padY: 0 };
    const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, on: false, active: 0 };

    // Draws both versions of the headline exactly where the real text sits.
    const draw = () => {
      const box = el.getBoundingClientRect();
      if (!box.width || !first.current || !tall.current || !last.current) return;
      size.padX = Math.min(70, box.width * 0.055);
      size.padY = Math.min(60, box.height * 0.08);
      size.w = box.width + size.padX * 2;
      size.h = box.height + size.padY * 2;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.dpr = sharp;
      renderer.setSize(size.w, size.h);
      Object.assign(canvas.style, { left: `${-size.padX}px`, top: `${-size.padY}px` });
      u.uResolution.value = [size.w, size.h];

      const place = (node: HTMLElement) => {
        const r = node.getBoundingClientRect();
        return { x: r.left - box.left + size.padX, y: r.top - box.top + size.padY, w: r.width, h: r.height };
      };
      const style = getComputedStyle(first.current);
      const px = parseFloat(style.fontSize);
      words.forEach((word, i) => {
        const c = document.createElement("canvas");
        c.width = Math.round(size.w * dpr);
        c.height = Math.round(size.h * dpr);
        const ctx = c.getContext("2d");
        if (!ctx) return;
        ctx.scale(dpr, dpr);
        ctx.font = `${style.fontWeight} ${px}px ${style.fontFamily}`;
        ctx.fillStyle = "#ffffff";
        ctx.textBaseline = "alphabetic";
        // Letter by letter, because canvas letter-spacing is missing in some browsers
        const gap = parseFloat(style.letterSpacing) || 0;
        for (const [text, node] of [[before, first.current!], [after, last.current!]] as const) {
          const at = place(node);
          const m = ctx.measureText("Hg");
          const up = m.fontBoundingBoxAscent ?? px * 0.95;
          const down = m.fontBoundingBoxDescent ?? px * 0.25;
          const base = at.y + at.h / 2 + (up - down) / 2;
          for (let k = 0; k < text.length; k++) ctx.fillText(text[k], at.x + ctx.measureText(text.slice(0, k + 1)).width - ctx.measureText(text[k]).width + gap * k, base);
        }
        const t = place(tall.current!);
        ctx.fillStyle = ctx.strokeStyle = "#0a0a0a";
        drawTall(ctx, word, t.x, t.y, t.w, t.h);
        textures[i].image = c;
        textures[i].needsUpdate = true;
      });
      ready = true;
      render();
    };

    const render = () => {
      if (!dead) renderer.render({ scene: mesh });
    };

    const loop = (now: number) => {
      raf = 0;
      if (dead || !visible || document.hidden) return;
      const ms = lastFrame ? Math.min(now - lastFrame, 50) : 16;
      lastFrame = now;
      time += ms / 1000;
      // A phone that cannot keep up draws fewer pixels, so the motion stays smooth.
      // It switches in the middle of a change, where the glass hides it.
      slow = ms > 36 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 24 && sharp > 1.25 && swap > 0.4 && swap < 0.6) {
        sharp = Math.max(1.25, sharp - 0.4);
        slow = 0;
        renderer.dpr = sharp;
        renderer.setSize(size.w, size.h);
      }
      if (started && ready && intro < 1) intro = Math.min(1, intro + ms / INTRO_MS);
      const settle = 1 - intro;

      if (target !== shown.current || swap > 0) {
        if (swap === 0) {
          u.uNow.value = textures[shown.current];
          u.uNext.value = textures[target];
          shown.current = target;
        }
        swap = Math.min(1, swap + ms / SWAP_MS);
        u.uSwap.value = swapEase(swap);
        if (swap === 1) {
          u.uNow.value = textures[shown.current];
          u.uSwap.value = 0;
          swap = 0;
        }
      }

      // With nobody touching it, a faint lens keeps wandering over the words.
      const wx = 0.5 + Math.sin(time * 0.33) * 0.3;
      const wy = 0.5 + Math.cos(time * 0.27) * 0.2;
      const follow = 1 - Math.exp(-ms / (pointer.on ? 150 : 600));
      pointer.x += ((pointer.on ? pointer.tx : wx) - pointer.x) * follow;
      pointer.y += ((pointer.on ? pointer.ty : wy) - pointer.y) * follow;
      pointer.active += ((pointer.on ? 1 : 0.2) - pointer.active) * (1 - Math.exp(-ms / 300));
      for (const click of clicks) {
        if (click[3] <= 0) continue;
        click[2] += ms / 1000;
        if (click[2] > 1.6) click[3] = 0;
      }
      u.uPointer.value = [pointer.x, pointer.y];
      u.uPointerActive.value = pointer.active;
      u.uTime.value = time;
      u.uIntro.value = settle ** 3;
      u.uReveal.value = started && ready ? smooth(Math.min(1, intro / 0.45)) : 0;
      render();
      if (!still) raf = requestAnimationFrame(loop);
    };
    const wake = () => {
      lastFrame = 0;
      if (!raf && !dead) raf = requestAnimationFrame(loop);
    };

    const place = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return [(e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height];
    };
    const onMove = (e: PointerEvent) => {
      [pointer.tx, pointer.ty] = place(e);
      pointer.on = true;
    };
    const onLeave = () => {
      pointer.on = false;
    };
    let slot = 0;
    const onDown = (e: PointerEvent) => {
      onMove(e);
      const [x, y] = place(e);
      clicks[slot] = [x, y, 0, 1];
      slot = (slot + 1) % 4;
    };
    const onUp = (e: PointerEvent) => e.pointerType !== "mouse" && onLeave();
    const onLost = (e: Event) => {
      e.preventDefault();
      canvas.style.display = "none";
      setPlain(true);
    };
    const onShow = () => !document.hidden && wake();
    if (!still) {
      el.addEventListener("pointermove", onMove);
      el.addEventListener("pointerdown", onDown);
    }
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onLeave);
    el.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("webglcontextlost", onLost);
    document.addEventListener("visibilitychange", onShow);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
    });
    io.observe(el);
    const ro = new ResizeObserver(() => {
      draw();
      wake();
    });
    ro.observe(el);
    const style = getComputedStyle(first.current!);
    document.fonts?.load(`${style.fontWeight} 60px ${style.fontFamily}`).then(() => {
      if (dead) return;
      draw();
      wake();
    });

    api.current = {
      start: () => {
        started = true;
        wake();
      },
      show: (i) => {
        target = i;
        wake();
      },
    };

    return () => {
      dead = true;
      api.current = null;
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onLeave);
      el.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("webglcontextlost", onLost);
      document.removeEventListener("visibilitychange", onShow);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
    };
  }, [before, after]);

  useEffect(() => {
    if (play) api.current?.start();
  }, [play]);
  useEffect(() => {
    api.current?.show(current);
  }, [current]);

  const plan = layout(words[current]);
  return (
    <div ref={root} aria-hidden="true" className={`relative touch-pan-y select-none ${className}`}>
      <div className={plain ? "" : "opacity-0"}>
        <span ref={first} className={`block w-fit ${lineClass}`}>{before}</span>
        <span ref={tall} className="my-2 block aspect-[1213/653] w-full lg:my-4">
          {plain && (
            <svg viewBox={`0 0 ${plan.width} ${H}`} preserveAspectRatio="none" className="block h-full w-full text-[#0a0a0a]">
              {plan.letters.map(({ c, at }, i) => (
                <g key={i} transform={`translate(${at} 0)`}>
                  {GLYPHS[c][1].map((shape, k) => (shape.p ? <polygon key={k} points={shape.p} fill="currentColor" /> : <path key={k} d={shape.s} fill="none" stroke="currentColor" strokeWidth="56" />))}
                </g>
              ))}
            </svg>
          )}
        </span>
        <span ref={last} className={`block w-fit ${lineClass}`}>{after}</span>
      </div>
    </div>
  );
}
