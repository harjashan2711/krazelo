import { PRODUCT_NAME } from "@/lib/site";
import { CommandBar } from "./CommandBar";
import { HeroDemo } from "./HeroDemo";
import { HeroVisual } from "./HeroVisual";
import { Window } from "./Window";

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="s-hero">
      <div className="s-wrap s-hero-grid">
        <div className="s-hero-copy">
          <p className="s-kicker">
            From what you said to what you post
          </p>
          {/* The largest thing on first paint, so it is never animated in. */}
          <h1 id="hero-title" className="s-display">
            One video.
            <br />A week of <span className="s-mark">posts.</span>
          </h1>
          <p className="s-lead">
            Paste a YouTube link. {PRODUCT_NAME} writes the X thread, LinkedIn post, newsletter, hooks and clips in your voice, and ties
            every line to the second you said it.
          </p>
          <CommandBar />
        </div>
        <div className="s-hero-in">
          <HeroVisual />
        </div>
      </div>

      <div className="s-stage">
        <div className="s-wrap s-stage-inner">
          <div className="s-hero-in" style={{ ["--d" as string]: "120ms" }}>
            <Window title="studio — Why our onboarding went from 14 days to 3">
              <HeroDemo />
            </Window>
          </div>
          <p className="s-stage-caption s-mono">SYNTHETIC SAMPLE TALK, MADE UP TO SHOW HOW IT WORKS</p>
        </div>
      </div>
    </section>
  );
}
