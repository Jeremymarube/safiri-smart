import Hero from "../../components/home/Hero";
import HowItWorks from "../../components/home/HowItWorks";
import JourneySearch from "../../components/home/JourneySearch";
import PopularRoutes from "../../components/home/PopularRoutes";
import SafetySection from "../../components/home/SafetySection";

export default function Home() {
  return (
    <main>
      <Hero />
      <section className="journey-search" aria-label="Quick journey search">
        <div className="container"><JourneySearch /></div>
      </section>
      <PopularRoutes />
      <HowItWorks />
      <SafetySection />
    </main>
  );
}
