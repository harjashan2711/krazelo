import { addDays, type WeekDay } from "./week-plan";
import { PRODUCT_NAME } from "@/lib/site";

/** Escape text for an iCalendar property value (RFC 5545, section 3.3.11). */
export function icsEscape(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Fold a content line to at most 75 octets per line, never splitting a multi-byte character. */
export function foldLine(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;

  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  // Continuation lines start with a space, which counts toward their 75 octets.
  let limit = 75;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > limit) {
      parts.push(current);
      current = "";
      bytes = 1;
      limit = 75;
    }
    current += char;
    bytes += size;
  }
  parts.push(current);
  return parts.map((p, i) => (i === 0 ? p : ` ${p}`)).join("\r\n");
}

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/**
 * A calendar file with one event per planned post, at the same local time each day. Times are
 * "floating", so they land at that wall-clock time in whatever time zone the calendar is in.
 */
export function buildIcs(
  plan: WeekDay[],
  options: { campaignId: string; title: string; startDate: string; hour?: number; now?: Date }
): string {
  const { campaignId, title, startDate, hour = 9, now = new Date() } = options;
  const hh = String(hour).padStart(2, "0");

  const events = plan.flatMap((d) => {
    const date = addDays(startDate, d.day).replace(/-/g, "");
    const end = String(Math.min(hour + 1, 23)).padStart(2, "0");
    return [
      "BEGIN:VEVENT",
      `UID:${campaignId}-${d.item.id}@scriptmatrix`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART:${date}T${hh}0000`,
      `DTEND:${date}T${end}0000`,
      `SUMMARY:${icsEscape(`${d.item.platform}: ${d.item.title}`)}`,
      `DESCRIPTION:${icsEscape(`${d.item.text}\n\nFrom: ${title}`)}`,
      "END:VEVENT",
    ];
  });

  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", `PRODID:-//${PRODUCT_NAME}//Week plan//EN`, "CALSCALE:GREGORIAN", ...events, "END:VCALENDAR"];
  return lines.map(foldLine).join("\r\n") + "\r\n";
}
