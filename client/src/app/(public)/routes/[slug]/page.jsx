import Link from "next/link";
import { notFound } from "next/navigation";
import Icon from "../../../../components/ui/Icon";
import { getRouteBySlug } from "../../../../services/routeService";

export default async function RouteDetailsPage({ params }) {
  const { slug } = await params;
  const route = getRouteBySlug(slug);
  if (!route) notFound();

  return (
    <main>
      <section className="section">
        <div className="container">
          <div className="breadcrumb">
            <Link href="/">Home</Link><span>/</span>
            <Link href="/routes">Routes</Link><span>/</span>
            <span>{route.name}</span>
          </div>
          <div className="detail-layout">
            <div className="detail-main">
              <section className="card detail-summary">
                <div>
                  <span className="route-number">Route {route.number}</span>
                  <h1>{route.name}</h1>
                  <p>{route.duration} · {route.frequency}</p>
                </div>
                <div className="fare-highlight">
                  <span>Illustrative fare range</span>
                  <strong>KSh {route.fareMin}–{route.fareMax}</strong>
                </div>
              </section>

              <section className="card detail-card">
                <h2>Common route stages</h2>
                <div className="stage-list">
                  {route.via.map((stage, index) => (
                    <div className="stage" key={stage}>
                      <span className="stage-marker" />
                      <span>{stage}</span>
                      <small>{index === 0 ? "Start" : index === route.via.length - 1 ? "Destination" : "Along the way"}</small>
                    </div>
                  ))}
                </div>
              </section>

              <section className="card detail-card">
                <h2>Before you travel</h2>
                <div className="info-list">
                  <div className="info-row"><span>Operating hours</span><strong>{route.operatingHours}</strong></div>
                  <div className="info-row"><span>Typical frequency</span><strong>{route.frequency}</strong></div>
                  <div className="info-row"><span>Estimated trip time</span><strong>{route.duration}</strong></div>
                  <div className="info-row"><span>Last sample review</span><strong>{route.verified}</strong></div>
                </div>
              </section>
            </div>

            <aside className="detail-main">
              <div className="notice">
                <Icon name="info" size={19} />
                <span>{route.note} These details are illustrative and have not been verified with an operator.</span>
              </div>
              <Link className="btn" href="/journey-planner">
                Plan this journey <Icon name="arrowRight" size={16} />
              </Link>
              <Link className="btn btn-secondary" href="/reports">
                Suggest a correction
              </Link>
            </aside>
          </div>
        </div>
      </section>
    </main>
  );
}