import Hero from "../../components/home/Hero";
import HowItWorks from "../../components/home/HowItWorks";
import JourneySearch from "../../components/home/JourneySearch";
import PopularRoutes from "../../components/home/PopularRoutes";
import SafetySection from "../../components/home/SafetySection";
import { getRoutes } from "../../services/routeService";

export default function Home() {
  const popularRoutes = getRoutes().slice(0, 3);

  return (
    <main>
      <Hero />
      <section className="journey-search" aria-label="Quick journey search">
        <div className="container"><JourneySearch /></div>
      </section>
      <PopularRoutes routes={popularRoutes} />
      <HowItWorks />
      <SafetySection />
    </main>
  );
}
