import { SourceStrip } from "@/components/SourceStrip";
import { DEMO_QUOTES, SAMPLE_THREAD, SAMPLE_TIMELINE, SAMPLE_TRANSCRIPT } from "@/lib/mock-fixtures";
import { formatTimecode } from "@/lib/format";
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

// Posts 5 and 6 of the sample thread, so the proof does not repeat the hero.
const CITED = [4, 5];

const FLAGGED = "This new onboarding is a game-changer for support teams.";
const FIXED = "Setup tickets fell by two thirds, which paid for the project in a month.";

function Check({ title, body, children }: { title: string; body: string; children: React.ReactNode }) {
  return (
    <li className="card card-interactive flex flex-col p-6">
      <h3 className="heading text-2xl">{title}</h3>
      <p className="mt-2 text-base leading-relaxed text-muted">{body}</p>
      <div className="mt-6 flex-1">{children}</div>
    </li>
  );
}

export function Trust() {
  const flagged = findBannedPhrases(FLAGGED);

  return (
    <section id="trust" className="mx-auto w-full max-w-[1180px] px-4 py-20 sm:px-6 lg:px-8">
      <p className="text-sm font-medium text-accent">Why you can post it</p>
      <h2 className="display mt-3 max-w-[18ch] text-[clamp(2.25rem,5vw,4rem)]">Three checks run before you read a word.</h2>

      <ul className="mt-10 grid gap-4 lg:grid-cols-3">
        <Check
          title="Every line cites its second."
          body="Each thread post carries the moment it came from. Open it to see exactly what you said."
        >
          <div className="space-y-3">
            <SourceStrip
              timeline={SAMPLE_TIMELINE}
              pins={CITED.map((i) => ({
                id: `cited-${i}`,
                sec: SAMPLE_THREAD[i].sourceSec ?? 0,
                label: `Thread post ${i + 1}`,
                tone: "post" as const,
              }))}
              label="The moments in the sample talk that the posts below cite"
              heightClass="h-14"
            />
            {CITED.map((i) => (
              <p key={i} className="rounded-[var(--radius-control)] border bg-paper p-3 text-sm leading-relaxed">
                <span className="mr-2 rounded-full bg-accent-soft px-2 py-0.5 font-mono text-xs tabular text-accent">
                  Said at {formatTimecode(SAMPLE_THREAD[i].sourceSec)}
                </span>
                {SAMPLE_THREAD[i].text}
              </p>
            ))}
          </div>
        </Check>

        <Check
          title="Quotes are checked word for word."
          body="Verified means the words are in the transcript. Not found means they are not, so you know before you post."
        >
          <ul className="space-y-2.5">
            {QUOTE_CASES.map((c) => (
              <li key={c.quote} className="rounded-[var(--radius-control)] border bg-paper p-3">
                <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", VERDICT_STYLE[c.verdict])}>{c.verdict}</span>
                <p className="reading mt-2 text-[0.97rem]">&ldquo;{c.quote}&rdquo;</p>
              </li>
            ))}
          </ul>
        </Check>

        <Check
          title="Machine phrasing gets flagged."
          body="Stock lines like “game-changer” are underlined, and one click rewrites them from what was actually said."
        >
          <div className="space-y-3 rounded-[var(--radius-control)] border bg-paper p-4">
            <div>
              <p className="text-xs font-semibold text-live">Flagged: {flagged.join(", ")}</p>
              <p className="mt-1.5 text-[0.97rem] leading-relaxed">
                This new onboarding is a{" "}
                <mark className="rounded-sm bg-live/15 px-1 text-ink underline decoration-live decoration-wavy underline-offset-4">
                  game-changer
                </mark>{" "}
                for support teams.
              </p>
            </div>
            <div className="border-t pt-3">
              <p className="text-xs font-semibold text-ok">Rewritten from the transcript</p>
              <p className="mt-1.5 text-[0.97rem] leading-relaxed">{FIXED}</p>
            </div>
          </div>
        </Check>
      </ul>
    </section>
  );
}
