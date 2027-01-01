// The three words in "How we work". Each one does what it says: CRAFT is being
// drawn, SPEED runs, CLICK gets pressed. Everything is drawn on a canvas.
//   t     seconds since the poster came to the front (0 = at rest)
//   idle  seconds since its first move ended, for the small loop after it
import { GLYPHS, H, drawTall, layout } from "@/lib/tall";

export type Art = { end: number; loops: boolean; calm?: boolean; draw: (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, t: number, idle: number) => void };

const INK = "#0a0a0a";
const BLUE = "79,140,255";
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const part = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const inOut = (v: number) => (v < 0.5 ? 4 * v ** 3 : 1 - (-2 * v + 2) ** 3 / 2);
const out = (v: number) => 1 - (1 - v) ** 3;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

function pointer(g: CanvasRenderingContext2D, x: number, y: number, size: number, alpha = 1) {
  g.save();
  g.globalAlpha = alpha;
  g.translate(x, y);
  g.scale(size, size);
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(7.5, 24);
  g.lineTo(12, 14.5);
  g.lineTo(22, 10.5);
  g.closePath();
  g.lineJoin = "round";
  g.lineWidth = 3;
  g.strokeStyle = "#fff";
  g.stroke();
  g.fillStyle = INK;
  g.fill();
  g.restore();
}

/* ---- CRAFT: the A has one corner out of line. It is opened up and put right. ---- */
const CRAFT = layout("CRAFT");
const A_OUTER = [[54, 0], [111, 0], [165, 653], [108, 653], [99, 520], [66, 520], [57, 653], [0, 653]];
const A_INNER = [[82.5, 130], [94, 467], [71, 467]];
const CORNER = 2;

const craft: Art = {
  end: 1.75,
  loops: false,
  draw(g, x, y, w, h, t) {
    const u = w / CRAFT.width;
    const v = h / H;
    const big = w > 500;
    g.fillStyle = g.strokeStyle = INK;
    drawTall(g, "CRAFT", x, y, w, h);

    const open = out(part(t, 0.1, 0.55));
    const lines = inOut(part(t, 0, 0.6));
    const drag = part(t, 0.75, 1.4);
    // A touch too far, then back onto the line
    const fixed = drag < 1 ? inOut(drag) + Math.sin(drag * Math.PI) * 0.06 * drag : 1;
    const left = CRAFT.letters[2].at;
    const at = ([px, py]: number[], i = -1) => {
      const off = i === CORNER ? 1 - fixed : 0;
      return [x + (left + px - 17 * off) * u, y + (py - 78 * off) * v];
    };

    // Guides run out from the letter
    g.strokeStyle = "rgba(255,255,255,0.55)";
    g.lineWidth = 1;
    const mid = x + (left + 82) * u;
    for (const gy of [y, y + h]) {
      g.beginPath();
      g.moveTo(mid - (mid + 60) * lines, gy);
      g.lineTo(mid + (w + 120) * lines, gy);
      if (lines) g.stroke();
    }
    for (const gx of [x + left * u, x + (left + 165) * u]) {
      g.beginPath();
      g.moveTo(gx, y + h / 2 - (h / 2 + 24) * lines);
      g.lineTo(gx, y + h / 2 + (h / 2 + 24) * lines);
      if (lines) g.stroke();
    }

    g.beginPath();
    for (const ring of [A_OUTER, A_INNER]) {
      ring.forEach((p, i) => {
        const [px, py] = at(p, ring === A_OUTER ? i : -1);
        if (i) g.lineTo(px, py);
        else g.moveTo(px, py);
      });
      g.closePath();
    }
    g.fillStyle = `rgba(10,10,10,${1 - open})`;
    g.fill("evenodd");
    g.fillStyle = `rgba(255,255,255,${0.16 * open})`;
    g.fill("evenodd");
    g.strokeStyle = `rgba(255,255,255,${open})`;
    g.lineWidth = 2.5;
    g.stroke();

    // Handles pop up one after another
    [...A_OUTER, ...A_INNER].forEach((p, i) => {
      const k = out(part(t, 0.15 + i * 0.035, 0.4 + i * 0.035));
      if (!k) return;
      const grabbed = i === CORNER && drag > 0 && drag < 1;
      const s = (big ? 11 : 8) * k * (grabbed ? 1.45 : 1);
      const [px, py] = at(p, i < A_OUTER.length ? i : -1);
      g.fillStyle = grabbed ? "#b8f51d" : "#fff";
      g.strokeStyle = "#1f52e0";
      g.lineWidth = 2;
      g.fillRect(px - s / 2, py - s / 2, s, s);
      g.strokeRect(px - s / 2, py - s / 2, s, s);
    });
    const come = out(part(t, 0.25, 0.75));
    const [cx, cy] = at(A_OUTER[CORNER], CORNER);
    if (come) pointer(g, cx + 2 + (1 - come) * w * 0.22, cy + 2 + (1 - come) * h * 0.1, big ? 1.5 : 1.15, come);
  },
};

/* ---- SPEED: leans back, then takes off and keeps streaming ---- */
const SPEED = layout("SPEED");
// Top, height and length of every streak, as parts of the word
const STREAKS = [
  [0.035, 0.05, 0.9], [0.115, 0.018, 0.5], [0.17, 0.035, 0.28], [0.26, 0.014, 0.75], [0.315, 0.05, 0.42], [0.41, 0.02, 0.95], [0.47, 0.03, 0.3],
  [0.56, 0.055, 0.7], [0.655, 0.014, 0.36], [0.7, 0.036, 1], [0.79, 0.018, 0.55], [0.85, 0.045, 0.33], [0.935, 0.025, 0.8],
];
// Where each letter's ink starts, on each streak's height
let edges: number[][] | null = null;
function findEdges() {
  const c = document.createElement("canvas");
  c.width = Math.ceil(SPEED.width);
  c.height = H;
  const g = c.getContext("2d", { willReadFrequently: true });
  if (!g) return STREAKS.map(() => SPEED.letters.map((l) => l.at));
  drawTall(g, "SPEED", 0, 0, SPEED.width, H);
  return STREAKS.map(([top, tall]) => {
    const row = g.getImageData(0, Math.round((top + tall / 2) * H), c.width, 1).data;
    return SPEED.letters.map(({ at, c: letter }) => {
      for (let px = Math.floor(at); px < at + GLYPHS[letter][0]; px++) if (row[px * 4 + 3] > 120) return px;
      return at;
    });
  });
}
const LEAN = 0.17;

const speed: Art = {
  end: 1.3,
  loops: true,
  calm: true,
  draw(g, x, y, w, h, t, idle) {
    edges ??= findEdges();
    const wide = w - h * LEAN;
    const u = wide / SPEED.width;
    // Each letter starts a moment after the one in front of it
    const leanOf = (i: number) => {
      const s = t - (SPEED.letters.length - 1 - i) * 0.045;
      if (s <= 0) return 0;
      if (s < 0.3) return -0.055 * inOut(s / 0.3);
      const k = s - 0.3;
      return LEAN - (LEAN + 0.055) * Math.exp(-7.5 * k) * Math.cos(9 * k);
    };
    const run = out(part(t, 0.38, 0.95));
    if (run) {
      STREAKS.forEach(([top, tall, length], b) => {
        const mid = top + tall / 2;
        const pulse = 0.78 + 0.22 * Math.sin(idle * (3.2 + (b % 4) * 0.9) + b * 1.7);
        SPEED.letters.forEach((_, i) => {
          const from = x + edges![b][i] * u + (1 - mid) * h * leanOf(i);
          const long = length * w * (i ? 0.085 : 0.46) * run * pulse;
          const fill = g.createLinearGradient(from - long, 0, from, 0);
          fill.addColorStop(0, `rgba(${BLUE},0)`);
          fill.addColorStop(0.45, `rgba(${BLUE},0.9)`);
          fill.addColorStop(1, `rgb(${BLUE})`);
          g.fillStyle = fill;
          g.fillRect(from - long, y + top * h, long + 26 * u, Math.max(2, tall * h));
        });
      });
    }
    g.fillStyle = g.strokeStyle = INK;
    SPEED.letters.forEach(({ c, at }, i) => {
      const lean = leanOf(i);
      g.save();
      g.transform(1, 0, -lean, 1, lean * (y + h), 0);
      drawTall(g, c, x + at * u, y, GLYPHS[c][0] * u, h);
      g.restore();
    });
  },
};

/* ---- CLICK: the I is a button. Pressing it pulls the whole word down with it. ---- */
const CLICK = layout("CLICK");
let clickWord: HTMLCanvasElement | null = null;
function wordPicture(w: number, h: number, dpr: number) {
  const cw = Math.round(w * dpr);
  const ch = Math.round(h * dpr);
  if (clickWord && clickWord.width === cw && clickWord.height === ch) return clickWord;
  clickWord = document.createElement("canvas");
  clickWord.width = cw;
  clickWord.height = ch;
  const g = clickWord.getContext("2d");
  if (g) {
    g.fillStyle = g.strokeStyle = INK;
    drawTall(g, "CLICK", 0, 0, cw, ch, "I");
  }
  return clickWord;
}
const REPEAT = 3.4;

const click: Art = {
  end: 1.4,
  loops: true,
  draw(g, x, y, w, h, t, idle) {
    const dpr = g.getTransform().a;
    const big = w > 500;
    const u = w / CLICK.width;
    const button = CLICK.letters[2];
    const mid = button.mid * u;
    const wideness = w * 0.17;

    // First press, then a soft press every few seconds
    const spring = (s: number, from: number) => 1 - (1 - from) * Math.exp(-6.5 * s) * Math.cos(15 * s);
    const since = t < click.end ? t - 0.5 : click.end - 0.5 + idle;
    const turn = Math.floor(Math.max(0, since) / REPEAT);
    const s = since - turn * REPEAT;
    const lift = inOut(part(s, REPEAT - 0.45, REPEAT - 0.02));
    const press = since <= 0 ? 0 : mix(spring(s, turn ? 0.62 : 0), 0.62, lift);
    const dent = h * 0.34 * press;

    // The word, one thin upright slice at a time, each pushed down by the dent
    const pic = wordPicture(w, h, dpr);
    const step = Math.max(2, Math.round(dpr * 1.5));
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    const ox = Math.round(x * dpr);
    const oy = Math.round(y * dpr);
    for (let sx = 0; sx < pic.width; sx += step) {
      const d = dent * dpr * Math.exp(-(((sx + step / 2) / dpr - mid) ** 2) / (2 * wideness * wideness));
      g.drawImage(pic, sx, 0, step, pic.height, ox + sx, oy + d, step, pic.height - d);
    }
    g.restore();

    const grow = big ? 8 : 3;
    const bw = button.w * u + grow * 2;
    const top = y + dent;
    g.fillStyle = "#fff";
    g.beginPath();
    g.roundRect(x + button.at * u - grow, top, bw, h - dent, bw / 2);
    g.fill();

    // Marks jump out of the button at every press
    const burst = since <= 0 ? 0 : part(s, 0.02, 0.22);
    const fade = 1 - part(s, REPEAT - 0.5, REPEAT - 0.2);
    if (burst && fade) {
      const near = big ? 32 : 16;
      const far = big ? 82 : 40;
      g.strokeStyle = `rgba(10,10,10,${fade})`;
      g.lineCap = "round";
      g.lineWidth = big ? 9 : 5;
      for (const angle of big ? [-36, -12, 12, 36] : [-15, 15]) {
        const a = ((angle - 90) * Math.PI) / 180;
        const r1 = bw / 2 + near;
        const r2 = bw / 2 + mix(near, far, out(burst));
        g.beginPath();
        g.moveTo(x + mid + Math.cos(a) * r1, top + bw / 2 + Math.sin(a) * r1);
        g.lineTo(x + mid + Math.cos(a) * r2, top + bw / 2 + Math.sin(a) * r2);
        g.stroke();
      }
    }

    const come = inOut(part(t, 0.02, 0.46));
    if (come) {
      const size = (big ? 5.4 : 3.2) * mix(1, 0.9, since <= 0 ? part(t, 0.36, 0.5) : Math.max(0, 1 - s * 4));
      pointer(g, x + mid - 2 + (1 - come) * w * 0.34, top + (h - dent) * 0.3 + (1 - come) * h * 0.42, size, part(t, 0.02, 0.2));
    }
  },
};

export const ART = { CRAFT: craft, SPEED: speed, CLICK: click };
