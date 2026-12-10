import {
  AiSection,
  Features,
  HowItWorks,
  Hero,
  LandingFooter,
  LandingNav,
  PrivacyStrip,
  TemplateShowcase,
} from "@/components/landing";

export default function HomePage() {
  return (
    <>
      <LandingNav />
      <main className="flex-1">
        <Hero />
        <TemplateShowcase />
        <AiSection />
        <Features />
        <HowItWorks />
        <PrivacyStrip />
      </main>
      <LandingFooter />
    </>
  );
}
