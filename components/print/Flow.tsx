const STEPS = [
  { name: "Paste", body: "A YouTube link, or the transcript itself. Captions usually load in about a second." },
  { name: "Write", body: "The thread, LinkedIn post, hooks, clips and newsletter stream in together. Edit while the rest arrives." },
  { name: "Post", body: "Each post is shaped for where it goes, with the character counts X and LinkedIn actually use." },
];

// A small seeded generator, so the server and the browser draw the same squares.
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const S = 12;

interface Sq {
  x: number;
  y: number;
  fill: string;
}

/** Scattered, then pulled into a ribbon three squares high, then fanned into even rows. */
function layout(compact: boolean) {
  const rand = rng(310690689);
  const W = compact ? 360 : 1200;
  const H = compact ? 170 : 270;
  const scatter: Sq[] = [];
  const ribbon: Sq[] = [];
  const rows: Sq[] = [];
  const tones = ["#6b6b6b", "#8f8f8f"];

  if (!compact) {
    for (let i = 0; i < 36; i++) {
      scatter.push({ x: 12 + rand() * 360, y: 8 + rand() * (H - 28), fill: tones[i % 2] });
    }
    for (let r = 0; r < 3; r++) for (let c = 0; c < 20; c++) ribbon.push({ x: 408 + c * 19.5, y: H / 2 - 30 + r * 20, fill: "#ffffff" });
    for (let r = 0; r < 4; r++) for (let c = 0; c < 16; c++) rows.push({ x: 816 + c * 24, y: 38 + r * 60, fill: "#a1ffcb" });
  } else {
    for (let i = 0; i < 16; i++) {
      scatter.push({ x: 4 + rand() * 98, y: 6 + rand() * (H - 22), fill: tones[i % 2] });
    }
    for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) ribbon.push({ x: 128 + c * 13, y: H / 2 - 21 + r * 14, fill: "#ffffff" });
    for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) rows.push({ x: 252 + c * 25, y: 22 + r * 40, fill: "#a1ffcb" });
  }
  return { W, H, scatter, ribbon, rows, size: compact ? 10 : S };
}

function Drawing({ compact }: { compact: boolean }) {
  const { W, H, scatter, ribbon, rows, size } = layout(compact);
  const sq = (q: Sq, i: number) => <rect key={i} x={q.x} y={q.y} width={size} height={size} fill={q.fill} />;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label="Loose squares are pulled into one tight ribbon, then laid out in even rows: a long talk becomes one organised week of posts."
      className={compact ? "pr-flow-compact" : "pr-flow-wide"}
    >
      <g className="sq-a">{scatter.map(sq)}</g>
      <g className="sq-b">{ribbon.map(sq)}</g>
      <g className="sq-c">{rows.map(sq)}</g>
    </svg>
  );
}

export function Flow() {
  return (
    <section id="how" aria-labelledby="how-h" className="pr-sec">
      <div className="pr-grid">
        <p className="pr-note" data-r>
          About twelve minutes of speech in, one week of posts out. You do the talking once.
        </p>
        <h2 id="how-h" className="pr-h2 pr-axis" data-r>
          <span>One talk in,</span>
          <span>a week out.</span>
        </h2>

        <div className="pr-flow pr-dark" data-r="2">
          <Drawing compact={false} />
          <Drawing compact />
          <div className="pr-flow-text">
            {STEPS.map((s) => (
              <div key={s.name}>
                <h3>{s.name}</h3>
                <p style={{ color: "var(--pr-dark-muted)" }}>{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
