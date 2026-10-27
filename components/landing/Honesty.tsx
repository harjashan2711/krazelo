import { SourceStrip } from "@/components/SourceStrip";
import { XPostPreview } from "@/components/previews/PostPreviews";
import { DEMO_QUOTES, SAMPLE_AUTHOR, SAMPLE_THREAD, SAMPLE_TIMELINE, SAMPLE_TRANSCRIPT } from "@/lib/mock-fixtures";
import { findBannedPhrases, verifyQuote } from "@/lib/verification";
import { cn } from "@/lib/utils";

const CORPUS = SAMPLE_TRANSCRIPT.map((s) => s.text).join(" ");

// Each line is judged by the same function the studio uses.
const QUOTE_CASES = DEMO_QUOTES.map((c) => ({ ...c, verdict: verifyQuote(c.quote, CORPUS) }));

const VERDICT_STYLE = {
  Verified: "bg-ok-soft text-ok",
  Paraphrased: "bg-warn-soft text-warn",
  "Not found": "bg-live/15 text-live",
} as const;

// Posts 5 and 6 of the sample thread. Other sections show other posts, so the proof does not repeat.
const CITED = [4, 5];

const FLAGGED ="This new onboarding is a game-changer for support teams.";
const FIXED = "Setup tickets fell by two thirds, which paid for the project in a month.";

function Row({
  title,
  children,
  demo,
}: {
  title: string;
  children: React.ReactNode;
  demo: React.ReactNode;
}) {
  return (
    <div className="grid gap-8 border-t py-12 first:border-t-0 md:grid-cols-12 md:gap-12">
      <div className="md:col-span-5">
        <h3 className="heading text-[clamp(1.6rem,3.2vw,2.25rem)]">{title}</h3>
        <p className="mt-4 max-w-[46ch] text-base leading-relaxed text-muted">{children}</p>
      </div>
      <div className="md:col-span-7">{demo}</div>
    </div>
  );
}

export function Honesty() {
  const flagged = findBannedPhrases(FLAGGED);

  return (
    <section id="how" className="mx-auto w-full max-w-[1240px] px-4 py-20 sm:px-6 lg:px-8">
      <h2 className="display max-w-[18ch] text-[clamp(2rem,4.6vw,3.5rem)]">
        Three checks run before you read a word.
      </h2>

      <div className="mt-10">
        <Row
          title="Every line cites its second."
          demo={
            <div className="space-y-3">
              {/* The two posts below are pinned to the moments they came from. */}
              <SourceStrip
                timeline={SAMPLE_TIMELINE}
                pins={CITED.map((i) => ({
                  id: `cited-${i}`,
                  sec: SAMPLE_THREAD[i].sourceSec ?? 0,
                  label: `Thread post ${i + 1}`,
                  tone: "post" as const,
                }))}
                label="The moments in the sample talk that the two posts below cite"
                heightClass="h-16"
              />
              {CITED.map((i) => (
                <XPostPreview
                  key={i}
                  text={SAMPLE_THREAD[i].text}
                  index={i}
                  total={SAMPLE_THREAD.length}
                  name={SAMPLE_AUTHOR}
                  handle="foundersweekly"
                  sourceSec={SAMPLE_THREAD[i].sourceSec}
                />
              ))}
            </div>
          }
        >
          Each thread post carries the moment it came from, snapped to a real caption timestamp. In the studio, one
          click on it opens the video at that spot.
        </Row>

        <Row
          title="Quotes are checked word for word."
          demo={
            <ul className="divide-y rounded-[var(--radius-surface)] border bg-surface">
              {QUOTE_CASES.map((c) => (
                <li key={c.quote} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:gap-4">
                  <span
                    className={cn(
                      "w-fit shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold",
                      VERDICT_STYLE[c.verdict]
                    )}
                  >
                    {c.verdict}
                  </span>
                  <div className="min-w-0">
                    <p className="reading text-[1.0625rem]">“{c.quote}”</p>
                    <p className="mt-1 text-sm text-muted">{c.note}</p>
                  </div>
                </li>
              ))}
            </ul>
          }
        >
          Every clip quote is compared with the actual transcript. Verified means the words are there, paraphrased means
          they are close, and not found means the model made them up, so you know before you post.
        </Row>

        <Row
          title="Machine phrasing gets flagged."
          demo={
            <div className="space-y-3 rounded-[var(--radius-surface)] border bg-surface p-5">
              <div>
                <p className="text-xs font-semibold text-live">Flagged: {flagged.join(", ")}</p>
                <p className="mt-1 text-[1.0625rem] leading-relaxed">
                  This new onboarding is a{" "}
                  <mark className="rounded-sm bg-live/15 px-1 text-ink underline decoration-live decoration-wavy underline-offset-4">
                    game-changer
                  </mark>{" "}
                  for support teams.
                </p>
              </div>
              <div className="border-t pt-3">
                <p className="text-xs font-semibold text-ok">Rewritten from the transcript</p>
                <p className="mt-1 text-[1.0625rem] leading-relaxed">{FIXED}</p>
              </div>
            </div>
          }
        >
          Stock phrases such as “game-changer” and “it’s not X, it’s Y” are underlined in the editor, with a one-click
          rewrite that goes back to what was actually said.
        </Row>
      </div>
    </section>
  );
}
