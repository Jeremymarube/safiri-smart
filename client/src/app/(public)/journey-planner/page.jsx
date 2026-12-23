import { Suspense } from "react";
import JourneyForm from "../../../components/journey/JourneyForm";

export const metadata = {
  title: "Journey planner",
  description: "Find reviewed Nairobi public transport routes and source-verified fare information.",
};

export default function JourneyPlannerPage({ searchParams }) {
  return (
    <main>
      <section className="page-intro">
        <div className="container">
          <span className="eyebrow"><span className="eyebrow-dot" />Get there with confidence</span>
          <h1>Plan a journey</h1>
          <p>Choose your starting point and destination to see approved route options. Fare details appear only when a source has been verified.</p>
        </div>
      </section>
      <section className="section">
        <div className="container">
          <Suspense fallback={<div className="card detail-card" role="status">Loading your planner…</div>}>
            <JourneyPlannerForm searchParams={searchParams} />
          </Suspense>
        </div>
      </section>
    </main>
  );
}

async function JourneyPlannerForm({ searchParams }) {
  const params = await searchParams;
  return (
    <JourneyForm
      initialOrigin={params?.from ?? ""}
      initialDestination={params?.to ?? ""}
    />
  );
}