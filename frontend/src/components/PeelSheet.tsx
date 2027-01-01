import { useEffect, useRef, type RefObject } from "react";
import { Mesh, Program, Renderer, Texture, Triangle } from "ogl";

// A page stuck on like a sticker, that peels off from its bottom right corner.
// The paper bends around a cylinder, so it has a front, a back and a shadow.

const vertex = `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }`;

const fragment = `
precision highp float;
uniform sampler2D uPage;
uniform vec2 uCanvas;   // css pixels
uniform float uDpr;
uniform vec2 uCentre;   // middle of the page
uniform vec2 uHalf;     // half its size
uniform float uRound;   // its corner radius
uniform vec2 uDir;      // towards the corner that lifts
uniform float uLine;    // where the paper leaves the surface, along uDir
uniform float uBend;    // radius of the curl
const float PI = 3.14159265;

float edge(vec2 q) { // below 0 = on the page
  vec2 d = abs(q) - uHalf + uRound;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - uRound;
}
float on(vec2 q) { return clamp(0.5 - edge(q), 0.0, 1.0); }
vec3 ink(vec2 q) {
  vec2 uv = q / (uHalf * 2.0) + 0.5;
  return texture2D(uPage, vec2(uv.x, 1.0 - uv.y)).rgb;
}
// Puts a colour (not yet multiplied by alpha) over what is there
vec4 over(vec4 under, vec3 c, float a) { return vec4(c * a + under.rgb * (1.0 - a), a + under.a * (1.0 - a)); }

void main() {
  vec2 p = vec2(gl_FragCoord.x, uCanvas.y * uDpr - gl_FragCoord.y) / uDpr;
  vec2 q = p - uCentre;
  float d = dot(q, uDir) - uLine;
  float R = uBend;
  // Nothing reaches this far past the curl
  if (d > R * 4.5) { gl_FragColor = vec4(0.0); return; }
  vec4 col = vec4(0.0);

  // Shadow the curl throws on the page that appears
  if (d > 0.0) {
    vec2 m = q + uDir * (PI * R * 0.5 - d);
    float fall = exp(-max(d - R * 0.7, 0.0) / (R * 0.75));
    col = over(col, vec3(0.05, 0.02, 0.0), 0.5 * fall * (1.0 - smoothstep(-R * 0.5, R * 0.6, edge(m))));
  }

  // Still stuck down
  if (d <= 0.0) {
    float here = on(q);
    if (here > 0.0) col = over(col, ink(q), here);
  }

  // Bending up
  float n = clamp(d / R, 0.0, 1.0);
  float a = asin(n);
  float rim = clamp((R - d) * uDpr + 0.5, 0.0, 1.0);
  if (d > 0.0 && d < R + 1.0) {
    vec2 m = q + uDir * (a * R - d);
    col = over(col, ink(m) * (1.0 - 0.5 * n * n), on(m) * rim);
  }

  // The back, lying over everything to the left of the curl
  if (d < R + 1.0) {
    vec2 m = q + uDir * (d > 0.0 ? (PI - a) * R - d : PI * R - 2.0 * d);
    float e = edge(m);
    float lifted = clamp(-d / (R * 3.0), 0.0, 1.0);
    float soft = R * mix(0.25, 0.9, lifted);
    if (d < R * 0.4) col = over(col, vec3(0.05, 0.02, 0.0), 0.34 * (1.0 - smoothstep(-soft * 0.4, soft, e)));
    float back = on(m) * rim;
    vec3 paper = back > 0.0 ? mix(vec3(0.965, 0.955, 0.935), ink(m), 0.07) : vec3(1.0);
    float light = d > 0.0 ? mix(0.985, 0.6, n * n) : 0.985 - 0.075 * exp(d / (R * 1.1)) + 0.02 * exp(-pow((d + R * 0.9) / (R * 0.5), 2.0));
    col = over(col, paper * light, back);
  }
  gl_FragColor = col;
}`;

export interface Peel {
  /** 0 = stuck on with one corner up, 1 = gone. Returns where the fold is, for the callouts. */
  set: (amount: number, lift: number) => void;
}

interface Props {
  src: string;
  /** The page the sheet is stuck on. */
  page: RefObject<HTMLElement | null>;
  round: number;
  onReady: (peel: Peel | null) => void;
  /** Called with a test that tells if a spot on the page (0..1, 0..1) is uncovered. */
  onMove: (uncovered: (x: number, y: number) => boolean) => void;
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export default function PeelSheet({ src, page, round, onReady, onMove }: Props) {
  const holder = useRef<HTMLDivElement>(null);
  const ready = useRef(onReady);
  const move = useRef(onMove);
  ready.current = onReady;
  move.current = onMove;

  useEffect(() => {
    const el = holder.current;
    if (!el) return;
    let renderer: Renderer;
    try {
      renderer = new Renderer({ alpha: true, premultipliedAlpha: true, antialias: false, dpr: 1 });
      if (!renderer.gl) throw new Error("no WebGL");
    } catch {
      ready.current(null);
      return;
    }
    const gl = renderer.gl;
    gl.clearColor(0, 0, 0, 0);
    const canvas = gl.canvas as HTMLCanvasElement;
    Object.assign(canvas.style, { position: "absolute", inset: "0" });
    el.appendChild(canvas);

    const texture = new Texture(gl, { generateMipmaps: false, minFilter: gl.LINEAR, magFilter: gl.LINEAR });
    const program = new Program(gl, {
      vertex,
      fragment,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uPage: { value: texture },
        uCanvas: { value: [1, 1] },
        uDpr: { value: 1 },
        uCentre: { value: [0, 0] },
        uHalf: { value: [1, 1] },
        uRound: { value: round },
        uDir: { value: [1, 0] },
        uLine: { value: 0 },
        uBend: { value: 40 },
      },
    });
    program.setBlendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const geometry = new Triangle(gl);
    const mesh = new Mesh(gl, { geometry, program });
    const u = program.uniforms;
    let dead = false;
    let loaded = false;
    let amount = 0;
    let lift = 0;
    let sharp = 2; // goes down on phones that cannot keep up
    let slow = 0;
    let last = 0;

    const draw = () => {
      if (dead || !loaded) return;
      const [w, h] = u.uCanvas.value as number[];
      const [cx, cy] = u.uCentre.value as number[];
      const [hw, hh] = u.uHalf.value as number[];
      const small = Math.min(hw, hh) * 2;
      // The fold turns a little while the sheet comes off
      const angle = (mix(hh > hw ? 57 : 47, hh > hw ? 44 : 30, amount) * Math.PI) / 180;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const bend = mix(0.13, 0.2, amount) * Math.min(small, 420) * (0.55 + 0.45 * Math.min(1, lift + amount * 4));
      const reach = hw * dx + hh * dy;
      const far = Math.max(cx * dx + cy * dy, (cx - w) * dx + cy * dy, cx * dx + (cy - h) * dy) + bend + 24;
      const line = mix(reach - lift * small * 0.34, -far, amount);
      u.uDir.value = [dx, dy];
      u.uLine.value = line;
      u.uBend.value = bend;
      canvas.style.visibility = amount >= 1 ? "hidden" : "visible";
      renderer.render({ scene: mesh });
      move.current((x, y) => (x * 2 - 1) * hw * dx + (y * 2 - 1) * hh * dy > line + bend);
    };
    const measure = () => {
      const target = page.current;
      if (!target) return;
      const box = el.getBoundingClientRect();
      const r = target.getBoundingClientRect();
      if (!box.width || !r.width) return;
      const dpr = Math.min(window.devicePixelRatio || 1, box.width > 900 ? 1.5 : 2, sharp);
      renderer.dpr = dpr;
      renderer.setSize(box.width, box.height);
      u.uDpr.value = dpr;
      u.uCanvas.value = [box.width, box.height];
      u.uCentre.value = [r.left - box.left + r.width / 2, r.top - box.top + r.height / 2];
      u.uHalf.value = [r.width / 2, r.height / 2];
      draw();
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    if (page.current) ro.observe(page.current);

    const img = new Image();
    img.src = src;
    img
      .decode()
      .then(() => {
        if (dead) return;
        texture.image = img;
        loaded = true;
        measure();
        ready.current({
          set: (a, l) => {
            amount = a;
            lift = l;
            const now = performance.now();
            const ms = now - last;
            last = now;
            if (ms < 200) slow = ms > 36 ? slow + 1 : Math.max(0, slow - 1);
            if (slow > 14 && sharp > 1.2) {
              sharp = sharp > 1.5 ? 1.5 : 1.2;
              slow = 0;
              measure();
            } else draw();
          },
        });
      })
      .catch(() => !dead && ready.current(null));

    const lost = (e: Event) => {
      e.preventDefault();
      canvas.style.display = "none";
      ready.current(null);
    };
    canvas.addEventListener("webglcontextlost", lost);
    return () => {
      dead = true;
      ro.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
    };
  }, [src, page, round]);

  return <div ref={holder} aria-hidden="true" className="pointer-events-none absolute inset-0" />;
}
