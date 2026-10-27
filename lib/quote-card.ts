import { formatTimecode } from "./format";
import type { Timeline } from "./types";

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

/** Break text into lines that fit `maxWidth`, using `measure` to size each candidate line. */
export function wrapText(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\n/)) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && measure(candidate) > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

/** Quote font size in pixels: big for a short line, smaller as the quote gets longer. */
export function quoteFontSize(length: number): number {
  if (length <= 90) return 84;
  if (length <= 160) return 68;
  if (length <= 260) return 56;
  return 46;
}

export interface QuoteCardInput {
  quote: string;
  headline: string;
  author: string;
  videoTitle: string;
  startSec: number;
  timeline?: Timeline;
}

const cssVar = (name: string, fallback: string) => {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
};

/** Draw a 1080 by 1350 quote card, the size Instagram and LinkedIn feeds crop least. */
export async function renderQuoteCard(input: QuoteCardInput): Promise<Blob> {
  const display = cssVar("--font-bricolage", "system-ui");
  const reading = cssVar("--font-literata", "Georgia, serif");
  const mono = cssVar("--font-jetbrains", "ui-monospace, monospace");
  // Fonts load on first use; ask for the weights the card draws before measuring anything.
  await Promise.all([
    document.fonts.load(`700 40px ${display}`),
    document.fonts.load(`400 40px ${reading}`),
    document.fonts.load(`400 24px ${mono}`),
  ]).catch(() => undefined);

  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser can't draw the card.");

  // Ground and glow.
  ctx.fillStyle = "#07080b";
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  for (const [x, y, r, color] of [
    [250, 160, 560, "rgba(91,107,255,0.55)"],
    [880, 260, 480, "rgba(164,91,255,0.42)"],
    [560, 640, 420, "rgba(46,197,255,0.16)"],
  ] as const) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(7,8,11,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  }

  const margin = 96;
  const maxWidth = CARD_WIDTH - margin * 2;

  // Opening mark.
  ctx.fillStyle = "#8c9aff";
  ctx.font = `700 220px ${display}`;
  ctx.textBaseline = "alphabetic";
  ctx.fillText("“", margin - 8, 330);

  // Quote.
  const size = quoteFontSize(input.quote.length);
  ctx.fillStyle = "#f3f4f7";
  ctx.font = `400 ${size}px ${reading}`;
  const lines = wrapText(input.quote, maxWidth, (s) => ctx.measureText(s).width);
  const lineHeight = Math.round(size * 1.28);
  const shown = lines.slice(0, 11);
  // Centre the quote in the space between the opening mark and the attribution.
  const areaTop = 380;
  const areaBottom = CARD_HEIGHT - 330 - 90;
  const block = shown.length * lineHeight;
  let y = Math.max(440, areaTop + (areaBottom - areaTop - block) / 2 + size);
  for (const line of shown) {
    ctx.fillText(line, margin, y);
    y += lineHeight;
  }

  // Attribution.
  const baseY = CARD_HEIGHT - 330;
  ctx.fillStyle = "#f3f4f7";
  ctx.font = `700 44px ${display}`;
  const attribution = wrapText(input.author || input.videoTitle, maxWidth, (s) => ctx.measureText(s).width)[0] ?? "";
  ctx.fillText(attribution, margin, baseY);
  ctx.fillStyle = "#9ba2ae";
  ctx.font = `400 30px ${display}`;
  const source = wrapText(input.videoTitle, maxWidth - 220, (s) => ctx.measureText(s).width)[0] ?? "";
  ctx.fillText(source, margin, baseY + 48);

  // The Source Strip, with the moment this quote was said marked on it.
  const stripX = margin;
  const stripY = CARD_HEIGHT - 232;
  const stripH = 84;
  const duration = input.timeline?.durationSec ?? 0;
  const density = input.timeline?.density ?? Array.from({ length: 90 }, (_, i) => 0.25 + 0.6 * Math.abs(Math.sin(i * 1.7)));
  const gap = 2;
  const barW = (maxWidth - gap * (density.length - 1)) / density.length;
  const markerAt = duration > 0 ? Math.min(1, input.startSec / duration) : 0.5;
  density.forEach((d, i) => {
    const h = Math.max(6, d * stripH);
    const played = (i + 0.5) / density.length <= markerAt;
    ctx.fillStyle = played ? "#8795f5" : "#353b66";
    ctx.fillRect(stripX + i * (barW + gap), stripY + stripH - h, barW, h);
  });
  const markerX = stripX + markerAt * maxWidth;
  ctx.fillStyle = "#f3f4f7";
  ctx.fillRect(markerX - 2, stripY - 12, 4, stripH + 24);
  ctx.beginPath();
  ctx.arc(markerX, stripY - 14, 9, 0, Math.PI * 2);
  ctx.fill();

  // Footer: the second it was said, and the brand.
  ctx.font = `400 28px ${mono}`;
  ctx.fillStyle = "#9ba2ae";
  ctx.fillText(`Said at ${formatTimecode(input.startSec)}`, margin, CARD_HEIGHT - 96);
  ctx.textAlign = "right";
  ctx.font = `700 30px ${display}`;
  ctx.fillStyle = "#f3f4f7";
  ctx.fillText("ScriptMatrix", CARD_WIDTH - margin, CARD_HEIGHT - 96);
  ctx.textAlign = "left";

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't make the image."))), "image/png")
  );
}
