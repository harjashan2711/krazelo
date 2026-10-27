"use client";

import { ArrowDown, ArrowUp, CalendarPlus, Copy, Download, ExternalLink, FileText, Pencil } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { copyToClipboard, downloadText } from "@/lib/download";
import { formatTimecode, slugify } from "@/lib/format";
import { buildIcs } from "@/lib/ics";
import { firstThreadPost, shareToLinkedIn, shareToX } from "@/lib/share";
import type { Campaign } from "@/lib/types";
import {
  addDays,
  buildWeekPlan,
  formatShortDate,
  isDateString,
  moveDay,
  nextMonday,
  weekToCsv,
  weekToMarkdown,
  type WeekItem,
  type WeekTab,
} from "@/lib/week-plan";

interface WeekPanelProps {
  campaign: Campaign;
  numbered: boolean;
  running: boolean;
  onEdit: (update: (c: Campaign) => Campaign) => void;
  onCopied: (label: string) => void;
  onNotice: (message: string) => void;
  onOpenTab: (tab: WeekTab) => void;
}

/** A post flattened to one line, so a three-line clamp is not spent on blank lines. */
const previewText = (text: string) => text.replace(/\s*\n+\s*/g, " ");

/** One video laid out across seven days, with the files and links to carry it into a calendar. */
export function WeekPanel({ campaign, numbered, running, onEdit, onCopied, onNotice, onOpenTab }: WeekPanelProps) {
  const [start, setStart] = useState(() => nextMonday());
  const dateId = useId();
  const startDate = isDateString(start) ? start : nextMonday();
  const plan = buildWeekPlan(campaign, numbered);
  const slug = slugify(campaign.videoTitle);

  const move = (day: number, direction: -1 | 1) =>
    onEdit((c) => ({ ...c, weekOrder: moveDay(buildWeekPlan(c, numbered), day, direction) }));

  const share = async (item: WeekItem) => {
    if (item.platform === "LinkedIn") {
      const result = await shareToLinkedIn(item.text);
      onNotice(
        result.copied
          ? "Copied. LinkedIn is open: paste if the box is empty"
          : "LinkedIn is open. Copy the post from the LinkedIn tab"
      );
      return;
    }
    const isThread = item.id === "thread";
    const text = isThread ? firstThreadPost(item.text) : item.text;
    if (!shareToX(text)) {
      const ok = await copyToClipboard(text);
      onNotice(ok ? "Too long for a link, so it is copied. Paste it into X" : "Too long for a link. Copy it from the X tab");
      return;
    }
    if (isThread) onNotice("X is open with the first post. Reply to it with the rest");
  };

  if (plan.length === 0) {
    return (
      <section aria-labelledby="panel-week-title" className="space-y-3">
        <h2 id="panel-week-title" className="heading text-2xl">
          Week plan
        </h2>
        <p className="rounded-[var(--radius-surface)] border border-dashed p-8 text-center text-sm text-muted">
          {running ? "Your week fills in as the posts are written." : "There are no posts to plan yet."}
        </p>
      </section>
    );
  }

  return (
    <section aria-labelledby="panel-week-title" className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div>
          <h2 id="panel-week-title" className="heading text-2xl">
            Week plan
          </h2>
          <p className="mt-1 text-sm text-muted">One video, spread over {plan.length} days. Move a post to change its day.</p>
        </div>
        <label htmlFor={dateId} className="flex items-center gap-2 text-sm text-muted">
          <span className="whitespace-nowrap">Week starts</span>
          <input
            id={dateId}
            type="date"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            className="h-9 rounded-[var(--radius-control)] border bg-paper px-2.5 text-sm text-ink focus:border-accent"
          />
        </label>
      </header>

      <div className="flex flex-wrap gap-1.5">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            downloadText(
              `scriptmatrix-week-${slug}.ics`,
              buildIcs(plan, { campaignId: campaign.id, title: campaign.videoTitle, startDate }),
              "text/calendar"
            );
            onNotice("Calendar file downloaded. Open it to add the week");
          }}
        >
          <CalendarPlus /> Add to calendar
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => downloadText(`scriptmatrix-week-${slug}.csv`, weekToCsv(plan, startDate), "text/csv")}
        >
          <Download /> Download CSV
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={async () => {
            if (await copyToClipboard(weekToMarkdown(campaign, plan, startDate))) onCopied("Week plan");
          }}
        >
          <FileText /> Copy as Markdown
        </Button>
      </div>

      <ol className="space-y-3">
        {plan.map((d) => (
          <li key={d.item.id} className="card flex gap-4 p-4">
            <div className="w-14 shrink-0 pt-0.5 text-center">
              <p className="font-semibold">{d.short}</p>
              <p className="font-mono text-xs tabular text-muted">{formatShortDate(addDays(startDate, d.day))}</p>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-sage px-2.5 py-0.5 text-xs font-medium text-muted">{d.item.platform}</span>
                <h3 className="font-semibold">{d.item.title}</h3>
                {typeof d.item.sourceSec === "number" && (
                  <span className="rounded-full bg-accent-soft px-2 py-0.5 font-mono text-xs tabular text-accent">
                    Said at {formatTimecode(d.item.sourceSec)}
                  </span>
                )}
              </div>
              <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted">{previewText(d.item.text)}</p>

              <div className="mt-3 flex flex-wrap gap-1.5">
                <Button
                  variant="quiet"
                  size="sm"
                  onClick={async () => {
                    if (await copyToClipboard(d.item.text)) onCopied(d.item.title);
                  }}
                >
                  <Copy /> Copy
                </Button>
                <Button variant="quiet" size="sm" onClick={() => onOpenTab(d.item.tab)}>
                  <Pencil /> Edit
                </Button>
                {d.item.platform !== "Email" && (
                  <Button variant="quiet" size="sm" onClick={() => void share(d.item)}>
                    <ExternalLink /> Open in {d.item.platform === "X" ? "X" : "LinkedIn"}
                  </Button>
                )}
              </div>
            </div>

            <div className="flex shrink-0 flex-col gap-1">
              <Button variant="quiet" size="icon-sm" aria-label={`Move ${d.item.title} earlier`} disabled={d.day === 0} onClick={() => move(d.day, -1)}>
                <ArrowUp />
              </Button>
              <Button
                variant="quiet"
                size="icon-sm"
                aria-label={`Move ${d.item.title} later`}
                disabled={d.day === plan.length - 1}
                onClick={() => move(d.day, 1)}
              >
                <ArrowDown />
              </Button>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
