import { ChevronDown } from "lucide-react";

const QUESTIONS: Array<{ q: string; a: string }> = [
  {
    q: "Which videos work?",
    a: "Public YouTube videos. When a video has captions, ScriptMatrix reads them in a second or two. When it has none, the audio is transcribed instead, which takes longer. Private videos can't be read, but you can always paste the transcript yourself.",
  },
  {
    q: "Will it sound like me?",
    a: "It starts from a tone you pick, and gets closer when you paste a few paragraphs you have written. It also underlines stock AI phrasing in the editor so you can rewrite it in one click.",
  },
  {
    q: "How are quotes checked?",
    a: "Each clip quote is compared with the real transcript. Verified means the words appear in it. Paraphrased means most of the words do. Not found means they don't, and you should not post that line as a quote.",
  },
  {
    q: "Where does my text go?",
    a: "Transcripts and any voice sample you add are sent to Google's Gemini API to write the posts. Your saved history stays in your own browser on this device. There are no accounts yet, so nothing is stored on our servers.",
  },
  {
    q: "Why does it sometimes take longer?",
    a: "The AI models behind it run on shared capacity that is sometimes busy. When one is slow, a second model starts automatically and the faster one wins. You will see the stage it is on instead of a blank spinner.",
  },
  {
    q: "Can I upload audio or video files?",
    a: "Not yet. Uploads are planned for the Creator and Pro plans. Today you can paste a YouTube link or a transcript.",
  },
  {
    q: "Who owns the posts?",
    a: "You do. They are yours to edit and publish. ScriptMatrix only asks that you check names, numbers and quotes before posting, which is why they are checked and flagged for you.",
  },
];

export function Faq() {
  return (
    <section id="faq" className="mx-auto w-full max-w-[1240px] px-4 py-20 sm:px-6 lg:px-8">
      <div className="grid gap-10 md:grid-cols-12 md:gap-12">
        <h2 className="display text-[clamp(2rem,4.6vw,3.5rem)] md:col-span-5">Questions, answered plainly.</h2>
        <div className="divide-y border-y md:col-span-7">
          {QUESTIONS.map((item) => (
            <details key={item.q} className="group py-1">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-[var(--radius-control)] py-4 text-lg font-medium [&::-webkit-details-marker]:hidden">
                {item.q}
                <ChevronDown className="size-5 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="max-w-[60ch] pb-5 text-base leading-relaxed text-muted">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
