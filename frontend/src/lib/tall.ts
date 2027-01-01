// The tall capitals, drawn for Veltix. Used in the hero and in "How we work".
// Each letter: [width, shapes on a 653-high grid].
// "p" shapes are filled outlines, "s" shapes are 56-wide strokes.
export const H = 653;
const STEM = "M28 0V653";
type Shape = { p?: string; s?: string };
export const GLYPHS: Record<string, [number, Shape[]]> = {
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
  F: [98, [{ p: "0,0 98,0 98,53 57,53 57,293 93,293 93,346 57,346 57,653 0,653" }]],
  L: [96, [{ p: "0,0 57,0 57,600 96,600 96,653 0,653" }]],
  K: [160, [{ p: "0,0 57,0 57,653 0,653" }, { p: "57,330 100,0 158,0 112,318 160,653 102,653 57,372" }]],
  // Only its width: CRAFT draws this one itself, point by point
  A: [165, []],
  C: [146, [{ s: "M118 222V80Q118 28 73 28Q28 28 28 80V573Q28 625 73 625Q118 625 118 573V430" }]],
};
// Space before a letter, where the usual 21 looks too wide.
const KERN: Record<string, number> = { SI: 20, IT: 14, TE: 14, CT: 6, TS: 6, WE: 14, RA: 10, AF: 12, FT: 10, CK: 20, LI: 16, CL: 22, PE: 18 };

export function layout(word: string) {
  let x = 0;
  const letters = word.split("").map((c, i) => {
    if (i) x += KERN[word[i - 1] + c] ?? 21;
    const at = x;
    x += GLYPHS[c][0];
    return { c, at, w: GLYPHS[c][0], mid: at + GLYPHS[c][0] / 2 };
  });
  return { letters, width: x };
}


// Each outline is read once and then reused.
const paths = new Map<string, Path2D>();
const pathOf = (d: string) => {
  let p = paths.get(d);
  if (!p) paths.set(d, (p = new Path2D(d)));
  return p;
};

export function drawTall(ctx: CanvasRenderingContext2D, word: string, x: number, y: number, w: number, h: number, skip = "") {
  const plan = layout(word);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / plan.width, h / H);
  ctx.lineWidth = 56;
  for (const { c, at } of plan.letters) {
    if (c === skip) continue;
    ctx.save();
    ctx.translate(at, 0);
    for (const shape of GLYPHS[c][1]) {
      if (shape.s) ctx.stroke(pathOf(shape.s));
      else ctx.fill(pathOf(`M${shape.p}Z`));
    }
    ctx.restore();
  }
  ctx.restore();
}
