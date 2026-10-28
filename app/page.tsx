import { Chapters } from "@/components/print/Chapters";
import { Close } from "@/components/print/Close";
import { Flow } from "@/components/print/Flow";
import { Footer } from "@/components/print/Footer";
import { Hero } from "@/components/print/Hero";
import { Live } from "@/components/print/Live";
import { Notes } from "@/components/print/Notes";
import { Plans } from "@/components/print/Plans";
import { QuoteCheck } from "@/components/print/QuoteCheck";
import "@/components/print/print.css";

export default function LandingPage() {
  return (
    <div className="pr">
      {/* Erode, from Fontshare: the one typeface of this page. */}
      <link rel="preconnect" href="https://api.fontshare.com" />
      <link rel="preconnect" href="https://cdn.fontshare.com" crossOrigin="" />
      <link href="https://api.fontshare.com/v2/css?f[]=erode@400,500,600&display=swap" rel="stylesheet" precedence="default" />
      <main className="pr-main">
        <Hero />
        <Live />
        <Flow />
        <Chapters />
        <QuoteCheck />
        <Plans />
        <Notes />
        <Close />
      </main>
      <Footer />
    </div>
  );
}
