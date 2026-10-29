// Landing-page motion helpers. GSAP is imported dynamically, so it is fetched only by the components
// that ask for it (all on the landing page) and never runs on the server.

type Gsap = typeof import("gsap").gsap;
type ScrollTriggerType = typeof import("gsap/ScrollTrigger").ScrollTrigger;

let loading: Promise<{ gsap: Gsap; ScrollTrigger: ScrollTriggerType }> | null = null;

// Fetched once the browser is idle, so parsing it never competes with the first paint or first input.
const idle = () =>
  new Promise<void>((resolve) =>
    "requestIdleCallback" in window ? requestIdleCallback(() => resolve(), { timeout: 1500 }) : setTimeout(resolve, 300)
  );

export function loadGsap() {
  loading ??= idle().then(() => Promise.all([import("gsap"), import("gsap/ScrollTrigger")])).then(([g, s]) => {
    g.gsap.registerPlugin(s.ScrollTrigger);
    return { gsap: g.gsap, ScrollTrigger: s.ScrollTrigger };
  });
  return loading;
}

export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Calls `onChange(true)` while the element is on screen and the tab is visible, `false` otherwise. */
export function watchPlayable(el: Element, onChange: (playable: boolean) => void, threshold = 0.1) {
  let onScreen = false;
  const update = () => onChange(onScreen && !document.hidden);
  const io = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    update();
  }, { threshold });
  io.observe(el);
  document.addEventListener("visibilitychange", update);
  return () => {
    io.disconnect();
    document.removeEventListener("visibilitychange", update);
  };
}
