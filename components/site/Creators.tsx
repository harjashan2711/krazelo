import Image from "next/image";
import { PRODUCT_NAME } from "@/lib/site";

// Two Pexels photographs (credits: docs/IMAGE_CREDITS.md and the footer). The Pexels License forbids
// implying that the people pictured endorse the product, so the copy speaks about creators in general
// and the captions only say what each picture shows.
const PHOTOS = [
  {
    src: "/creators/filming-outdoors-badgam.jpg",
    alt: "A young man filming outdoors with a camera and a small microphone, among trees in Badgam",
    cap: "Filming outdoors",
    pos: "50% 38%",
  },
  {
    src: "/creators/laptop-at-home.jpg",
    alt: "A young woman sitting on the floor at home, working on a laptop",
    cap: "Writing it up at home",
    pos: "40% 72%",
  },
];

export function Creators() {
  return (
    <section aria-labelledby="creators-h" className="s-section">
      <div className="s-wrap s-creators">
        <div className="s-creators-copy">
          <p className="s-kicker" data-reveal>
            Who it&apos;s for
          </p>
          <h2 id="creators-h" className="s-h2" style={{ marginTop: 16 }} data-reveal>
            For people who think out loud.
          </h2>
          <p className="s-lead" style={{ marginTop: 20 }} data-reveal="2">
            Podcasters, YouTubers, founders filming on a phone between meetings. If you said it on video, {PRODUCT_NAME} turns it into a
            week of posts that still sound like you.
          </p>
        </div>
        <div className="s-creators-photos">
          {PHOTOS.map((p, i) => (
            <figure key={p.src} className="s-creator" data-reveal={i === 0 ? "window" : "2"}>
              <div className="s-creator-frame">
                <Image src={p.src} alt={p.alt} fill sizes="(max-width: 960px) 50vw, 30vw" style={{ objectFit: "cover", objectPosition: p.pos }} />
              </div>
              <figcaption className="s-mono">{p.cap}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
