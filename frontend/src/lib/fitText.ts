// The largest size at which `text` fits a box, breaking only between words.
// `weight` and `tracking` must match the CSS of the text being measured.
let pen: CanvasRenderingContext2D | null = null;

export function fitText(
  text: string,
  box: { width: number; height: number; max: number; min?: number; leading?: number },
  weight = 650,
  tracking = -0.065,
) {
  pen ??= document.createElement("canvas").getContext("2d");
  if (!pen) return box.min ?? 16;
  pen.font = `${weight} 100px Geist, sans-serif`;
  const wide = (s: string) => pen!.measureText(s).width / 100 + s.length * tracking; // in em
  const words = text.trim().split(/\s+/).map(wide);
  const space = wide(" ");
  const min = box.min ?? 12;
  for (let size = box.max; size > min; size -= 2) {
    const room = box.width / size;
    let lines = 1;
    let x = 0;
    let fits = true;
    for (const w of words) {
      if (w > room) fits = false;
      if (x && x + space + w > room) {
        lines += 1;
        x = w;
      } else x += (x ? space : 0) + w;
    }
    if (fits && lines * size * (box.leading ?? 0.9) <= box.height) return size;
  }
  return min;
}
