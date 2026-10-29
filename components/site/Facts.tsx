// Four things that are true of the product today. No invented numbers.
const FACTS = [
  { label: "GROUNDED", text: "Every post links to the second it was said." },
  { label: "CHECKED", text: "Quotes are compared word for word with the transcript." },
  { label: "ONE LINK", text: "Thread, LinkedIn, newsletter, hooks and clips together." },
  { label: "FREE", text: "Start without a card. Three videos a month." },
];

export function Facts() {
  return (
    <section aria-label="What you get" className="s-wrap" style={{ paddingTop: "clamp(56px, 7vw, 96px)" }}>
      <div className="s-facts" data-reveal>
        {FACTS.map((f) => (
          <div key={f.label} className="s-fact">
            <span className="s-kicker">{f.label}</span>
            <p>{f.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
