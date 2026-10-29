import { Plus } from "lucide-react";
import { PRODUCT_NAME } from "@/lib/site";

const QUESTIONS: Array<{ q: string; a: string }> = [
  {
    q: "Which videos work?",
    a: `Public YouTube videos. When a video has captions, ${PRODUCT_NAME} reads them in a second or two. When it has none, the audio is transcribed instead, which takes longer. Private videos can't be read, but you can always paste the transcript yourself.`,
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
    a: "Transcripts and any voice sample you add go to an AI model to write the posts: Google's Gemini, or Groq when it is the writer. Your history is saved in your browser. If you sign in, your saved sets are also kept in your account, on Supabase, so they show up on your other devices. Stay signed out and nothing you make is stored on our servers.",
  },
  {
    q: "Can I upload audio or video files?",
    a: "Not yet. Uploads are planned for the Creator and Pro plans. Today you can paste a YouTube link or a transcript.",
  },
  {
    q: "Can I edit what it writes?",
    a: "Yes. Every post is edited in place, and Refine rewrites a single post from what was said, with undo and redo if you change your mind.",
  },
  {
    q: "Does it post for me?",
    a: "No. You copy each post, or open it ready to send in X or LinkedIn, and publish it yourself.",
  },
  {
    q: "Can I share a draft?",
    a: "A share link holds the posts inside the link itself, so nothing is stored on our servers and a link cannot be revoked once you have sent it.",
  },
];

/**
 * One question, on native details and summary, so it opens without script and the browser handles
 * keyboard, find-in-page and screen readers. Where ::details-content is supported, the answer grows
 * smoothly; elsewhere it simply opens.
 */
function Item({ q, a }: { q: string; a: string }) {
  return (
    <details className="s-faq-item">
      <summary>
        {q}
        <Plus size={18} className="s-plus" aria-hidden="true" />
      </summary>
      <div className="s-faq-a">
        <p>{a}</p>
      </div>
    </details>
  );
}

export function Faq() {
  const half = Math.ceil(QUESTIONS.length / 2);
  return (
    <section id="faq" aria-labelledby="faq-h" className="s-section">
      <div className="s-wrap">
        <span className="s-kicker" data-reveal>
          Questions
        </span>
        <h2 id="faq-h" className="s-h2" style={{ marginTop: 16 }} data-reveal>
          Answered plainly.
        </h2>
        <div className="s-faq">
          {[QUESTIONS.slice(0, half), QUESTIONS.slice(half)].map((col, c) => (
            <div key={c} data-reveal={String(c + 2)}>
              {col.map((item) => (
                <Item key={item.q} q={item.q} a={item.a} />
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
