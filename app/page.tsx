import { CloseBand } from "@/components/site/CloseBand";
import { Facts } from "@/components/site/Facts";
import { Faq } from "@/components/site/Faq";
import { Features } from "@/components/site/Features";
import { Footer } from "@/components/site/Footer";
import { Hero } from "@/components/site/Hero";
import { HowBand } from "@/components/site/HowBand";
import { Nav } from "@/components/site/Nav";
import { Pricing } from "@/components/site/Pricing";
import { Creators } from "@/components/site/Creators";
import type { Metadata } from "next";
import "@/components/site/site.css";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function LandingPage() {
  return (
    <div className="s-page theme-light">
      <Nav />
      <main>
        <Hero />
        <Facts />
        <Features />
        <HowBand />
        <Creators />
        <Pricing />
        <Faq />
        <CloseBand />
      </main>
      <Footer />
    </div>
  );
}
