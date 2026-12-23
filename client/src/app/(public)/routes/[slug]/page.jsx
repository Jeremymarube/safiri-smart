import { Suspense } from "react";
import RouteDetails from "../../../../components/routes/RouteDetails";

export default function RouteDetailsPage({ params }) {
  return (
    <Suspense fallback={<main className="section"><div className="container"><p className="card detail-card" role="status">Loading route details…</p></div></main>}>
      <RouteDetailsContent params={params} />
    </Suspense>
  );
}

async function RouteDetailsContent({ params }) {
  const { slug } = await params;
  return <RouteDetails slug={slug} />;
}