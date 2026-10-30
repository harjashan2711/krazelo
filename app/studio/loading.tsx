import { Wordmark } from "@/components/Wordmark";

// Shown while /studio is fetched from the server, laid out like the start view so nothing jumps
// when it arrives. The shimmer stops for people who ask for reduced motion (see globals.css).
export default function StudioLoading() {
  return (
    <div className="min-h-screen" role="status" aria-busy="true">
      <span className="sr-only">Opening the studio</span>
      <header className="sticky top-0 z-40 flex h-14 items-stretch border-b bg-paper">
        <Wordmark />
      </header>

      <main className="mx-auto w-full max-w-[760px] px-4 pb-16 pt-10 sm:px-6 sm:pt-20" aria-hidden="true">
        <div className="relative overflow-hidden">
          <div className="h-[clamp(2.5rem,7vw,4.25rem)] w-4/5 bg-sage sm:mx-auto" />
          <div className="mt-4 h-5 w-3/5 bg-sage sm:mx-auto" />
          <div className="shimmer absolute inset-0" />
        </div>

        <div className="card relative mt-9 overflow-hidden p-2.5 sm:p-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="h-14 w-full bg-sage sm:flex-1" />
            <div className="h-14 w-full bg-sage sm:w-36" />
          </div>
          <div className="shimmer absolute inset-0" />
        </div>

        <div className="mt-10">
          <div className="mx-1 h-3.5 w-48 bg-sage" />
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {Array.from({ length: 2 }, (_, i) => (
              <div key={i} className="card relative space-y-2.5 overflow-hidden p-4">
                <div className="h-4 w-4/5 bg-sage" />
                <div className="h-3.5 w-1/2 bg-sage" />
                <div className="shimmer absolute inset-0" />
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
