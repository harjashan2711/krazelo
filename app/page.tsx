import { Faq } from "@/components/landing/Faq";
import { FinalCta } from "@/components/landing/FinalCta";
import { Hero } from "@/components/landing/Hero";
import { Honesty } from "@/components/landing/Honesty";
import { Platforms } from "@/components/landing/Platforms";
import { Pricing } from "@/components/landing/Pricing";
import { SiteFooter, SiteHeader } from "@/components/landing/SiteChrome";
import { VoiceDemo } from "@/components/landing/VoiceDemo";

export default function LandingPage() {
  return (
    <>
      <SiteHeader />
      <main>
        <Hero />
        <Honesty />
        <Platforms />
        <VoiceDemo />
        <Pricing />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </>
  );
}
