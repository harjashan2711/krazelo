import Link from "next/link";

export function Close() {
  return (
    <section aria-labelledby="close-h" className="pr-close pr-dark">
      <h2 id="close-h" data-r>
        <span>Say it once.</span>
        <span>Post all week.</span>
      </h2>
      <p className="pr-close-sentence" data-r="2">
        Paste one link and watch the first post appear. Free to start, no card.
      </p>
      <Link href="/studio" className="pr-btn" data-r="3">
        Open the studio
      </Link>
    </section>
  );
}
