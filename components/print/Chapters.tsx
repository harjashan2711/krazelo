import Link from "next/link";
import { LinkedInPreview, NewsletterPreview, XPostPreview } from "@/components/previews/PostPreviews";
import { SAMPLE_AUTHOR, SAMPLE_LINKEDIN, SAMPLE_NEWSLETTER, SAMPLE_THREAD } from "@/lib/mock-fixtures";

/** The same synthetic sample talk, one chapter per format, each on its own field of colour. */
export function Chapters() {
  return (
    <div id="sample">
      <section aria-labelledby="ch-x" className="pr-chap pr-dark">
        <h2 id="ch-x">The X thread</h2>
        <div className="pr-chap-ui" data-ui>
          {SAMPLE_THREAD.slice(0, 3).map((post, i) => (
            <XPostPreview
              key={i}
              text={post.text}
              index={i}
              total={SAMPLE_THREAD.length}
              name={SAMPLE_AUTHOR}
              handle="foundersweekly"
              sourceSec={post.sourceSec}
            />
          ))}
        </div>
        <p className="pr-chap-sentence">Counted the way X counts, URLs included, with the second each post came from. The talk is a synthetic sample.</p>
        <Link href="/studio" className="pr-chap-link pr-link">
          Try it on your video
        </Link>
      </section>

      <section aria-labelledby="ch-li" className="pr-chap pr-chap-mint">
        <h2 id="ch-li">The LinkedIn post</h2>
        <div className="pr-chap-ui" data-ui>
          <LinkedInPreview text={SAMPLE_LINKEDIN} name={SAMPLE_AUTHOR} headline="Weekly lessons from the people who build" />
        </div>
        <p className="pr-chap-sentence">Cut at the fold, so you can see what shows before “see more”.</p>
        <Link href="/studio" className="pr-chap-link pr-link">
          Try it on your video
        </Link>
      </section>

      <section aria-labelledby="ch-nl" className="pr-chap pr-surface">
        <h2 id="ch-nl">The newsletter</h2>
        <div className="pr-chap-ui" data-ui>
          <NewsletterPreview text={SAMPLE_NEWSLETTER} />
        </div>
        <p className="pr-chap-sentence">A subject line, a short dispatch and three takeaways.</p>
        <Link href="/studio" className="pr-chap-link pr-link">
          Try it on your video
        </Link>
      </section>
    </div>
  );
}
